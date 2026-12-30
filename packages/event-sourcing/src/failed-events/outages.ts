type ErrorClass = abstract new (...args: never[]) => Error;

export class Outages {
  private readonly classes: ErrorClass[] = [];

  static of(...classes: ErrorClass[]): Outages {
    const outages = new Outages();
    outages.add(...classes);
    return outages;
  }

  add(...classes: ErrorClass[]): void {
    this.classes.push(...classes);
  }

  include(error: unknown): boolean {
    return this.classes.some((outage) => error instanceof outage);
  }
}
