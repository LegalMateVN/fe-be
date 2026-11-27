import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length, MaxLength } from 'class-validator';

// The end of a sign-in with Google (keycloak-auth.md, "Đăng nhập bằng
// Google"): what Keycloak handed the redirect URI, and the PKCE verifier the
// page or app that started the sign-in kept for itself.
export class GoogleSignInDto {
  @ApiProperty({ description: 'The code Keycloak sent to the redirect URI' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  code: string;

  @ApiProperty({
    description:
      'The PKCE code_verifier whose S256 challenge started the sign-in',
  })
  @IsString()
  @Length(43, 128)
  codeVerifier: string;

  @ApiProperty({
    description: 'The redirect_uri the sign-in was started with, exactly',
    example: 'http://localhost:3001/auth/google/callback',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  redirectUri: string;
}
