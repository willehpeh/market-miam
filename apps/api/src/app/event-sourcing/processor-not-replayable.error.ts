export class ProcessorNotReplayableError extends Error {
  constructor(name: string) {
    super(`Refusing to replay '${name}': a processor re-runs its side effects`);
    this.name = 'ProcessorNotReplayableError';
  }
}
