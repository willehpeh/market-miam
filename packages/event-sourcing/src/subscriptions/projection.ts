import { EventHandler } from './event-handler';

export interface Projection extends EventHandler {
  reset(): Promise<void>;
}
