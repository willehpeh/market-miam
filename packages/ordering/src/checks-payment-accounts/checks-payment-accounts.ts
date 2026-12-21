import { Clock } from '@market-miam/common';
import { CheckpointedProcessor, CommandGateway, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { ObservePaymentAccount } from '../observe-payment-account';
import { PaymentAccountUpdateDetected } from '../payment-account-notices';
import { PaymentAccount, PaymentAccountId, PaymentAccounts } from '../payment-accounts';

@CheckpointedProcessor('checks-payment-accounts')
export class ChecksPaymentAccounts implements Processor {
  constructor(
    private readonly accounts: PaymentAccounts,
    private readonly commands: CommandGateway,
    private readonly clock: Clock,
  ) {}

  async handle(event: StoredEvent<PaymentAccountUpdateDetected>): Promise<void> {
    const reading = await this.accounts.read(new PaymentAccountId(event.payload.accountId));
    await reading.observedBy((account) => this.observe(account));
  }

  eventTypes(): string[] {
    return ['PaymentAccountUpdateDetected'];
  }

  private observe(account: PaymentAccount): Promise<void> {
    return this.commands.execute(new ObservePaymentAccount(account, this.clock.now().value()));
  }
}
