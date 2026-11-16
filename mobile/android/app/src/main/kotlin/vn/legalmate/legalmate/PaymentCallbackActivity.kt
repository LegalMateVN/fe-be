package vn.legalmate.legalmate

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import com.linusu.flutter_web_auth_2.FlutterWebAuth2Plugin

/**
 * Catches the app's scheme, legalmate://. Two kinds of link arrive:
 *
 * - legalmate://topup-result/:orderCode while the in-app payment browser
 *   waits for it (PayOS / MoMo send the user back there after paying): the
 *   URL goes to flutter_web_auth_2 (services/payment_browser.dart), in
 *   place of the plugin's CallbackActivity. That activity hands the URL to
 *   Dart and then relies on its AuthenticationManagementActivity to close
 *   the browser, which works with Chrome's Auth Tab, but with a plain
 *   Custom Tab (Chrome < 141 with preferEphemeral, or another browser)
 *   Android 15+ starts it in the browser's task, so the tab stays on
 *   screen over the app.
 * - any other legalmate:// link (a top-up result opened outside that
 *   browser, a reset or confirmation link): passed on to MainActivity as
 *   it came, where app_links hands it to the router
 *   (state/deep_link_state.dart).
 *
 * Either way MainActivity is then brought to the front of its own task,
 * which puts the app back on top of the browser.
 */
class PaymentCallbackActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val url = intent?.data
        val payment =
            if (url != null && url.host == TOPUP_RESULT_HOST) {
                url.scheme?.let { FlutterWebAuth2Plugin.callbacks.remove(it) }
            } else {
                null
            }

        val main = Intent(this, MainActivity::class.java).addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_CLEAR_TOP or
                Intent.FLAG_ACTIVITY_SINGLE_TOP,
        )
        if (payment != null) {
            payment.success(url.toString())
        } else if (url != null) {
            main.setAction(Intent.ACTION_VIEW).setData(url)
        }
        startActivity(main)
        finish()
    }

    private companion object {
        const val TOPUP_RESULT_HOST = "topup-result"
    }
}
