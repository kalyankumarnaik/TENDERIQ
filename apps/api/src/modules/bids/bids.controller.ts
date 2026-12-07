import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { ApprovalStatus, PricingMode, ScenarioType } from '@tenderiq/database';
import { bidCalculationSchema } from '@tenderiq/validation';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BidsService } from './bids.service';

@ApiTags('Bid Workspace, BOQ & Proposals')
@ApiBearerAuth()
@UseGuards(TenantGuard)
@Controller('bids')
export class BidsController {
  constructor(private readonly bidsService: BidsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.bidsService.listWorkspaces(user.organizationId!);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: { tenderId: string; title?: string; priority?: string; internalDeadline?: string },
  ) {
    return this.bidsService.createWorkspace(user.organizationId!, user.userId, body);
  }

  @Get(':id')
  getOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.bidsService.getWorkspace(user.organizationId!, id);
  }

  @Patch(':id/stage')
  updateStage(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { stageCode: string; officialBidStatus?: string },
  ) {
    return this.bidsService.updateStage(
      user.organizationId!,
      user.userId,
      id,
      body.stageCode,
      body.officialBidStatus,
    );
  }

  @Post(':id/calculations')
  @UsePipes(new ZodValidationPipe(bidCalculationSchema))
  saveCalculation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      name: string;
      scenarioType: ScenarioType;
      pricingMode: PricingMode;
      materialCost: number;
      labourCost: number;
      equipmentCost: number;
      transportationCost: number;
      subcontractorCost: number;
      adminExpenses: number;
      insuranceCost: number;
      financingCost: number;
      overheadPct: number;
      contingencyPct: number;
      taxPct: number;
      profitPct: number;
    },
  ) {
    return this.bidsService.saveCalculation(user.organizationId!, id, body);
  }

  @Post(':id/boq')
  addBoqItem(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      itemCode?: string;
      description: string;
      unit: string;
      quantity: number;
      materialRate?: number;
      labourRate?: number;
      unitRate?: number;
      taxPct?: number;
    },
  ) {
    return this.bidsService.addBoqItem(user.organizationId!, id, body);
  }

  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  @Post(':id/boq/import')
  importBoq(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.bidsService.importBoqSpreadsheet(user.organizationId!, id, file.buffer);
  }

  @Get(':id/boq/export')
  async exportBoq(@CurrentUser() user: AuthUser, @Param('id') id: string, @Res() res: Response) {
    const buf = await this.bidsService.exportBoqXlsx(user.organizationId!, id);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="boq-${id}.xlsx"`);
    res.send(buf);
  }

  @Post(':id/checklist/generate')
  generateChecklist(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.bidsService.generateComplianceChecklist(user.organizationId!, id);
  }

  @Patch('compliance-items/:itemId')
  updateComplianceItem(
    @CurrentUser() user: AuthUser,
    @Param('itemId') itemId: string,
    @Body() body: { status?: string; vaultDocumentId?: string; notes?: string; isApproved?: boolean },
  ) {
    return this.bidsService.updateComplianceItem(user.organizationId!, itemId, body);
  }

  @Post(':id/proposals')
  createProposal(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { title: string; proposalType: string },
  ) {
    return this.bidsService.createProposalDraft(user.organizationId!, id, user.userId, body);
  }

  @Post('proposals/:proposalId/review')
  reviewProposal(
    @CurrentUser() user: AuthUser,
    @Param('proposalId') proposalId: string,
    @Body() body: { status: ApprovalStatus },
  ) {
    return this.bidsService.approveProposalReview(
      user.organizationId!,
      proposalId,
      user.userId,
      body.status,
    );
  }

  @Post(':id/tasks')
  createTask(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { title: string; description?: string; priority?: string; dueDate?: string },
  ) {
    return this.bidsService.createTask(user.organizationId!, id, user.userId, body);
  }

  @Post(':id/comments')
  addComment(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: { body: string }) {
    return this.bidsService.addComment(user.organizationId!, id, user.userId, body.body);
  }
}
