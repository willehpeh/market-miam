import { CustomerNameTooLongError } from './customer-name-too-long.error';

const LONGEST = 50;

export class CustomerName {
  private readonly name: string | undefined;

  constructor(typed: string | undefined) {
    const trimmed = typed?.trim() ?? '';
    if (trimmed.length > LONGEST) {
      throw new CustomerNameTooLongError();
    }
    this.name = trimmed || undefined;
  }

  value(): string | undefined {
    return this.name;
  }
}
