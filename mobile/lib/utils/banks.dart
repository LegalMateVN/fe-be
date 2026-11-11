// The banks a user can be paid out to, as frontend/lib/withdrawal.ts:
// `code` is ours (stored on the account, mapped to a Napas BIN by the
// backend), `vietqr` the same bank in the VietQR directory, where the logo
// comes from (the two differ for VietinBank and Agribank).
class Bank {
  const Bank(this.code, this.name, this.shortName, this.vietqr);

  final String code;
  final String name;
  final String shortName;
  final String vietqr;

  // Hotlinked like the web; BankLogo falls back to a monogram offline.
  String get logoUrl => 'https://cdn.vietqr.io/img/$vietqr.png';
}

const banks = [
  Bank('VCB', 'Ngân hàng TMCP Ngoại thương Việt Nam', 'Vietcombank', 'VCB'),
  Bank('TCB', 'Ngân hàng TMCP Kỹ thương Việt Nam', 'Techcombank', 'TCB'),
  Bank('MB', 'Ngân hàng TMCP Quân đội', 'MB Bank', 'MB'),
  Bank('VPB', 'Ngân hàng TMCP Việt Nam Thịnh Vượng', 'VPBank', 'VPB'),
  Bank('ACB', 'Ngân hàng TMCP Á Châu', 'ACB', 'ACB'),
  Bank('BIDV', 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam', 'BIDV', 'BIDV'),
  Bank('CTG', 'Ngân hàng TMCP Công thương Việt Nam', 'VietinBank', 'ICB'),
  Bank(
    'VARB',
    'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam',
    'Agribank',
    'VBA',
  ),
  Bank('TPB', 'Ngân hàng TMCP Tiên Phong', 'TPBank', 'TPB'),
  Bank('STB', 'Ngân hàng TMCP Sài Gòn Thương Tín', 'Sacombank', 'STB'),
  Bank('HDB', 'Ngân hàng TMCP Phát triển TP.HCM', 'HDBank', 'HDB'),
  Bank('SHB', 'Ngân hàng TMCP Sài Gòn - Hà Nội', 'SHB', 'SHB'),
  Bank('VIB', 'Ngân hàng TMCP Quốc tế Việt Nam', 'VIB', 'VIB'),
  Bank('MSB', 'Ngân hàng TMCP Hàng hải Việt Nam', 'MSB', 'MSB'),
  Bank('OCB', 'Ngân hàng TMCP Phương Đông', 'OCB', 'OCB'),
];

Bank? bankByCode(String code) =>
    banks.where((bank) => bank.code == code).firstOrNull;

// "Vietcombank", or the stored full name of a bank no longer listed.
String bankLabel(String bankCode, String bankName) =>
    bankByCode(bankCode)?.shortName ?? bankName;

// "••••5678": statements show only the last digits.
String maskAccountNumber(String number) {
  if (number.length <= 4) return number;
  final dots = number.length - 4 < 4 ? number.length - 4 : 4;
  return '${'•' * dots}${number.substring(number.length - 4)}';
}

// 6 to 32 digits, as the backend checks.
bool isValidAccountNumber(String number) =>
    RegExp(r'^[0-9]{6,32}$').hasMatch(number);
