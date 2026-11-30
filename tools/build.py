#!/usr/bin/env python3
"""단일 파일 PWA 빌드: shell.html + app.js + 아이콘(512/180) + 방울이 캐릭터(webp) → index.html

- apple-touch-icon 에는 180×180 방울이 전신 배지 아이콘을,
- manifest 에는 512×512 아이콘을 data URL 로 심습니다(외부 파일/CDN 의존 없음).
"""
import base64
import json
import pathlib

TOOLS = pathlib.Path(__file__).resolve().parent
ROOT = TOOLS.parent
SHELL = TOOLS / "shell.html"
APPJS = TOOLS / "app.js"
ICON = ROOT / "icon-512.png"
ICON180 = ROOT / "icon-180.png"
CHAR_BODY = ROOT / "bangwool.png"
CHAR_HEAD = ROOT / "bangwool-head.webp"
OUT = ROOT / "index.html"


def main():
    html = SHELL.read_text(encoding="utf-8")

    icon_b64 = base64.b64encode(ICON.read_bytes()).decode("ascii")
    icon_url = "data:image/png;base64," + icon_b64
    icon180_url = "data:image/png;base64," + base64.b64encode(ICON180.read_bytes()).decode("ascii")

    manifest = {
        "name": "우리 고양이 건강수첩",
        "short_name": "고양이수첩",
        "description": "감자·맛동산·식사·특이사항을 하루 한 장으로 남기고 남편과 실시간으로 함께 보는 고양이 건강 기록",
        "lang": "ko",
        "start_url": ".",
        "scope": ".",
        "display": "standalone",
        "orientation": "portrait",
        "background_color": "#F2F4F6",
        "theme_color": "#F2F4F6",
        "categories": ["health", "lifestyle"],
        "icons": [
            {"src": icon_url, "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}
        ],
    }
    manifest_b64 = base64.b64encode(
        json.dumps(manifest, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    ).decode("ascii")

    def data_url(path):
        mime = "image/webp" if path.suffix.lower() == ".webp" else "image/png"
        return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode("ascii")

    html = html.replace("__ICON180_DATA__", icon180_url)
    html = html.replace("__ICON_DATA__", icon_url)
    html = html.replace("__MANIFEST_DATA__", "data:application/json;base64," + manifest_b64)
    appjs = APPJS.read_text(encoding="utf-8")
    appjs = appjs.replace("__BANGWOOL_DATA__", data_url(CHAR_BODY))
    appjs = appjs.replace("__BANGWOOL_HEAD_DATA__", data_url(CHAR_HEAD))
    html = html.replace("/*__APP_JS__*/", appjs)

    OUT.write_text(html, encoding="utf-8")
    print("built:", OUT.name, len(html), "bytes")


if __name__ == "__main__":
    main()
