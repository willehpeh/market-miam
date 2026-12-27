export interface FailedEvent {
  readonly processor: string;
  readonly position: number;
  readonly tries: number;
  readonly setAsideAt: string;
  readonly error: FailureCause;
}

export interface FailureCause {
  readonly type: string;
  readonly code?: string;
}
