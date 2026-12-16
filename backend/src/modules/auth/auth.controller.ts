import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { throttleLimit } from 'src/guards/throttler.guard';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { t } from 'src/i18n/messages';
import { LawyerProfileService } from '../lawyer/lawyer-profile.service';
import { RegisterUserDto } from './dto/registerUser.dto';
import { isAppRequest, sessionKindOf } from './session-kind';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import {
  clearRefreshCookie,
  isWebAppRequest,
  readRefreshCookie,
  setRefreshCookie,
} from './auth-cookie';
import { AuthService, GoogleSignInConfig, LoginResult } from './auth.service';
import { ForgotPasswordDto } from './dto/forgotPassword.dto';
import { GoogleSignInDto } from './dto/googleSignIn.dto';
import { LoginRequestDto } from './dto/loginRequest.dto';
import { RefreshTokenDto } from './dto/refreshToken.dto';
import { ResendVerificationDto } from './dto/resendVerification.dto';
import { ResetPasswordDto } from './dto/resetPassword.dto';

// Brute-force protection on the account endpoints: tighter than the global
// limit, and raised the same way for the e2e suite (see throttleLimit).
const AUTH_THROTTLE = {
  default: { ttl: 60_000, limit: throttleLimit('AUTH_THROTTLE_LIMIT', 5) },
};

