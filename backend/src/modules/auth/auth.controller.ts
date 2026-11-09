import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { throttleLimit } from 'src/guards/throttler.guard';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { LawyerProfileService } from '../lawyer/lawyer-profile.service';
import { CreateUserDto } from '../user/dto/createUserRequest.dto';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { AuthService, LoginResult } from './auth.service';
import { ForgotPasswordDto } from './dto/forgotPassword.dto';
import { LoginRequestDto } from './dto/loginRequest.dto';
import { ResendVerificationDto } from './dto/resendVerification.dto';
import { ResetPasswordDto } from './dto/resetPassword.dto';

// Brute-force protection on the account endpoints: tighter than the global
// limit, and raised the same way for the e2e suite (see throttleLimit).
const AUTH_THROTTLE = {
  default: { ttl: 60_000, limit: throttleLimit('AUTH_THROTTLE_LIMIT', 5) },
};

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly userService: UserService,
    private readonly lawyerProfileService: LawyerProfileService,
  ) {}

  @Throttle(AUTH_THROTTLE)
  @Post('/register')
  @ApiOperation({
    summary: 'Register a new user account',
    description:
      'Creates a regular USER account. Client-supplied roles are not accepted. Keycloak emails a link to confirm the address; signing in is refused until it is opened.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Registered; the verification email is on its way.',
  })
  async register(
    @Body() createUserDto: CreateUserDto,
  ): Promise<ResponseData<User>> {
    const newUser = await this.userService.registerAsUser(createUserDto);
    await this.userService.sendVerificationEmail(newUser);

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
      'Creates a LAWYER account with an empty draft profile. Once the email is confirmed (Keycloak sends the link) the lawyer can log in to complete the profile and submit it for review; they only appear to users once an admin approves it.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Registered; the verification email is on its way.',
  })
  async registerLawyer(
    @Body() createUserDto: CreateUserDto,
  ): Promise<ResponseData<User>> {
    const newUser =
      await this.lawyerProfileService.registerLawyer(createUserDto);
    await this.userService.sendVerificationEmail(newUser);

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
      'Checks the password with Keycloak and returns its access token (valid one day). An account created before Keycloak is carried over on this call.',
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
      'The email is not confirmed yet (data.reason = "emailNotVerified"), or the account belongs on another sign-in page (data.accountRole, see portal).',
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'Keycloak is unreachable.',
  })
  async login(
    @Body() dto: LoginRequestDto,
  ): Promise<ResponseData<LoginResult>> {
    const result = await this.authService.login(
      dto.email,
      dto.password,
      dto.portal,
    );

    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Throttle(AUTH_THROTTLE)
  @Post('/resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send the email confirmation link again',
    description:
      'Always returns the same message, whether or not the email has an account waiting to be confirmed.',
  })
  async resendVerification(
    @Body() dto: ResendVerificationDto,
  ): Promise<ResponseData<null>> {
    await this.authService.resendVerification(dto.email);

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
}
