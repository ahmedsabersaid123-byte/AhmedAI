package com.ahmedai.local.voice

import android.Manifest
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import java.util.Locale

/**
 * Offline-first Android speech bridge.
 * Speech recognition uses Android's on-device recognizer only (API 31+); it never falls
 * back to a network recognizer. TTS selects an installed Arabic voice that does not require
 * a network connection.
 */
@CapacitorPlugin(
    name = "AhmedVoice",
    permissions = [Permission(alias = "microphone", strings = [Manifest.permission.RECORD_AUDIO])]
)
class AhmedVoicePlugin : Plugin(), RecognitionListener, TextToSpeech.OnInitListener {
    private var recognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    @Volatile private var ttsReady = false
    @Volatile private var offlineArabicVoice: Voice? = null
    private var activeStartCall: PluginCall? = null

    override fun load() {
        super.load()
        tts = TextToSpeech(context, this)
    }

    @PluginMethod
    fun getStatus(call: PluginCall) {
        val result = JSObject()
        val recognitionAvailable = Build.VERSION.SDK_INT >= 31 &&
            SpeechRecognizer.isOnDeviceRecognitionAvailable(context)
        result.put("offlineRecognitionAvailable", recognitionAvailable)
        result.put("offlineArabicTtsAvailable", ttsReady && offlineArabicVoice != null)
        result.put("ready", ttsReady)
        call.resolve(result)
    }

    @PluginMethod
    fun startListening(call: PluginCall) {
        if (Build.VERSION.SDK_INT < 31 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(context)) {
            call.reject("لا يوجد محرك تعرّف صوتي محلي متاح على الجهاز. لن نستخدم التعرف عبر الإنترنت.", "OFFLINE_STT_UNAVAILABLE")
            return
        }
        if (getPermissionState("microphone") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphonePermissionResult")
            return
        }
        beginListening(call)
    }

    @com.getcapacitor.annotation.PermissionCallback
    private fun microphonePermissionResult(call: PluginCall) {
        if (getPermissionState("microphone") != com.getcapacitor.PermissionState.GRANTED) {
            call.reject("يجب السماح باستخدام الميكروفون لتسجيل صوتك.", "MIC_PERMISSION_DENIED")
            return
        }
        beginListening(call)
    }

    private fun beginListening(call: PluginCall) {
        try {
            recognizer?.destroy()
            recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(context).also {
                it.setRecognitionListener(this)
            }
            activeStartCall = call
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar-EG")
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ar-EG")
                putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, false)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            }
            recognizer?.startListening(intent)
            call.resolve(JSObject().put("started", true).put("offline", true))
        } catch (t: Throwable) {
            activeStartCall = null
            call.reject("تعذر بدء التسجيل المحلي: ${t.message}", "STT_START_FAILED")
        }
    }

    @PluginMethod
    fun stopListening(call: PluginCall) {
        recognizer?.stopListening()
        call.resolve()
    }

    override fun onReadyForSpeech(params: Bundle?) {
        notifyListeners("speechStatus", JSObject().put("state", "listening"))
    }

    override fun onBeginningOfSpeech() {}
    override fun onRmsChanged(rmsdB: Float) {}
    override fun onBufferReceived(buffer: ByteArray?) {}

    override fun onEndOfSpeech() {
        notifyListeners("speechStatus", JSObject().put("state", "processing"))
    }

    override fun onError(error: Int) {
        val message = when (error) {
            SpeechRecognizer.ERROR_NO_MATCH -> "لم أستطع تمييز الكلام. جرّب التحدث بوضوح."
            SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "لم أسمع كلامًا. اضغط الميكروفون وجرّب مرة أخرى."
            SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "إذن الميكروفون غير متاح."
            SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "محرك الصوت مشغول. حاول بعد لحظة."
            else -> "حدث خطأ أثناء التعرف على الكلام (رمز $error). تأكد من تثبيت حزمة التعرف الصوتي العربية دون إنترنت."
        }
        notifyListeners("speechError", JSObject().put("message", message).put("code", error))
        notifyListeners("speechStatus", JSObject().put("state", "idle"))
        recognizer?.cancel()
    }

    override fun onResults(results: Bundle?) {
        val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
        notifyListeners("speechResult", JSObject().put("text", text).put("isFinal", true))
        notifyListeners("speechStatus", JSObject().put("state", "idle"))
    }

    override fun onPartialResults(partialResults: Bundle?) {
        val text = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
        if (text.isNotBlank()) notifyListeners("speechResult", JSObject().put("text", text).put("isFinal", false))
    }

    override fun onEvent(eventType: Int, params: Bundle?) {}

    @PluginMethod
    fun speak(call: PluginCall) {
        val text = call.getString("text")?.trim().orEmpty()
        if (text.isEmpty()) {
            call.reject("لا يوجد نص لقراءته.", "EMPTY_TEXT")
            return
        }
        val engine = tts
        val voice = offlineArabicVoice
        if (!ttsReady || engine == null) {
            call.reject("محرك تحويل النص إلى صوت لم يجهز بعد.", "TTS_NOT_READY")
            return
        }
        if (voice == null) {
            call.reject("لا يوجد صوت عربي مثبت يعمل دون إنترنت. ثبّت صوتًا عربيًا محليًا من إعدادات تحويل النص إلى كلام في الهاتف.", "OFFLINE_ARABIC_TTS_UNAVAILABLE")
            return
        }
        engine.voice = voice
        val result = engine.speak(text, TextToSpeech.QUEUE_FLUSH, Bundle(), "ahmedai-${System.currentTimeMillis()}")
        if (result == TextToSpeech.ERROR) call.reject("فشل تشغيل الصوت.", "TTS_FAILED")
        else call.resolve(JSObject().put("started", true).put("offline", true))
    }

    @PluginMethod
    fun stopSpeaking(call: PluginCall) {
        tts?.stop()
        call.resolve()
    }

    override fun onInit(status: Int) {
        if (status != TextToSpeech.SUCCESS) {
            ttsReady = false
            return
        }
        val engine = tts ?: return
        val voices = engine.voices ?: emptySet()
        offlineArabicVoice = voices
            .filter { it.locale.language == "ar" && !it.isNetworkConnectionRequired }
            .sortedBy { if (it.locale.country.equals("EG", true)) 0 else 1 }
            .firstOrNull()
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {
                notifyListeners("ttsStatus", JSObject().put("state", "speaking"))
            }
            override fun onDone(utteranceId: String?) {
                notifyListeners("ttsStatus", JSObject().put("state", "idle"))
            }
            @Deprecated("Deprecated in Android")
            override fun onError(utteranceId: String?) {
                notifyListeners("ttsStatus", JSObject().put("state", "idle"))
            }
        })
        ttsReady = true
    }

    override fun handleOnDestroy() {
        recognizer?.destroy()
        recognizer = null
        tts?.stop()
        tts?.shutdown()
        tts = null
        super.handleOnDestroy()
    }
}
