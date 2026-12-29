export class FailedEventsUnreachableError extends Error {
  override readonly name = 'FailedEventsUnreachableError';

  constructor() {
    super('The failed events are unreachable');
  }
}
