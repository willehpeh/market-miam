export class EventStoreUnreachableError extends Error {
  constructor() {
    super('The event store is unreachable');
    this.name = 'EventStoreUnreachableError';
  }
}
