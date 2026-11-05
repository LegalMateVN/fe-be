import {
  applyDecorators,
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
import { Throttle } from '@nestjs/throttler';
import { throttleLimit } from 'src/guards/throttler.guard';
import { memoryStorage } from 'multer';
import { fixMulterFilenameEncoding } from 'src/common/multer-filename.util';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { User } from '../user/entities/user.entity';
import { UpdateCredentialUpdateDto } from './dto/credential-update.dto';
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
import { LawyerCredentialUpdateService } from './lawyer-credential-update.service';
import { LawyerPresenceService } from './lawyer-presence.service';
import { SetAvailableNowDto } from './dto/lawyer-presence.dto';
import { AvailabilityStatus } from './enums/lawyer.enums';
import {
  LawyerProfileService,
  MyLawyerProfileResponse,
} from './lawyer-profile.service';

// Applied by the global AppThrottlerGuard (app.module.ts). Adding
// ThrottlerGuard to this controller too would count each request twice
// against the same limit. The limit is raised for the e2e suite the same
// way as the others (see throttleLimit).
const UPLOAD_RATE_LIMIT = {
  default: { limit: throttleLimit('UPLOAD_THROTTLE_LIMIT', 10), ttl: 60_000 },
};

// Rate limit, Swagger multipart schema and in-memory file parsing shared
// by both document upload routes.
const DocumentUpload = () =>
  applyDecorators(
    Throttle(UPLOAD_RATE_LIMIT),
    ApiConsumes('multipart/form-data'),
    ApiBody({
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
    }),
    UseInterceptors(
      FileInterceptor('file', {
        storage: memoryStorage(),
        // Hard stop for oversized uploads before they're buffered in memory;
        // LawyerDocumentService repeats the check with a localized message.
        limits: { fileSize: MAX_LAWYER_DOCUMENT_SIZE + 1 },
      }),
    ),
  );

// The logged-in lawyer's own profile. Every mutation returns the full
// updated profile (with missingRequirements and permissions) so the FE can
// re-render from one response.
@ApiTags('Lawyer — My Profile')
@Controller('lawyers/me')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.LAWYER)
@ApiBearerAuth()
export class LawyerMeController {
  constructor(
    private readonly lawyerProfileService: LawyerProfileService,
    private readonly lawyerDocumentService: LawyerDocumentService,
    private readonly credentialUpdateService: LawyerCredentialUpdateService,
    private readonly presenceService: LawyerPresenceService,
  ) {}

  // "Ready for an instant consultation" (phase2-data-model.md §4). Only
  // takes effect while the lawyer is online: their tabs' heartbeat is
  // what keeps them there, and the cron drops them to offline when it
  // stops.
  @Patch('availability')
  @ApiOperation({
    summary: 'Turn being ready for instant consultations on or off',
  })
  async setAvailability(
    @CurrentUser() user: User,
    @Body() dto: SetAvailableNowDto,
  ): Promise<ResponseData<{ availabilityStatus: AvailabilityStatus }>> {
    const availabilityStatus = await this.presenceService.setAvailableNow(
      user.id,
      dto.availableNow,
    );
    return new ResponseData(
      { availabilityStatus },
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Get my lawyer profile and verification status' })
  async getMine(
    @CurrentUser() user: User,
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
    @CurrentUser() user: User,
    @Body() dto: UpdateLawyerProfileDto,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.lawyerProfileService.updateMine(user.id, dto);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('experiences')
  @ApiOperation({
    summary:
      'Add an education or work history entry — only while draft or rejected (afterwards through a credential update request)',
  })
  async addExperience(
    @CurrentUser() user: User,
    @Body() dto: CreateLawyerExperienceDto,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.lawyerProfileService.addExperience(user.id, dto);
    return new ResponseData(profile, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Patch('experiences/:id')
  @ApiOperation({ summary: 'Update an education or work history entry' })
  async updateExperience(
    @CurrentUser() user: User,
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
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.lawyerProfileService.removeExperience(
      user.id,
      id,
    );
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('documents')
  @ApiOperation({
    summary:
      'Upload a credential document (PDF/JPEG/PNG/WEBP, max 10MB) — only while draft or rejected',
  })
  @DocumentUpload()
  async uploadDocument(
    @CurrentUser() user: User,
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
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<null>> {
    await this.lawyerDocumentService.remove(user.id, id);
    return new ResponseData(null, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('documents/:id/view-url')
  @ApiOperation({ summary: 'Get a 5-minute URL to view one of my documents' })
  async getDocumentViewUrl(
    @CurrentUser() user: User,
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
    @CurrentUser() user: User,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.lawyerProfileService.submitForReview(user.id);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  // ---- Credential update request (approved lawyers only) ----

  @Post('credential-update')
  @ApiOperation({
    summary:
      'Start a draft request to change my license number, bar association or documents (approved lawyers)',
  })
  async startCredentialUpdate(
    @CurrentUser() user: User,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.credentialUpdateService.start(user.id);
    return new ResponseData(profile, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Patch('credential-update')
  @ApiOperation({
    summary:
      'Edit the draft: proposed license number / bar association, documents it replaces',
  })
  async updateCredentialUpdate(
    @CurrentUser() user: User,
    @Body() dto: UpdateCredentialUpdateDto,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.credentialUpdateService.updateDraft(
      user.id,
      dto,
    );
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('credential-update/documents')
  @ApiOperation({
    summary: 'Add a new document to the draft (applied only once approved)',
  })
  @DocumentUpload()
  async uploadCredentialUpdateDocument(
    @CurrentUser() user: User,
    @Body() dto: UploadLawyerDocumentDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    if (file) {
      file.originalname = fixMulterFilenameEncoding(file.originalname);
    }
    const profile = await this.credentialUpdateService.uploadDocument(
      user.id,
      dto.type,
      file,
    );
    return new ResponseData(profile, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Delete('credential-update/documents/:id')
  @ApiOperation({ summary: 'Remove a new document from the draft' })
  async removeCredentialUpdateDocument(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.credentialUpdateService.removeDocument(
      user.id,
      id,
    );
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('credential-update/experiences')
  @ApiOperation({
    summary:
      'Propose a new education or work entry (shown once approved). To edit one, also remove the old one via supersedeExperienceIds',
  })
  async addCredentialUpdateExperience(
    @CurrentUser() user: User,
    @Body() dto: CreateLawyerExperienceDto,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.credentialUpdateService.addExperience(
      user.id,
      dto,
    );
    return new ResponseData(profile, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Delete('credential-update/experiences/:id')
  @ApiOperation({ summary: 'Remove a proposed entry from the draft' })
  async removeCredentialUpdateExperience(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.credentialUpdateService.removeExperience(
      user.id,
      id,
    );
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('credential-update/submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Submit the draft for admin review (draft → pending). 400 lists missingRequirements when it would leave the profile incomplete',
  })
  async submitCredentialUpdate(
    @CurrentUser() user: User,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.credentialUpdateService.submit(user.id);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete('credential-update')
  @ApiOperation({
    summary:
      'Cancel my draft or pending request (its new documents are deleted)',
  })
  async cancelCredentialUpdate(
    @CurrentUser() user: User,
  ): Promise<ResponseData<MyLawyerProfileResponse>> {
    const profile = await this.credentialUpdateService.cancel(user.id);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }
}
