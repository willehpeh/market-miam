# Usage: python3 mutate.py <spec> <mutations-file> [project]
# Breaks the code one mutation at a time, runs one spec, prints which tests failed, and restores the file.
# The mutations file holds a Python list of (name, path from the repo root, old text, new text); each old
# text must occur exactly once in its file.
import subprocess, re, sys, pathlib, ast
root = pathlib.Path(__file__).resolve().parents[2]
spec = sys.argv[1]
mutations = ast.literal_eval(open(sys.argv[2]).read())
project = sys.argv[3] if len(sys.argv) > 3 else 'customer-frontend'
for name, path, old, new in mutations:
    p = root / path
    src = p.read_text()
    assert src.count(old) == 1, (name, old)
    p.write_text(src.replace(old, new))
    try:
        out = subprocess.run(['npx', 'nx', 'test', project, f'--include={spec}', '--skip-nx-cache'],
                             cwd=root, capture_output=True, text=True).stdout
        out = re.sub(r'\x1b\[[0-9;]*m', '', out)
        failed = sorted(set(re.findall(r'^\s*× (.+?) \d+ms$', out, re.M)))
        summary = re.findall(r'Tests\s+(.+)', out)
        print(f'{name}: {summary[-1] if summary else "no summary"}')
        for f in failed:
            print(f'    × {f}')
    finally:
        p.write_text(src)
