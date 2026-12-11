import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/account.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/state/composer_state.dart';
import 'package:legalmate/utils/format.dart';
import 'package:legalmate/utils/notification_text.dart';

void main() {
  test('stripDiacritics ignores Vietnamese accents', () {
    expect(stripDiacritics('luật đất đai thừa kế'), 'luat dat dai thua ke');
    expect(stripDiacritics('hợp đồng'), 'hop dong');
  });

  test('word count and the 2000-word cut keep the spacing', () {
    expect(wordCount('  một   hai\nba '), 3);
    expect(wordCount(''), 0);
    expect(truncateToWords('a b\nc d', 3), 'a b\nc');
    expect(truncateToWords('a b', 3), 'a b');
  });

  AppNotification notification(String type, Map<String, dynamic> data) =>
      AppNotification(
        id: 1,
        type: type,
        data: data,
        createdAt: DateTime(2026, 11, 10),
      );

  test('notification texts fill in the data like the web bell', () {
    expect(
      notificationText(
        notification('consultation_rejected', {
          'name': 'Lê Hoàng Nam',
          'serviceName': 'Tư vấn ly hôn',
          'startAt': '2026-11-10T12:30:00.000Z',
          'amount': 300000,
        }),
        languageCode: 'en',
        role: UserRole.user,
      ),
      allOf(contains('Lê Hoàng Nam declined'), contains('₫300,000')),
    );
    // A review edit that keeps the stars reads as a comment edit.
    expect(
      notificationText(
        notification('review_updated', {
          'name': 'A',
          'serviceName': 'S',
          'rating': 5,
          'previousRating': 5,
        }),
        languageCode: 'en',
        role: UserRole.lawyer,
      ),
      'A edited their comment on "S".',
    );
    // A no-show reads differently for each side.
    final noShow = notification('consultation_cancelled', {
      'name': 'B',
      'serviceName': 'S',
      'noShow': true,
      'amount': 100000,
    });
    expect(
      notificationText(noShow, languageCode: 'vi', role: UserRole.lawyer),
      contains('vì bạn không vào phòng'),
    );
    expect(
      notificationText(noShow, languageCode: 'vi', role: UserRole.user),
      contains('luật sư B không vào phòng'),
    );
    // A fee programme with a limit says how many consultations it covers.
    final joined = {
      'name': 'Tháng đất đai',
      'percent': 5,
      'standardPercent': 10,
      'endsAt': '2026-12-12T07:00:00.000Z',
      'maxConsultations': null,
    };
    expect(
      notificationText(
        notification('fee_promotion_joined', joined),
        languageCode: 'vi',
        role: UserRole.lawyer,
      ),
      allOf(contains('chỉ 5%.'), isNot(contains('tối đa'))),
    );
    expect(
      notificationText(
        notification('fee_promotion_joined', {
          ...joined,
          'maxConsultations': 3,
        }),
        languageCode: 'vi',
        role: UserRole.lawyer,
      ),
      contains('chỉ 5% cho tối đa 3 phiên.'),
    );
    expect(
      notificationText(
        notification('something_new', {}),
        languageCode: 'en',
        role: UserRole.user,
      ),
      'You have a new notification',
    );
  });
}
