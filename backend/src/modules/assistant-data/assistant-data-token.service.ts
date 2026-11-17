import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from 'src/global/globalEnum';

// The audience every data token carries: the backend's other self-signed
// tokens (file links, see MinioService.signFileAccessToken) share the
// secret but not this, so neither kind opens the other's routes.
const AUDIENCE = 'assistant-data';

// Long enough for the few tool rounds of one answer, short enough that a
// leaked token is soon useless.
export const DATA_TOKEN_SECONDS = 5 * 60;

// Roles the AI assistant reads data for (staff-ai-assistant.md §4).
export type DataRole = Role.LAWYER | Role.ADMIN;

export interface DataTokenClaims {
  sub: number;
  role: DataRole;
}

export function isDataRole(role: Role): role is DataRole {
  return role === Role.LAWYER || role === Role.ADMIN;
}

// Signs and checks the token the backend hands the AI service with each
// question, instead of the user's own login token: that one could call any
// route (a withdrawal…), this one only /assistant-data/* for one account.
@Injectable()
export class AssistantDataTokenService {
  constructor(private readonly jwtService: JwtService) {}

  sign(userId: number, role: DataRole): string {
    return this.jwtService.sign(
      { role },
      {
        subject: String(userId),
        audience: AUDIENCE,
        expiresIn: DATA_TOKEN_SECONDS,
      },
    );
  }

  // Throws (bad signature, wrong audience, expired) — the guard maps it to
  // a 401.
  verify(token: string): DataTokenClaims {
    const payload = this.jwtService.verify<{ sub: string; role: Role }>(token, {
      audience: AUDIENCE,
    });
    const sub = Number(payload.sub);
    if (!Number.isInteger(sub) || !isDataRole(payload.role)) {
      throw new Error('Malformed data token');
    }
    return { sub, role: payload.role };
  }
}
