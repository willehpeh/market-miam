import { signal } from '@angular/core';
import { VatRate } from './vat-rate';

export class RatePick {
  readonly chosen = signal(VatRate.fromBasisPoints(550));
  readonly other = signal(false);
  readonly otherText = signal('');
  readonly refused = signal(false);

  startAt(rate: VatRate): void {
    this.chosen.set(rate);
    this.other.set(false);
    this.otherText.set('');
    this.refused.set(false);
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
    this.refused.set(!rate);
    return rate;
  }
}
