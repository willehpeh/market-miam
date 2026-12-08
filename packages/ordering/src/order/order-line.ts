import { BasketLine } from './basket-line';

export type OrderLine = BasketLine & {
  name: string;
  unitPrice: number;
  vatBasisPoints?: number;
};
