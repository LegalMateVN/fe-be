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

// Managing thinking levels is an Admin concern. The admin page has
// removed the ability to create new ones in the UI (a fixed set of
// levels, only edit/hide) — the POST endpoint is still kept at the API
// layer for a dev to call directly when needed (script/Postman), not
// exposed in the UI. See ThinkingLevelController (thinking-levels) for
// the public endpoint that reads the active levels used in the composer.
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
    return new ResponseData<ThinkingLevel>(
      level,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Delete(':id')
  @ApiOperation({
    summary:
      'Disable a thinking level (soft-delete, keeps message history intact)',
  })
  async softDelete(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<ThinkingLevel>> {
    const level = await this.thinkingLevelService.softDelete(id);
    return new ResponseData<ThinkingLevel>(
      level,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
