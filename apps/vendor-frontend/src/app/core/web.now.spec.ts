import { TestBed } from '@angular/core/testing';
import { WebNow } from './web.now';

describe('WebNow', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('tells the time in Paris, whatever the phone’s time zone', () => {
    vi.setSystemTime(new Date('2026-12-18T10:49:00Z'));

    const now = TestBed.runInInjectionContext(() => new WebNow());

    expect(now.time()()).toBe('11:49');
  });

  it('ticks every 15 seconds', () => {
    vi.setSystemTime(new Date('2026-12-18T10:48:50Z'));
    const now = TestBed.runInInjectionContext(() => new WebNow());

    vi.advanceTimersByTime(15_000);

    expect(now.time()()).toBe('11:49');
  });
});
