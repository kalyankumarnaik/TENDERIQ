import { Body, Controller, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { PrismaService } from '../../common/prisma.module';

/**
 * Real-time notification gateway scoped to organization rooms (`org:<id>`).
 * CORS origin is restricted to the configured frontend URL rather than wildcard `*`.
 */
@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/ws',
})
export class EventsGateway {
  @WebSocketServer()
  server: Server;

  emitToOrganization(organizationId: string, event: string, payload: unknown) {
    this.server?.to(`org:${organizationId}`).emit(event, payload);
  }
}

@ApiTags('Notifications & Reminders')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.prisma.notification.findMany({
      where: { userId: user.userId },
      take: 50,
      orderBy: { createdAt: 'desc' },
    });
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.prisma.notification.updateMany({
      where: { id, userId: user.userId },
      data: { isRead: true, readAt: new Date() },
    });
  }

  @Post('read-all')
  markAllRead(@CurrentUser() user: AuthUser) {
    return this.prisma.notification.updateMany({
      where: { userId: user.userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  }

  @Get('preferences')
  getPrefs(@CurrentUser() user: AuthUser) {
    return this.prisma.notificationPreference.upsert({
      where: { userId: user.userId },
      update: {},
      create: { userId: user.userId },
    });
  }

  @Patch('preferences')
  updatePrefs(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      emailEnabled?: boolean;
      inAppEnabled?: boolean;
      corrigendumAlerts?: boolean;
      deadlineReminders?: boolean;
      recommendationFreq?: string;
    },
  ) {
    return this.prisma.notificationPreference.upsert({
      where: { userId: user.userId },
      update: body,
      create: { userId: user.userId, ...body },
    });
  }

  @Get('reminders')
  listReminders(@CurrentUser() user: AuthUser) {
    return this.prisma.reminder.findMany({
      where: { userId: user.userId },
      orderBy: { remindAt: 'asc' },
    });
  }

  @Post('reminders')
  createReminder(
    @CurrentUser() user: AuthUser,
    @Body() body: { title: string; remindAt: string; channel?: string; entityType?: string; entityId?: string },
  ) {
    return this.prisma.reminder.create({
      data: {
        userId: user.userId,
        title: body.title,
        remindAt: new Date(body.remindAt),
        channel: body.channel || 'IN_APP',
        entityType: body.entityType,
        entityId: body.entityId,
      },
    });
  }
}

@Module({
  controllers: [NotificationsController],
  providers: [EventsGateway],
  exports: [EventsGateway],
})
export class NotificationsModule {}
