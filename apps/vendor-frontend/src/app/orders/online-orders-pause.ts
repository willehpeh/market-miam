import { formatTime } from '../core/french-date';

export type OnlineOrdersPauseView = { kind: 'timed'; since: string; until: string } | { kind: 'until-resumed'; since: string } | { kind: 'none' };

export const NO_PAUSE: OnlineOrdersPauseView = { kind: 'none' };

const PARIS_TIME = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export class OnlineOrdersPause {
  constructor(private readonly view: OnlineOrdersPauseView) {}

  isPausedAt(time: string): boolean {
    switch (this.view.kind) {
      case 'timed':
        return this.parisTimeOf(this.view.until) > time;
      case 'until-resumed':
        return true;
      case 'none':
        return false;
    }
  }

  wasSetBefore(time: string | undefined): boolean {
    return this.view.kind !== 'none' && time !== undefined && this.parisTimeOf(this.view.since) < time;
  }

  lastsUntil(time: string | undefined): boolean {
    return this.view.kind === 'timed' && this.parisTimeOf(this.view.until) === time;
  }

  until(): string | undefined {
    return this.view.kind === 'timed' ? formatTime(this.parisTimeOf(this.view.until)) : undefined;
  }

  private parisTimeOf(instant: string): string {
    return PARIS_TIME.format(new Date(instant));
  }
}
