#!/usr/bin/env python3
"""방울이 얼굴 스티커(bangwool-head.webp) 생성 — 헤더·프로필에 쓰는 480×480 정사각 얼굴.

2026-12-04 수정: 기존 파일은 머리 영역을 테두리까지 꽉 채워 잘라 써서
  · 귀 끝·볼이 스티커 모서리에 닿아 잘린 것처럼 보이고
  · 64px 스티커에서 턱이 프레임 아래로 밀려 얼굴이 잘려 보였다.
이제 앱 아이콘(make_icon.py)과 같은 얼굴 아트(귀끝~턱, 수염까지)를 만들어
정사각 캔버스 가운데에 84% 크기로 담는다 → 스티커 안에서 여백을 두고 온전히 보인다.

출력: bangwool-head.webp (480×480, 투명 여백 포함, 약 34KB)
"""
import pathlib
import sys

from PIL import Image

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import make_icon  # 같은 얼굴 아트 파이프라인(_build_face) 재사용

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "bangwool-head.webp"
S = 480          # 정사각 캔버스 한 변
FACE_W = 0.80    # 캔버스 대비 얼굴 폭 — 모서리 라운드(64px 중 21px)에 귀가 닿지 않는 비율


def main():
    face, _sil = make_icon._build_face()          # 1841×1633, 턱 아래 곡선 컷
    canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    w = int(round(S * FACE_W))
    h = int(round(face.height * w / face.width))
    canvas.alpha_composite(face.resize((w, h), Image.LANCZOS), ((S - w) // 2, (S - h) // 2))
    canvas.save(OUT, "WEBP", quality=90, method=6)
    print("saved", OUT.name, OUT.stat().st_size, "bytes", canvas.size)


if __name__ == "__main__":
    main()
