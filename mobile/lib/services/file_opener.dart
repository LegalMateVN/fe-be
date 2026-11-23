import 'dart:io';
import 'dart:ui' show Rect;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

// A file downloaded through the API, handed to the phone: shown with the
// system viewer (Quick Look on iOS, the app picker on Android) or the
// share sheet (Save to Files, AirDrop, mail, Drive...). The app used to
// open BACKEND_PUBLIC_URL links in Safari instead, which a phone cannot
// reach while the backend runs on localhost, and the Office viewer, which
// needs the backend on a public domain.
class FileOpener {
  const FileOpener();

  Future<File> _save(List<int> bytes, String fileName) async {
    final dir = Directory('${(await getTemporaryDirectory()).path}/files');
    await dir.create(recursive: true);
    // The name is what Quick Look and the share sheet show and save as.
    final file = File('${dir.path}/${_safeName(fileName)}');
    await file.writeAsBytes(bytes, flush: true);
    return file;
  }

  // Shows the file; throws [FileOpenException] when the phone has no way
  // to (an Android phone with no app for the type).
  Future<void> open(List<int> bytes, String fileName) async {
    final file = await _save(bytes, fileName);
    final result = await OpenFilex.open(file.path);
    if (result.type != ResultType.done) {
      throw FileOpenException(result.message);
    }
  }

  // `origin` anchors the sheet on an iPad (where it is a popover).
  Future<void> share(List<int> bytes, String fileName, {Rect? origin}) async {
    final file = await _save(bytes, fileName);
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile(file.path)],
        // The heading of the sheet on iOS (blank without it), the
        // chooser's title on Android.
        title: fileName.replaceFirst(RegExp(r'\.[^.]*$'), ''),
        sharePositionOrigin: origin,
      ),
    );
  }
}

class FileOpenException implements Exception {
  const FileOpenException(this.message);

  final String message;

  @override
  String toString() => 'FileOpenException($message)';
}

// No path separators or characters a file system refuses; never empty.
String _safeName(String fileName) {
  final cleaned = fileName.replaceAll(RegExp(r'[/\\?%*:|"<>]'), ' ').trim();
  return cleaned.isEmpty ? 'legalmate-file' : cleaned;
}

final fileOpenerProvider = Provider<FileOpener>((ref) => const FileOpener());
