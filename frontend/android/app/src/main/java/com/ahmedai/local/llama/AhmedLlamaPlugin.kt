package com.ahmedai.local.llama

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.StatFs
import android.provider.OpenableColumns
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.IOException
import java.util.concurrent.Executors

/**
 * Capacitor plugin "AhmedLlama": on-device llama.cpp for AhmedAI.
 *  - the model is picked by the user (system file picker) and copied into app-private storage
 *  - the model stays loaded between messages; every generate() call carries the full chat history
 *  - tokens are streamed through the "token" event, generation can be cancelled by requestId
 */
@CapacitorPlugin(name = "AhmedLlama")
class AhmedLlamaPlugin : Plugin() {

    private val lock = Any()
    private var native: NativeLlama? = null
    private var nativeError: String? = null

    @Volatile private var loadedContext = 0
    @Volatile private var loadedRequest = 0
    @Volatile private var copying = false
    private var currentRequest: String? = null
    private val cancelled = HashSet<String>()

    // One dedicated thread for every llama call (8 MB stack: the Jinja chat-template engine recurses).
    private val engineThread = Executors.newSingleThreadExecutor { r -> Thread(null, r, "ahmedai-llama", 8L * 1024 * 1024) }
    private val copyThread = Executors.newSingleThreadExecutor { r -> Thread(r, "ahmedai-model-copy") }

    // ---------------------------------------------------------------------------------------
    private fun prefs() = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun modelFile(): File = File(File(context.filesDir, MODEL_DIR), MODEL_FILE)

    private fun engine(): NativeLlama? = synchronized(lock) {
        native?.let { return it }
        if (nativeError != null) return null
        try {
            val engine = NativeLlama()
            engine.nInit(context.applicationInfo.nativeLibraryDir.toByteArray(Charsets.UTF_8))
            native = engine
            engine
        } catch (t: Throwable) {
            nativeError = "Native llama.cpp engine unavailable: ${t.javaClass.simpleName}: ${t.message}"
            null
        }
    }

    private fun emitToken(requestId: String, text: String) {
        notifyListeners("token", JSObject().put("requestId", requestId).put("text", text))
    }

    private fun unloadInternal() {
        native?.nUnload()
        loadedContext = 0
        loadedRequest = 0
    }

    // ---------------------------------------------------------------------------------------
    @PluginMethod
    fun getStatus(call: PluginCall) {
        val file = modelFile()
        val installed = file.isFile && file.length() > 0
        val result = JSObject()
        result.put("supported", engine() != null)
        nativeError?.let { result.put("reason", it) }
        result.put("modelInstalled", installed)
        prefs().getString("model_name", null)?.let { result.put("modelName", it) }
        result.put("modelSizeBytes", if (installed) file.length() else 0L)
        result.put("loaded", loadedContext > 0)
        result.put("contextSize", loadedContext)
        result.put("busy", synchronized(lock) { currentRequest != null })
        call.resolve(result)
    }

