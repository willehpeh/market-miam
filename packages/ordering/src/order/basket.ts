import { BasketLine, BasketLineSnapshot } from './basket-line';
import { MalformedBasketError } from './malformed-basket.error';

export class Basket {
  private readonly _lines: BasketLine[];

  constructor(lines: BasketLineSnapshot[]) {
    if (lines.length === 0 || lines.some((line) => line.quantity < 1)) {
      throw new MalformedBasketError();
    }
    this._lines = lines.map((line) => BasketLine.from(line));
  }

  lines(): BasketLine[] {
    return this._lines;
  }
}
