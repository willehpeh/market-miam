import { describe, expect, it } from 'vitest';
import { EmptyValueError } from '@market-miam/common';
import { KeyName } from '@market-miam/event-sourcing';

class AmbiguousKeyNameError extends Error {}

describe('KeyName', () => {
  it('refuses an empty subject', () => {
    expect(() => new KeyName('')).toThrow(EmptyValueError);
  });

  it('refuses an empty scope', () => {
    expect(() => new KeyName('vendor-1', '')).toThrow(EmptyValueError);
  });

  it('refuses a subject that holds a colon, which would read as a scoped name', () => {
    expect(() => new KeyName('vendor-1:legal')).toThrow(AmbiguousKeyNameError);
  });
});
