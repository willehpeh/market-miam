import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { PaymentAccountRegistrationStarted } from '../merchant/events';
import { AccountToken, RegistrationId } from '../payment-accounts';
import { PaymentAccountRequests } from './payment-account-requests';

@CheckpointedProcessor('creates-payment-accounts')
export class CreatesPaymentAccounts implements Processor {
  constructor(private readonly accountRequests: PaymentAccountRequests) {}

  async handle({ payload: { vendorId, registrationId, accountToken } }: StoredEvent<PaymentAccountRegistrationStarted>): Promise<void> {
    const started = { vendorId, registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(accountToken) };
    await (await this.accountRequests.prepare(started)).send();
  }

  eventTypes(): string[] {
    return ['PaymentAccountRegistrationStarted'];
  }
}
