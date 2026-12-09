// AhmedAI native engine: a rewrite of llama.cpp's examples/llama.android ai_chat.cpp.
//
// Differences from the upstream example (each one fixes a concrete problem):
//  - stop position: upstream computed `current + prompt_size + n_predict` AFTER already adding
//    the prompt size (counted twice). Here generation is bounded by a plain generated-token counter.
//  - position bookkeeping used the pre-truncation prompt size; here positions come from the
//    token vector that is really decoded.
//  - context shifting used start_pos captured before the shift (stale positions) and is fragile
//    with SWA caches; here an over-long history is trimmed at message level BEFORE decoding and
//    generation stops with "length" when the context is full.
//  - tokens were returned as modified UTF-8 through NewStringUTF (4-byte chars such as emoji are
//    invalid there) and incomplete sequences could stay cached forever; here raw UTF-8 bytes are
//    returned in a byte[] after a strict validation/hold-back step.
//  - the assistant turn was only recorded on EOG; here the full history is supplied by the caller
//    on every request and the KV cache is reused by longest common token prefix, which also gives
//    per-conversation isolation (another conversation just diverges after the shared prefix).
//  - double BOS (template text already contains <bos> and add_special added another one).
//  - __android_log_is_loggable (API 30) removed so the library builds with minSdk 26.

#include <jni.h>
#include <unistd.h>

#include <algorithm>
#include <atomic>
#include <cstdint>
#include <cstring>
#include <exception>
#include <memory>
#include <string>
#include <vector>

#include "logging.h"
#include "llama.h"
#include "common.h"
#include "chat.h"
#include "sampling.h"
#include "ggml-backend.h"

