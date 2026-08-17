import {
  Body,
  Controller,
  HttpStatus,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBody } from '@nestjs/swagger';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { CreateUserDto } from '../user/dto/createUserRequest.dto';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
import { LoginRequestDto } from './dto/loginRequest.dto';
import { LocalAuthGuard } from 'src/guards/local-auth.guard';

@ApiTags('Xác thực (Auth)')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly userService: UserService,
  ) {}

  @Post('/register')
  @ApiOperation({
    summary: 'Đăng ký tài khoản mới',
    description:
      'Tạo một tài khoản người dùng mới với role USER (bất kể client gửi gì). Mật khẩu sẽ được tự động băm (hash) trước khi lưu.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Đăng ký thành công.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Lỗi hệ thống khi tạo tài khoản.',
  })
  async register(
    @Body() createUserDto: CreateUserDto,
  ): Promise<ResponseData<User>> {
    try {
      const newUser = await this.userService.registerAsUser(createUserDto);
      return new ResponseData<User>(
        newUser,
        HttpStatus.CREATED,
        HttpMessage.CREATED,
      );
    } catch (error) {
      console.error('Lỗi khi tạo user:', error);
      return new ResponseData<User>(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('/login')
  @ApiOperation({
    summary: 'Đăng nhập hệ thống',
    description: 'Kiểm tra thông tin đăng nhập và trả về JWT access token.',
  })
  @ApiBody({ type: LoginRequestDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Đăng nhập thành công.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Sai email hoặc mật khẩu.',
  })
  @UseGuards(LocalAuthGuard)
  async login(@Request() req): Promise<ResponseData<any>> {
    const tokenData = await this.authService.login(req.user);

    return new ResponseData<any>(tokenData, HttpStatus.OK, HttpMessage.OK);
  }
}