// The web app's copy of a session: refresh_token left out, it is in the
// HttpOnly cookie instead.
type WebLoginResult = Omit<LoginResult, 'refresh_token'>;

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly configService: ConfigService,
    private readonly authService: AuthService,
    private readonly userService: UserService,
    private readonly lawyerProfileService: LawyerProfileService,
  ) {}

  @Throttle(AUTH_THROTTLE)
  @Post('/register')
  @ApiOperation({
    summary: 'Register a new user account',
    description:
      'Creates a regular USER account. Client-supplied roles are not accepted. Keycloak emails a link to confirm the address; signing in is refused until it is opened. From the mobile app (header X-Client: app) the confirmation page the link opens offers to open the app instead of going on to the web sign-in page.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Registered; the verification email is on its way.',
  })
  async register(
    @Body() createUserDto: RegisterUserDto,
    @Req() request: Request,
  ): Promise<ResponseData<User>> {
    const newUser = await this.userService.registerAsUser(createUserDto);
    await this.userService.sendVerificationEmail(
      newUser,
      isAppRequest(request),
    );

    return new ResponseData<User>(
      newUser,
      HttpStatus.CREATED,
      'auth.registerCheckEmail',
    );
  }

  @Throttle(AUTH_THROTTLE)
  @Post('/register-lawyer')
  @ApiOperation({
    summary: 'Register a new lawyer account',
    description:
      'Creates a LAWYER account with an empty draft profile. Once the email is confirmed (Keycloak sends the link) the lawyer can log in to complete the profile and submit it for review; they only appear to users once an admin approves it. From the mobile app (header X-Client: app) the confirmation page the link opens offers to open the app instead of going on to the web sign-in page.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Registered; the verification email is on its way.',
  })
  async registerLawyer(
    @Body() createUserDto: RegisterUserDto,
    @Req() request: Request,
  ): Promise<ResponseData<User>> {
    const newUser =
      await this.lawyerProfileService.registerLawyer(createUserDto);
    await this.userService.sendVerificationEmail(
      newUser,
      isAppRequest(request),
    );

    return new ResponseData<User>(
      newUser,
      HttpStatus.CREATED,
      'auth.registerCheckEmail',
    );
  }

  @Throttle(AUTH_THROTTLE)
  @Post('/login')
  @ApiOperation({
    summary: 'Login',
    description:
      'Checks the password with Keycloak and returns its access token (15 minutes) and refresh token. A request from the web app (Origin in CORS_ORIGINS) gets the refresh token as an HttpOnly cookie instead of in the body. Each sign-in is its own session: signing out one device leaves the others signed in. The web app (by its Origin) and the mobile app (header X-Client: app) keep one session each: a new sign-in there ends the earlier session of the account of the same kind, whose next request or refresh gets 401 with data.reason = "signedInElsewhere". An account created before Keycloak is carried over on this call.',
  })
  @ApiBody({ type: LoginRequestDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Logged in successfully.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid email or password.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'The email is not confirmed yet (data.reason = "emailNotVerified"). An account on another sign-in page (see portal) gets the same 401 as a wrong password.',
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'Keycloak is unreachable.',
  })
  async login(
    @Body() dto: LoginRequestDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ResponseData<LoginResult | WebLoginResult>> {
    const result = await this.authService.login(
      dto.email,
      dto.password,
      dto.portal,
      sessionKindOf(request, this.configService),
    );

    return new ResponseData(
      this.handOut(result, request, response),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Get('/google')
  @ApiOperation({
    summary: 'How to start a sign-in with Google',
    description:
      'enabled is false until Google is set up in Keycloak (npm run keycloak:google); the sign-in pages then hide the button. To sign in, open authorizationEndpoint with client_id, response_type=code, scope=openid, redirect_uri, state and a PKCE code_challenge (S256), then send the code back to POST /auth/google.',
  })
  async googleConfig(): Promise<ResponseData<GoogleSignInConfig>> {
    return new ResponseData(
      await this.authService.googleSignInConfig(),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Throttle(AUTH_THROTTLE)
  @Post('/google')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Finish a sign-in with Google',
    description:
      "Client accounts only. Signs in like POST /auth/login (same response, cookie for the web app). A Google account with no LegalMateVN account gets a client account at once (name and email from Google, no password, terms recorded as accepted: the button says so); an email that already had an account was linked on Keycloak's page only after its password.",
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'The code was not accepted (used, expired, other redirect_uri or verifier).',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'The email has an account that is not in Keycloak yet (sign in with the password once), or one waiting to be purged.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description:
      'The account is a lawyer or admin: Google is unlinked again, and the answer is the same as a wrong password.',
  })
  async googleSignIn(
    @Body() dto: GoogleSignInDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ResponseData<LoginResult | WebLoginResult>> {
    const result = await this.authService.googleSignIn(
      dto.code,
      dto.redirectUri,
      dto.codeVerifier,
      sessionKindOf(request, this.configService),
    );
    return new ResponseData(
      this.handOut(result, request, response),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  // Not under the account-endpoint limit: every open tab and device
  // refreshes on its own, and there is no password here to guess.
  @Post('/refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get a new access token',
    description:
      'Takes the refresh token from the body, or — for the web app — from the HttpOnly cookie, and returns a new access token with the account, in the same shape as login. The account is checked again: a locked or deleted one is refused and its session ended.',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'New tokens.' })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description:
      'The session has ended (expired, signed out, password changed; data.reason = "signedInElsewhere" when another sign-in of the same kind replaced it) or the account was locked or deleted.',
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'Keycloak is unreachable.',
  })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ResponseData<LoginResult | WebLoginResult>> {
    const refreshToken = this.refreshTokenOf(dto, request);
    if (!refreshToken) {
      throw new UnauthorizedException(t('auth.sessionExpired'));
    }
    try {
      const result = await this.authService.refresh(refreshToken);
      return new ResponseData(
        this.handOut(result, request, response),
        HttpStatus.OK,
        HttpMessage.OK,
      );
    } catch (error) {
      // A cookie that no longer opens a session is of no use to keep.
      if (
        error instanceof UnauthorizedException &&
        isWebAppRequest(request, this.configService)
      ) {
        clearRefreshCookie(response, this.configService);
      }
      throw error;
    }
  }

  @Post('/logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sign this device out',
    description:
      'Ends the Keycloak session of the refresh token (body, or the cookie for the web app), so it can no longer be refreshed; other devices stay signed in. The access token already handed out stops working too for a web app or mobile app session; one opened otherwise keeps working until it expires (at most 15 minutes). Succeeds even when the session had already ended.',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Signed out.' })
  async logout(
    @Body() dto: RefreshTokenDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ResponseData<null>> {
    const refreshToken = this.refreshTokenOf(dto, request);
    if (refreshToken) await this.authService.logout(refreshToken);
    if (isWebAppRequest(request, this.configService)) {
      clearRefreshCookie(response, this.configService);
    }

    return new ResponseData<null>(null, HttpStatus.OK, 'auth.loggedOut');
  }

  @Throttle(AUTH_THROTTLE)
  @Post('/resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send the email confirmation link again',
    description:
      'Always returns the same message, whether or not the email has an account waiting to be confirmed. From the mobile app (header X-Client: app) the confirmation page the link opens offers to open the app instead of going on to the web sign-in page.',
  })
  async resendVerification(
    @Body() dto: ResendVerificationDto,
    @Req() request: Request,
  ): Promise<ResponseData<null>> {
    await this.authService.resendVerification(dto.email, isAppRequest(request));

    return new ResponseData<null>(
      null,
      HttpStatus.OK,
      'auth.verificationEmailSent',
    );
  }

  @Throttle(AUTH_THROTTLE)
  @Post('/forgot-password')
  @ApiOperation({
    summary: 'Request a password reset email',
    description:
      'Always returns a generic success message, regardless of whether the email exists, to avoid account enumeration.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Request accepted.',
  })
  async forgotPassword(
    @Body() forgotPasswordDto: ForgotPasswordDto,
  ): Promise<ResponseData<null>> {
    await this.authService.forgotPassword(forgotPasswordDto.email);

    return new ResponseData<null>(
      null,
      HttpStatus.OK,
      'auth.forgotPasswordSuccess',
    );
  }

  @Throttle(AUTH_THROTTLE)
  @Post('/reset-password')
  @ApiOperation({
    summary: 'Reset password using a token from the forgot-password email',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Password reset successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Token is invalid or expired.',
  })
  async resetPassword(
    @Body() resetPasswordDto: ResetPasswordDto,
  ): Promise<ResponseData<null>> {
    await this.authService.resetPassword(
      resetPasswordDto.token,
      resetPasswordDto.newPassword,
    );

    return new ResponseData<null>(
      null,
      HttpStatus.OK,
      'auth.resetPasswordSuccess',
    );
  }

  // The web app's token is the cookie, only ever honoured from the web
  // app's own origins (the CSRF check, see isWebAppRequest).
  private refreshTokenOf(
    dto: RefreshTokenDto,
    request: Request,
  ): string | undefined {
    if (dto.refresh_token) return dto.refresh_token;
    return isWebAppRequest(request, this.configService)
      ? readRefreshCookie(request)
      : undefined;
  }

  private handOut(
    result: LoginResult,
    request: Request,
    response: Response,
  ): LoginResult | WebLoginResult {
    if (!isWebAppRequest(request, this.configService)) return result;
    const { refresh_token, ...rest } = result;
    setRefreshCookie(
      response,
      this.configService,
      refresh_token,
      result.refresh_expires_in,
    );
    return rest;
  }
}
