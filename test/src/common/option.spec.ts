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

  it('answers its value changed, when it has one', () => {
    const some: Option<string> = new Some('value');

    expect(some.map((value) => value.length).orElse(() => 'alternative')).toBe(5);
  });

  it('still answers the alternative once changed, when it has no value', () => {
    const none: Option<string> = new None();

    expect(none.map((value) => value.length).orElse(() => 'alternative')).toBe('alternative');
  });
});
