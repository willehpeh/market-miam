# 0077. A sweep is a pair of providers, its token a Symbol

Date: 2026-12-16 · Status: Accepted, amended by ADR 0083

Builds on ADR 0056 (the shred sweep), ADR 0067 (the expiries and the day's end) and ADR 0073 (the
customer details' sweep).

## Context

The api runs four sweeps, each dispatching one piece of work on ticks of its own: `ShredSweep`,
`CustomerDetailsSweep`, `UnansweredOrdersSweep` and `UncollectedOrdersSweep`. Each was a class
wrapping a `Sweep`, only to start it and stop it on Nest's lifecycle hooks: four copies of one
class. Nest keys every provider by a token, and a second provider under the same token in a module
replaces the first without a word, so a sweep can be lost to a name used twice.

## Decision

- **`Sweep` starts on Nest's `onApplicationBootstrap` and stops on `onApplicationShutdown`**; Nest
  calls them on a factory provider's instance as on a class's.
- **Each sweep is exported as a pair of providers under its name**: its ticks, under a string token
  specs override to drive the sweep by hand, and the `Sweep`, built by a factory from its work.
- **The `Sweep`'s token is `Symbol(NAME)`**, `NAME` its logger's name too. A Symbol is unique by
  construction, so no two sweeps can collide, whatever their names.
- **The ticks are an in-process `timer`**, relying on the api never sleeping, as Render's paid plans
  don't. If it ever does, the work runs from a Render Cron Job through an `apps/api` entry point.

## Consequences

- A new sweep is one file: its ticks, its name and its work.
- A run stops at its first failure and logs it; the next tick tries again, and a tick during a run
  is dropped.
- Each sweep's spec drives its ticks and asserts its effect, so a sweep left unregistered fails it.

## Amendment (2026-12-27): ADR 0083

A sweep is now one provider: a factory registers its name, its `Cadence` and its pass with `Sweeps`, which builds,
starts and stops it. There is no ticks token: the sweeps tell time by one scheduler, virtual in the specs. A pass no
longer stops at its first failure: the use case isolates each order or vendor's day. The `Symbol(NAME)` token and the
in-process timer stand.

## Rejected

| Option | Why not |
|---|---|
| A class per sweep, wrapping `Sweep` | Four copies of the same start and stop |
| Each sweep extending `Sweep` | Inheritance where composition does |
| A string token | Two equal strings in a module collide silently |
| A marker interface as token | An interface is erased at runtime; Nest needs a value |
| An empty abstract class as token | A class per sweep again, typed as what the instance isn't |
| A lint rule for unique names | ESLint sees one file at a time; a cross-file rule is a fragile plugin |
