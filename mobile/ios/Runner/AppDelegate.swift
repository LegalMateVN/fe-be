import AVFoundation
import AVKit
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
    if let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "CallDevicePlugin") {
      CallDevicePlugin.register(with: registrar)
    }
  }
}

// What the call screen needs from the phone beyond Agora
// (lib/services/call_device.dart): the screen kept on, turned off at the
// ear, and the system's list of audio outputs. Here rather than in a file of
// its own so the Xcode project needs no new entry.
final class CallDevicePlugin: NSObject, FlutterPlugin {
  // The system's output picker, kept invisible in the window; the audio
  // button presses its button. AVRoutePickerView has no API to open it.
  private var routePicker: AVRoutePickerView?

  static func register(with registrar: FlutterPluginRegistrar) {
    let channel = FlutterMethodChannel(
      name: "legalmate/call_device", binaryMessenger: registrar.messenger())
    registrar.addMethodCallDelegate(CallDevicePlugin(), channel: channel)
  }

  func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    switch call.method {
    case "keepScreenOn":
      UIApplication.shared.isIdleTimerDisabled = call.arguments as? Bool ?? false
      result(nil)
    case "earMode":
      UIDevice.current.isProximityMonitoringEnabled = call.arguments as? Bool ?? false
      result(nil)
    case "showAudioOutputs":
      result(showAudioOutputs())
    case "hasExternalOutput":
      let builtIn: [AVAudioSession.Port] = [.builtInReceiver, .builtInSpeaker]
      let outputs = AVAudioSession.sharedInstance().currentRoute.outputs
      result(outputs.contains { !builtIn.contains($0.portType) })
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  private func showAudioOutputs() -> Bool {
    let window = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap { $0.windows }
      .first { $0.isKeyWindow }
    guard let window else { return false }
    let picker = routePicker ?? AVRoutePickerView()
    routePicker = picker
    if picker.superview !== window {
      // Nearly transparent rather than hidden: a hidden picker does not open.
      picker.alpha = 0.02
      window.addSubview(picker)
    }
    picker.frame = CGRect(x: window.bounds.midX - 1, y: window.bounds.maxY - 2, width: 2, height: 2)
    guard let button = picker.subviews.compactMap({ $0 as? UIButton }).first else {
      return false
    }
    button.sendActions(for: .touchUpInside)
    return true
  }
}
