#!/usr/bin/env python3
"""고양이 건강수첩 PWA 아이콘 생성 — 방울이 얼굴 버전.

앱 헤더의 방울이 스티커(.cat-top)와 같은 톤을 쓴다.
  · 배경: 헤더 스티커와 동일한 크림 라디얼 그라디언트(#FFFDF8 → #FFF4E6 → #FFE8CF)
    — iOS 홈 화면 아이콘은 투명 배경이면 검게 나오므로 반드시 불투명으로 채운다.
  · 얼굴: 앱에 들어 있는 방울이 얼굴(bangwool-head.webp)을 크림 배경 중앙에 크게 배치.
    원본 그림이 사각으로 잘려 있어 가장자리에 직선 절단선이 남는데,
    뒤에 은은한 웜 글로우를 깔고 얼굴 가장자리를 부드럽게 페이드해 절단선이 보이지 않게 한다.
출력: icon-512.png (manifest) · icon-180.png (apple-touch-icon)
"""
import pathlib

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
HEAD = ROOT / "bangwool-head.webp"
SIZES = [("icon-512.png", 512), ("icon-180.png", 180)]
SS = 2  # 슈퍼샘플 배율

# 헤더 스티커(.cat-top)와 같은 크림 톤
CREAM_IN = (255, 253, 248)
CREAM_MID = (255, 244, 230)
CREAM_OUT = (255, 232, 207)
GLOW = (255, 208, 156)


def _smooth(v):
    v = np.clip(v, 0, 1)
    return v * v * (3 - 2 * v)


def _cream_background(n):
    ys, xs = np.mgrid[0:n, 0:n].astype(np.float32)
    cx, cy = 0.32 * n, 0.0
    rx, ry = 1.18 * n, 1.08 * n
    t = np.clip(np.sqrt(((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2), 0, 2)

    c0 = np.array(CREAM_IN, np.float32)
    c1 = np.array(CREAM_MID, np.float32)
    c2 = np.array(CREAM_OUT, np.float32)
    tt = np.clip(t, 0, 1)[..., None]
    rgb = np.where(
        (t <= 1)[..., None],
        c0 + (c1 - c0) * tt,
        c1 + (c2 - c1) * np.clip(t - 1, 0, 1)[..., None],
    )
    canvas = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB").convert("RGBA")

    # 방울이 뒤의 은은한 웜 글로우 (아이콘 가장자리까지 자연스럽게 이어짐)
    r = np.sqrt((xs - n / 2) ** 2 + (ys - n * 0.56) ** 2) / (n * 0.62)
    a = _smooth((1.0 - r) / 0.55) * 0.55 * 255
    glow = Image.new("RGBA", (n, n), GLOW + (0,))
    glow.putalpha(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "L"))
    canvas.alpha_composite(glow)
    return canvas


def _face():
    im = Image.open(HEAD).convert("RGBA")
    bbox = im.split()[3].point(lambda v: 255 if v > 8 else 0).getbbox()
    return im.crop(bbox)


def make_icon(size):
    n = size * SS
    canvas = _cream_background(n)

    src = _face()
    w = int(n * 0.88)
    head = src.resize((w, w), Image.LANCZOS)

    # 가장자리 페이드 (원본의 사각 절단선 감추기)
    a = np.array(head).astype(np.float32)
    f = max(1, int(w * 0.10))
    ys, xs = np.mgrid[0:w, 0:w].astype(np.float32)
    mask = _smooth(xs / f) * _smooth((w - 1 - xs) / f) * _smooth((w - 1 - ys) / f)
    a[..., 3] *= mask
    head = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")

    x = (n - w) // 2
    y = int(n * 1.02) - w  # 턱 쪽은 살짝 아래로 흘려보냄
    canvas.alpha_composite(head, (x, y))
    return canvas.convert("RGB").resize((size, size), Image.LANCZOS)


def main():
    for name, size in SIZES:
        out = ROOT / name
        make_icon(size).save(out, "PNG", optimize=True)
        print("saved", out.name, out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
