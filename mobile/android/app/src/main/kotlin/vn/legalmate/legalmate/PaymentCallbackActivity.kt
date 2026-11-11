package vn.legalmate.legalmate

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import com.linusu.flutter_web_auth_2.FlutterWebAuth2Plugin

/**
 * Catches legalmate://topup-result/:orderCode, where PayOS / MoMo send the
 * user back after paying, in place of flutter_web_auth_2's CallbackActivity.
 *
 * The plugin's activity hands the URL to Dart and then relies on its
 * AuthenticationManagementActivity to close the browser. That works with
 * Chrome's Auth Tab, but with a plain Custom Tab (Chrome < 141 with
 * preferEphemeral, or another browser) Android 15+ starts this activity in
 * the browser's task, so the tab stays on screen over the app. Here the
 * URL is delivered the same way, then MainActivity is brought to the front
 * of its own task, which puts the app back on top of the tab.
 */
class PaymentCallbackActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val url = intent?.data
        val scheme = url?.scheme
        if (scheme != null) {
            FlutterWebAuth2Plugin.callbacks.remove(scheme)?.success(url.toString())
        }

        startActivity(
            Intent(this, MainActivity::class.java).addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP,
            ),
        )
        finish()
    }
}
