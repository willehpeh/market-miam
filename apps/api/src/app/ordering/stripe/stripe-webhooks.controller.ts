import { Body, Controller, HttpCode, HttpStatus, Post, UseFilters, UseGuards } from '@nestjs/common';
import { Command } from '@nestjs/cqrs';
import { z } from 'zod';
import { CommandGateway } from '@market-miam/event-sourcing';
import { DetectPaymentAccountUpdate, PlaceOrder, RecordDisputeLost, RecordDisputeWon, RecordHoldReleased, RecordPaymentDisputed, RecordPaymentRefunded, RecordPaymentTaken, RecordRefundFailed } from '@market-miam/ordering';
import { ConflictRetries } from '../../event-sourcing/conflict-retries';
import { shapeOf } from '../../shape-of.pipe';
import { PAYMENT_EVENT_TYPES } from './payment-event-types';
import { PaymentNotTakenFilter } from './payment-not-taken.filter';
import { PaymentWithoutOrderIdFilter } from './payment-without-order-id.filter';
import { DeliveredTo, StripeSignatureGuard } from './stripe-signature.guard';

const AN_ACCOUNT = 'v2.core.account';

const AccountEvent = z.object({ id: z.string(), related_object: z.object({ id: z.string(), type: z.string() }) });
const PaymentEvent = z.object({
  type: z.enum(PAYMENT_EVENT_TYPES),
  context: z.string(),
  created: z.string(),
  related_object: z.object({ id: z.string() }),
});

type PaymentEvent = z.infer<typeof PaymentEvent>;

const commandsFor: Record<PaymentEvent['type'], (objectId: string, accountId: string, sentAt: string) => Command<void>[]> = {
  'v1.checkout.session.completed': (checkoutId, accountId, sentAt) => [new PlaceOrder(checkoutId, accountId, sentAt)],
  'v1.payment_intent.succeeded': (paymentId, accountId, sentAt) => [new RecordPaymentTaken(accountId, paymentId, sentAt)],
  'v1.payment_intent.canceled': (paymentId, accountId, sentAt) => [new RecordHoldReleased(accountId, paymentId, sentAt)],
  'v1.refund.created': (refundId, accountId, sentAt) => [new RecordPaymentRefunded(accountId, refundId, sentAt)],
  'v1.refund.updated': (refundId, accountId, sentAt) => [new RecordPaymentRefunded(accountId, refundId, sentAt)],
  'v1.refund.failed': (refundId, accountId, sentAt) => [new RecordRefundFailed(accountId, refundId, sentAt)],
  'v1.charge.dispute.funds_withdrawn': (disputeId, accountId, sentAt) => [new RecordPaymentDisputed(accountId, disputeId, sentAt)],
  'v1.charge.dispute.closed': (disputeId, accountId, sentAt) => [new RecordDisputeWon(accountId, disputeId, sentAt), new RecordDisputeLost(accountId, disputeId, sentAt)],
};

@Controller('webhooks/stripe')
@UseGuards(StripeSignatureGuard)
export class StripeWebhooksController {
  constructor(
    private readonly commands: CommandGateway,
    private readonly conflicts: ConflictRetries,
  ) {}

  @Post('accounts')
  @DeliveredTo('accounts')
  @HttpCode(HttpStatus.OK)
  async accountEvent(@Body(shapeOf(AccountEvent)) event: z.infer<typeof AccountEvent>): Promise<void> {
    if (event.related_object.type === AN_ACCOUNT) {
      await this.commands.execute(new DetectPaymentAccountUpdate(event.id, event.related_object.id));
    }
  }

  @Post('payments')
  @DeliveredTo('payments')
  @UseFilters(PaymentNotTakenFilter, PaymentWithoutOrderIdFilter)
  @HttpCode(HttpStatus.OK)
  async paymentEvent(@Body(shapeOf(PaymentEvent)) event: PaymentEvent): Promise<void> {
    for (const command of commandsFor[event.type](event.related_object.id, event.context, event.created)) {
      await this.conflicts.run(() => this.commands.execute(command));
    }
  }
}
