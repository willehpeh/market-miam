import { BasketLine } from './basket-line';

export abstract class KeptBasket {
  abstract lines(): BasketLine[];
  abstract keep(lines: BasketLine[]): void;
}
