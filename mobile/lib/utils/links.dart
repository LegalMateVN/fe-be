// Links in a chat message (the web's Linkified): anything starting with
// http:// or https:// up to the next space.
final _link = RegExp(r'https?://\S+');

// A piece of a message: plain text, or a link to open.
typedef TextPiece = ({String text, bool isLink});

List<TextPiece> splitLinks(String text) {
  final pieces = <TextPiece>[];
  var at = 0;
  for (final match in _link.allMatches(text)) {
    if (match.start > at) {
      pieces.add((text: text.substring(at, match.start), isLink: false));
    }
    pieces.add((text: match.group(0)!, isLink: true));
    at = match.end;
  }
  if (at < text.length) pieces.add((text: text.substring(at), isLink: false));
  return pieces;
}

// Every link in `text`, in order.
List<String> findLinks(String text) => [
  for (final match in _link.allMatches(text)) match.group(0)!,
];
