import { codeLines } from './code-lines.mjs';
import { roleOf } from './code-roles.mjs';

export const PACKAGES_SUITE = 'test (packages suite)';

function appOf(path) {
  return /^apps\/([^/]+)\//.exec(path)?.[1] ?? PACKAGES_SUITE;
}

export function lineCounts(files) {
  const counts = {};
  for (const { path, source } of files) {
    const role = roleOf(path);
    if (!role) continue;
    const app = (counts[appOf(path)] ??= { production: 0, test: 0 });
    app[role] += codeLines(source);
  }
  return counts;
}
