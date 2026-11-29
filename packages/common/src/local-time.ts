import { DomainError, EmptyValueError } from './errors';

export class InvalidTimeError extends DomainError {
  override readonly name = 'InvalidTimeError';

  constructor() {
    super('Time must be in HH:mm format (24-hour)');
  }
}

export class LocalTime {
  private static readonly FORMAT = /^([01]\d|2[0-3]):[0-5]\d$/;

  private readonly _value: string;

  constructor(value: string) {
    const trimmed = value.trim();
    if (!trimmed) {
      throw new EmptyValueError();
    }
    if (!LocalTime.FORMAT.test(trimmed)) {
      throw new InvalidTimeError();
    }
    this._value = trimmed;
  }

  static startOfDay(): LocalTime {
    return new LocalTime('00:00');
  }

  static endOfDay(): LocalTime {
    return new LocalTime('23:59');
  }

  isAfter(other: LocalTime): boolean {
    return this._value > other._value;
  }

  value(): string {
    return this._value;
  }
}
