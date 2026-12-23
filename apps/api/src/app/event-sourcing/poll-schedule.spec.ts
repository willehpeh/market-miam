import { afterEach, describe, expect, it, vi } from 'vitest';
import { EMPTY, Observable, Subject } from 'rxjs';
import { Checkpoints, InMemoryCheckpoints, InMemoryEventStore, Poke } from '@market-miam/event-sourcing';
import { FakeEventHandler } from '@market-miam/testing';
import { PollSchedule } from './poll-schedule';

const pokedWithTicks: (pokes: Observable<Poke>, checkpoints: Checkpoints) => { pokes(): Observable<Poke> } = () => ({
  pokes: () => EMPTY,
});

// The contract every profile composes against. Emissions mean "poll now";
// Subscriptions subscribes one pipeline per consumer to this stream.
describe('PollSchedule', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('pokes immediately on subscribe — the leading backstop tick', async () => {
    vi.useFakeTimers();
    let pokes = 0;
    const subscription = PollSchedule.pokedWithBackstop(new Subject<Poke>(), 30000)
      .pokes()
      .subscribe(() => pokes++);

    await vi.advanceTimersByTimeAsync(0);
    expect(pokes).toBe(1);
    subscription.unsubscribe();
  });

  it('keeps ticking at the backstop interval', async () => {
    vi.useFakeTimers();
    let pokes = 0;
    const subscription = PollSchedule.pokedWithBackstop(new Subject<Poke>(), 30000)
      .pokes()
      .subscribe(() => pokes++);

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(30000);
    expect(pokes).toBe(2);
    subscription.unsubscribe();
  });

  it('passes a poke through without waiting for the backstop', async () => {
    vi.useFakeTimers();
    let pokes = 0;
    const source = new Subject<Poke>();
    const subscription = PollSchedule.pokedWithBackstop(source, 30000)
      .pokes()
      .subscribe(() => pokes++);
    await vi.advanceTimersByTimeAsync(0);

    source.next(Poke.forEveryone());
    expect(pokes).toBe(2); // leading tick + the poke, no timer advance needed
    subscription.unsubscribe();
  });

  it('ticks for everyone at first and every fifth minute, and in between for the subscriptions behind the head', async () => {
    vi.useFakeTimers();
    const store = new InMemoryEventStore();
    store.seedWith('stream-1', [{ type: 'Thing', payload: {}, version: 1 }]);
    const checkpoints = new InMemoryCheckpoints(store);
    await checkpoints.named('at-the-head').advance(0, 1);
    const woken: string[][] = [];
    const subscription = pokedWithTicks(EMPTY, checkpoints)
      .pokes()
      .subscribe((poke) => woken.push(['at-the-head', 'behind'].filter((name) => poke.wakes(name, new FakeEventHandler([])))));

    await vi.advanceTimersByTimeAsync(5 * 60_000);

    const everyone = ['at-the-head', 'behind'];
    expect(woken).toEqual([everyone, ['behind'], ['behind'], ['behind'], ['behind'], everyone]);
    subscription.unsubscribe();
  });

  it('never() never pokes', async () => {
    vi.useFakeTimers();
    let pokes = 0;
    PollSchedule.never()
      .pokes()
      .subscribe(() => pokes++);

    await vi.advanceTimersByTimeAsync(600_000);
    expect(pokes).toBe(0);
  });
});
