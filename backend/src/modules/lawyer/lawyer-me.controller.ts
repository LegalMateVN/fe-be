import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { fixMulterFilenameEncoding } from 'src/common/multer-filename.util';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { UploadLawyerDocumentDto } from './dto/lawyer-document.dto';
import {
  CreateLawyerExperienceDto,
  UpdateLawyerExperienceDto,
} from './dto/lawyer-experience.dto';
import { UpdateLawyerProfileDto } from './dto/lawyer-profile.dto';
import {
  LawyerDocumentResponse,
  LawyerDocumentService,
  MAX_LAWYER_DOCUMENT_SIZE,
} from './lawyer-document.service';
import {
  LawyerProfileService,
  MyLawyerProfileResponse,
} from './lawyer-profile.service';

const UPLOAD_RATE_LIMIT = { default: { limit: 10, ttl: 60_000 } };

// The logged-in lawyer's own profile. Every mutation returns the full
// updated profile (with missingRequirements and permissions) so the FE can
// re-render from one response.
@ApiTags('Lawyer — My Profile')
@Controller('lawyers/me')
@UseGuards(JwtAuthGuard, RolesGuard, ThrottlerGuard)
@Roles(Role.LAWYER)
@ApiBearerAuth()
export class LawyerMeController {
  constructor(
    private readonly lawyerProfileService: LawyerProfileService,
    private readonly lawyerDocumentService: LawyerDocumentService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get my lawyer profile and verification status' })
  async getMine(
    @CurrentUser() user: any,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.lawyerProfileService.getMine(user.id);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Patch()
  @ApiOperation({
    summary:
      'Update my profile (locked while pending; license number and bar association locked once approved)',
  })
  async updateMine(
    @CurrentUser() user: any,
    @Body() dto: UpdateLawyerProfileDto,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.lawyerProfileService.updateMine(user.id, dto);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('experiences')
  @ApiOperation({ summary: 'Add an education or work history entry' })
  async addExperience(
    @CurrentUser() user: any,
    @Body() dto: CreateLawyerExperienceDto,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.lawyerProfileService.addExperience(user.id, dto);
    return new ResponseData(profile, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Patch('experiences/:id')
  @ApiOperation({ summary: 'Update an education or work history entry' })
  async updateExperience(
    @CurrentUser() user: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLawyerExperienceDto,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.lawyerProfileService.updateExperience(
      user.id,
      id,
      dto,
    );
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete('experiences/:id')
  @ApiOperation({ summary: 'Delete an education or work history entry' })
  async removeExperience(
    @CurrentUser() user: any,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.lawyerProfileService.removeExperience(
      user.id,
      id,
    );
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('documents')
  @Throttle(UPLOAD_RATE_LIMIT)
  @ApiOperation({
    summary:
      'Upload a credential document (PDF/JPEG/PNG/WEBP, max 10MB) — only while draft or rejected',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'type'],
      properties: {
        file: { type: 'string', format: 'binary' },
        type: {
          type: 'string',
          enum: ['license', 'bar_card', 'id_card', 'other'],
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      // Hard stop for oversized uploads before they're buffered in memory;
      // LawyerDocumentService repeats the check with a localized message.
      limits: { fileSize: MAX_LAWYER_DOCUMENT_SIZE + 1 },
    }),
  )
  async uploadDocument(
    @CurrentUser() user: any,
    @Body() dto: UploadLawyerDocumentDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<ResponseData<LawyerDocumentResponse>> {
    if (file) {
      file.originalname = fixMulterFilenameEncoding(file.originalname);
    }
    const document = await this.lawyerDocumentService.upload(
      user.id,
      dto.type,
      file,
    );
    return new ResponseData(document, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Delete('documents/:id')
  @ApiOperation({ summary: 'Delete a document — only while draft or rejected' })
  async removeDocument(
    @CurrentUser() user: any,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<null>> {
    await this.lawyerDocumentService.remove(user.id, id);
    return new ResponseData(null, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('documents/:id/view-url')
  @ApiOperation({ summary: 'Get a 5-minute URL to view one of my documents' })
  async getDocumentViewUrl(
    @CurrentUser() user: any,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<{ url: string }>> {
    const url = await this.lawyerDocumentService.getViewUrlForLawyer(
      user.id,
      id,
    );
    return new ResponseData({ url }, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Submit my profile for review (draft/rejected → pending). 400 lists missingRequirements when incomplete',
  })
  async submitForReview(
    @CurrentUser() user: any,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.lawyerProfileService.submitForReview(user.id);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }
}
