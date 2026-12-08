import { Command } from '@nestjs/cqrs';

type SetVatRatesParams = {
  vendorId: string;
  usualVatBasisPoints: number;
  dishVatBasisPoints: Record<string, number>;
};

export class SetVatRates extends Command<void> {
  readonly vendorId: string;
  readonly usualVatBasisPoints: number;
  readonly dishVatBasisPoints: Record<string, number>;

  constructor(params: SetVatRatesParams) {
    super();
    this.vendorId = params.vendorId;
    this.usualVatBasisPoints = params.usualVatBasisPoints;
    this.dishVatBasisPoints = params.dishVatBasisPoints;
  }
}
