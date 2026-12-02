package vn.legalmate.legalmate

import android.content.Intent
import android.os.Bundle
import io.agora.agora_rtc_ng.AgoraPIPFlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import org.json.JSONObject

// Agora's activity: a call goes on in the system's picture-in-picture
// window when the app is left (lib/services/call_media.dart).
class MainActivity : AgoraPIPFlutterActivity() {
    private var callDevice: CallDeviceChannel? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        // Before the window exists: a locked phone shows the app at once
        // and turns its screen on.
        if (isIncomingCall(intent)) CallDeviceChannel.showOverLockScreen(this, true)
        super.onCreate(savedInstanceState)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (isIncomingCall(intent)) CallDeviceChannel.showOverLockScreen(this, true)
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        callDevice = CallDeviceChannel(this, flutterEngine.dartExecutor.binaryMessenger)
    }

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        callDevice?.release()
        callDevice = null
        super.cleanUpFlutterEngine(flutterEngine)
    }

    // Opened by the incoming call notification (flutter_local_notifications
    // puts what it carries in the "payload" extra): its full-screen intent
    // when the phone is locked or asleep, or a tap on it. Only then may the
    // app come over the lock screen; the call's screens take it back when
    // the call is over (lib/widgets/call/lock_screen_call.dart).
    private fun isIncomingCall(intent: Intent?): Boolean {
        val payload = intent?.getStringExtra("payload") ?: return false
        return try {
            val data = JSONObject(payload)
            data.optString("kind") == "call" && data.optString("event") == "ringing"
        } catch (_: Exception) {
            false
        }
    }
}
