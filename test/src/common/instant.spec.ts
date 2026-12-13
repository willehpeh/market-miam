import { Instant, InvalidInstantError, LocalDate, LocalDateTime, LocalTime } from '@market-miam/common';

describe('Instant', () => {
  it('should create with a valid ISO string', () => {
    const validInstantString = '2026-06-13T20:33:19.632Z';
    const instant = new Instant(validInstantString);

    expect(instant.value()).toBe(validInstantString);
  });

  it('should create with a valid ISO string on a leap day', () => {
    const leapDayInstantString = '2024-02-29T20:33:19.632Z';
    const instant = new Instant(leapDayInstantString);

    expect(instant.value()).toBe(leapDayInstantString);
  });

  it.each([
    ['no trailing Z', '2026-06-13T20:33:19.632'],
    ['no milliseconds', '2026-06-13T20:33:19Z'],
    ['a space instead of T', '2026-06-13 20:33:19.632Z'],
    ['slash date separators', '2026/06/13T20:33:19.632Z'],
    ['a missing time component', '2026-06-13Z'],
    ['too few millisecond digits', '2026-06-13T20:33:19.63Z'],
    ['trailing characters', '2026-06-13T20:33:19.632Z '],
    ['a non-date string', 'not-a-date'],
    ['an empty string', ''],
  ])('should fail with an ISO string with %s', (_, invalidInstantString) => {
    expect(() => new Instant(invalidInstantString)).toThrow(InvalidInstantError);
  });

  it.each([
    ['a zero month', '2026-00-13T20:33:19.632Z'],
    ['a month past December', '2026-13-13T20:33:19.632Z'],
    ['a zero day', '2026-06-00T20:33:19.632Z'],
    ['a day past the end of the month', '2026-06-31T20:33:19.632Z'],
    ['a non-existent leap day', '2025-02-29T20:33:19.632Z'],
    ['a day past the end of February', '2026-02-30T20:33:19.632Z'],
    ['an hour past 23', '2026-06-13T24:33:19.632Z'],
    ['a minute past 59', '2026-06-13T20:60:19.632Z'],
    ['a second past 59', '2026-06-13T20:33:60.632Z'],
  ])('should fail with a well-formed but impossible date-time with %s', (_, invalidInstantString) => {
    expect(() => new Instant(invalidInstantString)).toThrow(InvalidInstantError);
  });

  describe('inParis', () => {
    it.each([
      ['in winter, an hour ahead of UTC', '2026-01-15T23:30:00.000Z', '2026-01-16', '00:30'],
      ['in summer, two hours ahead of UTC', '2026-06-23T22:30:00.000Z', '2026-06-24', '00:30'],
      ['at midnight, as 00:00 rather than 24:00', '2026-06-23T22:00:00.000Z', '2026-06-24', '00:00'],
      ['with single-digit months, days, hours and minutes zero-padded', '2026-05-09T07:05:00.000Z', '2026-05-09', '09:05'],
    ])('reads the date and time in Paris %s, whatever the host\'s time zone', (_, instant, date, time) => {
      const inParis = new Instant(instant).inParis();

      expect([inParis.date().value(), inParis.time().value()]).toEqual([date, time]);
    });
  });

  describe('fromParis', () => {
    it.each([
      ['in winter, an hour ahead of UTC', '2026-01-16', '14:00', '2026-01-16T13:00:00.000Z'],
      ['in summer, two hours ahead of UTC', '2026-06-24', '14:00', '2026-06-24T12:00:00.000Z'],
      ['just after midnight, on the day before in UTC', '2026-06-24', '00:30', '2026-06-23T22:30:00.000Z'],
    ])('gives the instant of a date and time in Paris %s, whatever the host\'s time zone', (_, date, time, instant) => {
      expect(Instant.fromParis(new LocalDateTime(new LocalDate(date), new LocalTime(time))).value()).toBe(instant);
    });
  });

  it.each([
    ['an earlier instant', '2026-12-09T09:59:59.999Z', true],
    ['the same instant', '2026-12-09T10:00:00.000Z', false],
    ['a later instant', '2026-12-09T10:00:00.001Z', false],
  ])('tells %s is before another', (_, instant, before) => {
    expect(new Instant(instant).isBefore(new Instant('2026-12-09T10:00:00.000Z'))).toBe(before);
  });

  it('counts the seconds until a later instant, to the millisecond', () => {
    expect(new Instant('2026-12-09T10:00:00.000Z').secondsUntil(new Instant('2026-12-09T10:06:00.500Z'))).toBe(360.5);
  });
});
