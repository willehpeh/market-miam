import { DataKey } from './data-key';
import { DecryptionKey } from './decryption-key';
import { KeyName } from './key-name';
import { ShreddedKey } from './shredded-key';

export class FoundKeys {
  constructor(private readonly materials: ReadonlyMap<string, Buffer>) {}

  keyFor(name: KeyName): DecryptionKey {
    const material = this.materials.get(name.value());
    return material ? new DataKey(material) : new ShreddedKey();
  }
}
