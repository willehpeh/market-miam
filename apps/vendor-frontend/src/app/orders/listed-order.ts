import { formatTime } from '../core/french-date';
import { Euros } from '../core/euros';

export interface ListedOrderLineView {
  name: string;
  quantity: number;
}

const HANDED_OVER_JUST_NOW = '24:00';

const MINUTES_OF_URGENCY = 3;

export type HeldAnswer = 'accept' | 'refuse';

export interface ListedOrderView {
  orderId: string;
  number: number;
  lines: ListedOrderLineView[];
  total: number;
  receivedAt: string;
  answerBy: string;
  acceptedAt?: string;
  cancelledAt?: string;
  collectedAt?: string;
  customerName?: string;
  state: string;
  held?: HeldAnswer;
  unsent?: true;
}

export class ListedOrder {
  constructor(private readonly view: ListedOrderView) {}

  orderId(): string {
    return this.view.orderId;
  }

  number(): number {
    return this.view.number;
  }

  lines(): ListedOrderLineView[] {
    return this.view.lines;
  }

  total(): Euros {
    return Euros.ofCents(this.view.total);
  }

  receivedAt(): string {
    return formatTime(this.view.receivedAt);
  }

  answerBy(): string {
    return formatTime(this.view.answerBy);
  }

  acceptedAt(): string | undefined {
    return this.timeOf(this.view.acceptedAt);
  }

  cancelledAt(): string | undefined {
    return this.timeOf(this.view.cancelledAt);
  }

  collectedAt(): string | undefined {
    return this.timeOf(this.view.collectedAt);
  }

  customerName(): string | undefined {
    return this.view.customerName;
  }

  awaitsAnswer(): boolean {
    return this.view.state === 'awaiting-answer';
  }

  isHeld(): boolean {
    return this.view.held !== undefined;
  }

  holdsAnAccept(): boolean {
    return this.view.held === 'accept';
  }

  unsent(): boolean {
    return this.view.unsent === true;
  }

  closedUnanswered(): boolean {
    return ['cancelled', 'expired', 'released', 'captured-by-hand', 'withdrawn'].includes(this.view.state);
  }

  wasAccepted(): boolean {
    return this.view.acceptedAt !== undefined;
  }

  wasWithdrawn(): boolean {
    return this.view.state === 'withdrawn';
  }

  wasCapturedByHand(): boolean {
    return this.view.state === 'captured-by-hand';
  }

  wasReleased(): boolean {
    return this.view.state === 'released';
  }

  wasCancelled(): boolean {
    return this.view.state === 'cancelled';
  }

  awaitsPayment(): boolean {
    return this.view.state === 'accepted';
  }

  isPaid(): boolean {
    return this.view.state === 'paid';
  }

  wasCollected(): boolean {
    return ['collected', 'collected-without-code'].includes(this.view.state);
  }

  wasCollectedWithoutCode(): boolean {
    return this.view.state === 'collected-without-code';
  }

  isUrgentAt(now: string): boolean {
    return this.awaitsAnswer() && !this.isHeld() && this.minutesOf(this.view.answerBy) - this.minutesOf(now) <= MINUTES_OF_URGENCY;
  }

  awaitsHandOver(): boolean {
    return ['accepted', 'paid'].includes(this.view.state);
  }

  newestHandedOverFirst(other: ListedOrder): number {
    return (other.view.collectedAt ?? HANDED_OVER_JUST_NOW).localeCompare(this.view.collectedAt ?? HANDED_OVER_JUST_NOW);
  }

  private minutesOf(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private timeOf(at: string | undefined): string | undefined {
    return at && formatTime(at);
  }
}
