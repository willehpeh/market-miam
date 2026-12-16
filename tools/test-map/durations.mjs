import { relative } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

export function reportDurations(report, root) {
  return Object.fromEntries(report.testResults.map(({ name, startTime, endTime }) => [relative(root, name), Math.round(endTime - startTime)]));
}

const FILE_LINE = /^\S+\s+[✓❯×]\s+(\S+)\s+(\S+\.ts)\s+\([^)]*\)\s+(\d+)ms\s*$/;

export function logDurations(log, rootOfProject) {
  const durations = {};
  for (const line of stripVTControlCharacters(log).split('\n')) {
    const [, project, file, ms] = FILE_LINE.exec(line) ?? [];
    if (rootOfProject[project]) durations[`${rootOfProject[project]}/${file}`] = Number(ms);
  }
  return durations;
}
