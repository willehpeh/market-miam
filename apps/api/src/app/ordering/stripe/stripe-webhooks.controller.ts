import { Body, Controller, HttpCode, HttpStatus, Post, UseFilters, UseGuards } from '@nestjs/common';
import { Command } from '@nestjs/cqrs';
import { z } from 'zod';
import { Clock } from '@market-miam/common';
import { CommandGateway } from '@market-miam/event-sourcing';
import { DetectPaymentAccountUpdate, PlaceOrder, RecordDisputeLost, RecordDisputeWon, RecordHoldReleased, RecordPaymentDisputed, RecordPaymentRefunded, RecordPaymentTaken, RecordRefundFailed } from '@market-miam/ordering';
import { shapeOf } from '../../shape-of.pipe';
import { PAYMENT_EVENT_TYPES } from './payment-event-types';
import { PaymentNotTakenFilter } from './payment-not-taken.filter';
import { PaymentWithoutOrderIdFilter } from './payment-without-order-id.filter';
import { DeliveredTo, StripeSignatureGuard } from './stripe-signature.guard';

const AccountEvent = z.object({ id: z.string(), related_object: z.object({ id: z.string() }) });
const PaymentEvent = z.object({
  type: z.enum(PAYMENT_EVENT_TYPES),
  context: z.string(),
  related_object: z.object({ id: z.string() }),
});

type PaymentEvent = z.infer<typeof PaymentEvent>;

const commandsFor: Record<PaymentEvent['type'], (objectId: string, accountId: string, receivedAt: string) => Command<void>[]> = {
  'v1.checkout.session.completed': (checkoutId, accountId, receivedAt) => [new PlaceOrder(checkoutId, accountId, receivedAt)],
  'v1.payment_intent.succeeded': (paymentId, accountId, receivedAt) => [new RecordPaymentTaken(accountId, paymentId, receivedAt)],
  'v1.payment_intent.canceled': (paymentId, accountId, receivedAt) => [new RecordHoldReleased(accountId, paymentId, receivedAt)],
  'v1.refund.created': (refundId, accountId, receivedAt) => [new RecordPaymentRefunded(accountId, refundId, receivedAt)],
  'v1.refund.updated': (refundId, accountId, receivedAt) => [new RecordPaymentRefunded(accountId, refundId, receivedAt)],
  'v1.refund.failed': (refundId, accountId, receivedAt) => [new RecordRefundFailed(accountId, refundId, receivedAt)],
  'v1.charge.dispute.funds_withdrawn': (disputeId, accountId, receivedAt) => [new RecordPaymentDisputed(accountId, disputeId, receivedAt)],
  'v1.charge.dispute.closed': (disputeId, accountId, receivedAt) => [new RecordDisputeWon(accountId, disputeId, receivedAt), new RecordDisputeLost(accountId, disputeId, receivedAt)],
};

@Controller('webhooks/stripe')
@UseGuards(StripeSignatureGuard)
export class StripeWebhooksController {
  constructor(
    private readonly commands: CommandGateway,
    private readonly clock: Clock,
  ) {}

  @Post('accounts')
  @DeliveredTo('accounts')
  @HttpCode(HttpStatus.OK)
  async accountEvent(@Body(shapeOf(AccountEvent)) event: z.infer<typeof AccountEvent>): Promise<void> {
    await this.commands.execute(new DetectPaymentAccountUpdate(event.id, event.related_object.id));
  }

  @Post('payments')
  @DeliveredTo('payments')
  @UseFilters(PaymentNotTakenFilter, PaymentWithoutOrderIdFilter)
  @HttpCode(HttpStatus.OK)
  async paymentEvent(@Body(shapeOf(PaymentEvent)) event: PaymentEvent): Promise<void> {
    for (const command of commandsFor[event.type](event.related_object.id, event.context, this.clock.now().value())) {
      await this.commands.execute(command);
    }
  }
}
