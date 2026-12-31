"""Cut the 34 zone panoramas down to the web scenes the page loads.

Source: assets/zone-headers/environment-focused/NN-name.png (1915x821, not
served). Output: assets/scenes/NN.webp (page backdrop) and NN-s.webp (atlas
card). Prints each zone's most vivid mid-tone, the seed for its page tint.
"""
from __future__ import annotations

import colorsys
import io
from pathlib import Path

from PIL import Image

from atomic_write import replace_atomically

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'assets' / 'zone-headers' / 'environment-focused'
OUT = ROOT / 'assets' / 'scenes'


def webp(im: Image.Image, width: int, quality: int) -> bytes:
    buf = io.BytesIO()
    im.resize((width, round(im.height * width / im.width)), Image.LANCZOS).save(buf, 'WEBP', quality=quality, method=6)
    return buf.getvalue()


def tint(im: Image.Image) -> str:
    best, score = (0.1, 0.5, 0.5), 0.0
    pal = im.resize((96, 41)).quantize(12).convert('RGB')
    for n, (r, g, b) in pal.getcolors(5000):
        h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        v = s * (1 - abs(l - 0.5)) * n ** 0.35
        if v > score:
            best, score = (h, l, s), v
    r, g, b = colorsys.hls_to_rgb(best[0], 0.66, min(0.62, max(0.3, best[2])))
    return '#%02X%02X%02X' % (round(r * 255), round(g * 255), round(b * 255))


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    sources = sorted(SRC.glob('[0-9][0-9]-*.png'))
    if len(sources) != 34:
        raise SystemExit(f'expected 34 zone panoramas, found {len(sources)}')
    for path in sources:
        im = Image.open(path).convert('RGB')
        zone = path.name[:2]
        big, small = webp(im, 1600, 58), webp(im, 480, 62)
        replace_atomically(OUT / f'{zone}.webp', big)
        replace_atomically(OUT / f'{zone}-s.webp', small)
        print(zone, path.stem[3:], tint(im), len(big), len(small))


if __name__ == '__main__':
    main()
