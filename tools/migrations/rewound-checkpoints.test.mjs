import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const migrations = join(dirname(fileURLToPath(import.meta.url)), '../../database/migrations');

const REWINDS_A_CHECKPOINT = /UPDATE\s+checkpoints\s+SET\s+position\s*=\s*0/i;

const REWOUND_BEFORE_THE_EPOCH = [
  '0010_rebuild_market_schedule_views.sql',
  '0013_market_day_views_key_order.sql',
  '0018_market_day_views_closed_at.sql',
  '0034_rebuild_catalogue_view.sql',
  '0037_order_list_views_by_order.sql',
  '0038_order_list_views_times.sql',
];

test('no new migration rewinds a checkpoint: the old instance would refill the view in the old shape during the deploy (NEXT_BEHAVIOURS.md, Held for a trigger, "a view rebuilt by a migration")', () => {
  const rewinding = readdirSync(migrations)
    .filter((file) => REWINDS_A_CHECKPOINT.test(readFileSync(join(migrations, file), 'utf8')))
    .sort();

  assert.deepEqual(rewinding, REWOUND_BEFORE_THE_EPOCH);
});
