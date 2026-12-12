import { Controller, Get, HttpStatus, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { AuditLogActorResponse, AuditLogResponse } from './audit-log.mapper';
import { AuditLogService } from './audit-log.service';
import { AuditLogQueryDto } from './dto/audit-log.dto';

// The audit log, read-only (accountant-voucher.md § A3). Both staff roles
// see all of it.
@ApiTags('Audit Logs Admin')
@Controller('admin/audit-logs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.ACCOUNTANT)
@ApiBearerAuth()
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @ApiOperation({
    summary: 'Who did what with the money, newest first',
    description:
      "Filter by person, action, target and time. targetType + targetId + order=ASC gives one row's timeline, e.g. a withdrawal's.",
  })
  async findAll(
    @Query() query: AuditLogQueryDto,
  ): Promise<ResponseData<AuditLogResponse[]>> {
    const { items, meta } = await this.auditLogService.findAll(query);
    return new ResponseData<AuditLogResponse[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  @Get('actors')
  @ApiOperation({ summary: 'Everyone who appears in the log, for the filter' })
  async actors(): Promise<ResponseData<AuditLogActorResponse[]>> {
    return new ResponseData<AuditLogActorResponse[]>(
      await this.auditLogService.actors(),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