namespace {

constexpr int DEFAULT_CONTEXT_SIZE = 4096;   // used when the caller passes <= 0
constexpr int MIN_CONTEXT_SIZE     = 512;
constexpr int BATCH_SIZE           = 512;
constexpr int N_THREADS_MIN        = 2;
constexpr int N_THREADS_MAX        = 4;
constexpr int N_THREADS_HEADROOM   = 2;
constexpr int PENALTY_PROMPT_TAIL  = 64;

enum GenResult { GEN_STOP = 0, GEN_LENGTH = 1, GEN_CANCELLED = 2, GEN_ERROR = -1 };

struct Engine {
    llama_model *                model = nullptr;
    llama_context *              ctx   = nullptr;
    common_chat_templates_ptr    tmpls;
    std::vector<llama_token>     kv;          // tokens currently stored in sequence 0 of the KV cache
    int                          n_ctx = 0;
    bool                         backend_ready = false;
    std::string                  last_error;
    std::string                  last_stats;
};

Engine g;
std::atomic<bool> g_cancel{false};
std::atomic<bool> g_abort_decode{false};     // only true while the (long) prompt prefill runs

struct SamplerGuard {
    common_sampler * s = nullptr;
    ~SamplerGuard() { if (s) common_sampler_free(s); }
};

void set_error(const std::string & msg) {
    g.last_error = msg;
    LOGe("%s", msg.c_str());
}

bool abort_callback(void * /*data*/) {
    return g_abort_decode.load(std::memory_order_relaxed) && g_cancel.load(std::memory_order_relaxed);
}

std::string bytes_to_string(JNIEnv * env, jbyteArray arr) {
    if (!arr) return std::string();
    const jsize n = env->GetArrayLength(arr);
    std::string out((size_t) n, '\0');
    if (n > 0) env->GetByteArrayRegion(arr, 0, n, reinterpret_cast<jbyte *>(&out[0]));
    return out;
}

std::string ascii_only(const std::string & s) {
    std::string r = s;
    for (auto & c : r) {
        const unsigned char u = (unsigned char) c;
        if (u < 0x20 || u > 0x7e) c = '?';
    }
    return r;
}

std::string json_escape(const std::string & s) {
    std::string r;
    for (char c : ascii_only(s)) {
        if (c == '"' || c == '\\') r.push_back('\\');
        r.push_back(c);
    }
    return r;
}

// ---------------------------------------------------------------------------------------------
// UTF-8: move complete, valid sequences from `pending` to `out`. Malformed bytes become U+FFFD.
// An incomplete but so-far valid tail is kept in `pending` unless `final_flush` is set.
// ---------------------------------------------------------------------------------------------
bool utf8_prefix_ok(const unsigned char * p, int avail, int len) {
    const int n = std::min(avail, len);
    for (int k = 1; k < n; ++k) {
        unsigned char lo = 0x80, hi = 0xBF;
        if (k == 1) {
            if (p[0] == 0xE0) lo = 0xA0;
            else if (p[0] == 0xED) hi = 0x9F;
            else if (p[0] == 0xF0) lo = 0x90;
            else if (p[0] == 0xF4) hi = 0x8F;
        }
        if (p[k] < lo || p[k] > hi) return false;
    }
    return true;
}

void drain_utf8(std::string & pending, std::string & out, bool final_flush) {
    const auto * p = reinterpret_cast<const unsigned char *>(pending.data());
    const int n = (int) pending.size();
    int i = 0;
    while (i < n) {
        const unsigned char c = p[i];
        int len;
        if (c < 0x80) { out.push_back((char) c); ++i; continue; }
        else if (c >= 0xC2 && c <= 0xDF) len = 2;
        else if (c >= 0xE0 && c <= 0xEF) len = 3;
        else if (c >= 0xF0 && c <= 0xF4) len = 4;
        else { out += "\xEF\xBF\xBD"; ++i; continue; }

        const int avail = n - i;
        if (!utf8_prefix_ok(p + i, avail, len)) { out += "\xEF\xBF\xBD"; ++i; continue; }
        if (avail < len) {
            if (!final_flush) break;               // wait for the next token
            out += "\xEF\xBF\xBD"; ++i; continue;
        }
        out.append(reinterpret_cast<const char *>(p + i), (size_t) len);
        i += len;
    }
    pending.erase(0, (size_t) i);
}

// ---------------------------------------------------------------------------------------------
// Prompt building
// ---------------------------------------------------------------------------------------------
std::string render_prompt(const std::vector<common_chat_msg> & msgs) {
    common_chat_templates_inputs in;
    in.messages              = msgs;
    in.add_generation_prompt = true;
    in.use_jinja             = true;
    in.enable_thinking       = false;
    return common_chat_templates_apply(g.tmpls.get(), in).prompt.str();
}

std::vector<llama_token> tokenize_prompt(const std::string & text) {
    const llama_vocab * vocab = llama_model_get_vocab(g.model);
    // add_special=false: chat templates already emit <bos> as text (avoids a double BOS).
    auto tokens = common_tokenize(vocab, text, /*add_special*/ false, /*parse_special*/ true);
    if (llama_vocab_get_add_bos(vocab)) {
        const llama_token bos = llama_vocab_bos(vocab);
        if (bos != LLAMA_TOKEN_NULL && (tokens.empty() || tokens[0] != bos)) {
            tokens.insert(tokens.begin(), bos);
        }
    }
    return tokens;
}

void reset_cache() {
    if (g.ctx) llama_memory_clear(llama_get_memory(g.ctx), false);
    g.kv.clear();
}

void free_engine() {
    g.tmpls.reset();
    if (g.ctx)   { llama_free(g.ctx);           g.ctx = nullptr; }
    if (g.model) { llama_model_free(g.model);   g.model = nullptr; }
    g.kv.clear();
    g.n_ctx = 0;
}

struct GenParams {
    int   max_tokens;
    float temperature;
    float top_p;
    int   top_k;
    float repeat_penalty;
};

int run_generation(JNIEnv * env, std::vector<common_chat_msg> msgs, const GenParams & gp,
                   jobject sink, jmethodID on_token) {
    if (!g.model || !g.ctx) { set_error("model is not loaded"); return GEN_ERROR; }
    if (msgs.empty())       { set_error("empty conversation");  return GEN_ERROR; }

    const llama_vocab * vocab = llama_model_get_vocab(g.model);
    const int n_ctx = g.n_ctx;
    int n_predict = std::max(1, std::min(gp.max_tokens, n_ctx - 32));

    // --- render + tokenize, trimming the oldest turns until prompt + reply fit the context -----
    size_t first_free = 0;
    while (first_free < msgs.size() && msgs[first_free].role == "system") ++first_free;

    std::vector<llama_token> tokens = tokenize_prompt(render_prompt(msgs));
    int trimmed = 0;
    while ((int) tokens.size() + n_predict > n_ctx) {
        if (msgs.size() - first_free <= 1) break;
        msgs.erase(msgs.begin() + (long) first_free);
        ++trimmed;
        while (msgs.size() - first_free > 1 && msgs[first_free].role != "user") {
            msgs.erase(msgs.begin() + (long) first_free);
            ++trimmed;
        }
        tokens = tokenize_prompt(render_prompt(msgs));
    }
    if ((int) tokens.size() + n_predict > n_ctx) {
        if ((int) tokens.size() < n_ctx - 16) {
            n_predict = n_ctx - (int) tokens.size() - 1;
        } else {
            set_error("prompt is too long for the context window (" + std::to_string(tokens.size()) +
                      " tokens, context " + std::to_string(n_ctx) + ")");
            return GEN_ERROR;
        }
    }
    if (tokens.empty()) { set_error("prompt produced no tokens"); return GEN_ERROR; }

    // --- reuse the longest common prefix already in the KV cache --------------------------------
    llama_memory_t mem = llama_get_memory(g.ctx);
    size_t n_keep = 0;
    {
        const size_t lim = std::min(g.kv.size(), tokens.size());
        while (n_keep < lim && g.kv[n_keep] == tokens[n_keep]) ++n_keep;
    }
    if (n_keep >= tokens.size()) n_keep = tokens.size() - 1;     // the last prompt token must be decoded for logits
    if (n_keep > 0 && llama_memory_seq_pos_max(mem, 0) < (llama_pos) n_keep - 1) n_keep = 0;
    if (!llama_memory_seq_rm(mem, 0, (llama_pos) n_keep, -1)) {
        llama_memory_clear(mem, false);
        n_keep = 0;
    }
    g.kv.resize(n_keep);

    // --- prefill (cancellable through the abort callback) ---------------------------------------
    common_batch batch(g.ctx);
    g_abort_decode.store(true);
    for (size_t i = n_keep; i < tokens.size(); i += BATCH_SIZE) {
        if (g_cancel.load()) { g_abort_decode.store(false); reset_cache(); return GEN_CANCELLED; }
        const size_t n = std::min((size_t) BATCH_SIZE, tokens.size() - i);
        batch.clear();
        for (size_t j = 0; j < n; ++j) {
            batch.add(tokens[i + j], (llama_pos) (i + j), 0, (i + j) == tokens.size() - 1);
        }
        const int rc = llama_process(g.ctx, LLAMA_PROCESS_TYPE_DECODE, batch.get());
        if (rc != 0) {
            g_abort_decode.store(false);
            reset_cache();                          // the cache may be partially filled
            if (g_cancel.load() || rc == 2) return GEN_CANCELLED;
            set_error("llama_process failed during prompt processing, code " + std::to_string(rc));
            return GEN_ERROR;
        }
        g.kv.insert(g.kv.end(), tokens.begin() + (long) i, tokens.begin() + (long) (i + n));
    }
    g_abort_decode.store(false);

    // --- sampler (fresh per request, penalty history seeded from the prompt tail) ----------------
    common_params_sampling sp;
    sp.temp           = gp.temperature;
    sp.top_p          = gp.top_p;
    sp.top_k          = gp.top_k;
    sp.penalty_repeat = gp.repeat_penalty;
    SamplerGuard sampler;
    sampler.s = common_sampler_init(g.model, sp);
    if (!sampler.s) { set_error("failed to create sampler"); return GEN_ERROR; }
    {
        const size_t start = tokens.size() > (size_t) PENALTY_PROMPT_TAIL ? tokens.size() - PENALTY_PROMPT_TAIL : 0;
        for (size_t i = start; i < tokens.size(); ++i) common_sampler_accept(sampler.s, tokens[i], false);
    }

    // --- token loop ----------------------------------------------------------------------------
    auto emit = [&](const std::string & s) -> bool {
        if (s.empty()) return true;
        jbyteArray arr = env->NewByteArray((jsize) s.size());
        if (!arr) { env->ExceptionClear(); return false; }
        env->SetByteArrayRegion(arr, 0, (jsize) s.size(), reinterpret_cast<const jbyte *>(s.data()));
        env->CallVoidMethod(sink, on_token, arr);
        env->DeleteLocalRef(arr);
        if (env->ExceptionCheck()) { env->ExceptionClear(); return false; }
        return true;
    };

    int result = GEN_STOP;
    int n_gen = 0;
    llama_pos pos = (llama_pos) tokens.size();
    std::string pending, ready;
    batch.clear();

    while (true) {
        if (g_cancel.load())      { result = GEN_CANCELLED; break; }
        if (n_gen >= n_predict)   { result = GEN_LENGTH;    break; }
        if (pos >= n_ctx - 1)     { result = GEN_LENGTH;    break; }

        const llama_token tok = common_sampler_sample(sampler.s, g.ctx, -1);
        common_sampler_accept(sampler.s, tok, true);
        if (llama_vocab_is_eog(vocab, tok)) { result = GEN_STOP; break; }
        ++n_gen;

        pending += common_token_to_piece(vocab, tok, /*special*/ false);
        ready.clear();
        drain_utf8(pending, ready, false);
        if (!emit(ready)) { g_cancel.store(true); result = GEN_ERROR; set_error("token callback failed"); break; }

        batch.clear();
        batch.add(tok, pos, 0, true);
        const int rc = llama_process(g.ctx, LLAMA_PROCESS_TYPE_DECODE, batch.get());
        if (rc != 0) {
            reset_cache();
            set_error("llama_process failed during generation, code " + std::to_string(rc));
            result = GEN_ERROR;
            break;
        }
        g.kv.push_back(tok);
        ++pos;
    }

    if (result == GEN_STOP || result == GEN_LENGTH) {
        ready.clear();
        drain_utf8(pending, ready, true);
        emit(ready);
    }
    g.last_stats = "prompt=" + std::to_string(tokens.size()) + ",reused=" + std::to_string(n_keep) +
                   ",generated=" + std::to_string(n_gen) + ",trimmed=" + std::to_string(trimmed);
    LOGi("generation finished: %s result=%d", g.last_stats.c_str(), result);
    return result;
}

} // namespace

