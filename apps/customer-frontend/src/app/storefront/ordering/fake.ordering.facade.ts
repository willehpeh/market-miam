import { Signal, signal } from '@angular/core';
import { PauseViewModel } from '../storefront-view-model';
import { RefusalReason, UnsentCause } from './ordering';
import { OrderingFacade } from './ordering.facade';

export class FakeOrderingFacade implements OrderingFacade {
  readonly takingOrders: Signal<boolean>;
  private readonly failedToSend = signal(false);
  readonly unsent = this.failedToSend.asReadonly();
  private readonly cause = signal<UnsentCause | null>(null);
  readonly unsentBecause = this.cause.asReadonly();
  private readonly refusedFor = signal<RefusalReason | null>(null);
  readonly refused = this.refusedFor.asReadonly();
  private readonly pausedFor = signal<PauseViewModel | null>(null);
  readonly paused = this.pausedFor.asReadonly();
  private connected = true;
  private trouble: UnsentCause | null = null;
  private refusal: RefusalReason | null = null;
  private readonly names: (string | undefined)[] = [];

  constructor(takingOrders = false) {
    this.takingOrders = signal(takingOrders).asReadonly();
  }

  checkOut(customerName?: string): void {
    this.names.push(customerName);
    this.failedToSend.set(!this.connected);
    this.cause.set(this.trouble);
    this.refusedFor.set(this.refusal);
  }

  pauseOnlineOrders(pause: PauseViewModel): this {
    this.pausedFor.set(pause);
    return this;
  }

  loseTheConnection(): this {
    this.connected = false;
    this.trouble = 'no-answer';
    return this;
  }

  loseItsPayments(): this {
    this.trouble = 'payments-unavailable';
    return this;
  }

  breakDown(): this {
    this.trouble = 'server-fault';
    return this;
  }

  refuseTheOrder(reason: RefusalReason): this {
    this.refusal = reason;
    return this;
  }

  checkOuts(): number {
    return this.names.length;
  }

  checkedOutUnder(): (string | undefined)[] {
    return this.names;
  }
}
