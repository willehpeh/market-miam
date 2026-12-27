import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { FailedEvents } from '@market-miam/event-sourcing';
import { Sweeps } from '../sweeps/sweeps';
import { Subscriptions, SubscriptionStatus } from '../event-sourcing/subscriptions';

// The stuck-subscription pager without a Honeycomb trigger slot (O11Y-PLAN step 5): an
// external uptime monitor polls this route and pages on 503. The policy the trigger's
// query would have carried lives here instead — the recorded cost is that changing it
// now takes a deploy, not a query edit. Open on purpose: it serves the names and counts
// of subscriptions and sweeps, nothing more.
const STUCK_AFTER = 5;

// Silence is the other way a subscription dies, and the count above cannot see it: a poll
// that hangs never rejects, so it never retries and never increments (ADR 0050). Today
// every await inside a poll is a pg query and the pool's query_timeout turns a hang into
// a failure within 10s — but that is an invariant of the pool config, not of this route,
// and the first non-pg await in a handler would break it silently. Elapsed time holds
// regardless of what the poll is waiting on.
//
// The threshold's one real constraint is that it clears PollSchedule's 5-minute backstop
// with room for a whole poll on top: a consumer with no pokes at all still wakes on the
// timer, so anything at or under that interval would report merely idle as wedged.
const SILENT_AFTER_SECONDS = 900;

@Controller('health')
export class HealthController {
  constructor(
    private readonly subscriptions: Subscriptions,
    private readonly failedEvents: FailedEvents,
    private readonly sweeps: Sweeps,
  ) {}

  // A stuck processor pages: its side effects wait until someone acts. So does a stuck
  // projection, whose event is never set aside: its view is wrong for every vendor until
  // a fix is deployed. So does an event set aside, until it is run again or dismissed. So
  // does a sweep failing or silent, which judges itself by its cadence: an order past its
  // deadline or an erasure past its date waits until a fix is deployed.
  @Get()
  async health(): Promise<{ status: string; subscriptions: unknown[]; sweeps: unknown[] }> {
    const subscriptions = this.subscriptions.status();
    const sweeps = this.sweeps.status();
    if (subscriptions.some(wedged)) {
      throw new ServiceUnavailableException({ status: 'stuck', subscriptions, sweeps });
    }
    if ((await this.failedEvents.all()).length > 0) {
      throw new ServiceUnavailableException({ status: 'events-set-aside', subscriptions, sweeps });
    }
    if (sweeps.some(({ state }) => state !== 'well')) {
      throw new ServiceUnavailableException({ status: 'sweep-failing', subscriptions, sweeps });
    }
    return { status: 'ok', subscriptions, sweeps };
  }
}

// Failing loudly and having gone quiet are the same outcome — the events are not being
// processed — so they share one verdict rather than two statuses nobody would treat
// differently.
function wedged(subscription: SubscriptionStatus): boolean {
  return (
    subscription.consecutiveFailures > STUCK_AFTER ||
    subscription.secondsSinceLastPoll > SILENT_AFTER_SECONDS
  );
}
