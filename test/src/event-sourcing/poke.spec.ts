import { describe, expect, it } from 'vitest';
import { Poke, Progress } from '@market-miam/event-sourcing';
import { FakeEventHandler } from './fake-event-handler';

describe('Poke', () => {
  const subscriptions = {
    'of-things': new FakeEventHandler(['Thing']),
    'of-others': new FakeEventHandler(['Other']),
  };

  const wokenBy = (poke: Poke) =>
    Object.entries(subscriptions)
      .filter(([name, handler]) => poke.wakes(name, handler))
      .map(([name]) => name);

  it('for a type wakes only the subscriptions that handle it', () => {
    expect(wokenBy(Poke.forType('Thing'))).toEqual(['of-things']);
  });

  it('for everyone wakes every subscription', () => {
    expect(wokenBy(Poke.forEveryone())).toEqual(['of-things', 'of-others']);
  });

  it('for those behind wakes only the subscriptions behind the head of the log', () => {
    const progress = new Progress(3, new Map([['of-things', 3], ['of-others', 2]]));

    expect(wokenBy(Poke.forThoseBehind(progress))).toEqual(['of-others']);
  });
});
