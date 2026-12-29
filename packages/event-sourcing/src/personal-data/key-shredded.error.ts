import { KeyName } from './key-name';

export class KeyShreddedError extends Error {
  constructor(name: KeyName) {
    super(`The key "${name.value()}" was shredded`);
    this.name = 'KeyShreddedError';
  }
}
