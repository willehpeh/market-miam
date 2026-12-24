import { WrongCodeAlarmSnapshot } from '@market-miam/ordering';
import { AlarmPage } from './alarm-page';
import { AlarmedStall } from './alarmed-stall';
import { EmailWords } from './brevo-email';

export class WrongCodeAlarmEmail implements EmailWords {
  private readonly page: AlarmPage;

  constructor(
    private readonly stall: AlarmedStall,
    alarm: WrongCodeAlarmSnapshot,
  ) {
    this.page = new AlarmPage('Eight wrong codes entered in one market day', [
      ...stall.whereOn(alarm.date),
      'The vendor entered eight codes that match no paid order. No further alarm is sent for this market day.',
    ]);
  }

  subject(): string {
    return `Alarm: wrong codes at ${this.stall.subdomain()}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
