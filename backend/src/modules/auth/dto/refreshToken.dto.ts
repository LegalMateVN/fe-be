import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

// The web app sends nothing here: its refresh token travels in the HttpOnly
// cookie (auth-cookie.ts). The mobile app and scripts send the one they got
// from POST /auth/login.
export class RefreshTokenDto {
  @ApiPropertyOptional({
    description:
      'The refresh_token from POST /auth/login or /auth/refresh. Leave out in a browser, which sends the cookie instead',
  })
  @IsOptional()
  @IsString()
  refresh_token?: string;
}
