import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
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
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { CreateUserDto } from './dto/createUserRequest.dto';
import { UpdateUserDto } from './dto/UpdateUserRequest.dto';
import { User } from './entities/user.entity';
import { UserService } from './user.service';

@ApiTags('Users')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a regular user account',
    description:
      'Admin-only endpoint. The server always stores new users with role USER.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'User created successfully.',
    type: ResponseData,
  })
  async create(
    @Body() createUserDto: CreateUserDto,
  ): Promise<ResponseData<User>> {
    const newUser = await this.userService.create(createUserDto);

    return new ResponseData<User>(
      newUser,
      HttpStatus.CREATED,
      HttpMessage.CREATED,
    );
  }

  @Get()
  @ApiOperation({
    summary: 'Get all users',
    description: 'Admin-only endpoint for the user management dashboard.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Users loaded successfully.',
  })
  async findAll(): Promise<ResponseData<User[]>> {
    const users = await this.userService.findAll();

    return new ResponseData<User[]>(users, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get user details by ID',
  })
  @ApiParam({
    name: 'id',
    description: 'User ID',
    example: 1,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User found.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found.',
  })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<User>> {
    const user = await this.userService.findOne(id);

    if (!user) {
      throw new NotFoundException(
        new ResponseData<User>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<User>(user, HttpStatus.OK, HttpMessage.OK);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update safe user profile fields',
    description:
      'Admin-only endpoint. Role, email, and password are intentionally not accepted here.',
  })
  @ApiParam({
    name: 'id',
    description: 'User ID',
    example: 1,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User updated successfully.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found.',
  })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
  ): Promise<ResponseData<User>> {
    const updatedUser = await this.userService.update(id, updateUserDto);

    if (!updatedUser) {
      throw new NotFoundException(
        new ResponseData<User>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<User>(updatedUser, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a user',
  })
  @ApiParam({
    name: 'id',
    description: 'User ID',
    example: 1,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User deleted successfully.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found.',
  })
  async remove(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<{ deletedId: number }>> {
    const isDeleted = await this.userService.remove(id);

    if (!isDeleted) {
      throw new NotFoundException(
        new ResponseData<{ deletedId: number }>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<{ deletedId: number }>(
      { deletedId: id },
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
