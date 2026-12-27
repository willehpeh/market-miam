export abstract class FailedEvents {
  abstract add(position: number): Promise<void>;
}
