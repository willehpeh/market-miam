import { formatTime } from '../core/french-date';

export type OnlineOrdersPauseView = { kind: 'timed'; until: string } | { kind: 'until-resumed' } | { kind: 'none' };

export const NO_PAUSE: OnlineOrdersPauseView = { kind: 'none' };

const PARIS_TIME = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export class OnlineOrdersPause {
  constructor(private readonly view: OnlineOrdersPauseView) {}

  isPausedAt(time: string): boolean {
    switch (this.view.kind) {
      case 'timed':
        return this.endsAt(this.view.until) > time;
      case 'until-resumed':
        return true;
      case 'none':
        return false;
    }
  }

  lastsUntil(time: string | undefined): boolean {
    return this.view.kind === 'timed' && this.endsAt(this.view.until) === time;
  }

  until(): string | undefined {
    return this.view.kind === 'timed' ? formatTime(this.endsAt(this.view.until)) : undefined;
  }

  private endsAt(until: string): string {
    return PARIS_TIME.format(new Date(until));
  }
}
