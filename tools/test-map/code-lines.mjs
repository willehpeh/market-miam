const COMMENTS = [['//', '\n'], ['/*', '*/'], ['<!--', '-->']];
const QUOTES = ["'", '"', '`'];

export function codeLines(source) {
  let lines = 0, code = false, closing = null, quote = null;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\n') {
      if (code) lines++;
      code = false;
      if (closing === '\n') closing = null;
      if (quote !== '`') quote = null;
      continue;
    }
    if (closing) {
      if (source.startsWith(closing, i)) { i += closing.length - 1; closing = null; }
      continue;
    }
    if (quote) {
      code = true;
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    const comment = COMMENTS.find(([open]) => source.startsWith(open, i));
    if (comment) { closing = comment[1]; i += comment[0].length - 1; continue; }
    if (QUOTES.includes(c)) quote = c;
    if (!/\s/.test(c)) code = true;
  }
  return code ? lines + 1 : lines;
}
