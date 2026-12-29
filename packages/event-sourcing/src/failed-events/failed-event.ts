export interface FailedEvent {
  readonly processor: string;
  readonly position: number;
  readonly tries: number;
  readonly setAsideAt: string;
  readonly error: { readonly type: string; readonly code?: string };
}
