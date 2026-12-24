import { Progress } from '../domain/progress';

export abstract class Checkpoints {
  abstract progress(): Promise<Progress>;
}
