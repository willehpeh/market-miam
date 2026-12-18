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
});
