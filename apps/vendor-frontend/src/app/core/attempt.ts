import { signal } from '@angular/core';
import { FieldState } from '@angular/forms/signals';

export class Attempt<Tried> {
  private readonly tried = signal<Tried | null>(null);

  record(tried: Tried): void {
    this.tried.set(tried);
  }

  made(): boolean {
    return this.tried() !== null;
  }

  matches<Value>(value: Value, read: (tried: Tried) => Value | undefined): boolean {
    const tried = this.tried();
    return tried !== null && read(tried) === value;
  }

  flags<Value>(field: FieldState<Value>, read: (tried: Tried) => Value | undefined): boolean {
    return field.invalid() && this.matches(field.value(), read);
  }
}
