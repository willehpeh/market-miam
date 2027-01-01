import { Command } from '@nestjs/cqrs';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { VendorId, vendorIdFrom } from '@market-miam/shared-kernel';
import { PaymentAccountRegistrationStarted } from '../merchant/events';
import { AccountToken, RegistrationId } from '../payment-accounts';
import { PaymentAccountRequests } from './payment-account-requests';

@CheckpointedProcessor('creates-payment-accounts')
export class CreatesPaymentAccounts implements Processor {
  constructor(private readonly accountRequests: PaymentAccountRequests) {}

  async process(event: StoredEvent<PaymentAccountRegistrationStarted>): Promise<Command<unknown>[]> {
    const { registrationId, accountToken } = event.payload;
    const started = { vendorId: new VendorId(vendorIdFrom(event)), registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(accountToken) };
    return (await this.accountRequests.prepare(started)).deliver();
  }

  eventTypes(): string[] {
    return ['PaymentAccountRegistrationStarted'];
  }
}