    /** Step 1 of model import: open the system document picker; resolves with the chosen uri. */
    @PluginMethod
    fun pickModelFile(call: PluginCall) {
        if (copying) {
            call.reject("A model copy is already running", "BUSY")
            return
        }
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
        }
        startActivityForResult(call, intent, "pickModelFileResult")
    }

    @ActivityCallback
    private fun pickModelFileResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val uri = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            call.reject("Model selection cancelled", "CANCELLED")
            return
        }
        call.resolve(JSObject().put("uri", uri.toString()))
    }

    /** Step 2: copy the chosen file into app-private storage (progress via "modelCopyProgress"). */
    @PluginMethod
    fun importModel(call: PluginCall) {
        val uriString = call.getString("uri")
        if (uriString.isNullOrEmpty()) {
            call.reject("uri is required", "BAD_REQUEST")
            return
        }
        if (copying) {
            call.reject("A model copy is already running", "BUSY")
            return
        }
        copying = true
        copyThread.execute {
            try {
                doImport(call, Uri.parse(uriString))
            } catch (t: Throwable) {
                call.reject("Model copy failed: ${t.message}", "COPY_FAILED")
            } finally {
                copying = false
            }
        }
    }

    private fun doImport(call: PluginCall, uri: Uri) {
        val resolver = context.contentResolver
        var name = "model.gguf"
        var total = -1L
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                val n = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val s = c.getColumnIndex(OpenableColumns.SIZE)
                if (n >= 0 && !c.isNull(n)) name = c.getString(n)
                if (s >= 0 && !c.isNull(s)) total = c.getLong(s)
            }
        }

        val dir = File(context.filesDir, MODEL_DIR).also { it.mkdirs() }
        if (total > 0 && StatFs(dir.path).availableBytes < total + MIN_FREE_AFTER_COPY) {
            call.reject("Not enough free storage to copy the model (needs about ${total / (1024 * 1024)} MB)", "NO_SPACE")
            return
        }

        val part = File(dir, "$MODEL_FILE.part")
        part.delete()
        var copied = 0L
        var lastEvent = 0L
        try {
            val input = resolver.openInputStream(uri) ?: throw IOException("Cannot open the selected file")
            input.use { src ->
                part.outputStream().use { dst ->
                    val buffer = ByteArray(1 shl 20)
                    var first = true
                    while (true) {
                        val n = src.read(buffer)
                        if (n < 0) break
                        if (first) {
                            first = false
                            if (n < 4 || buffer[0] != 'G'.code.toByte() || buffer[1] != 'G'.code.toByte() ||
                                buffer[2] != 'U'.code.toByte() || buffer[3] != 'F'.code.toByte()) {
                                throw GgufFormatException()
                            }
                        }
                        dst.write(buffer, 0, n)
                        copied += n
                        val now = System.currentTimeMillis()
                        if (now - lastEvent >= 500) {
                            lastEvent = now
                            notifyListeners("modelCopyProgress", JSObject().put("copied", copied).put("total", total))
                        }
                    }
                }
            }
            if (copied < 4) throw GgufFormatException()
        } catch (e: GgufFormatException) {
            part.delete()
            call.reject("The selected file is not a GGUF model", "NOT_GGUF")
            return
        } catch (e: IOException) {
            part.delete()
            call.reject("Model copy failed: ${e.message}", "COPY_FAILED")
            return
        }

        // Free the old model (and its file mapping) before replacing the file.
        engineThread.submit { unloadInternal() }.get()
        val target = modelFile()
        target.delete()
        if (!part.renameTo(target)) {
            part.delete()
            call.reject("Could not finalise the copied model file", "COPY_FAILED")
            return
        }
        prefs().edit().putString("model_name", name).apply()
        notifyListeners("modelCopyProgress", JSObject().put("copied", copied).put("total", copied))
        call.resolve(JSObject().put("name", name).put("sizeBytes", copied))
    }

    private class GgufFormatException : Exception()

    // ---------------------------------------------------------------------------------------
    @PluginMethod
    fun loadModel(call: PluginCall) {
        val requested = call.getInt("contextSize") ?: DEFAULT_CONTEXT_SIZE
        val threads = call.getInt("threads") ?: 0
        engineThread.execute {
            try {
                val eng = engine()
                val file = modelFile()
                if (eng == null) {
                    call.reject(nativeError ?: "Native engine unavailable", "UNSUPPORTED")
                } else if (!file.isFile || file.length() == 0L) {
                    call.reject("No model installed", "NO_MODEL")
                } else if (loadedContext > 0 && loadedRequest == requested) {
                    call.resolve(JSObject().put("contextSize", loadedContext).put("info", eng.nInfo()))
                } else {
                    val n = eng.nLoad(file.absolutePath.toByteArray(Charsets.UTF_8), requested, threads)
                    if (n <= 0) {
                        loadedContext = 0
                        loadedRequest = 0
                        call.reject(eng.nLastError().ifEmpty { "Failed to load the model" }, "LOAD_FAILED")
                    } else {
                        loadedContext = n
                        loadedRequest = requested
                        call.resolve(JSObject().put("contextSize", n).put("info", eng.nInfo()))
                    }
                }
            } catch (t: Throwable) {
                call.reject("Failed to load the model: ${t.message}", "LOAD_FAILED")
            }
        }
    }

    @PluginMethod
    fun unloadModel(call: PluginCall) {
        engineThread.execute {
            unloadInternal()
            call.resolve()
        }
    }

    @PluginMethod
    fun deleteModel(call: PluginCall) {
        if (copying) {
            call.reject("A model copy is already running", "BUSY")
            return
        }
        engineThread.execute {
            unloadInternal()
            modelFile().delete()
            prefs().edit().remove("model_name").apply()
            call.resolve()
        }
    }

    // ---------------------------------------------------------------------------------------
    @PluginMethod
    fun generate(call: PluginCall) {
        val requestId = call.getString("requestId")
        val messages = call.getArray("messages")
        if (requestId.isNullOrEmpty() || messages == null || messages.length() == 0) {
            call.reject("requestId and messages are required", "BAD_REQUEST")
            return
        }
        val roles = ArrayList<ByteArray>()
        val contents = ArrayList<ByteArray>()
        try {
            for (i in 0 until messages.length()) {
                val m = messages.getJSONObject(i)
                roles.add(m.getString("role").toByteArray(Charsets.UTF_8))
                contents.add(m.getString("content").toByteArray(Charsets.UTF_8))
            }
        } catch (e: Exception) {
            call.reject("Invalid messages: ${e.message}", "BAD_REQUEST")
            return
        }
        val maxTokens = call.getInt("maxTokens") ?: 256
        val temperature = call.getFloat("temperature") ?: 0.5f
        val topP = call.getFloat("topP") ?: 0.9f
        val topK = call.getInt("topK") ?: 40
        val repeatPenalty = call.getFloat("repeatPenalty") ?: 1.05f

        engineThread.execute {
            val eng = engine()
            if (eng == null) {
                call.reject(nativeError ?: "Native engine unavailable", "UNSUPPORTED")
                return@execute
            }
            if (loadedContext <= 0) {
                call.reject("Model is not loaded", "NOT_LOADED")
                return@execute
            }
            // Order matters: clear the flag first, then publish the request id, then honour a
            // cancel() that arrived earlier. A cancel() arriving later sees currentRequest and
            // sets the flag itself, so no cancellation is lost.
            eng.nClearCancel()
            val alreadyCancelled = synchronized(lock) {
                currentRequest = requestId
                cancelled.remove(requestId)
            }
            val text = StringBuilder()
            try {
                if (alreadyCancelled) {
                    call.resolve(JSObject().put("text", "").put("finishReason", "cancelled").put("stats", ""))
                    return@execute
                }
                val sink = object : NativeLlama.TokenSink {
                    override fun onToken(utf8: ByteArray) {
                        val piece = String(utf8, Charsets.UTF_8)
                        text.append(piece)
                        emitToken(requestId, piece)
                    }
                }
                val code = eng.nGenerate(
                    roles.toTypedArray(), contents.toTypedArray(),
                    maxTokens, temperature, topP, topK, repeatPenalty, sink
                )
                if (code < 0) {
                    call.reject(eng.nLastError().ifEmpty { "Generation failed" }, "GENERATION_FAILED")
                } else {
                    val reason = when (code) {
                        NativeLlama.RESULT_LENGTH -> "length"
                        NativeLlama.RESULT_CANCELLED -> "cancelled"
                        else -> "stop"
                    }
                    call.resolve(
                        JSObject().put("text", text.toString()).put("finishReason", reason).put("stats", eng.nLastStats())
                    )
                }
            } catch (t: Throwable) {
                call.reject("Generation failed: ${t.message}", "GENERATION_FAILED")
            } finally {
                synchronized(lock) {
                    if (currentRequest == requestId) currentRequest = null
                    cancelled.remove(requestId)
                }
            }
        }
    }

    @PluginMethod
    fun cancel(call: PluginCall) {
        val requestId = call.getString("requestId")
        if (!requestId.isNullOrEmpty()) {
            synchronized(lock) {
                cancelled.add(requestId)
                if (currentRequest == requestId) native?.nCancel()
            }
        }
        call.resolve()
    }

    override fun handleOnDestroy() {
        native?.nCancel()
        engineThread.execute { unloadInternal() }
        super.handleOnDestroy()
    }

    companion object {
        private const val PREFS = "ahmedai_llama"
        private const val MODEL_DIR = "models"
        private const val MODEL_FILE = "model.gguf"
        // 4096 tokens: ~1/2 of the previous upstream default (8192) to leave room on an 8 GB phone
        private const val DEFAULT_CONTEXT_SIZE = 4096
        private const val MIN_FREE_AFTER_COPY = 256L * 1024 * 1024
    }
}
