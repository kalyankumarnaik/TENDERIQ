import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { validateFileBufferSignature } from '@tenderiq/storage';
import { AuthUser, CurrentUser, Public } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { PrismaService } from '../../common/prisma.module';
import { AuditService } from '../../common/audit.service';
import { IntegrationsService } from '../../common/integrations.module';

@ApiTags('Secure Document Vault')
@Controller('vault')
export class VaultController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly integrations: IntegrationsService,
  ) {}

  @ApiBearerAuth()
  @UseGuards(TenantGuard)
  @Get()
  listDocuments(
    @CurrentUser() user: AuthUser,
    @Query('category') category?: string,
    @Query('folder') folder?: string,
    @Query('q') q?: string,
  ) {
    return this.prisma.document.findMany({
      where: {
        organizationId: user.organizationId!,
        deletedAt: null,
        ...(category ? { category } : {}),
        ...(folder ? { folder } : {}),
        ...(q ? { title: { contains: q, mode: 'insensitive' } } : {}),
      },
      include: {
        versions: { orderBy: { versionNumber: 'desc' }, take: 3 },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  @ApiBearerAuth()
  @UseGuards(TenantGuard)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 25 * 1024 * 1024 } }))
  @Post('upload')
  async upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { title?: string; category?: string; folder?: string; expiryDate?: string },
  ) {
    if (!file) throw new BadRequestException('File is required');
    if (!validateFileBufferSignature(file.buffer, file.mimetype)) {
      throw new BadRequestException(`Invalid file signature for MIME type ${file.mimetype}`);
    }

    const orgId = user.organizationId!;
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageKey = `vault/${orgId}/${Date.now()}-${safeName}`;
    const { sha256 } = await this.integrations.storage.putObject(storageKey, file.buffer, file.mimetype);

    const doc = await this.prisma.document.create({
      data: {
        organizationId: orgId,
        title: body.title || file.originalname,
        category: body.category || 'GENERAL',
        folder: body.folder || 'General',
        expiryDate: body.expiryDate ? new Date(body.expiryDate) : undefined,
        uploadedById: user.userId,
        versions: {
          create: {
            versionNumber: 1,
            fileName: file.originalname,
            mimeType: file.mimetype,
            fileSizeBytes: file.size,
            storageKey,
            sha256Hash: sha256,
            uploadedById: user.userId,
          },
        },
      },
      include: { versions: true },
    });

    await this.audit.log({
      organizationId: orgId,
      actorId: user.userId,
      action: 'VAULT_DOC_UPLOADED',
      resourceType: 'Document',
      resourceId: doc.id,
    });

    return doc;
  }

  @ApiBearerAuth()
  @UseGuards(TenantGuard)
  @Get(':id/signed-url')
  async getSignedUrl(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const doc = await this.prisma.document.findFirst({
      where: { id, organizationId: user.organizationId!, deletedAt: null },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!doc || doc.versions.length === 0) {
      throw new NotFoundException('Document not found');
    }
    const latest = doc.versions[0];
    const tokenInfo = await this.integrations.storage.createSignedDownloadToken(latest.storageKey, 180);

    await this.audit.log({
      organizationId: user.organizationId!,
      actorId: user.userId,
      action: 'VAULT_SIGNED_URL_ISSUED',
      resourceType: 'Document',
      resourceId: doc.id,
    });

    const downloadUrl =
      tokenInfo.mode === 's3'
        ? tokenInfo.urlOrToken
        : `${process.env.BACKEND_URL || 'http://localhost:4000'}/api/v1/vault/download/${tokenInfo.urlOrToken}`;

    return {
      downloadUrl,
      expiresAt: tokenInfo.expiresAt,
      fileName: latest.fileName,
    };
  }

  @Public()
  @Get('download/:token')
  async downloadWithToken(@Param('token') token: string, @Res() res: Response) {
    const verified = this.integrations.storage.verifySignedDownloadToken(token);
    if (!verified) {
      throw new NotFoundException('Signed download link is invalid or expired');
    }
    const buf = await this.integrations.storage.getObjectBuffer(verified.key);
    res.setHeader('Content-Disposition', 'attachment');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(buf);
  }

  @ApiBearerAuth()
  @UseGuards(TenantGuard)
  @Delete(':id')
  async softDelete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const doc = await this.prisma.document.findFirst({
      where: { id, organizationId: user.organizationId!, deletedAt: null },
    });
    if (!doc) throw new NotFoundException('Document not found');
    await this.prisma.document.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit.log({
      organizationId: user.organizationId!,
      actorId: user.userId,
      action: 'VAULT_DOC_DELETED',
      resourceType: 'Document',
      resourceId: id,
    });
    return { deleted: true };
  }
}

@Module({
  controllers: [VaultController],
})
export class VaultModule {}