#define JNI(name) Java_com_ahmedai_local_llama_NativeLlama_##name

extern "C" {

JNIEXPORT void JNICALL JNI(nInit)(JNIEnv * env, jobject, jbyteArray jlibdir) {
    if (g.backend_ready) return;
    llama_log_set(ahmedai_ggml_log, nullptr);
    const std::string dir = bytes_to_string(env, jlibdir);
    LOGi("loading ggml backends from %s", dir.c_str());
    ggml_backend_load_all_from_path(dir.c_str());
    llama_backend_init();
    g.backend_ready = true;
}

// Returns the effective context size (> 0) or -1 on failure (see nLastError).
JNIEXPORT jint JNICALL JNI(nLoad)(JNIEnv * env, jobject, jbyteArray jpath, jint n_ctx_req, jint n_threads_req) {
    try {
        if (!g.backend_ready) { set_error("backend not initialised"); return -1; }
        free_engine();
        g_cancel.store(false);

        const std::string path = bytes_to_string(env, jpath);
        llama_model_params mp = llama_model_default_params();   // use_mmap = true: weights are paged from the file
        g.model = llama_model_load_from_file(path.c_str(), mp);
        if (!g.model) { set_error("failed to load the model file (unsupported or corrupt GGUF)"); return -1; }

        const int n_train = llama_model_n_ctx_train(g.model);
        int n_ctx = n_ctx_req > 0 ? n_ctx_req : DEFAULT_CONTEXT_SIZE;
        if (n_train > 0) n_ctx = std::min(n_ctx, n_train);
        n_ctx = std::max(n_ctx, MIN_CONTEXT_SIZE);

        const int cores = (int) sysconf(_SC_NPROCESSORS_ONLN);
        const int n_threads = n_threads_req > 0
                ? n_threads_req
                : std::max(N_THREADS_MIN, std::min(N_THREADS_MAX, cores - N_THREADS_HEADROOM));

        llama_context_params cp = llama_context_default_params();
        cp.n_ctx           = (uint32_t) n_ctx;
        cp.n_batch         = BATCH_SIZE;
        cp.n_ubatch        = BATCH_SIZE;
        cp.n_threads       = n_threads;
        cp.n_threads_batch = n_threads;
        cp.abort_callback      = abort_callback;
        cp.abort_callback_data = nullptr;
        g.ctx = llama_init_from_model(g.model, cp);
        if (!g.ctx) { free_engine(); set_error("failed to create the llama context (out of memory?)"); return -1; }

        g.tmpls = common_chat_templates_init(g.model, "");
        if (!g.tmpls) { free_engine(); set_error("failed to initialise chat templates"); return -1; }

        g.n_ctx = (int) llama_n_ctx(g.ctx);
        LOGi("model loaded: n_ctx=%d (trained %d), threads=%d", g.n_ctx, n_train, n_threads);
        return g.n_ctx;
    } catch (const std::exception & e) {
        free_engine();
        set_error(std::string("load failed: ") + e.what());
        return -1;
    } catch (...) {
        free_engine();
        set_error("load failed: unknown error");
        return -1;
    }
}

JNIEXPORT jstring JNICALL JNI(nInfo)(JNIEnv * env, jobject) {
    if (!g.model) return env->NewStringUTF("{}");
    char desc[128] = {0};
    llama_model_desc(g.model, desc, sizeof(desc));
    std::string j = "{\"sizeBytes\":" + std::to_string((unsigned long long) llama_model_size(g.model)) +
                    ",\"params\":" + std::to_string((unsigned long long) llama_model_n_params(g.model)) +
                    ",\"trainContext\":" + std::to_string(llama_model_n_ctx_train(g.model)) +
                    ",\"contextSize\":" + std::to_string(g.n_ctx) +
                    ",\"description\":\"" + json_escape(desc) + "\"}";
    return env->NewStringUTF(j.c_str());
}

// Returns 0 = stopped (EOG), 1 = length limit, 2 = cancelled, -1 = error (see nLastError).
// roles/contents are parallel arrays of UTF-8 byte[]; tokens are streamed to sink.onToken(byte[]).
JNIEXPORT jint JNICALL JNI(nGenerate)(JNIEnv * env, jobject, jobjectArray jroles, jobjectArray jcontents,
                                      jint max_tokens, jfloat temperature, jfloat top_p, jint top_k,
                                      jfloat repeat_penalty, jobject sink) {
    try {
        g.last_error.clear();
        const jsize n = env->GetArrayLength(jroles);
        if (n <= 0 || n != env->GetArrayLength(jcontents)) { set_error("invalid messages"); return GEN_ERROR; }

        std::vector<common_chat_msg> msgs;
        msgs.reserve((size_t) n);
        for (jsize i = 0; i < n; ++i) {
            auto role = (jbyteArray) env->GetObjectArrayElement(jroles, i);
            auto text = (jbyteArray) env->GetObjectArrayElement(jcontents, i);
            common_chat_msg m;
            m.role    = bytes_to_string(env, role);
            m.content = bytes_to_string(env, text);
            if (role) env->DeleteLocalRef(role);
            if (text) env->DeleteLocalRef(text);
            if (m.role != "system" && m.role != "user" && m.role != "assistant") {
                set_error("invalid role in messages");
                return GEN_ERROR;
            }
            msgs.push_back(std::move(m));
        }

        jclass cls = env->GetObjectClass(sink);
        jmethodID on_token = env->GetMethodID(cls, "onToken", "([B)V");
        env->DeleteLocalRef(cls);
        if (!on_token) { env->ExceptionClear(); set_error("token sink has no onToken([B)V"); return GEN_ERROR; }

        GenParams gp;
        gp.max_tokens     = max_tokens > 0 ? max_tokens : 256;
        gp.temperature    = temperature;
        gp.top_p          = top_p > 0.0f ? top_p : 1.0f;
        gp.top_k          = top_k;
        gp.repeat_penalty = repeat_penalty > 0.0f ? repeat_penalty : 1.0f;
        return run_generation(env, std::move(msgs), gp, sink, on_token);
    } catch (const std::exception & e) {
        reset_cache();
        set_error(std::string("generation failed: ") + e.what());
        return GEN_ERROR;
    } catch (...) {
        reset_cache();
        set_error("generation failed: unknown error");
        return GEN_ERROR;
    }
}

JNIEXPORT void JNICALL JNI(nCancel)(JNIEnv *, jobject)      { g_cancel.store(true); }
JNIEXPORT void JNICALL JNI(nClearCancel)(JNIEnv *, jobject) { g_cancel.store(false); }
JNIEXPORT void JNICALL JNI(nResetCache)(JNIEnv *, jobject)  { reset_cache(); }

JNIEXPORT jstring JNICALL JNI(nLastError)(JNIEnv * env, jobject) {
    return env->NewStringUTF(ascii_only(g.last_error).c_str());
}

JNIEXPORT jstring JNICALL JNI(nLastStats)(JNIEnv * env, jobject) {
    return env->NewStringUTF(ascii_only(g.last_stats).c_str());
}

JNIEXPORT void JNICALL JNI(nUnload)(JNIEnv *, jobject) {
    free_engine();
}

JNIEXPORT void JNICALL JNI(nShutdown)(JNIEnv *, jobject) {
    free_engine();
    if (g.backend_ready) { llama_backend_free(); g.backend_ready = false; }
}

} // extern "C"
