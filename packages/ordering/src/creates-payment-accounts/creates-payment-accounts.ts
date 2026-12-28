import { CheckpointedProcessor, UnconvertedProcessor, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { PaymentAccountRegistrationStarted } from '../merchant/events';
import { AccountToken, RegistrationId } from '../payment-accounts';
import { PaymentAccountRequests } from './payment-account-requests';

@CheckpointedProcessor('creates-payment-accounts')
export class CreatesPaymentAccounts implements UnconvertedProcessor {
  constructor(private readonly accountRequests: PaymentAccountRequests) {}

  async handle(event: StoredEvent<PaymentAccountRegistrationStarted>): Promise<void> {
    const { registrationId, accountToken } = event.payload;
    const started = { vendorId: vendorIdFrom(event), registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(accountToken) };
    await (await this.accountRequests.prepare(started)).send();
  }

  eventTypes(): string[] {
    return ['PaymentAccountRegistrationStarted'];
  }
}
