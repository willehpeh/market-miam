import { Command } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { ObservePaymentAccount } from '../observe-payment-account';
import { PaymentAccountUpdateDetected } from '../payment-account-notices';
import { PaymentAccountId, PaymentAccounts } from '../payment-accounts';

@CheckpointedProcessor('checks-payment-accounts')
export class ChecksPaymentAccounts implements Processor {
  constructor(
    private readonly accounts: PaymentAccounts,
    private readonly clock: Clock,
  ) {}

  async process(event: StoredEvent<PaymentAccountUpdateDetected>): Promise<Command<unknown>[]> {
    const reading = await this.accounts.read(new PaymentAccountId(event.payload.accountId));
    return reading.observedBy((account) => [new ObservePaymentAccount(account, this.clock.now().value())]);
  }

  eventTypes(): string[] {
    return ['PaymentAccountUpdateDetected'];
  }
}
