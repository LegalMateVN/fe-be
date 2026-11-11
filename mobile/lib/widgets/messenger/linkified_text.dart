import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../utils/links.dart';

// A message's text with every http(s) link tappable (the web's Linkified):
// people paste case files and forms at each other all the time.
class LinkifiedText extends StatefulWidget {
  const LinkifiedText(
    this.text, {
    super.key,
    required this.style,
    required this.linkColor,
  });

  final String text;
  final TextStyle? style;
  final Color linkColor;

  @override
  State<LinkifiedText> createState() => _LinkifiedTextState();
}

class _LinkifiedTextState extends State<LinkifiedText> {
  final _recognizers = <TapGestureRecognizer>[];

  @override
  void dispose() {
    _clear();
    super.dispose();
  }

  void _clear() {
    for (final recognizer in _recognizers) {
      recognizer.dispose();
    }
    _recognizers.clear();
  }

  @override
  Widget build(BuildContext context) {
    _clear();
    final pieces = splitLinks(widget.text);
    return Text.rich(
      TextSpan(
        style: widget.style,
        children: [
          for (final piece in pieces)
            if (piece.isLink)
              TextSpan(
                text: piece.text,
                style: TextStyle(
                  color: widget.linkColor,
                  decoration: TextDecoration.underline,
                  decorationColor: widget.linkColor,
                ),
                recognizer: _tap(piece.text),
              )
            else
              TextSpan(text: piece.text),
        ],
      ),
    );
  }

  TapGestureRecognizer _tap(String link) {
    final recognizer = TapGestureRecognizer()
      ..onTap = () {
        final uri = Uri.tryParse(link);
        if (uri != null) launchUrl(uri, mode: LaunchMode.externalApplication);
      };
    _recognizers.add(recognizer);
    return recognizer;
  }
}
