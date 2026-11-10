import 'package:flutter/widgets.dart' show StringCharacters;
import 'package:intl/intl.dart';

// "300.000 ₫" / "₫300,000", as formatVnd on the web (Intl, VND, no
// decimals).
String formatVnd(int amount, String languageCode) => NumberFormat.currency(
  locale: languageCode == 'en' ? 'en_US' : 'vi_VN',
  symbol: '₫',
  decimalDigits: 0,
).format(amount);

// 4.91 -> "4.9" / "4,9".
String formatRating(double rating, String languageCode) => NumberFormat(
  '0.0',
  languageCode == 'en' ? 'en_US' : 'vi_VN',
).format(rating);

// "Nguyễn Minh Tuấn" -> "NT", as nameInitials on the web.
String nameInitials(String name) {
  final words = name.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty);
  if (words.isEmpty) return '?';
  final first = words.first.characters.first;
  final last = words.length > 1 ? words.last.characters.first : '';
  return (first + last).toUpperCase();
}

// "05/2008".
String formatMonthYear(String? isoDate) {
  final date = DateTime.tryParse(isoDate ?? '');
  return date == null ? '' : DateFormat('MM/yyyy').format(date);
}

String formatDate(DateTime date) =>
    DateFormat('dd/MM/yyyy').format(date.toLocal());

String formatDateTime(DateTime date) =>
    DateFormat('HH:mm dd/MM/yyyy').format(date.toLocal());

const _accents = {
  'a': 'àáạảãâầấậẩẫăằắặẳẵ',
  'e': 'èéẹẻẽêềếệểễ',
  'i': 'ìíịỉĩ',
  'o': 'òóọỏõôồốộổỗơờớợởỡ',
  'u': 'ùúụủũưừứựửữ',
  'y': 'ỳýỵỷỹ',
  'd': 'đ',
};

// Vietnamese text without accents ("luật" → "luat"), for searches that
// ignore them. Expects lower case.
String stripDiacritics(String text) {
  final buffer = StringBuffer();
  for (final char in text.characters) {
    buffer.write(
      _accents.entries.where((e) => e.value.contains(char)).firstOrNull?.key ??
          char,
    );
  }
  return buffer.toString();
}
