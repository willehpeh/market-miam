import { formatTime } from '../core/french-date';
import { Euros } from '../core/euros';

export interface ListedOrderLineView {
  name: string;
  quantity: number;
}

export type HeldAnswer = 'accept' | 'refuse';

export const STATE_ONCE_TAKEN: Record<HeldAnswer, string> = { accept: 'accepted', refuse: 'refused' };

const STATE_AS_REFUSED: Record<string, string> = { 'already-accepted': 'accepted' };

export function stateAsRefused(refused: string): string {
  return STATE_AS_REFUSED[refused] ?? refused;
}

export interface ListedOrderView {
  orderId: string;
  number: number;
  lines: ListedOrderLineView[];
  total: number;
  receivedAt: string;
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

  answerUnsent(): boolean {
    return this.view.unsent === true;
  }

  closedUnanswered(): boolean {
    return ['cancelled', 'expired'].includes(this.view.state);
  }

  wasCancelled(): boolean {
    return this.view.state === 'cancelled';
  }

  awaitsHandOver(): boolean {
    return ['accepted', 'paid'].includes(this.view.state);
  }
}
