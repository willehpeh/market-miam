import { InvalidInstantError } from './errors';

export class Instant {

  private static readonly ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

  private readonly _value: string;

  constructor(value: string) {
    if (this.isWrongShape(value) || this.isInvalidIsoString(value)) {
      throw new InvalidInstantError();
    }
    this._value = value;
  }

  private isInvalidIsoString(value: string) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) || parsed.toISOString() !== value;
  }

  private isWrongShape(value: string) {
    return !Instant.ISO_INSTANT.test(value);
  }

  plusMinutes(minutes: number): Instant {
    return new Instant(new Date(Date.parse(this._value) + minutes * 60_000).toISOString());
  }

  value(): string {
    return this._value;
  }
}

