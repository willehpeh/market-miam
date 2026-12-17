import { describe, expect, it } from 'vitest';
import { EmptyValueError } from '@market-miam/common';
import { KeyName } from '@market-miam/event-sourcing';

describe('KeyName', () => {
  it('refuses an empty subject', () => {
    expect(() => new KeyName('')).toThrow(EmptyValueError);
  });

  it('refuses an empty scope', () => {
    expect(() => new KeyName('vendor-1', '')).toThrow(EmptyValueError);
  });
});
