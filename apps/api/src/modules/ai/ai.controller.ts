import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { AiService } from './ai.service';

@ApiTags('AI Intelligence & RAG')
@ApiBearerAuth()
@UseGuards(TenantGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('tenders/:tenderId/analyze')
  analyzeTender(@CurrentUser() user: AuthUser, @Param('tenderId') tenderId: string) {
    return this.aiService.analyzeTender(tenderId, user.organizationId!, user.userId);
  }

  @Post('eligibility/check')
  checkEligibility(@CurrentUser() user: AuthUser, @Body() body: { tenderId: string }) {
    return this.aiService.evaluateEligibility(body.tenderId, user.organizationId!, user.userId);
  }

  @Get('recommendations')
  getRecommendations(@CurrentUser() user: AuthUser) {
    return this.aiService.computeRecommendations(user.organizationId!);
  }

  @Get('conversations')
  listConversations(@CurrentUser() user: AuthUser) {
    return this.aiService.listConversations(user.organizationId!, user.userId);
  }

  @Get('conversations/:id')
  getConversation(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.aiService.getConversation(user.organizationId!, user.userId, id);
  }

  @Delete('conversations/:id')
  deleteConversation(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.aiService.deleteConversation(user.organizationId!, user.userId, id);
  }

  @Post('assistant/query')
  askAssistant(
    @CurrentUser() user: AuthUser,
    @Body() body: { conversationId?: string; tenderId?: string; question: string },
  ) {
    return this.aiService.askAssistant(user.organizationId!, user.userId, body);
  }

  @Post('messages/:id/feedback')
  feedback(@Param('id') id: string, @Body() body: { feedback: 1 | -1 }) {
    return this.aiService.submitMessageFeedback(id, body.feedback);
  }
}
