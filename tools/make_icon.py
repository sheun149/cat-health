#!/usr/bin/env python3
"""고양이 건강수첩 PWA 아이콘 생성 — 방울이 전신 배지 버전.

수현님 지적 반영 (2026-11-30)
  · 얼굴이 좌우로 잘리고 가장자리가 흐려지던 bangwool-head.webp 사용을 버리고,
    윤곽이 온전한 전신 일러스트(bangwool.png)를 쓴다.
  · 귀·볼·수염·몸통·꼬리 어디도 잘리지 않도록 아이콘 안에 여유를 두고 배치한다.
    (소스의 그림이 캔버스 네 변에 닿아 있어, 그림 전체를 축소해 넣는다)
  · 페더링/페이드는 전부 제거 — 캐릭터 외곽선은 원본 그대로 선명하게 살린다.
  · 테두리를 확실히: 크림 바탕 위에 캐러멜색 원형 링을 또렷하게(안티에일리어싱) 그린다.
  · 배경은 불투명한 따뜻한 크림색(iOS 홈 화면에서 검게 나오지 않게).

출력: icon-512.png(manifest) · icon-180.png(apple-touch-icon)
"""
import pathlib

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "bangwool.png"
SIZES = [("icon-512.png", 512), ("icon-180.png", 180)]

M = 1024  # 마스터 해상도(2× 슈퍼샘플)

# 아이콘 안쪽/바깥 크림 톤 (앱 헤더 스티커 .cat-top 과 같은 계열)
INNER = ((255, 253, 247), (255, 247, 235), (255, 239, 219))
OUTER = ((255, 242, 226), (254, 232, 207), (251, 218, 183))
RING = (216, 164, 104)      # 캐러멜 테두리
RING_W = 0.012              # 아이콘 한 변 대비 링 두께
RING_R = 0.474              # 아이콘 한 변 대비 링 반지름
CAT_H = 0.78                # 아이콘 한 변 대비 방울이 키 (잘림 방지 여유 포함)
SHADOW = (163, 100, 38, 40)


def _radial(n, inner, mid, out, cx=0.32, rx=1.18, ry=1.08):
    ys, xs = np.mgrid[0:n, 0:n].astype(np.float32)
    t = np.clip(np.sqrt(((xs - cx * n) / (rx * n)) ** 2 + (ys / (ry * n)) ** 2), 0, 2)
    c0, c1, c2 = (np.array(c, np.float32) for c in (inner, mid, out))
    tt = np.clip(t, 0, 1)[..., None]
    rgb = np.where(
        (t <= 1)[..., None],
        c0 + (c1 - c0) * tt,
        c1 + (c2 - c1) * np.clip(t - 1, 0, 1)[..., None],
    )
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def _cat(n):
    im = Image.open(SRC).convert("RGBA")
    w0, h0 = im.size
    h = int(n * CAT_H)
    w = int(round(h * w0 / h0))
    return im.resize((w, h), Image.LANCZOS)


def _shadow(n, w, h):
    sh = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse(
        [n / 2 - w * 0.45, n * 0.5 + h * 0.405, n / 2 + w * 0.45, n * 0.5 + h * 0.487],
        fill=SHADOW,
    )
    return sh.filter(ImageFilter.GaussianBlur(n * 0.011))


def make_icon(size):
    n = M
    canvas = _radial(n, *OUTER)

    # 안쪽 원판 (아주 옅은 크림 그라디언트)
    cx = cy = n / 2
    r = n * RING_R
    disc = _radial(n, *INNER, cx=0.36, rx=1.35, ry=1.35)
    mask = Image.new("L", (n, n), 0)
    ImageDraw.Draw(mask).ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    canvas.paste(disc, (0, 0), mask)

    # 선명한 캐러멜 테두리
    ImageDraw.Draw(canvas).ellipse(
        [cx - r, cy - r, cx + r, cy + r], outline=RING, width=max(2, round(n * RING_W))
    )

    # 방울이 (페더링 없이 원본 윤곽 그대로, 발밑에만 얕은 그림자)
    cat = _cat(n)
    canvas.alpha_composite(_shadow(n, cat.width, cat.height))
    canvas.alpha_composite(cat, (int(cx - cat.width / 2), int(cy - cat.height / 2)))

    return canvas.convert("RGB").resize((size, size), Image.LANCZOS)


def main():
    for name, size in SIZES:
        out = ROOT / name
        make_icon(size).save(out, "PNG", optimize=True)
        print("saved", out.name, out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
