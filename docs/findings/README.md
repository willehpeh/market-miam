# Event Store Findings

Findings from the 2026-07-31 quality evaluation of the event store
(`packages/event-sourcing` + its composition in `apps/api`), at commit `eec797b`.
One document per finding: the issue, the failure scenario, the evidence, and the
suggested fix. Statuses are tracked in each document; nothing here is fixed by
merely being written down.

Evidence basis: static review with file:line references throughout; the fast test
suites executed during the evaluation (`test` project 407/407, `api` project
112/112, all green); a Stryker mutation run scoped to `packages/event-sourcing`
(50.00% total score, 89.95% covered score, 19 survivors, 151 no-coverage); and a
runnable repro for W1. The testcontainers suite could **not** be executed in the
evaluation environment (no Docker) — claims about container specs are from
reading them, not running them.

## Findings, most severe first

| ID | Severity | Status | Finding | Primary files |
|---|---|---|---|---|
| [W1](w1-silent-append-failure.md) | **Critical** | **Fixed** [#22](https://github.com/willehpeh/market-miam/pull/22) | A failed INSERT yields a successful `append()` | `append-transaction.ts` |
| [W2](w2-appends-bypass-unit-of-work.md) | High | **Fixed** ([ADR 0035](../adr/0035-appends-join-the-ambient-unit-of-work.md)) | Appends bypass the ambient UnitOfWork; processor exactly-once broken | `postgres.event-store.ts` |
| [W3](w3-checkpoint-monotonicity-and-ownership.md) | High | **Fixed** — CAS, [ADR 0036](../adr/0036-checkpoint-advances-are-compare-and-set.md) | Checkpoints accept backwards writes and have no owner | `postgres.checkpoint.ts` |
| [T1](t1-test-and-ci-blind-spots.md) | High | Partially fixed [#21](https://github.com/willehpeh/market-miam/pull/21)/[#22](https://github.com/willehpeh/market-miam/pull/22)/[#23](https://github.com/willehpeh/market-miam/pull/23) | Poison-event rollback untested; Postgres adapters outside the mutation net; ~~CI not on PRs~~ | `stryker.conf.mjs`, `ci.yml` |
| [W4](w4-nested-transaction-footgun.md) | Med-High | **Fixed** — joins, [ADR 0037](../adr/0037-nested-transactions-join-the-ambient-unit-of-work.md) | Nested `transaction()` silently opens a second, independent transaction | `postgres.unit-of-work.ts` |
| [M2](m2-master-key-rotation-impossible.md) | Medium | **Fixed** ([ADR 0040](../adr/0040-master-keyring-lazy-rewrap.md)) | The master key can never be rotated | `postgres.data-keys.ts` |
| [M1](m1-in-memory-ordering-infidelity.md) | Medium | **Fixed** ([ADR 0038](../adr/0038-in-memory-store-single-log.md)) | The in-memory adapter can violate global ordering Postgres cannot | `in-memory.event-store.ts` |
| [M3](m3-shredding-hard-throws-on-legal-input.md) | Medium | **Fixed** ([ADR 0039](../adr/0039-shredding-reads-degrade-writes-stay-strict.md)) | Shredding hard-throws on legal inputs; one path bricks a stream | `shredding.event-store.ts` |
| [M4](m4-aad-omits-stream-position.md) | Low-Med | **Fixed** ([ADR 0041](../adr/0041-aad-v2-binds-stream-position.md)) | AAD binds identity but not position; ciphertexts swappable within a stream | `shredding.event-store.ts` |
| [M7](m7-listen-boot-and-stop-issues.md) | Low | **Fixed** ([ADR 0042](../adr/0042-listen-lifecycle-single-use-connection-object.md)) | LISTEN boot resolves on failure; `stop()` never completes its subjects | `postgres.notifications.ts` |
| [M5](m5-read-path-write-amplification.md) | Low (tradeoff) | Open (accepted) | Read-path write amplification: one transaction per event per consumer | `polling.subscription.ts` |
| [M6](m6-write-path-scaling-ceilings.md) | Low (tradeoff) | Open (accepted) | Write-path scaling ceilings: global lock, O(n) check, unbounded load | `append-transaction.ts` |
| [F1](f1-api-suite-socket-hang-up-flake.md) | Low | **Closed** (accepted, macOS-only: 0 in 24 Linux runs) | The api suite fails one random HTTP test in ~1 run in 9, always `socket hang up` | `api-test-app.ts` |

The W/M/T taxonomy is the evaluation's: **W** = write/read-path correctness,
**M** = medium-and-below implementation issues, **T** = test-and-tooling. Within
a letter the numbers are identity, not rank — severity is what orders the table.
**F** is later than the evaluation: a flake found in normal work, not in the audit.
