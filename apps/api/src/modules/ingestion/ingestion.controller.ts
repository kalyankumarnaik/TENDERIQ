import { Body, Controller, Get, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { NormalizedTenderRecord } from '@tenderiq/types';
import { AuthUser, CurrentUser, Public } from '../../common/decorators';
import { IngestionService } from './ingestion.service';

@ApiTags('Tender Ingestion & Sources')
@Controller('ingestion')
export class IngestionController {
  constructor(private readonly ingestionService: IngestionService) {}

  @Public()
  @Get('sources')
  listSources() {
    return this.ingestionService.listSources();
  }

  @ApiBearerAuth()
  @Post('manual')
  createManual(@CurrentUser() user: AuthUser, @Body() body: NormalizedTenderRecord) {
    return this.ingestionService.createManualTender(body, user.userId);
  }

  @ApiBearerAuth()
  @Post('csv')
  importCsv(@CurrentUser() user: AuthUser, @Body() body: { csvText: string }) {
    return this.ingestionService.importCsv(body.csvText, user.userId);
  }

  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 25 * 1024 * 1024 } }))
  @Post('tenders/:tenderId/documents')
  uploadTenderDoc(
    @CurrentUser() user: AuthUser,
    @Param('tenderId') tenderId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { documentType?: string; title?: string },
  ) {
    return this.ingestionService.uploadTenderDocument(
      tenderId,
      file,
      body.documentType || 'NIT',
      body.title,
      user.organizationId,
    );
  }

  @ApiBearerAuth()
  @Post('tenders/:tenderId/corrigenda')
  addCorrigendum(
    @Param('tenderId') tenderId: string,
    @Body()
    body: {
      corrigendumNumber: string;
      title: string;
      changeType: string;
      previousRequirement?: string;
      updatedRequirement?: string;
      impactSummary?: string;
      sourceReference?: string;
    },
  ) {
    return this.ingestionService.recordCorrigendum(tenderId, body);
  }
}
