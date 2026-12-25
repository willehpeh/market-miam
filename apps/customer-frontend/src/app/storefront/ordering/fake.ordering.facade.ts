import { Signal, signal } from '@angular/core';
import { PauseViewModel } from '../storefront-view-model';
import { RefusalReason, UnsentCause } from './ordering';
import { OrderingFacade } from './ordering.facade';

export class FakeOrderingFacade implements OrderingFacade {
  readonly takingOrders: Signal<boolean>;
  private readonly failedToSend = signal(false);
  readonly unsent = this.failedToSend.asReadonly();
  readonly unsentBecause = signal<UnsentCause | null>(null).asReadonly();
  private readonly refusedFor = signal<RefusalReason | null>(null);
  readonly refused = this.refusedFor.asReadonly();
  private readonly pausedFor = signal<PauseViewModel | null>(null);
  readonly paused = this.pausedFor.asReadonly();
  private connected = true;
  private refusal: RefusalReason | null = null;
  private readonly names: (string | undefined)[] = [];

  constructor(takingOrders = false) {
    this.takingOrders = signal(takingOrders).asReadonly();
  }

  checkOut(customerName?: string): void {
    this.names.push(customerName);
    this.failedToSend.set(!this.connected);
    this.refusedFor.set(this.refusal);
  }

  pauseOnlineOrders(pause: PauseViewModel): this {
    this.pausedFor.set(pause);
    return this;
  }

  loseTheConnection(): this {
    this.connected = false;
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
