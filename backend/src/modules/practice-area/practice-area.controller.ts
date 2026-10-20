import {
  Body,
  Controller,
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
import {
  CreatePracticeAreaDto,
  UpdatePracticeAreaDto,
} from './dto/practice-area.dto';
import { PracticeArea } from './entities/practice-area.entity';
import { PracticeAreaService } from './practice-area.service';

// Public — the lawyer registration form and (step 3) the lawyer search
// filters both need the list before anyone is logged in.
@ApiTags('Practice Areas')
@Controller('practice-areas')
export class PracticeAreaController {
  constructor(private readonly practiceAreaService: PracticeAreaService) {}

  @Get()
  @ApiOperation({ summary: 'List active practice areas' })
  async findActive(): Promise<ResponseData<PracticeArea>> {
    const areas = await this.practiceAreaService.findActive();
    return new ResponseData(areas, HttpStatus.OK, HttpMessage.OK);
  }
}

@ApiTags('Practice Areas Admin')
@Controller('admin/practice-areas')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class PracticeAreaAdminController {
  constructor(private readonly practiceAreaService: PracticeAreaService) {}

  @Get()
  @ApiOperation({ summary: 'List all practice areas, including hidden ones' })
  async findAll(): Promise<ResponseData<PracticeArea>> {
    const areas = await this.practiceAreaService.findAll();
    return new ResponseData(areas, HttpStatus.OK, HttpMessage.OK);
  }

  @Post()
  @ApiOperation({ summary: 'Create a practice area' })
  async create(
    @Body() dto: CreatePracticeAreaDto,
  ): Promise<ResponseData<PracticeArea>> {
    const area = await this.practiceAreaService.create(dto);
    return new ResponseData(area, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a practice area (set isActive=false to hide it)',
  })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePracticeAreaDto,
  ): Promise<ResponseData<PracticeArea>> {
    const area = await this.practiceAreaService.update(id, dto);
    return new ResponseData(area, HttpStatus.OK, HttpMessage.OK);
  }
}
