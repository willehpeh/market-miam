export interface Option<T> {
  orElse<U>(alternative: () => U): T | U;
}

export class Some<T> implements Option<T> {
  constructor(private readonly _value: T) {}

  orElse(): T {
    return this._value;
  }
}

export class None implements Option<never> {
  orElse<U>(alternative: () => U): U {
    return alternative();
  }
}

export const Option = {
  of<T>(value: T | undefined): Option<T> {
    return value === undefined ? new None() : new Some(value);
  },
};
