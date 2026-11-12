# Push on the iOS Simulator

Real pushes from the backend reach an iPhone (or a Simulator) only once an
APNs key is uploaded to Firebase (Project settings → Cloud Messaging →
Apple app configuration), which needs an Apple Developer account. Until
then, the Simulator can be handed a push directly; the app treats it like
one FCM delivered.

1. `flutter run` on a booted iOS Simulator, sign in, allow notifications.
2. Put a real conversation / consultation slug of the signed-in account in
   `message.apns` (the call sample also needs a call ringing on the backend
   to show the in-app ringer).
3. Send the app to the background (⌘⇧H) and run, from this folder:

```bash
xcrun simctl push booted vn.legalmate.legalmate message.apns
```

```bash
xcrun simctl push booted vn.legalmate.legalmate call.apns
```

The banner appears; tapping the message one opens the chat room, the call
one brings the app up on the in-app ringer. With the app in front, the same
command shows the app's own banner instead. `gcm.message_id` must stay in
the file: firebase_messaging ignores notifications without it.
