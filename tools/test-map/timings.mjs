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

export function timingsTaken(timings) {
  const runs = Object.values(timings).flat();
  if (runs.length === 0) return null;
  const dates = runs.map(({ takenAt }) => takenAt).sort();
  return { from: dates[0], to: dates[dates.length - 1], machines: [...new Set(runs.map(({ machine }) => machine))].sort((a, b) => a.localeCompare(b)) };
}
