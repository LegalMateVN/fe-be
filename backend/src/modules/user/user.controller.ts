import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { Roles } from 'src/decorators/roles.decorator';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import type { AuthenticatedUser } from 'src/passports/jwt.strategy';
import { RolesGuard } from 'src/guards/roles.guard';
import { ChangePasswordDto } from './dto/changePassword.dto';
import { CreateUserDto } from './dto/createUserRequest.dto';
import { DeleteAccountDto } from './dto/deleteAccount.dto';
import { ForceDeleteAccountDto } from './dto/forceDeleteAccount.dto';
import { QueryUserDto } from './dto/queryUser.dto';
import { UpdateProfileDto } from './dto/updateProfile.dto';
import { UpdateUserDto } from './dto/UpdateUserRequest.dto';
import { User } from './entities/user.entity';
import type { IssuedDeletionCode } from './account-deletion-code.service';
import { ForcedDeletion, SignInMethods, UserService } from './user.service';

@ApiTags('Users')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Create a regular user account',
    description:
      'Admin-only endpoint. The server always stores new users with role USER. Like a sign-up, the account must confirm its email (Keycloak sends the link) before it can sign in.',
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
    await this.userService.sendVerificationEmail(newUser);

    return new ResponseData<User>(
      newUser,
      HttpStatus.CREATED,
      HttpMessage.CREATED,
    );
  }

  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Get users (paginated)',
    description: 'Admin-only endpoint for the user management dashboard.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Search by name, email, or phone (accent-insensitive)',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    type: String,
    description: 'Filter by status: active or locked',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Users loaded successfully.',
  })
  async findAll(@Query() query: QueryUserDto): Promise<ResponseData<User[]>> {
    const { items, meta } = await this.userService.findAll(query);

    return new ResponseData<User[]>(items, HttpStatus.OK, HttpMessage.OK, meta);
  }

  @Get('me')
  @ApiOperation({
    summary: 'Get current user profile',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Current user profile loaded successfully.',
  })
  async getMe(@CurrentUser() currentUser: User): Promise<ResponseData<User>> {
    const user = await this.userService.findOne(currentUser.id);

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

  // Declared before GET :id, which would otherwise catch it. Lets the FE
  // state the grace period in its delete dialogs instead of hard-coding it.
  @Get('deletion-policy')
  @ApiOperation({
    summary: 'Get the account deletion grace period',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Days a deleted account stays restorable.',
  })
  getDeletionPolicy(): ResponseData<{ graceDays: number }> {
    return new ResponseData<{ graceDays: number }>(
      { graceDays: this.userService.getDeletionGraceDays() },
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Get(':id')
  @Roles(Role.ADMIN)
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

  @Patch('me')
  @ApiOperation({
    summary: 'Update current user profile',
    description: 'Updates safe profile fields for the authenticated user.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Profile updated successfully.',
  })
  async updateMe(
    @CurrentUser() currentUser: User,
    @Body() updateProfileDto: UpdateProfileDto,
  ): Promise<ResponseData<User>> {
    const updatedUser = await this.userService.updateProfile(
      currentUser.id,
      updateProfileDto,
    );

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

  @Patch('me/password')
  @ApiOperation({
    summary: 'Change current user password',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Password changed successfully.',
  })
  async changePassword(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() changePasswordDto: ChangePasswordDto,
  ): Promise<ResponseData<null>> {
    const result = await this.userService.changePassword(
      currentUser.id,
      changePasswordDto,
      currentUser.sessionId,
    );

    if (result.type === 'NOT_FOUND') {
      throw new NotFoundException(
        new ResponseData<null>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    if (result.type === 'INVALID_CURRENT_PASSWORD') {
      throw new BadRequestException(
        new ResponseData<null>(
          null,
          HttpStatus.BAD_REQUEST,
          'user.currentPasswordInvalid',
        ),
      );
    }

    return new ResponseData<null>(
      null,
      HttpStatus.OK,
      'user.changePasswordSuccess',
    );
  }

  @Patch('me/avatar')
  @ApiOperation({
    summary: 'Upload current user avatar',
    description:
      'Replaces the current avatar, if any. Accepts JPEG/PNG/WEBP up to 3MB.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Avatar uploaded successfully.',
  })
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async uploadAvatar(
    @CurrentUser() currentUser: User,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<ResponseData<User>> {
    const updatedUser = await this.userService.uploadAvatar(
      currentUser.id,
      file,
    );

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

  @Delete('me/avatar')
  @ApiOperation({
    summary: 'Remove current user avatar',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Avatar removed successfully.',
  })
  async removeAvatar(
    @CurrentUser() currentUser: User,
  ): Promise<ResponseData<User>> {
    const updatedUser = await this.userService.removeAvatar(currentUser.id);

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

  @Get('me/sign-in-methods')
  @ApiOperation({
    summary: 'How the current account signs in',
    description:
      'password: whether it has a password (an account made through Google has none until one is set with forgot-password); google: whether Google is linked.',
  })
  async getSignInMethods(
    @CurrentUser() currentUser: User,
  ): Promise<ResponseData<SignInMethods>> {
    const methods = await this.userService.getSignInMethods(currentUser.id);
    return new ResponseData(methods, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete('me/sign-in-methods/google')
  @ApiOperation({
    summary: 'Unlink Google from the current account',
    description:
      'Only when the account has a password to sign in with instead. Signing in with Google again later offers to link it again.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'The account has no password.',
  })
  async unlinkGoogle(
    @CurrentUser() currentUser: User,
  ): Promise<ResponseData<SignInMethods>> {
    const methods = await this.userService.unlinkGoogle(currentUser.id);
    return new ResponseData(methods, HttpStatus.OK, 'user.googleUnlinked');
  }

  @Post('me/deletion-code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mail a code to confirm deleting an account without a password',
    description:
      'For an account made through Google: DELETE /users/me then takes the 6-digit code (10 minutes, 5 tries) instead of a password. At most one code a minute. Refused for an account that has a password, or that cannot be deleted yet.',
  })
  async requestDeletionCode(
    @CurrentUser() currentUser: User,
  ): Promise<ResponseData<IssuedDeletionCode>> {
    const issued = await this.userService.requestDeletionCode(currentUser.id);
    return new ResponseData(issued, HttpStatus.OK, 'user.deletionCodeSent');
  }

  // Declared before DELETE :id, which would otherwise catch "me".
  @Delete('me')
  @ApiOperation({
    summary: 'Delete the current account',
    description:
      'Soft delete: the account is blocked at once and permanently deleted after the grace period (ACCOUNT_DELETION_GRACE_DAYS, 14 by default). Only an admin can restore it in the meantime.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Account deleted.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Incorrect password, or — for an account without one — a wrong or expired code.',
  })
  async deleteMe(
    @CurrentUser() currentUser: User,
    @Body() deleteAccountDto: DeleteAccountDto,
  ): Promise<ResponseData<null>> {
    await this.userService.deleteOwnAccount(currentUser.id, deleteAccountDto);

    return new ResponseData<null>(
      null,
      HttpStatus.OK,
      'user.deleteAccountSuccess',
    );
  }

  @Post(':id/restore')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Restore a soft-deleted user',
  })
  @ApiParam({
    name: 'id',
    description: 'User ID',
    example: 1,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User restored.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description:
      'No deleted user with this id (never deleted, or already purged).',
  })
  async restore(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<User>> {
    const restoredUser = await this.userService.restore(id);

    if (!restoredUser) {
      throw new NotFoundException(
        new ResponseData<User>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<User>(
      restoredUser,
      HttpStatus.OK,
      'user.restoreSuccess',
    );
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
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

  @Post(':id/force-delete')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Delete a user that still holds money or has open consultations',
    description:
      'Cancels and refunds every unfinished consultation of the account, then writes what is left in the wallet out of the system (the admin transfers it by hand) and soft-deletes the account, all in one transaction. Refused while a consultation is under dispute. See phase2-data-model.md §7.',
  })
  async forceRemove(
    @CurrentUser() currentUser: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ForceDeleteAccountDto,
  ): Promise<ResponseData<ForcedDeletion>> {
    const result = await this.userService.forceDelete(
      id,
      currentUser.id,
      dto.note,
    );
    if (!result) {
      throw new NotFoundException(
        new ResponseData<ForcedDeletion>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }
    return new ResponseData<ForcedDeletion>(
      result,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Delete a user',
    description:
      'Soft delete — see DELETE /users/me. Admin accounts cannot be deleted.',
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
    @CurrentUser() currentUser: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<{ deletedId: number }>> {
    const isDeleted = await this.userService.softDelete(id, currentUser.id);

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
