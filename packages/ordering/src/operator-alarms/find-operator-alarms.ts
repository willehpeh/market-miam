import { Query } from '@nestjs/cqrs';
import { ListedOperatorAlarm } from './listed-operator-alarm';

export class FindOperatorAlarms extends Query<ListedOperatorAlarm[]> {}
