package com.ahmedai.local.llama

/**
 * JNI bridge to libahmedai_llama.so (src/main/cpp/ahmed_llama.cpp).
 * All calls except [nCancel]/[nClearCancel] must come from ONE thread (the plugin's engine thread).
 * Text crosses the boundary as UTF-8 byte arrays, never as JNI modified-UTF-8 strings.
 */
class NativeLlama {
    /** Receives raw UTF-8 chunks (always complete, valid sequences) while a reply is generated. */
    interface TokenSink {
        fun onToken(utf8: ByteArray)
    }

    external fun nInit(nativeLibDir: ByteArray)

    /** Returns the effective context size (> 0) or -1 on failure (see [nLastError]). */
    external fun nLoad(modelPath: ByteArray, contextSize: Int, threads: Int): Int

    external fun nInfo(): String

    /** 0 = stopped, 1 = length limit, 2 = cancelled, -1 = error (see [nLastError]). */
    external fun nGenerate(
        roles: Array<ByteArray>,
        contents: Array<ByteArray>,
        maxTokens: Int,
        temperature: Float,
        topP: Float,
        topK: Int,
        repeatPenalty: Float,
        sink: TokenSink
    ): Int

    external fun nCancel()
    external fun nClearCancel()
    external fun nResetCache()
    external fun nLastError(): String
    external fun nLastStats(): String
    external fun nUnload()
    external fun nShutdown()

    companion object {
        const val RESULT_STOP = 0
        const val RESULT_LENGTH = 1
        const val RESULT_CANCELLED = 2

        init {
            System.loadLibrary("ahmedai_llama")
        }
    }
}
