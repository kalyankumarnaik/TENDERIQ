import { Global, Injectable, Module } from '@nestjs/common';
import { PrivateObjectStorage } from '@tenderiq/storage';
import { EmailDispatcher } from '@tenderiq/notifications';
import { PaymentGatewayClient } from '@tenderiq/payments';
import { resolveRuntimeSecret } from './runtime-secrets';

/**
 * Central provider wiring private object storage, SMTP dispatch, and Razorpay billing clients.
 */
@Injectable()
export class IntegrationsService {
  readonly storage: PrivateObjectStorage;
  readonly email: EmailDispatcher;
  readonly payments: PaymentGatewayClient;

  constructor() {
    this.storage = new PrivateObjectStorage({
      driver: process.env.STORAGE_DRIVER === 's3' ? 's3' : 'local',
      localBasePath: process.env.LOCAL_STORAGE_PATH || './storage',
      endpoint: process.env.STORAGE_ENDPOINT,
      region: process.env.STORAGE_REGION,
      accessKey: process.env.STORAGE_ACCESS_KEY,
      secretKey: process.env.STORAGE_SECRET_KEY,
      bucket: process.env.STORAGE_BUCKET,
      signingSecret: resolveRuntimeSecret('JWT_ACCESS_SECRET'),
    });

    this.email = new EmailDispatcher({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587,
      user: process.env.SMTP_USER,
      password: process.env.SMTP_PASSWORD,
      from: process.env.SMTP_FROM || 'TenderIQ <noreply@tenderiq.local>',
    });

    this.payments = new PaymentGatewayClient(
      process.env.RAZORPAY_KEY_ID,
      process.env.RAZORPAY_KEY_SECRET,
    );
  }
}

@Global()
@Module({
  providers: [IntegrationsService],
  exports: [IntegrationsService],
})
export class IntegrationsModule {}
