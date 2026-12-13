import { CollectionCode } from '../order';

export abstract class CollectionCodes {
  abstract next(): CollectionCode;
}
