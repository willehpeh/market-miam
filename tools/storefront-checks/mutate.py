# Usage: python3 mutate.py <spec> <mutations-file> [project] [--warm]
# Breaks the code one mutation at a time, runs the spec, prints which tests failed, and restores the file.
# The mutations file holds a Python list of (name, path from the repo root, old text, new text); each old
# text must occur exactly once in its file.
# --warm keeps one test process in watch mode and lets each break rerun only the specs whose build output it
# changes: a few seconds a break rather than a cold start each. A break that changes no output, or does not
# compile, reports no run.
import subprocess, re, sys, pathlib, ast, os, signal, threading, queue, time
root = pathlib.Path(__file__).resolve().parents[2]
args = [arg for arg in sys.argv[1:] if arg != '--warm']
warm = '--warm' in sys.argv
spec = args[0]
mutations = ast.literal_eval(open(args[1]).read())
project = args[2] if len(args) > 2 else 'customer-frontend'
ansi = re.compile(r'\x1b\[[0-9;]*[A-Za-z]')


def report(name, out):
    failed = sorted(set(re.findall(r'^\s*× (.+?) \d+ms$', out, re.M)))
    summary = re.findall(r'^\s*Tests\s+(.+)$', out, re.M)
    print(f'{name}: {summary[-1] if summary else "no run"}', flush=True)
    for f in failed:
        print(f'    × {f}', flush=True)


def broken(path, old, new):
    p = root / path
    src = p.read_text()
    assert src.count(old) == 1, (path, old)
    p.write_text(src.replace(old, new))
    return lambda: p.write_text(src)


def cold():
    for name, path, old, new in mutations:
        restore = broken(path, old, new)
        try:
            out = subprocess.run(['npx', 'nx', 'test', project, f'--include={spec}', '--skip-nx-cache',
                                  '--output-style=stream-without-prefixes'],
                                 cwd=root, capture_output=True, text=True).stdout
            report(name, ansi.sub('', out))
        finally:
            restore()


def watched():
    proc = subprocess.Popen(['npx', 'nx', 'run', f'{project}:test:watch', f'--include={spec}', '--coverage=false',
                             '--skip-nx-cache', '--output-style=stream-without-prefixes'], cwd=root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, start_new_session=True, env={**os.environ, 'NX_TUI': 'false'})
    lines = queue.Queue()
    threading.Thread(target=lambda: [lines.put(ansi.sub('', line)) for line in proc.stdout], daemon=True).start()

    def next_run(timeout):
        out, deadline = [], time.monotonic() + timeout
        while (left := deadline - time.monotonic()) > 0:
            try:
                line = lines.get(timeout=left)
            except queue.Empty:
                break
            out.append(line)
            if re.match(r'\s*Duration\s', line):
                return ''.join(out)
        return ''.join(out) if any(re.match(r'\s*Tests\s', line) for line in out) else None

    try:
        report('baseline', next_run(600) or '')
        for name, path, old, new in mutations:
            restore = broken(path, old, new)
            try:
                report(name, next_run(60) or '')
            finally:
                restore()
            after = next_run(60)
            if after and re.search(r'^\s*Tests\s+.*failed', after, re.M):
                print('    ! still failing once restored', flush=True)
    finally:
        os.killpg(proc.pid, signal.SIGTERM)


watched() if warm else cold()
