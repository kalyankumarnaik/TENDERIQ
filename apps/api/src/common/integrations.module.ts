import { Global, Injectable, Module } from '@nestjs/common';
import { PrivateObjectStorage, createStorageConfigFromEnv } from '@tenderiq/storage';
import { EmailDispatcher, createSmtpConfigFromEnv } from '@tenderiq/notifications';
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
    this.storage = new PrivateObjectStorage(
      createStorageConfigFromEnv(resolveRuntimeSecret('JWT_ACCESS_SECRET')),
    );

    this.email = new EmailDispatcher(createSmtpConfigFromEnv());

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
