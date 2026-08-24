import {
  Body,
  Controller,
  HttpStatus,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { LocalAuthGuard } from 'src/guards/local-auth.guard';
import { CreateUserDto } from '../user/dto/createUserRequest.dto';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
import { ForgotPasswordDto } from './dto/forgotPassword.dto';
import { LoginRequestDto } from './dto/loginRequest.dto';
import { ResetPasswordDto } from './dto/resetPassword.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly userService: UserService,
  ) {}

  @Post('/register')
  @ApiOperation({
    summary: 'Register a new user account',
    description:
      'Creates a regular USER account. Client-supplied roles are not accepted.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Registered successfully.',
  })
  async register(
    @Body() createUserDto: CreateUserDto,
  ): Promise<ResponseData<User>> {
    const newUser = await this.userService.registerAsUser(createUserDto);

    return new ResponseData<User>(
      newUser,
      HttpStatus.CREATED,
      HttpMessage.CREATED,
    );
  }

  @Post('/login')
  @ApiOperation({
    summary: 'Login',
    description: 'Validates credentials and returns a JWT access token.',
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
  @UseGuards(LocalAuthGuard)
  async login(@Request() req): Promise<ResponseData<any>> {
    const tokenData = await this.authService.login(req.user);

    return new ResponseData<any>(tokenData, HttpStatus.OK, HttpMessage.OK);
  }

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
      'Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu',
    );
  }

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
      'Đặt lại mật khẩu thành công',
    );
  }
}
