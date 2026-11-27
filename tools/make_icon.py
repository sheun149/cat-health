#!/usr/bin/env python3
"""고양이 건강수첩 PWA 아이콘 (512x512) 생성.

토스 블루 그라디언트 위에 크림색 고양이 얼굴 + 민트 포인트.
iOS/안드로이드가 자체 라운드 마스크를 씌우므로 풀블리드 사각으로 만든다.
"""
from PIL import Image, ImageDraw, ImageFilter
import math
import pathlib

SS = 3
SIZE = 512
N = SIZE * SS
OUT = pathlib.Path(__file__).resolve().parent.parent / "icon-512.png"


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def rounded_mask(n, radius):
    m = Image.new("L", (n, n), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, n - 1, n - 1], radius=radius, fill=255)
    return m


def make():
    # 대각선 그라디언트
    grad = Image.new("RGB", (N, N))
    px = grad.load()
    c1 = (104, 173, 250)   # toss blue light
    c2 = (20, 92, 210)     # deep blue
    for y in range(N):
        for x in range(0, N):
            t = (x * 0.55 + y * 0.75) / (N * 1.12)
            t = min(1.0, max(0.0, t))
            px[x, y] = lerp(c1, c2, t)
    img = grad.convert("RGBA")

    # 부드러운 빛 번짐 (좌상단)
    glow = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-N * 0.35, -N * 0.45, N * 0.75, N * 0.45], fill=(226, 242, 255, 60))
    glow = glow.filter(ImageFilter.GaussianBlur(N * 0.05))
    img = Image.alpha_composite(img, glow)

    # 은은한 원형 무늬
    ring = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    w = int(N * 0.012)
    rd.ellipse([N * 0.12, N * 0.18, N * 0.88, N * 0.94], outline=(235, 248, 255, 50), width=w)
    rd.ellipse([N * 0.04, N * 0.30, N * 0.96, N * 1.02], outline=(235, 248, 255, 32), width=w)
    img = Image.alpha_composite(img, ring)

    d = ImageDraw.Draw(img)

    cream = (255, 246, 235, 255)
    cream_shadow = (255, 232, 210, 255)
    inner_ear = (255, 190, 168, 255)
    ink = (44, 54, 68, 255)
    nose = (233, 139, 122, 255)

    cx = N * 0.5
    head_cy = N * 0.545
    head_rx = N * 0.275
    head_ry = N * 0.252

    # 귀 (머리 뒤)
    ear_l = [(N * 0.285, N * 0.40), (N * 0.262, N * 0.185), (N * 0.437, N * 0.323)]
    ear_r = [(N * 0.715, N * 0.40), (N * 0.738, N * 0.185), (N * 0.563, N * 0.323)]
    d.polygon(ear_l, fill=cream_shadow)
    d.polygon(ear_r, fill=cream_shadow)
    # 안쪽 귀
    d.polygon([(N * 0.300, N * 0.365), (N * 0.285, N * 0.242), (N * 0.392, N * 0.330)], fill=inner_ear)
    d.polygon([(N * 0.700, N * 0.365), (N * 0.715, N * 0.242), (N * 0.608, N * 0.330)], fill=inner_ear)

    # 머리
    d.ellipse([cx - head_rx, head_cy - head_ry, cx + head_rx, head_cy + head_ry], fill=cream)

    # 볼 살짝
    blush = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    bd = ImageDraw.Draw(blush)
    bd.ellipse([cx - N * 0.200, head_cy + N * 0.030, cx - N * 0.110, head_cy + N * 0.088], fill=(255, 160, 150, 70))
    bd.ellipse([cx + N * 0.110, head_cy + N * 0.030, cx + N * 0.200, head_cy + N * 0.088], fill=(255, 160, 150, 70))
    blush = blush.filter(ImageFilter.GaussianBlur(N * 0.012))
    img = Image.alpha_composite(img, blush)
    d = ImageDraw.Draw(img)

    # 눈 (감은 듯한 호)
    ew = int(N * 0.019)
    eye_y = head_cy - N * 0.008
    d.arc([cx - N * 0.145, eye_y - N * 0.042, cx - N * 0.045, eye_y + N * 0.042], 200, 340, fill=ink, width=ew)
    d.arc([cx + N * 0.045, eye_y - N * 0.042, cx + N * 0.145, eye_y + N * 0.042], 200, 340, fill=ink, width=ew)

    # 코
    nose_y = head_cy + N * 0.055
    d.polygon([(cx - N * 0.026, nose_y - N * 0.014), (cx + N * 0.026, nose_y - N * 0.014), (cx, nose_y + N * 0.018)], fill=nose)

    # 입
    mw = int(N * 0.013)
    d.arc([cx - N * 0.055, nose_y + N * 0.012, cx, nose_y + N * 0.062], 350, 90, fill=ink, width=mw)
    d.arc([cx, nose_y + N * 0.012, cx + N * 0.055, nose_y + N * 0.062], 90, 190, fill=ink, width=mw)

    # 수염
    ww = int(N * 0.007)
    for dy, ln in ((-0.006, 0.095), (0.014, 0.105), (0.034, 0.080)):
        d.line([(cx - N * 0.286, head_cy + N * dy), (cx - N * 0.286 - N * ln, head_cy + N * (dy - 0.022))], fill=(255, 250, 242, 220), width=ww)
        d.line([(cx + N * 0.286, head_cy + N * dy), (cx + N * 0.286 + N * ln, head_cy + N * (dy - 0.022))], fill=(255, 250, 242, 220), width=ww)

    # 민트 라이브 점 (앱 아바타의 포인트)
    mint = (0, 196, 113, 255)
    bx, by = N * 0.815, N * 0.785
    r = N * 0.074
    d.ellipse([bx - r, by - r, bx + r, by + r], fill=(255, 255, 255, 255))
    r2 = N * 0.053
    d.ellipse([bx - r2, by - r2, bx + r2, by + r2], fill=mint)

    img = img.convert("RGB").resize((SIZE, SIZE), Image.LANCZOS)
    img.save(OUT, "PNG", optimize=True)
    print("saved", OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    make()
