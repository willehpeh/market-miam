import { TimerOrderChanges } from './timer.order-changes';

describe('TimerOrderChanges', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('says every 15 seconds that the orders may have changed', () => {
    let said = 0;
    const listening = new TimerOrderChanges().changes().subscribe(() => (said += 1));

    vi.advanceTimersByTime(14_999);
    const before = said;
    vi.advanceTimersByTime(1);

    expect([before, said]).toEqual([0, 1]);
    listening.unsubscribe();
  });
});
