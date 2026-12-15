import { CollectionCode, CollectionCodes } from '@market-miam/ordering';

type Draw = (below: number) => number;

export class RandomCollectionCodes implements CollectionCodes {
  constructor(private readonly draw: Draw) {}

  next(): CollectionCode {
    return new CollectionCode(String(this.draw(1_000_000)).padStart(6, '0'));
  }
}
