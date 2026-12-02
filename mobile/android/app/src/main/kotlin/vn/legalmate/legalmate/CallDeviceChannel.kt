package vn.legalmate.legalmate

import android.app.Activity
import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.PowerManager
import android.view.WindowManager
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

// What the call screen needs from the phone beyond Agora
// (lib/services/call_device.dart): the screen kept on, turned off at the
// ear, whether a headset is connected, and the app over the lock screen
// while a call rings or goes on. Android has no system list of
// audio outputs like iOS, so showAudioOutputs answers false and the app
// moves between the loudspeaker and the headset itself.
class CallDeviceChannel(
    private val activity: Activity,
    messenger: BinaryMessenger,
) : MethodChannel.MethodCallHandler {
    private val channel = MethodChannel(messenger, "legalmate/call_device")
    private var earLock: PowerManager.WakeLock? = null

    init {
        channel.setMethodCallHandler(this)
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "keepScreenOn" -> {
                val flag = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                if (call.arguments == true) {
                    activity.window.addFlags(flag)
                } else {
                    activity.window.clearFlags(flag)
                }
                result.success(null)
            }
            "earMode" -> {
                setEarMode(call.arguments == true)
                result.success(null)
            }
            "showOverLockScreen" -> {
                showOverLockScreen(activity, call.arguments == true)
                result.success(null)
            }
            "showAudioOutputs" -> result.success(false)
            "hasExternalOutput" -> result.success(hasExternalOutput())
            else -> result.notImplemented()
        }
    }

    // The proximity sensor turns the screen off while the phone is at the ear.
    private fun setEarMode(on: Boolean) {
        if (!on) {
            release()
            return
        }
        if (earLock?.isHeld == true) return
        val power = activity.getSystemService(Context.POWER_SERVICE) as PowerManager
        val level = PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK
        if (!power.isWakeLockLevelSupported(level)) return
        // A ceiling in case the screen never releases it; a call ends sooner.
        earLock = power.newWakeLock(level, "legalmate:call-ear").also {
            it.acquire(EAR_LOCK_LIMIT_MS)
        }
    }

    private fun hasExternalOutput(): Boolean {
        val audio = activity.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        return audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any {
            it.type in EXTERNAL_OUTPUTS
        }
    }

    fun release() {
        earLock?.let { if (it.isHeld) it.release() }
        earLock = null
    }

    companion object {
        private const val EAR_LOCK_LIMIT_MS = 4 * 60 * 60 * 1000L

        // On a locked phone, the app shows over the lock screen and turns
        // the screen on, the way a phone call does; off again, the lock
        // screen covers the app as usual. Never left on outside a call: it
        // would open the whole app on a locked phone.
        fun showOverLockScreen(activity: Activity, on: Boolean) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                activity.setShowWhenLocked(on)
                activity.setTurnScreenOn(on)
            } else {
                @Suppress("DEPRECATION")
                val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                if (on) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
            }
        }

        private val EXTERNAL_OUTPUTS = setOf(
            AudioDeviceInfo.TYPE_WIRED_HEADSET,
            AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
            AudioDeviceInfo.TYPE_BLUETOOTH_SCO,
            AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
            AudioDeviceInfo.TYPE_USB_HEADSET,
            AudioDeviceInfo.TYPE_BLE_HEADSET,
        )
    }
}
