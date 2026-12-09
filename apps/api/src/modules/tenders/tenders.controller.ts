import { Body, Controller, Delete, Get, Param, Post, Query, Res, UsePipes } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { tenderSearchQuerySchema } from '@tenderiq/validation';
import { AuthUser, CurrentUser, Public } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { TendersService } from './tenders.service';

@ApiTags('Tenders & Discovery')
@Controller('tenders')
export class TendersController {
  constructor(private readonly tendersService: TendersService) {}

  @Public()
  @Get()
  @UsePipes(new ZodValidationPipe(tenderSearchQuerySchema))
  search(@Query() query: Record<string, unknown>) {
    return this.tendersService.search(query as Parameters<TendersService['search']>[0]);
  }

  @Public()
  @Get('categories')
  categories() {
    return this.tendersService.listCategories();
  }

  @Public()
  @Get('facets')
  facets() {
    return this.tendersService.listStatesAndDepartments();
  }

  @Public()
  @Get('awards')
  awards(@Query('category') category?: string, @Query('state') state?: string) {
    return this.tendersService.listAwards({ category, state });
  }

  @Public()
  @Get('export/csv')
  async exportCsv(@Query() query: Record<string, unknown>, @Res() res: Response) {
    const csv = await this.tendersService.exportCsv(query as Parameters<TendersService['search']>[0]);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tenderiq-tenders.csv"');
    res.send(csv);
  }

  @Public()
  @Post('compare')
  compare(@Body() body: { tenderIds: string[] }) {
    return this.tendersService.compareTenders(body.tenderIds || []);
  }

  @ApiBearerAuth()
  @Get('saved/list')
  listSaved(@CurrentUser() user: AuthUser) {
    return this.tendersService.listSavedTenders(user.userId);
  }

  @ApiBearerAuth()
  @Post(':id/save')
  saveTender(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: { notes?: string }) {
    return this.tendersService.saveTender(user.userId, user.organizationId, id, body?.notes);
  }

  @ApiBearerAuth()
  @Delete(':id/save')
  unsaveTender(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tendersService.unsaveTender(user.userId, id);
  }

  @ApiBearerAuth()
  @Get('searches/saved')
  listSavedSearches(@CurrentUser() user: AuthUser) {
    return this.tendersService.listSavedSearches(user.userId);
  }

  @ApiBearerAuth()
  @Post('searches/saved')
  createSavedSearch(
    @CurrentUser() user: AuthUser,
    @Body() body: { name: string; queryParams: Record<string, unknown>; alertsEnabled?: boolean },
  ) {
    return this.tendersService.createSavedSearch(user.userId, user.organizationId, body);
  }

  @ApiBearerAuth()
  @Delete('searches/saved/:id')
  deleteSavedSearch(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tendersService.deleteSavedSearch(user.userId, id);
  }

  @Public()
  @Get(':idOrSlug')
  getOne(@Param('idOrSlug') idOrSlug: string) {
    return this.tendersService.getByIdOrSlug(idOrSlug);
  }
}
