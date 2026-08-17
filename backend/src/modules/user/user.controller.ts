import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { CreateUserDto } from './dto/createUserRequest.dto';
import { UpdateUserDto } from './dto/UpdateUserRequest.dto';
import { User } from './entities/user.entity';
import { UserService } from './user.service';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { Roles } from 'src/decorators/roles.decorator';

@ApiTags('Quản lý người dùng (Users)')
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiOperation({
    summary: 'Tạo mới một người dùng (tự đăng ký)',
    description:
      'Endpoint công khai, dùng cho self-signup. Mật khẩu được băm bằng Bcrypt; role luôn bị ép về USER bất kể client gửi gì — muốn gán quyền admin phải dùng PATCH /users/:id (Admin only).',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Tạo tài khoản người dùng thành công.',
    type: ResponseData,
  })
  async create(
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

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy danh sách tất cả người dùng (Admin)',
    description:
      'Truy vấn toàn bộ danh sách người dùng đang có trong hệ thống. Chỉ Admin mới được phép (dùng cho trang Admin Dashboard).',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lấy dữ liệu thành công.',
  })
  async findAll(): Promise<ResponseData<User>> {
    try {
      const users = await this.userService.findAll();
      return new ResponseData<User>(users, HttpStatus.OK, HttpMessage.OK);
    } catch (error) {
      console.log(error);
      return new ResponseData<User>(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy thông tin chi tiết một người dùng theo ID',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã số định danh (ID) của người dùng trong hệ thống',
    example: 1,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tìm thấy thông tin người dùng.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy người dùng tương ứng với ID đã truyền.',
  })
  async findOne(@Param('id') id: string): Promise<ResponseData<User>> {
    try {
      const user = await this.userService.findOne(+id);

      if (!user) {
        return new ResponseData<User>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        );
      }

      return new ResponseData<User>(user, HttpStatus.OK, HttpMessage.OK);
    } catch (error) {
      console.error(`Lỗi lấy user ID ${id}:`, error);
      return new ResponseData<User>(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cập nhật thông tin người dùng (Admin)',
    description:
      'Cập nhật một hoặc nhiều trường thông tin của người dùng. Chỉ Admin mới được phép.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID của người dùng cần cập nhật thông tin',
    example: 1,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Cập nhật thông tin thành công.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy tài khoản người dùng để cập nhật.',
  })
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
  ): Promise<ResponseData<User>> {
    try {
      const updatedUser = await this.userService.update(+id, updateUserDto);

      if (!updatedUser) {
        return new ResponseData<User>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        );
      }

      return new ResponseData<User>(updatedUser, HttpStatus.OK, HttpMessage.OK);
    } catch (error) {
      console.error(`Lỗi cập nhật user ID ${id}:`, error);
      return new ResponseData<User>(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa người dùng khỏi hệ thống (Admin)',
  })
  @ApiParam({
    name: 'id',
    description: 'ID của người dùng cần xóa',
    example: 1,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Xóa người dùng thành công, trả về ID đã bị xóa.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description:
      'Không tìm thấy người dùng tương ứng với ID để thực hiện thao tác xóa.',
  })
  async remove(
    @Param('id') id: string,
  ): Promise<ResponseData<{ deletedId: number }>> {
    try {
      const isDeleted = await this.userService.remove(+id);

      if (!isDeleted) {
        return new ResponseData<{ deletedId: number }>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        );
      }

      return new ResponseData<{ deletedId: number }>(
        { deletedId: +id },
        HttpStatus.OK,
        HttpMessage.OK,
      );
    } catch (error) {
      console.error(`Lỗi xóa user ID ${id}:`, error);
      return new ResponseData<{ deletedId: number }>(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
