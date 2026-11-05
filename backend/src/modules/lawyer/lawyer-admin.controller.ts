import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { User } from '../user/entities/user.entity';
import { QueryLawyerAdminDto, RejectLawyerDto } from './dto/lawyer-admin.dto';
import {
  LawyerAdminDetail,
  LawyerAdminListItem,
  LawyerAdminService,
} from './lawyer-admin.service';
import { LawyerCredentialUpdateService } from './lawyer-credential-update.service';
import { LawyerDocumentService } from './lawyer-document.service';

@ApiTags('Lawyers Admin')
@Controller('admin/lawyers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class LawyerAdminController {
  constructor(
    private readonly lawyerAdminService: LawyerAdminService,
    private readonly lawyerDocumentService: LawyerDocumentService,
    private readonly credentialUpdateService: LawyerCredentialUpdateService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'List lawyer profiles; filter by verification status (pending is sorted oldest submission first)',
  })
  async findAll(
    @Query() query: QueryLawyerAdminDto,
  ): Promise<ResponseData<LawyerAdminListItem>> {
    const { items, meta } = await this.lawyerAdminService.findAll(query);
    return new ResponseData(items, HttpStatus.OK, HttpMessage.OK, meta);
  }

  @Get('pending-count')
  @ApiOperation({ summary: 'Count profiles waiting for review' })
  async countPending(): Promise<ResponseData<{ count: number }>> {
    const count = await this.lawyerAdminService.countPending();
    return new ResponseData({ count }, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Lawyer profile detail with documents and review history',
  })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<LawyerAdminDetail>> {
    const profile = await this.lawyerAdminService.findOne(id);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':id/documents/:documentId/view-url')
  @ApiOperation({ summary: "Get a 5-minute URL to view a lawyer's document" })
  async getDocumentViewUrl(
    @Param('id', ParseIntPipe) id: number,
    @Param('documentId', ParseIntPipe) documentId: number,
  ): Promise<ResponseData<{ url: string }>> {
    const url = await this.lawyerDocumentService.getViewUrlForAdmin(
      id,
      documentId,
    );
    return new ResponseData({ url }, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a pending profile' })
  async approve(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<LawyerAdminDetail>> {
    const profile = await this.lawyerAdminService.approve(id, user.id);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a pending profile with a reason' })
  async reject(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectLawyerDto,
  ): Promise<ResponseData<LawyerAdminDetail>> {
    const profile = await this.lawyerAdminService.reject(
      id,
      user.id,
      dto.reason,
    );
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':id/credential-update/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Approve a pending credential update: apply it; replaced documents are kept as superseded',
  })
  async approveCredentialUpdate(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<LawyerAdminDetail>> {
    await this.credentialUpdateService.approve(id, user.id);
    const profile = await this.lawyerAdminService.findOne(id);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':id/credential-update/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Reject a pending credential update with a reason; the profile stays as it was',
  })
  async rejectCredentialUpdate(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectLawyerDto,
  ): Promise<ResponseData<LawyerAdminDetail>> {
    await this.credentialUpdateService.reject(id, user.id, dto.reason);
    const profile = await this.lawyerAdminService.findOne(id);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }
}
