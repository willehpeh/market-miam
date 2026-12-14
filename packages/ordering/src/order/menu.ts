import { BasketLine } from './basket-line';
import { BasketRefusedError } from './basket-refused.error';
import { Offering } from './offering';
import { OrderLine } from './order-line';

export class Menu {
  constructor(private readonly offerings: Offering[] = []) {}

  offersAll(lines: BasketLine[]): boolean {
    return lines.every(line => this.offeringFor(line) !== undefined);
  }

  lineFor(line: BasketLine): OrderLine {
    const offering = this.offeringFor(line);
    if (offering === undefined) {
      throw new BasketRefusedError('sold-out');
    }
    return offering.lineFor(line);
  }

  private offeringFor(line: BasketLine): Offering | undefined {
    return this.offerings.find(offering => offering.isFor(line));
  }
}
