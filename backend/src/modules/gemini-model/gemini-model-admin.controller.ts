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
import { CreateGeminiModelDto } from './dto/create-gemini-model.dto';
import { UpdateGeminiModelDto } from './dto/update-gemini-model.dto';
import { GeminiModel } from './entities/gemini-model.entity';
import { GeminiModelService } from './gemini-model.service';

// Manages the list of Gemini models shown in the dropdown on the AI
// Management page (see GeminiProviderSetting.aiStudioModel/vertexAiModel)
// — API-only by design: NO add/edit/remove UI in the admin page, devs call
// this directly (Postman/Swagger) whenever Google ships a new model. The
// AI Management page FE only calls GET to populate the dropdown.
@ApiTags('Gemini Model Admin')
@Controller('admin/gemini-models')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class GeminiModelAdminController {
  constructor(private readonly geminiModelService: GeminiModelService) {}

  @Get()
  @ApiOperation({ summary: 'List all Gemini models available for selection' })
  async findAll(): Promise<ResponseData<GeminiModel[]>> {
    const models = await this.geminiModelService.findAll();
    return new ResponseData<GeminiModel[]>(
      models,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Post()
  @ApiOperation({ summary: 'Add a new selectable Gemini model' })
  async create(
    @Body() dto: CreateGeminiModelDto,
  ): Promise<ResponseData<GeminiModel>> {
    const model = await this.geminiModelService.create(dto);
    return new ResponseData<GeminiModel>(
      model,
      HttpStatus.CREATED,
      HttpMessage.CREATED,
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a Gemini model' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateGeminiModelDto,
  ): Promise<ResponseData<GeminiModel>> {
    const model = await this.geminiModelService.update(id, dto);
    return new ResponseData<GeminiModel>(model, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete(':id')
  @ApiOperation({
    summary:
      'Soft-disable a model (hidden from new selections, kept for any GeminiProviderSetting FK still pointing at it)',
  })
  async softDelete(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<GeminiModel>> {
    const model = await this.geminiModelService.softDelete(id);
    return new ResponseData<GeminiModel>(model, HttpStatus.OK, HttpMessage.OK);
  }
}
