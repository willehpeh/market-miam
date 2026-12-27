export class FailureCause {
  private constructor(
    readonly type: string,
    readonly code?: string,
  ) {}

  static unknown(): FailureCause {
    return new FailureCause('unknown');
  }

  static of(failure: unknown): FailureCause {
    const { name, code } = Object(failure) as { name?: string; code?: string };
    return new FailureCause(name ?? 'unknown', code);
  }
}
