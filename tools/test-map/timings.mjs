const RUNS_KEPT = 5;

export function recordRun(timings, { takenAt, machine, durations }) {
  const recorded = { ...timings };
  for (const [file, ms] of Object.entries(durations)) {
    recorded[file] = [...(timings[file] ?? []), { ms, takenAt, machine }].slice(-RUNS_KEPT);
  }
  return recorded;
}
