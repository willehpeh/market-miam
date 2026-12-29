import { Progress } from '../domain/progress';
import { Checkpoint } from './checkpoint';

export abstract class Checkpoints {
  abstract named(name: string): Checkpoint;
  abstract progress(): Promise<Progress>;
}
