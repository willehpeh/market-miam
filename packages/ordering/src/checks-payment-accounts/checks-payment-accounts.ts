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
    await this.observe(await this.accounts.read(new PaymentAccountId(event.payload.accountId)));
  }

  eventTypes(): string[] {
    return ['PaymentAccountUpdateDetected'];
  }

  private observe({ vendorId, ...account }: PaymentAccount): Promise<void> {
    return this.commands.execute(new ObservePaymentAccount(vendorId, account, this.clock.now().value()));
  }
}
