import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OrdersFacade } from './orders.facade';
import { provideOrders } from './orders.providers';
import { OrderChanges } from './order-changes';
import { FakeOrderChanges } from './fake.order-changes';
import { OrderSound } from './order-sound';
import { FakeOrderSound } from './fake.order-sound';
import { CodeSound } from './code-sound';
import { FakeCodeSound } from './fake.code-sound';
import { CodeAnswer } from './code-entry';
import { provideNotifications } from '../core/notifications/notifications.providers';

class CodesHeard {
  readonly sound = new FakeCodeSound();
  readonly orderSound = new FakeOrderSound();
  private readonly orders: OrdersFacade;
  private readonly api: HttpTestingController;

  constructor() {
    TestBed.configureTestingModule({
      providers: [
        provideStore(),
        provideOrders(),
        provideNotifications(),
        { provide: OrderChanges, useValue: new FakeOrderChanges() },
        { provide: OrderSound, useValue: this.orderSound },
        { provide: CodeSound, useValue: this.sound },
        provideHttpClientTesting(),
      ],
    });
    this.orders = TestBed.inject(OrdersFacade);
    this.api = TestBed.inject(HttpTestingController);
  }

  codeIsAnswered(answer: CodeAnswer): this {
    this.orders.enterCode('market-1', '123456');
    this.api.expectOne('/api/orders/today/market-1/enter-code').flush(answer);
    return this;
  }

  heard(): [number, number] {
    return [this.sound.timesConfirmed(), this.sound.timesRefused()];
  }
}

const AN_ORDER = { number: 12, lines: [{ name: 'Bourguignon', quantity: 1 }] };

describe('The code sound', () => {
  it('confirms a right code, once', () => {
    const codes = new CodesHeard().codeIsAnswered({ outcome: 'collected', order: AN_ORDER });

    expect(codes.heard()).toEqual([1, 0]);
  });

  it.each([
    ['an order already handed over', { outcome: 'already-collected', order: AN_ORDER }],
    ['an order refunded', { outcome: 'refunded', order: AN_ORDER }],
    ['a code matching no order', { outcome: 'unmatched' }],
  ] as const)('refuses %s, once', (_, answer) => {
    const codes = new CodesHeard().codeIsAnswered(answer);

    expect(codes.heard()).toEqual([0, 1]);
  });

  it('plays nothing while the order sound is muted', () => {
    const codes = new CodesHeard();
    codes.orderSound.mute();

    codes.codeIsAnswered({ outcome: 'collected', order: AN_ORDER });

    expect(codes.heard()).toEqual([0, 0]);
  });
});
