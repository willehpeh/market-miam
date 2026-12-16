import { relative } from 'node:path';

export function reportDurations(report, root) {
  return Object.fromEntries(report.testResults.map(({ name, startTime, endTime }) => [relative(root, name), Math.round(endTime - startTime)]));
}
