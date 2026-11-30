import { EmptyValueError } from './errors';

export class ImageReference {
  private readonly _value: string;

  constructor(value: string) {
    const trimmed = value.trim();
    if (!trimmed) {
      throw new EmptyValueError();
    }
    this._value = trimmed;
  }

  static uploaded(version: number, publicId: string): ImageReference {
    return new ImageReference(`v${version}/${publicId}`);
  }

  value(): string {
    return this._value;
  }
}
