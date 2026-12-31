import { None, Option, Some } from '@market-miam/common';

describe('Option', () => {
  it('answers the alternative when it has no value', () => {
    const none: Option<string> = new None();

    expect(none.orElse(() => 'alternative')).toBe('alternative');
  });

  it('answers its value when it has one, and never asks for the alternative', () => {
    const some: Option<string> = new Some('value');

    expect(some.orElse(() => expect.fail('the alternative was asked for'))).toBe('value');
  });
});
