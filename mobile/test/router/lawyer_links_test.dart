import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/router/lawyer_links.dart';
import 'package:legalmate/router/routes.dart';

// The web paths a lawyer's AI answer links to (backend chat-links.ts), as
// app screens.
void main() {
  test('portal tabs are gone to', () {
    expect(
      lawyerAppRouteFor('/lawyer/earnings'),
      const LawyerAppRoute.tab(Routes.lawyerEarnings),
    );
    expect(
      lawyerAppRouteFor('/lawyer/consultations?tab=requests'),
      const LawyerAppRoute.tab(Routes.lawyerConsultations),
    );
    expect(
      lawyerAppRouteFor('/lawyer'),
      const LawyerAppRoute.tab(Routes.lawyerHome),
    );
  });

  test('other portal pages are pushed', () {
    expect(
      lawyerAppRouteFor('/lawyer/consultations/abc-1'),
      LawyerAppRoute.page(Routes.lawyerConsultation('abc-1')),
    );
    expect(
      lawyerAppRouteFor('/lawyer/wallet'),
      const LawyerAppRoute.page(Routes.wallet),
    );
    expect(
      lawyerAppRouteFor('/lawyer/withdraw'),
      const LawyerAppRoute.page(Routes.withdraw),
    );
    expect(
      lawyerAppRouteFor('/lawyer/services/'),
      const LawyerAppRoute.page(Routes.lawyerServices),
    );
    expect(
      lawyerAppRouteFor('/lawyer/preview'),
      const LawyerAppRoute.page(Routes.lawyerPreview),
    );
    expect(
      lawyerAppRouteFor('/lawyer/messages/room-1'),
      LawyerAppRoute.page(Routes.conversation('room-1')),
    );
  });

  test('anything else has no app screen', () {
    expect(lawyerAppRouteFor('/lawyers/lawyer-a'), isNull);
    expect(lawyerAppRouteFor('/wallet'), isNull);
    expect(lawyerAppRouteFor('/lawyer/unknown'), isNull);
    expect(lawyerAppRouteFor('https://evil.example/lawyer/earnings'), isNull);
  });
}
