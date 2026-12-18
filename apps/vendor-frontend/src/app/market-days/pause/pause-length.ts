import { formatTime } from '../../core/french-date';

const STEP = 5;

export class PauseLength {
  static readonly OFFERED_FIRST = 15;

  constructor(
    private readonly chosen: number,
    private readonly from: string,
    private readonly marketEnd: string | undefined,
  ) {}

  minutes(): number {
    return Math.max(STEP, Math.min(this.chosen, this.minutesLeft()));
  }

  longer(): PauseLength {
    return new PauseLength(this.minutes() + STEP, this.from, this.marketEnd);
  }

  shorter(): PauseLength {
    return new PauseLength(this.minutes() - STEP, this.from, this.marketEnd);
  }

  isShortest(): boolean {
    return this.minutes() === STEP;
  }

  lastsToTheEnd(): boolean {
    return this.minutes() >= this.minutesLeft();
  }

  resumesAt(): string {
    const at = minutesInto(this.from) + this.minutes();
    return formatTime(`${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`);
  }

  private minutesLeft(): number {
    return this.marketEnd ? minutesInto(this.marketEnd) - minutesInto(this.from) : Infinity;
  }
}

function minutesInto(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}
