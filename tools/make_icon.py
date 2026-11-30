#!/usr/bin/env python3
"""고양이 건강수첩 PWA 아이콘 생성 — 방울이 얼굴 · 민트 스티커(2번 시안).

수현님이 고른 2번 시안(민트 스티커)을 그대로 재생성한다 (2026-11-30 확정).
  · 소프트 세이지 민트 단색 배경(#C4DDCD, 불투명 — iOS 홈 화면에서 검게 나오지 않게)
  · 방울이 얼굴(머리·볼·수염까지 온전히) 가운데 크게
  · 굵은 흰색 다이컷 스티커 테두리 + 아주 옅은 그림자(스티커가 떠 보이게)
  · LANCZOS 다운샘플 — 4× 슈퍼샘플 마스터에서 512·180을 각각 굽는다

출력: icon-512.png(manifest) · icon-180.png(apple-touch-icon)
승인 시안(downloads/cat-health-v5/face-icon-2.png)과 512는 바이트 단위로 같게 나온다.
"""
import pathlib

import numpy as np
from PIL import Image
from numpy.fft import irfft2, rfft2

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "bangwool.png"       # 전신 일러스트 — 얼굴 부분만 잘라 쓴다
SIZES = [("icon-512.png", 512), ("icon-180.png", 180)]

D = 512          # 디자인 기준 한 변
SS = 4           # 슈퍼샘플 배율 → 마스터 2048px
PX = D * SS

SAGE_BG = (196, 221, 205)   # 2번 시안의 세이지 민트 배경
FACE_W = 372                # 아이콘 한 변 대비 얼굴 너비(디자인 px)
FACE_CY = 250               # 얼굴 중심 y
BORDER = 11                 # 흰색 다이컷 테두리 두께(디자인 px)

CROP = (0, 0, 470, 432)     # bangwool.png 안의 머리 영역
XML = 235.0
CUT_YC, CUT_AMP, CUT_HW = 408.0, 46.0, 235.0
BAND = 5.4                  # 얼굴 아래 외곽선(턱선) 두께
STROKE = (155, 74, 13)      # 갈색 외곽선
WHISKER = (211, 186, 156)   # 얼굴 밖으로 나간 수염 색


# ---------------------------------------------------------------- 마스크 도우미
def _dilate_disk(mask, r):
    """반지름 r 원판으로 이진 팽창 (float 0..1 in/out)."""
    if r <= 0:
        return mask
    r = int(round(r))
    size = 2 * r + 1
    yy, xx = np.mgrid[0:size, 0:size]
    disk = (((yy - r) ** 2 + (xx - r) ** 2) <= r * r + r).astype(np.float32)
    h, w = mask.shape
    fh, fw = h + size + 8, w + size + 8
    conv = irfft2(rfft2(mask.astype(np.float32), (fh, fw)) * rfft2(disk, (fh, fw)), (fh, fw))
    conv = np.roll(conv, (-r, -r), axis=(0, 1))[:h, :w]
    return (conv > 0.5).astype(np.float32)


def _erode_disk(mask, r):
    return 1.0 - _dilate_disk(1.0 - mask, r)


