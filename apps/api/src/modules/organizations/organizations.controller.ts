import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRoleCode } from '@tenderiq/database';
import { businessOnboardingSchema } from '@tenderiq/validation';
import { AuthUser, CurrentUser, Roles } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { OrganizationsService } from './organizations.service';

@ApiTags('Organizations & Business Profile')
@ApiBearerAuth()
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly orgService: OrganizationsService) {}

  @Get()
  listMyOrgs(@CurrentUser() user: AuthUser) {
    return this.orgService.listUserOrganizations(user.userId);
  }

  @Post()
  createOrg(@CurrentUser() user: AuthUser, @Body() body: { name: string }) {
    return this.orgService.createOrganization(user.userId, body.name);
  }

  @UseGuards(TenantGuard)
  @Get('current/profile')
  getProfile(@CurrentUser() user: AuthUser) {
    return this.orgService.getBusinessProfile(user.organizationId!);
  }

  @UseGuards(TenantGuard)
  @Post('current/profile')
  upsertProfile(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(businessOnboardingSchema)) body: Record<string, unknown>,
  ) {
    return this.orgService.upsertBusinessProfile(
      user.organizationId!,
      user.userId,
      body as Parameters<OrganizationsService['upsertBusinessProfile']>[2],
    );
  }

  @UseGuards(TenantGuard)
  @Post('current/certifications')
  addCert(
    @CurrentUser() user: AuthUser,
    @Body() body: { name: string; issuer?: string; certificateNumber?: string; expiryDate?: string },
  ) {
    return this.orgService.addCertification(user.organizationId!, body);
  }

  @UseGuards(TenantGuard)
  @Post('current/projects')
  addProject(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      projectTitle: string;
      clientName: string;
      clientType?: string;
      sector?: string;
      location?: string;
      contractValueInr?: number;
      scopeSummary?: string;
      completionDate?: string;
    },
  ) {
    return this.orgService.addProjectExperience(user.organizationId!, body);
  }

  @UseGuards(TenantGuard)
  @Get('current/members')
  listMembers(@CurrentUser() user: AuthUser) {
    return this.orgService.listMembers(user.organizationId!);
  }

  @UseGuards(TenantGuard)
  @Roles(UserRoleCode.ORG_ADMIN)
  @Post('current/members')
  inviteMember(
    @CurrentUser() user: AuthUser,
    @Body() body: { email: string; role: UserRoleCode; department?: string },
  ) {
    return this.orgService.inviteMember(user.organizationId!, user.userId, body);
  }

  @UseGuards(TenantGuard)
  @Roles(UserRoleCode.ORG_ADMIN)
  @Patch('current/members/:memberId')
  updateRole(
    @CurrentUser() user: AuthUser,
    @Param('memberId') memberId: string,
    @Body() body: { role: UserRoleCode },
  ) {
    return this.orgService.updateMemberRole(user.organizationId!, user.userId, memberId, body.role);
  }
}
