import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './common/prisma.module';
import { AuditModule } from './common/audit.service';
import { RedisModule } from './common/redis.module';
import { IntegrationsModule } from './common/integrations.module';
import { JwtAuthGuard, RolesGuard } from './common/guards/auth.guards';
import { GlobalExceptionFilter, ResponseEnvelopeInterceptor } from './common/filters/http-envelope';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { TendersModule } from './modules/tenders/tenders.module';
import { IngestionModule } from './modules/ingestion/ingestion.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AiModule } from './modules/ai/ai.module';
import { BidsModule } from './modules/bids/bids.module';
import { VaultModule } from './modules/vault/vault.module';
import { CalendarModule } from './modules/calendar/calendar.module';
import { MarketplaceModule } from './modules/marketplace/marketplace.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { ContractsModule } from './modules/contracts/contracts.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { BillingModule } from './modules/billing/billing.module';
import { EcosystemModule } from './modules/ecosystem/ecosystem.module';
import { DeveloperModule } from './modules/developer/developer.module';
import { AdminModule } from './modules/admin/admin.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    PrismaModule,
    AuditModule,
    RedisModule,
    IntegrationsModule,
    HealthModule,
    AuthModule,
    OrganizationsModule,
    DashboardModule,
    TendersModule,
    IngestionModule,
    NotificationsModule,
    AiModule,
    BidsModule,
    VaultModule,
    CalendarModule,
    MarketplaceModule,
    SuppliersModule,
    ContractsModule,
    AnalyticsModule,
    BillingModule,
    EcosystemModule,
    DeveloperModule,
    AdminModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
  ],
})
export class AppModule {}
