import { formatTime } from '../core/french-date';
import { Euros } from '../core/euros';

export interface ListedOrderLineView {
  name: string;
  quantity: number;
  dishId?: string;
  variantId?: string;
}

const JUST_NOW = '24:00';

export type UnsentAnswer = 'accept' | 'refuse';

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
  unsentAnswer?: UnsentAnswer;
  failedToSend?: true;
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

  asksFor({ dishId, variantId }: { dishId: string; variantId?: string }): boolean {
    return this.view.lines.some((line) => line.dishId === dishId && (variantId === undefined || line.variantId === variantId));
  }

  total(): Euros {
    return Euros.ofCents(this.view.total);
  }

  answerBy(): string {
    return formatTime(this.view.answerBy);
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

  state(): string {
    return this.view.state;
  }

  awaitsAnswer(): boolean {
    return this.view.state === 'awaiting-answer';
  }

  isToAnswer(): boolean {
    return this.awaitsAnswer() && !this.hasUnsentAnswer();
  }

  hasUnsentAnswer(): boolean {
    return this.view.unsentAnswer !== undefined;
  }

  acceptIsUnsent(): boolean {
    return this.view.unsentAnswer === 'accept';
  }

  refusalIsUnsent(): boolean {
    return this.view.unsentAnswer === 'refuse';
  }

  failedToSend(): boolean {
    return this.view.failedToSend === true;
  }

  awaitsDismissal(): boolean {
    return ['cancelled', 'expired', 'released', 'captured-by-hand', 'withdrawn'].includes(this.view.state);
  }

  fellThroughOnceAccepted(): boolean {
    return this.awaitsDismissal() && this.wasAccepted();
  }

  fellThroughUnanswered(): boolean {
    return this.awaitsDismissal() && !this.wasAccepted();
  }

  wasAccepted(): boolean {
    return this.view.acceptedAt !== undefined;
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

  awaitsHandOver(): boolean {
    return ['accepted', 'paid'].includes(this.view.state);
  }

  isToPrepare(): boolean {
    return this.awaitsHandOver() || this.acceptIsUnsent();
  }

  newestHandedOverFirst(other: ListedOrder): number {
    return (other.view.collectedAt ?? JUST_NOW).localeCompare(this.view.collectedAt ?? JUST_NOW);
  }

  minutesToAnswerAt(now: string): number {
    return Math.max(0, this.minutesOf(this.view.answerBy) - this.minutesOf(now));
  }

  oldestFirst(other: ListedOrder): number {
    return this.view.number - other.view.number;
  }

  dishCount(): number {
    return this.view.lines.reduce((count, line) => count + line.quantity, 0);
  }

  oldestAcceptedFirst(other: ListedOrder): number {
    return (this.view.acceptedAt ?? JUST_NOW).localeCompare(other.view.acceptedAt ?? JUST_NOW) || this.view.number - other.view.number;
  }

  private minutesOf(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private timeOf(at: string | undefined): string | undefined {
    return at && formatTime(at);
  }
}
