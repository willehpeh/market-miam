import { OperatorAlarm } from './operator-alarm';

export abstract class OperatorAlarms {
  abstract newestFirst(): Promise<OperatorAlarm[]>;
}
