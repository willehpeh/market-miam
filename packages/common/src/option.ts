export interface Option<T> {
  orElse<U>(alternative: () => U): T | U;
  map<U>(change: (value: T) => U): Option<U>;
}

export class Some<T> implements Option<T> {
  constructor(private readonly _value: T) {}

  orElse(): T {
    return this._value;
  }

  map<U>(change: (value: T) => U): Option<U> {
    return new Some(change(this._value));
  }
}

export class None implements Option<never> {
  orElse<U>(alternative: () => U): U {
    return alternative();
  }

  map(): None {
    return this;
  }
}

export const Option = {
  of<T>(value: T | undefined): Option<T> {
    return value === undefined ? new None() : new Some(value);
  },
};
