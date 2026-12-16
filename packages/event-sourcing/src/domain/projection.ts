import { EventHandler } from '../ports/event-handler';

export interface Projection extends EventHandler {
  reset(): Promise<void>;
}
