# The test map's metrics: specs

Temporary: NEXT_BEHAVIOURS.md's *Next* points here until it lands, then the code and its specs hold what stays.

## Decisions

Decided 2026-12-16:

1. **A test's time is its file's**, averaged over the file's last 5 runs, the page summing files by any grouping it
   shows. Rejected: per Nx target from GitHub's step timings, CI running only what is affected; per kind, a target
   mixing kinds.
2. **Timings recorded by an agent session on demand**, committed as `tools/test-map/timings.json`: the session runs
   the fast suites whole here, with JSON reporters, and reads the scenarios' and the sandbox's from the last nightly
   log. Rejected: a nightly job committing to `main`, or pushing a branch Render fetches, or an artifact Render
   downloads with a token, or the map published by the nightly itself; a nightly whole run read from its logs.
3. **Lines of code**: `.ts` and `.html` under `apps/*/src` and `packages/*/src`, non-blank and not comment; tests are
   the spec, scenario, sandbox, tenant and contract files, every `testing/` folder and the `test/` project; the
   in-memory fakes are production, the api running on them in development. Rejected: every line counted, comments
   inflating event sourcing; TypeScript alone, understating the frontends.
4. **Shown in the header, on groups and on files**: tests and time per kind and the ratio overall in the header;
   each group's time and, for an app, its ratio; each file's average and number of runs; the legend naming when the
   timings were taken and on which machines. Rejected: the header alone; a panel of tables beside the map.
5. **Test-first**: the new logic in small modules under `tools/test-map/`, specified with `node --test`, which CI runs.
   Rejected: no tests, the map checked by hand, as the `it.each` gap went unseen.

## Specs

`tools/test-map/*.test.mjs`, run by `node --test 'tools/**/*.test.mjs'`

1. `codeLines` counts a source's non-blank lines that aren't only comment: line comments, block comments across
   lines, HTML comments; a line of code with a comment after it counts; comment markers inside strings aren't comments
2. a file is production, test or neither: the test files and folders above, production under `apps/*/src` and
   `packages/*/src`, anything else neither
3. lines of production and of tests per app, packages and the `test/` project filed as the map files them
4. tests per kind, in the map's order of kinds
5. each file's duration from a Vitest JSON report
6. each file's duration from a nightly log, Vitest's default reporter, its colours and timestamps stripped
7. a run added to the timings keeps each file's last 5, with each run's date and machine
8. each file on the map carries its average and number of runs
9. when the timings were taken, earliest to latest, and on which machines, for the legend (found wiring the page)

Then the page by hand, seen before and after; `record-timings.mjs`, run once; the CI step; a section in CLAUDE.md on
refreshing the timings. Angular's unit-test builder writes a JSON report (`--reporters=json --outputFile`), each spec by its real path.

Then a wide refactor sweep.
