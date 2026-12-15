import { describe, expect, it } from 'vitest';
import { EmptyValueError } from '@market-miam/common';
import { EventDestinationId } from './event-destination-id';

describe('An event destination’s ID', () => {
  it.each(['', '   '])('refuses %j, as a setting left empty gives', (value) => {
    expect(() => new EventDestinationId(value)).toThrow(EmptyValueError);
  });
});
