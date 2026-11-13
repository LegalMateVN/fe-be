import Flutter
import UIKit
import UserNotifications

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    // Push (step 9): the app's own notifications (flutter_local_notifications)
    // show while it is in front, and their taps reach Flutter.
    UNUserNotificationCenter.current().delegate = self
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  // A notification arriving while the app is in front. FlutterAppDelegate
  // hands it to every plugin in turn and the first answer wins; that is
  // firebase_messaging, which answers "show nothing" (its foreground options,
  // left off on purpose) for every notification, the app's own ones
  // included. So only an FCM push goes through the plugins (Dart gets it as
  // onMessage and decides on a banner); a notification without
  // gcm.message_id is one the app posted itself and is shown.
  override func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    willPresent notification: UNNotification,
    withCompletionHandler completionHandler:
      @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    if notification.request.content.userInfo["gcm.message_id"] == nil {
      completionHandler([.banner, .list, .sound])
      return
    }
    super.userNotificationCenter(
      center, willPresent: notification, withCompletionHandler: completionHandler)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
  }
}
