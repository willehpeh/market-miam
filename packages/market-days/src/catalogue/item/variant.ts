import { ItemDescription } from './item-description';
import { ItemName } from './item-name';
import { Price } from './price';
import { VariantId } from './variant-id';

export class Variant {
  private readonly _name: ItemName;
  private readonly _description: ItemDescription;
  private readonly _price: Price;

  constructor(name: string, description: string, price: number, private readonly _id: VariantId) {
    this._name = new ItemName(name);
    this._description = new ItemDescription(description);
    this._price = new Price(price);
  }

  hasId(variantId: VariantId): boolean {
    return this._id.equals(variantId);
  }

  equals(other: Variant): boolean {
    return this._id.equals(other._id)
      && this._name.value() === other._name.value()
      && this._description.value() === other._description.value()
      && this._price.equals(other._price);
  }

  value(): { id: string; name: string; description: string; price: number } {
    return { id: this._id.value(), name: this._name.value(), description: this._description.value(), price: this._price.value() };
  }
}
