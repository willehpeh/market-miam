import { BasketLine } from './basket-line';
import { DishId } from './dish-id';
import { Variant } from './variant';
import { MalformedBasketError } from './malformed-basket.error';

export class Basket {
  constructor(private readonly _lines: BasketLine[]) {
    if (_lines.length === 0 || _lines.some(line => line.quantity < 1)) {
      throw new MalformedBasketError();
    }
    _lines.forEach(({ dishId }) => new DishId(dishId));
    _lines.forEach(({ variant }) => variant === undefined || new Variant(variant));
  }

  lines(): BasketLine[] {
    return this._lines;
  }
}
