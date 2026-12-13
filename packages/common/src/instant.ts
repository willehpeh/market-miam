import { InvalidInstantError } from './errors';
import { LocalDate } from './local-date';
import { LocalDateTime } from './local-date-time';
import { LocalTime } from './local-time';

export class Instant {

  private static readonly ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

  private readonly _value: string;

  static fromParis(wallClock: LocalDateTime): Instant {
    const asUtc = new Instant(`${wallClock.date().value()}T${wallClock.time().value()}:00.000Z`);
    return asUtc.plusMinutes(-wallClock.millisUntil(asUtc.inParis()) / 60_000);
  }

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

  isBefore(other: Instant): boolean {
    return Date.parse(this._value) < Date.parse(other._value);
  }

  secondsUntil(later: Instant): number {
    return (Date.parse(later._value) - Date.parse(this._value)) / 1000;
  }

  // ponytail: Europe/Paris is the single-region calendar constant; becomes a Market timezone
  // attribute when multi-region. h23 avoids the ICU 24:00 midnight quirk, which LocalTime
  // rejects outright.
  inParis(): LocalDateTime {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(new Date(this._value));
    const at = (type: string) => parts.find(part => part.type === type)?.value ?? '';
    return new LocalDateTime(
      new LocalDate(`${at('year')}-${at('month')}-${at('day')}`),
      new LocalTime(`${at('hour')}:${at('minute')}`),
    );
  }

  value(): string {
    return this._value;
  }
}

