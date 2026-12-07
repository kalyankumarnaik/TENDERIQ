import { BadRequestException, Body, Controller, Get, Module, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Public } from '../../common/decorators';
import { PrismaService } from '../../common/prisma.module';

@ApiTags('Learning Academy, Consultants & Support')
@Controller('ecosystem')
export class EcosystemController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('courses')
  listCourses() {
    return this.prisma.learningCourse.findMany({
      where: { isPublished: true },
      orderBy: { sortOrder: 'asc' },
      include: { lessons: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  @ApiBearerAuth()
  @Post('courses/:courseId/quiz-attempt')
  async submitQuiz(
    @CurrentUser() user: AuthUser,
    @Param('courseId') courseId: string,
    @Body() body: { answers: number[] },
  ) {
    const course = await this.prisma.learningCourse.findUnique({
      where: { id: courseId },
      include: { lessons: true },
    });
    if (!course) throw new NotFoundException('Course not found');

    const questions = course.lessons.flatMap((l) => {
      const qd = l.quizData as { questions?: Array<{ correctIndex: number }> } | null;
      return qd?.questions ?? [];
    });
    const maxScore = questions.length || 1;
    let score = 0;
    questions.forEach((q, idx) => {
      if (body.answers?.[idx] === q.correctIndex) score++;
    });
    const passed = score / maxScore >= 0.7;

    return this.prisma.quizAttempt.create({
      data: {
        userId: user.userId,
        courseId,
        score,
        maxScore,
        passed,
        badgeTitle: passed ? `Completed: ${course.title}` : undefined,
      },
    });
  }

  @Public()
  @Get('consultants')
  listConsultants(@Query('specialization') spec?: string) {
    return this.prisma.consultant.findMany({
      where: {
        ...(spec ? { specializations: { has: spec } } : {}),
      },
      include: {
        user: { select: { id: true, profile: { select: { fullName: true, avatarUrl: true } } } },
      },
      orderBy: { avgRating: 'desc' },
    });
  }

  @ApiBearerAuth()
  @Post('consultants/:consultantId/book')
  async bookConsultant(
    @CurrentUser() user: AuthUser,
    @Param('consultantId') consultantId: string,
    @Body() body: { serviceType: string; scheduledAt: string; durationMinutes?: number },
  ) {
    const consultant = await this.prisma.consultant.findUnique({ where: { id: consultantId } });
    if (!consultant) throw new NotFoundException('Consultant not found');
    const dur = body.durationMinutes || 60;
    const feeInr = (Number(consultant.hourlyRateInr) * dur) / 60;

    return this.prisma.consultantBooking.create({
      data: {
        consultantId,
        clientUserId: user.userId,
        serviceType: body.serviceType,
        scheduledAt: new Date(body.scheduledAt),
        durationMinutes: dur,
        feeInr,
        status: 'CONFIRMED',
      },
    });
  }

  @ApiBearerAuth()
  @Get('bookings')
  listMyBookings(@CurrentUser() user: AuthUser) {
    return this.prisma.consultantBooking.findMany({
      where: { clientUserId: user.userId },
      include: {
        consultant: {
          include: { user: { select: { profile: { select: { fullName: true } } } } },
        },
      },
      orderBy: { scheduledAt: 'desc' },
    });
  }

  @ApiBearerAuth()
  @Post('reviews')
  createReview(
    @CurrentUser() user: AuthUser,
    @Body() body: { targetType: string; targetId: string; rating: number; comment?: string },
  ) {
    if (body.rating < 1 || body.rating > 5) {
      throw new BadRequestException('Rating must be between 1 and 5');
    }
    return this.prisma.review.create({
      data: { authorId: user.userId, ...body },
    });
  }

  @ApiBearerAuth()
  @Get('support/tickets')
  listTickets(@CurrentUser() user: AuthUser) {
    return this.prisma.supportTicket.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  @ApiBearerAuth()
  @Post('support/tickets')
  createTicket(
    @CurrentUser() user: AuthUser,
    @Body() body: { subject: string; description: string; category?: string; priority?: string },
  ) {
    return this.prisma.supportTicket.create({
      data: {
        userId: user.userId,
        organizationId: user.organizationId,
        subject: body.subject,
        description: body.description,
        category: body.category || 'GENERAL',
        priority: body.priority || 'MEDIUM',
      },
    });
  }
}

@Module({
  controllers: [EcosystemController],
})
export class EcosystemModule {}
