import { InMemoryOperatorAlarms } from '@market-miam/ordering';
import { operatorAlarmsContract } from './operator-alarms.contract';

operatorAlarmsContract('InMemoryOperatorAlarms', () => new InMemoryOperatorAlarms());
