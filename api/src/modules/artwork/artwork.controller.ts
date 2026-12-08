import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  Res,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtService } from '@nestjs/jwt';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import {
  ArtworkService,
  RegisterArtworkDto,
  ApproveProofDto,
  RequestRevisionDto,
} from './artwork.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards/auth.guard';
import { Roles, CurrentUser, Public } from '../../common/decorators/auth.decorator';
import { UserRole, JwtPayload } from '../../common/types/roles';
import { Request, Response } from 'express';
import { createTempDiskMulterOptions } from '../storage/multer-temp.config';
import { S3StorageFolder } from '../storage/s3-storage.service';

const artworkTempMulterOptions = createTempDiskMulterOptions('artwork', 100 * 1024 * 1024);
const referenceTempMulterOptions = createTempDiskMulterOptions('reference', 50 * 1024 * 1024);

@ApiTags('artwork')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('artwork')
export class ArtworkController {
  constructor(
    private readonly artworkService: ArtworkService,
    @Optional() private readonly jwtService?: JwtService,
  ) {}

  private extractOptionalUserId(req?: Request): string | undefined {
    const authHeader = req?.headers?.authorization;
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return undefined;
    }
    const token = authHeader.slice(7).trim();
    if (!token || !this.jwtService) return undefined;
    try {
      const payload = this.jwtService.verify<JwtPayload>(token);
      return payload?.sub;
    } catch {
      return undefined;
    }
  }

  @Public()
  @Post('upload')
  @UseInterceptors(FileInterceptor('file', artworkTempMulterOptions))
  @ApiOperation({ summary: 'Upload artwork file to AWS S3 and automatically verify image quality (Megapixels)' })
  async uploadArtwork(
    @UploadedFile() file: Express.Multer.File,
    @Body('productId') productId?: string,
    @Body('minimumMegapixels') minimumMegapixels?: string | number,
    @Body('folder') folder?: string,
    @Req() req?: Request,
  ) {
    if (!file) {
      throw new BadRequestException('Artwork file is required');
    }
    const minMP = minimumMegapixels !== undefined && minimumMegapixels !== '' ? Number(minimumMegapixels) : undefined;
    const allowedFolders: S3StorageFolder[] = ['customer-artworks', 'design-files', 'production-files'];
    const targetFolder: S3StorageFolder =
      folder && allowedFolders.includes(folder as S3StorageFolder)
        ? (folder as S3StorageFolder)
        : 'customer-artworks';
    const uploaderId = this.extractOptionalUserId(req);
    return this.artworkService.processArtworkUpload(file, productId, minMP, {
      folder: targetFolder,
      uploaderId,
    });
  }

  @Public()
  @Post('upload-reference')
  @UseInterceptors(FileInterceptor('file', referenceTempMulterOptions))
  @ApiOperation({ summary: 'Upload reference design image file to AWS S3' })
  async uploadReference(
    @UploadedFile() file: Express.Multer.File,
    @Req() req?: Request,
  ) {
    if (!file) {
      throw new BadRequestException('Reference file is required');
    }
    const uploaderId = this.extractOptionalUserId(req);
    return this.artworkService.processReferenceImageUpload(file, uploaderId);
  }

  @Get('proof/:orderItemId/:version')
  @ApiOperation({ summary: 'Resolve and redirect to a short-lived signed artwork proof URL' })
  async getProofFile(
    @Param('orderItemId') orderItemId: string,
    @Param('version') version: string,
    @CurrentUser() user: JwtPayload,
    @Res() res: Response,
  ) {
    const targetUrl = await this.artworkService.getProofRedirectUrl(orderItemId, version, user);
    return res.redirect(targetUrl);
  }

  @Get('item/:orderItemId')
  @ApiOperation({ summary: 'Get all immutable artwork versions for an order item' })
  async getVersions(
    @Param('orderItemId') orderItemId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.artworkService.getVersionsForItem(orderItemId, user);
  }

  @Post('register')
  @ApiOperation({ summary: 'Upload / register a new immutable artwork version' })
  async registerArtwork(
    @Body() body: RegisterArtworkDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.artworkService.registerArtworkVersion(body, user.sub);
  }

  @Post('submit-proof/:artworkVersionId')
  @Roles(UserRole.DESIGNER_PREPRESS, UserRole.OPERATIONAL_MANAGER, UserRole.ADMIN_MANAGER)
  @ApiOperation({ summary: 'Designer submits proof and requests customer sign-off' })
  async submitForApproval(
    @Param('artworkVersionId') artworkVersionId: string,
    @Body('prepressNotes') prepressNotes: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.artworkService.submitForCustomerApproval(artworkVersionId, prepressNotes, user);
  }

  @Post('approve-proof')
  @ApiOperation({ summary: 'Customer digitally signs off proof, locking approved version' })
  async approveProof(
    @Body() body: ApproveProofDto,
    @CurrentUser() user: JwtPayload,
    @Req() req: Request,
  ) {
    return this.artworkService.approveProof(
      { ...body, ipAddress: req.ip },
      user.sub,
    );
  }

  @Post('request-revision')
  @ApiOperation({ summary: 'Customer requests design/artwork revision' })
  async requestRevision(
    @Body() body: RequestRevisionDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.artworkService.requestRevision(body, user.sub);
  }

  @Get('design-queue')
  @Roles(UserRole.DESIGNER_PREPRESS, UserRole.OPERATIONAL_MANAGER, UserRole.ADMIN_MANAGER)
  @ApiOperation({ summary: 'Get personal design queue for authenticated designer, or full queue for OE/Admin' })
  async getDesignQueue(
    @Query('search') search?: string,
    @Query('tab') tab?: 'active' | 'passed' | 'all',
    @Query('scope') scope?: 'mine' | 'all',
    @CurrentUser() user?: JwtPayload,
  ) {
    return this.artworkService.getDesignQueue(search, user, tab, scope);
  }

  @Get('passed-queue')
  @Roles(UserRole.DESIGNER_PREPRESS, UserRole.OPERATIONAL_MANAGER, UserRole.ADMIN_MANAGER)
  @ApiOperation({ summary: 'Get designs passed to production / QC' })
  async getPassedDesignQueue(
    @Query('search') search?: string,
    @Query('scope') scope?: 'mine' | 'all',
    @CurrentUser() user?: JwtPayload,
  ) {
    return this.artworkService.getDesignQueue(search, user, 'passed', scope);
  }

  @Post('design/:orderId/claim')
  @Roles(UserRole.DESIGNER_PREPRESS, UserRole.ADMIN_MANAGER)
  @ApiOperation({ summary: 'Designer claims an order from the design queue' })
  async claimDesignJob(
    @Param('orderId') orderId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.artworkService.claimDesignJob(orderId, user);
  }

  @Post('design/:orderId/complete')
  @Roles(UserRole.DESIGNER_PREPRESS, UserRole.OPERATIONAL_MANAGER, UserRole.ADMIN_MANAGER)
  @ApiOperation({ summary: 'Designer submits completed design, creating approved artwork and routing order to OE for Production Assignment' })
  async completeDesignJob(
    @Param('orderId') orderId: string,
    @Body()
    body: {
      storageKey: string;
      originalFileName: string;
      mimeType?: string;
      fileSize?: number;
      prepressNotes?: string;
      resolutionDpi?: number;
    },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.artworkService.completeDesignJob(orderId, body, user);
  }

  @Post('design/:orderId/submit-multiple')
  @Roles(UserRole.DESIGNER_PREPRESS, UserRole.OPERATIONAL_MANAGER, UserRole.ADMIN_MANAGER)
  @ApiOperation({ summary: 'Prepress uploads multiple design works for OE confirmation' })
  async submitMultipleDesigns(
    @Param('orderId') orderId: string,
    @Body()
    body: {
      files: Array<{
        storageKey: string;
        originalFileName: string;
        mimeType?: string;
        fileSize?: number;
        label?: string;
        resolutionDpi?: number;
      }>;
      prepressNotes?: string;
      resolutionDpi?: number;
    },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.artworkService.submitMultipleDesignWorks(orderId, body, user);
  }

  @Post('confirm-work')
  @Roles(UserRole.OPERATIONAL_MANAGER, UserRole.ADMIN_MANAGER, UserRole.PRODUCTION_HEAD)
  @ApiOperation({ summary: 'OE or Production Head confirms which uploaded artwork version(s) move to production' })
  async confirmArtworkWork(
    @Body()
    body: {
      orderItemId: string;
      artworkVersionId?: string;
      artworkVersionIds?: string[];
      oeNotes?: string;
    },
    @CurrentUser() user: JwtPayload,
  ) {
    const targetIds =
      Array.isArray(body.artworkVersionIds) && body.artworkVersionIds.length > 0
        ? body.artworkVersionIds
        : body.artworkVersionId || [];
    return this.artworkService.confirmArtworkWork(
      body.orderItemId,
      targetIds,
      user,
      body.oeNotes,
    );
  }

  @Post('return-to-designer')
  @Roles(UserRole.OPERATIONAL_MANAGER, UserRole.ADMIN_MANAGER)
  @ApiOperation({ summary: 'OE returns artwork to designer for corrections with feedback' })
  async returnToDesigner(
    @Body()
    body: {
      orderItemId: string;
      revisionFeedback?: string;
    },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.artworkService.returnToDesigner(
      body.orderItemId,
      user,
      body.revisionFeedback,
    );
  }

  @Post('design/:orderId/kanban-stage')
  @Roles(UserRole.DESIGNER_PREPRESS, UserRole.OPERATIONAL_MANAGER, UserRole.ADMIN_MANAGER)
  @ApiOperation({ summary: 'Update design department kanban stage (Artwork Check, Designing, Waiting for Approval, Ready to Print)' })
  async updateKanbanStage(
    @Param('orderId') orderId: string,
    @Body() body: { stage: 'ARTWORK_CHECK' | 'DESIGNING' | 'WAITING_FOR_APPROVAL' | 'READY_TO_PRINT'; notes?: string },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.artworkService.updateDesignKanbanStage(orderId, body.stage, user, body.notes);
  }
}
