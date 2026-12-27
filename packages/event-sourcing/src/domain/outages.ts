type ErrorClass = abstract new (...args: never[]) => Error;

export class Outages {
  private readonly classes: ErrorClass[] = [];

  add(...classes: ErrorClass[]): void {
    this.classes.push(...classes);
  }

  include(error: unknown): boolean {
    return this.classes.some((outage) => error instanceof outage);
  }
}
