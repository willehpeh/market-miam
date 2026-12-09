import { signal } from '@angular/core';
import { VatRate } from './vat-rate';

export class RatePick {
  readonly chosen = signal(VatRate.fromBasisPoints(550));
  readonly other = signal(false);
  readonly otherText = signal('');
  readonly refusal = signal<'invalid' | 'in-use' | null>(null);

  startAt(rate: VatRate | undefined): void {
    if (rate) {
      this.chosen.set(rate);
    }
    this.other.set(!rate);
    this.otherText.set('');
    this.refusal.set(null);
  }

  choose(rate: VatRate): void {
    this.chosen.set(rate);
    this.other.set(false);
  }

  chooseOther(): void {
    this.other.set(true);
  }

  isChosen(rate: VatRate): boolean {
    return !this.other() && rate.basisPoints() === this.chosen().basisPoints();
  }

  rate(): VatRate | undefined {
    const rate = this.other() ? VatRate.parse(this.otherText()) : this.chosen();
    this.refusal.set(rate ? null : 'invalid');
    return rate;
  }

  rateNotIn(inUse: (rate: VatRate) => boolean): VatRate | undefined {
    const rate = this.rate();
    if (rate && inUse(rate)) {
      this.refusal.set('in-use');
      return undefined;
    }
    return rate;
  }
}
