export class Weekday {
  private static readonly WEEK = [
    new Weekday('MON', 'Lundi'),
    new Weekday('TUE', 'Mardi'),
    new Weekday('WED', 'Mercredi'),
    new Weekday('THU', 'Jeudi'),
    new Weekday('FRI', 'Vendredi'),
    new Weekday('SAT', 'Samedi'),
    new Weekday('SUN', 'Dimanche'),
  ];

  private constructor(
    private readonly code: string,
    private readonly name: string,
  ) {}

  static all(): readonly Weekday[] {
    return Weekday.WEEK;
  }

  static named(code: string): readonly Weekday[] {
    return Weekday.WEEK.filter((weekday) => weekday.is(code));
  }

  static daysAfterSunday(days: number): Weekday {
    return Weekday.WEEK[(days + 6) % 7];
  }

  is(code: string): boolean {
    return this.code === code;
  }

  equals(other: Weekday): boolean {
    return this.code === other.code;
  }

  daysFromMonday(): number {
    return Weekday.WEEK.indexOf(this);
  }

  value(): string {
    return this.code;
  }

  label(): string {
    return this.name;
  }

  initial(): string {
    return this.name.charAt(0);
  }

  abbreviation(): string {
    return this.name.slice(0, 3);
  }
}
