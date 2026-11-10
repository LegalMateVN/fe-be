import 'dart:io';

import 'package:integration_test/integration_test_driver_extended.dart';

// `flutter drive` entry point: runs integration_test/ on the device and
// saves the screenshots the tests take to build/screenshots/.
Future<void> main() => integrationDriver(
  onScreenshot: (name, bytes, [args]) async {
    final file = File('build/screenshots/$name.png');
    await file.create(recursive: true);
    await file.writeAsBytes(bytes);
    return true;
  },
);
