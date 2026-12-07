import { Body, Controller, Get, Module, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { PrismaService } from '../../common/prisma.module';

@ApiTags('Procurement Calendar')
@ApiBearerAuth()
@UseGuards(TenantGuard)
@Controller('calendar')
export class CalendarController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async listEvents(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const events = await this.prisma.calendarEvent.findMany({
      where: {
        organizationId: user.organizationId!,
        ...(from || to
          ? {
              startsAt: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
              },
            }
          : {}),
      },
      include: { tender: { select: { id: true, referenceNumber: true, title: true, slug: true } } },
      orderBy: { startsAt: 'asc' },
    });

    // Also include active bid workspace tender deadlines & expiring vault certificates
    const [workspaces, expiringDocs] = await Promise.all([
      this.prisma.bidWorkspace.findMany({
        where: { organizationId: user.organizationId!, internalDeadline: { not: null } },
        select: { id: true, title: true, internalDeadline: true, tenderId: true },
      }),
      this.prisma.document.findMany({
        where: { organizationId: user.organizationId!, deletedAt: null, expiryDate: { not: null } },
        select: { id: true, title: true, category: true, expiryDate: true },
      }),
    ]);

    return {
      events,
      workspaceDeadlines: workspaces.map((w) => ({
        id: w.id,
        title: `Bid Deadline: ${w.title}`,
        eventType: 'TENDER_CLOSING',
        startsAt: w.internalDeadline,
        timezone: 'Asia/Kolkata',
      })),
      certificateExpiries: expiringDocs.map((d) => ({
        id: d.id,
        title: `Certificate Expiry (${d.category}): ${d.title}`,
        eventType: 'CERT_EXPIRY',
        startsAt: d.expiryDate,
        timezone: 'Asia/Kolkata',
      })),
    };
  }

  @Post()
  createEvent(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      title: string;
      eventType: string;
      startsAt: string;
      endsAt?: string;
      timezone?: string;
      tenderId?: string;
      description?: string;
    },
  ) {
    return this.prisma.calendarEvent.create({
      data: {
        organizationId: user.organizationId!,
        tenderId: body.tenderId,
        title: body.title,
        eventType: body.eventType,
        startsAt: new Date(body.startsAt),
        endsAt: body.endsAt ? new Date(body.endsAt) : undefined,
        timezone: body.timezone || 'Asia/Kolkata',
        description: body.description,
      },
    });
  }

  @Get('export.ics')
  async exportIcs(@CurrentUser() user: AuthUser, @Res() res: Response) {
    const events = await this.prisma.calendarEvent.findMany({
      where: { organizationId: user.organizationId! },
      orderBy: { startsAt: 'asc' },
    });

    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//TenderIQ//Procurement Calendar//EN',
      ...events.flatMap((ev) => [
        'BEGIN:VEVENT',
        `UID:${ev.id}@tenderiq.local`,
        `DTSTAMP:${fmt(ev.createdAt)}`,
        `DTSTART:${fmt(ev.startsAt)}`,
        `DTEND:${fmt(ev.endsAt ?? new Date(ev.startsAt.getTime() + 3600000))}`,
        `SUMMARY:${ev.title.replace(/\r?\n/g, ' ')}`,
        `DESCRIPTION:${(ev.description || ev.eventType).replace(/\r?\n/g, ' ')}`,
        'END:VEVENT',
      ]),
      'END:VCALENDAR',
    ];

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tenderiq-calendar.ics"');
    res.send(lines.join('\r\n'));
  }
}

@Module({
  controllers: [CalendarController],
})
export class CalendarModule {}