def _pm_resize(arr, size):
    """프리멀티플라이드 알파로 RGBA(float 0..1) 리사이즈 — 가장자리 검은 테 없이."""
    a = arr[..., 3:4]
    pm = np.concatenate([arr[..., :3] * a, a], axis=2)
    im = Image.fromarray((np.clip(pm, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
    out = np.array(im.resize(size, Image.LANCZOS)).astype(np.float32) / 255.0
    al = out[..., 3:4]
    rgb = out[..., :3] / np.maximum(al, 1e-4)
    return np.concatenate([np.clip(rgb, 0, 1), al], axis=2)


# ---------------------------------------------------------------- 얼굴 아트
def _build_face():
    """bangwool.png 머리 영역 → 닫힌 외곽선 얼굴 + 스티커 실루엣 마스크."""
    a = np.array(Image.open(SRC).convert("RGBA")).astype(np.float32) / 255.0
    a[:, 0:3, 3] = 0.0                      # 캔버스 끝에 잘린 1~2px 조각 제거
    x0, y0, x1, y1 = CROP
    src = a[y0:y1, x0:x1]
    h, w, _ = src.shape
    art = _pm_resize(src, (w * SS, h * SS))
    H, W, _ = art.shape
    ys = np.arange(H)[:, None].astype(np.float32)
    xs = np.arange(W)[None, :].astype(np.float32)

    # 턱선을 따라 자르는 곡선(가슴·몸통은 아이콘에 넣지 않는다)
    cy = (CUT_YC - CROP[1]) * SS - CUT_AMP * SS * (((xs / SS + CROP[0]) - XML) / CUT_HW) ** 2
    above = np.clip((cy - ys) / 1.0 + 0.5, 0, 1)
    al = art[..., 3] * above
    mask = (al > 0.35).astype(np.float32)

    thick = (mask * np.roll(mask, 4, 0) * np.roll(mask, -4, 0)
             * np.roll(mask, 8, 0) * np.roll(mask, -8, 0)) > 0.5
    rim = np.clip(mask - _erode_disk(mask, BAND * SS), 0, 1)
    near_cut = (np.abs(ys - cy) <= 6 * SS) | (ys > cy - 26 * SS)
    band = np.clip(rim * np.maximum(thick.astype(np.float32), near_cut.astype(np.float32)), 0, 1)

    body = _dilate_disk(_erode_disk(mask, 2 * SS), 2 * SS)
    far = 1.0 - _dilate_disk(body, 4 * SS)
    whitish = (al > 0.12) & (art[..., :3].min(axis=2) > 0.93) & (far > 0.5)
    tint = np.array(WHISKER, np.float32) / 255.0
    wcov = np.clip(np.clip((al - 0.10) / 0.35, 0, 1) * whitish.astype(np.float32) * 1.1, 0, 1)

    rgb = art[..., :3] * (1 - wcov[..., None]) + tint * wcov[..., None]
    sc = np.array(STROKE, np.float32) / 255.0
    rgb = rgb * (1 - band[..., None]) + sc * band[..., None]

    face = np.concatenate([rgb, np.maximum(al, band)[..., None]], axis=2)

    # 스티커 실루엣: 가는 바깥 수염은 빼고 몸통 덩어리만
    whisker_bin = (whitish & (al > 0.25)).astype(np.float32)
    sil = np.clip(mask - whisker_bin, 0, 1)
    sil = _erode_disk(_dilate_disk(sil, 2 * SS), 2 * SS)

    # 얼굴과 실루엣은 같은 상자로 잘라야 테두리가 얼굴에 정확히 붙는다
    b = np.where(al > 0.02)
    y0, y1, x0, x1 = b[0].min(), b[0].max() + 1, b[1].min(), b[1].max() + 1
    face, sil = face[y0:y1, x0:x1], sil[y0:y1, x0:x1]

    def to_img(arr):
        return Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")

    return to_img(face), to_img(np.stack([sil] * 4, axis=2))


def _paste_w(dst, src, cx, cy, width_design):
    scale = width_design * SS / src.width
    w = max(1, int(round(src.width * scale)))
    h = max(1, int(round(src.height * scale)))
    dst.alpha_composite(
        src.resize((w, h), Image.LANCZOS),
        (int(round(cx * SS - w / 2)), int(round(cy * SS - h / 2))),
    )


def make_master():
    face, sil = _build_face()
    c = Image.new("RGBA", (PX, PX), SAGE_BG + (255,))

    face_layer = Image.new("RGBA", (PX, PX), (0, 0, 0, 0))
    _paste_w(face_layer, face, D / 2, FACE_CY, FACE_W)
    sil_layer = Image.new("RGBA", (PX, PX), (0, 0, 0, 0))
    _paste_w(sil_layer, sil, D / 2, FACE_CY, FACE_W)

    sa = _dilate_disk((np.array(sil_layer.getchannel("R")) / 255.0 > 0.5).astype(np.float32),
                      BORDER * SS)

    # 스티커가 살짝 떠 보이는 옅은 그림자 (아래·오른쪽)
    sh = np.roll(np.roll(sa, 4 * SS, axis=0), 2 * SS, axis=1)
    shade = np.zeros((PX, PX, 4), np.uint8)
    shade[..., :3] = 96
    shade[..., 3] = (np.clip(sh, 0, 1) * 55).astype(np.uint8)
    c.alpha_composite(Image.fromarray(shade, "RGBA"))

    # 굵은 흰색 다이컷 테두리 → 그 위에 얼굴
    white = np.zeros((PX, PX, 4), np.uint8)
    white[..., :3] = 255
    white[..., 3] = (sa * 255).astype(np.uint8)
    c.alpha_composite(Image.fromarray(white, "RGBA"))
    c.alpha_composite(face_layer)
    return c


def main():
    master = make_master()
    for name, size in SIZES:
        out = ROOT / name
        # 불투명 RGB — iOS/안드로이드 홈 화면에서 투명 배경이 검게 나오지 않게
        master.resize((size, size), Image.LANCZOS).convert("RGB").save(out, "PNG")
        print("saved", out.name, out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
