const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

export class DayAtMarket {
  constructor(
    private readonly date: string,
    private readonly market: string,
  ) {}

  value(): string {
    return `${DAY.format(new Date(`${this.date}T12:00:00Z`))} (${this.market})`;
  }
}
