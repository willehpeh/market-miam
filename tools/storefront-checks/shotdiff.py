# Usage: python3 shotdiff.py <before-dir> <after-dir> <name>... (needs Pillow). Compares two sets of shots.mjs
# screenshots pixel for pixel, naming each one's differing box and pixel count.
import sys
from PIL import Image, ImageChops
a_dir, b_dir = sys.argv[1], sys.argv[2]
for name in sys.argv[3:]:
    a = Image.open(f'{a_dir}/{name}.png').convert('RGB'); b = Image.open(f'{b_dir}/{name}.png').convert('RGB')
    if a.size != b.size:
        print(name, 'sizes differ', a.size, b.size); continue
    diff = ImageChops.difference(a, b)
    print(name, a.size, 'bbox', diff.getbbox(), 'pixels differing', sum(1 for p in diff.getdata() if p != (0, 0, 0)))
