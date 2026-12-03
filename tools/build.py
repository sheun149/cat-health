#!/usr/bin/env python3
"""단일 파일 PWA 빌드: shell.html + app.js + 방울이 캐릭터(webp) → index.html

- 아이콘·매니페스트는 실제 파일(icon-180/192/512.png, manifest.webmanifest)로 두고 링크만 건다
  (크롬이 '앱 설치' 가능 앱으로 인식하려면 data URL 이 아니라 파일이어야 한다 — 2026-12-04)
- 방울이 캐릭터(전신·얼굴)는 앱이 바로 쓰도록 data URL 로 심는다(외부 파일/CDN 의존 없음)
"""
import base64
import pathlib

TOOLS = pathlib.Path(__file__).resolve().parent
ROOT = TOOLS.parent
SHELL = TOOLS / "shell.html"
APPJS = TOOLS / "app.js"
CHAR_BODY = ROOT / "bangwool.png"
CHAR_HEAD = ROOT / "bangwool-head.webp"
OUT = ROOT / "index.html"


def main():
    html = SHELL.read_text(encoding="utf-8")

    def data_url(path):
        mime = "image/webp" if path.suffix.lower() == ".webp" else "image/png"
        return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode("ascii")

    appjs = APPJS.read_text(encoding="utf-8")
    appjs = appjs.replace("__BANGWOOL_DATA__", data_url(CHAR_BODY))
    appjs = appjs.replace("__BANGWOOL_HEAD_DATA__", data_url(CHAR_HEAD))
    html = html.replace("/*__APP_JS__*/", appjs)

    OUT.write_text(html, encoding="utf-8")
    print("built:", OUT.name, len(html), "bytes")


if __name__ == "__main__":
    main()
