const TEST_FILE = /\.(spec|scenario|sandbox|tenant|contract)\.ts$/;
const DOUBLE = /\/(fake|in-memory|stub)[.-][^/]*$|\.page-object\.ts$/;
const CODE = /\.(ts|html)$/;

export function roleOf(path) {
  if (!CODE.test(path)) return null;
  if (path.startsWith('test/') || path.includes('/testing/') || TEST_FILE.test(path) || DOUBLE.test(path)) return 'test';
  if (/^(apps|packages)\/[^/]+\/src\//.test(path)) return 'production';
  return null;
}
