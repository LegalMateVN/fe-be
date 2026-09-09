import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { CreateThinkingLevelDto } from './dto/create-thinking-level.dto';
import { UpdateThinkingLevelDto } from './dto/update-thinking-level.dto';
import { ThinkingLevel } from './entities/thinking-level.entity';
import { ThinkingLevelService } from './thinking-level.service';

// Quản lý mức độ suy nghĩ là nghiệp vụ Admin. Trang admin đã bỏ khả năng
// tạo mới ở UI (số mức cố định, chỉ sửa/ẩn) — endpoint POST vẫn giữ ở tầng
// API cho dev tự gọi trực tiếp khi cần (script/Postman), không lộ ra UI.
// Xem ThinkingLevelController (thinking-levels) cho endpoint public đọc mức
// đang bật dùng ở composer.
@ApiTags('Thinking Level Admin')
@Controller('admin/thinking-levels')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class ThinkingLevelAdminController {
  constructor(private readonly thinkingLevelService: ThinkingLevelService) {}

  @Get()
  @ApiOperation({ summary: 'List all thinking levels, including disabled' })
  async findAll(): Promise<ResponseData<ThinkingLevel[]>> {
    const levels = await this.thinkingLevelService.findAllForAdmin();
    return new ResponseData<ThinkingLevel[]>(
      levels,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post()
  @ApiOperation({
    summary:
      'Create a new thinking level (API-only — the admin UI no longer exposes this)',
  })
  async create(
    @Body() dto: CreateThinkingLevelDto,
  ): Promise<ResponseData<ThinkingLevel>> {
    const level = await this.thinkingLevelService.create(dto);
    return new ResponseData<ThinkingLevel>(
      level,
      HttpStatus.CREATED,
      HttpMessage.CREATED,
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a thinking level' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateThinkingLevelDto,
  ): Promise<ResponseData<ThinkingLevel>> {
    const level = await this.thinkingLevelService.update(id, dto);
    return new ResponseData<ThinkingLevel>(level, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Disable a thinking level (soft-delete, keeps message history intact)',
  })
  async softDelete(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<ThinkingLevel>> {
    const level = await this.thinkingLevelService.softDelete(id);
    return new ResponseData<ThinkingLevel>(level, HttpStatus.OK, HttpMessage.OK);
  }
}
