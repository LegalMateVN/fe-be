import { HttpStatus, UnauthorizedException } from '@nestjs/common';
import { ResponseData } from 'src/global/globalClass';
import { t } from 'src/i18n/messages';
import { SessionEndReason } from '../user-session/entities/user-session.entity';

// The 401 for a token or refresh token whose session row has ended. A
// session replaced by a newer sign-in says so (data.reason =
// "signedInElsewhere"), so the web app and the mobile app can tell the
// person why they were signed out; any other end reads like an expiry.
export function sessionEndedError(
  reason: SessionEndReason,
): UnauthorizedException {
  if (reason === SessionEndReason.REPLACED) {
    return new UnauthorizedException(
      new ResponseData(
        { reason: 'signedInElsewhere' },
        HttpStatus.UNAUTHORIZED,
        'auth.signedInElsewhere',
      ),
    );
  }
  return new UnauthorizedException(t('auth.sessionExpired'));
}
