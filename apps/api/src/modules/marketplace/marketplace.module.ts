import { BadRequestException, Body, Controller, Get, Module, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Public } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { PrismaService } from '../../common/prisma.module';

@ApiTags('Business Marketplace')
@Controller('marketplace')
export class MarketplaceController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('businesses')
  listBusinesses(
    @Query('industry') industry?: string,
    @Query('location') location?: string,
    @Query('q') q?: string,
  ) {
    return this.prisma.businessProfile.findMany({
      where: {
        isMarketplaceListed: true,
        ...(industry ? { industry: { contains: industry, mode: 'insensitive' } } : {}),
        ...(location ? { registeredLocation: { contains: location, mode: 'insensitive' } } : {}),
        ...(q
          ? {
              OR: [
                { businessName: { contains: q, mode: 'insensitive' } },
                { technicalCapabilities: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        organizationId: true,
        businessName: true,
        businessType: true,
        industry: true,
        registeredLocation: true,
        operatingLocations: true,
        servicesOffered: true,
        productCategories: true,
        yearsOfExperience: true,
        verificationStatus: true,
        certifications: { select: { name: true, verificationStatus: true } },
      },
      take: 50,
    });
  }

  @ApiBearerAuth()
  @UseGuards(TenantGuard)
  @Get('partnerships')
  listPartnerships(@CurrentUser() user: AuthUser) {
    return this.prisma.partnershipRequest.findMany({
      where: {
        OR: [
          { senderOrgId: user.organizationId! },
          { receiverOrgId: user.organizationId! },
        ],
      },
      include: {
        senderOrg: { select: { id: true, name: true } },
        receiverOrg: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @ApiBearerAuth()
  @UseGuards(TenantGuard)
  @Post('partnerships')
  sendPartnershipRequest(
    @CurrentUser() user: AuthUser,
    @Body() body: { receiverOrgId: string; partnerType: string; message: string },
  ) {
    if (body.receiverOrgId === user.organizationId) {
      throw new BadRequestException('Cannot send partnership request to your own organization');
    }
    return this.prisma.partnershipRequest.create({
      data: {
        senderOrgId: user.organizationId!,
        receiverOrgId: body.receiverOrgId,
        partnerType: body.partnerType,
        message: body.message,
      },
    });
  }

  @ApiBearerAuth()
  @UseGuards(TenantGuard)
  @Patch('partnerships/:id')
  respondPartnership(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { status: 'ACCEPTED' | 'DECLINED' },
  ) {
    return this.prisma.partnershipRequest.updateMany({
      where: { id, receiverOrgId: user.organizationId! },
      data: { status: body.status },
    });
  }
}

@Module({
  controllers: [MarketplaceController],
})
export class MarketplaceModule {}
