const RUNS_KEPT = 5;

export function recordRun(timings, { takenAt, machine, durations }) {
  const recorded = { ...timings };
  for (const [file, ms] of Object.entries(durations)) {
    recorded[file] = [...(timings[file] ?? []), { ms, takenAt, machine }].slice(-RUNS_KEPT);
  }
  return recorded;
}

export function timingOf(timings, file) {
  const runs = timings[file] ?? [];
  if (runs.length === 0) return null;
  return { averageMs: Math.round(runs.reduce((total, { ms }) => total + ms, 0) / runs.length), runs: runs.length };
}
