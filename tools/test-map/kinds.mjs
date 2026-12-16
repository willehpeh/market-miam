export const KINDS = ['Unit', 'Component', 'Integration', 'API', 'E2E'];

export function kindTotals(files) {
  return KINDS.map((kind) => ({
    kind,
    tests: files.filter((file) => file.kind === kind).reduce((total, file) => total + file.tests.length, 0),
  }));
}
