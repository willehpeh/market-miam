import { DomainEvent } from '@market-miam/event-sourcing';

export type VatRatesSet = DomainEvent<'VatRatesSet', {
  usualVatBasisPoints: number;
  dishVatBasisPoints: Record<string, number>;
}>;
