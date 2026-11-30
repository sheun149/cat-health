#!/usr/bin/env python3
"""확인용 스크린샷: 오늘 화면 · 달력(한눈에 10일 블록) · 캐릭터.

390×844 모바일 뷰포트, device_scale_factor 2.
결과: /workspace/downloads/cat-health-v4/
"""
import calendar
import datetime
import http.server
import json
import os
import pathlib
import socketserver
import threading
import zoneinfo

os.environ.setdefault(
    "LD_LIBRARY_PATH",
    "/workspace/work/libs/usr/lib/x86_64-linux-gnu:/workspace/work/libs/usr/lib",
)

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path("/workspace/downloads/cat-health-v5")
OUT.mkdir(parents=True, exist_ok=True)
TODAY = datetime.datetime.now(zoneinfo.ZoneInfo("Asia/Seoul")).date()


def d(n):
    return (TODAY + datetime.timedelta(days=n)).isoformat()


def months_ago(date, n):
    y = date.year + (date.month - 1 - n) // 12
    m = (date.month - 1 - n) % 12 + 1
    day = min(date.day, calendar.monthrange(y, m)[1])
    return datetime.date(y, m, day)


# 3살 6개월이 되는 생년월일 (오늘 기준)
BIRTH = months_ago(TODAY, 42).isoformat()


SEED = {
    d(0): {"pee": {"s": 2, "m": 1, "l": 0}, "poop": "normal", "poopTex": "normal", "eat": "well",
           "flags": {}, "note": "새 사료로 바꿈", "weight": "4.6"},
    d(-1): {"pee": {"s": 1, "m": 2, "l": 0}, "poop": "lots", "poopTex": "soft", "eat": "some",
            "flags": {"lethargic": True}, "note": "", "weight": ""},
    d(-2): {"pee": {"s": 2, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well",
            "flags": {}, "note": "", "weight": "4.58"},
    d(-3): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "little", "poopTex": "hard", "eat": "some",
            "flags": {}, "note": "물그릇 교체", "weight": ""},
    d(-4): {"pee": {"s": 3, "m": 0, "l": 0}, "poop": "normal", "poopTex": "normal", "eat": "well",
            "flags": {}, "note": "", "weight": "4.55"},
    d(-5): {"pee": {"s": 1, "m": 1, "l": 0}, "poop": "little", "poopTex": "watery", "eat": "barely",
            "flags": {"vomit": True}, "note": "아침에 토함", "weight": ""},
    d(-6): {"pee": {"s": 2, "m": 2, "l": 0}, "poop": "normal", "poopTex": "normal", "eat": "well",
            "flags": {}, "note": "", "weight": "4.62"},
    d(-8): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well",
            "flags": {}, "note": "", "weight": ""},
    d(-9): {"pee": {"s": 2, "m": 1, "l": 0}, "poop": "normal", "poopTex": "normal", "eat": "some",
            "flags": {"hiding": True}, "note": "", "weight": "4.5"},
    d(-12): {"pee": {"s": 1, "m": 1, "l": 0}, "poop": "little", "poopTex": "normal", "eat": "well",
             "flags": {}, "note": "", "weight": ""},
    d(-13): {"pee": {"s": 2, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well",
             "flags": {}, "note": "병원 정기검진", "weight": "4.7"},
    d(-15): {"pee": {"s": 1, "m": 0, "l": 1}, "poop": "lots", "poopTex": "normal", "eat": "well",
             "flags": {}, "note": "", "weight": ""},
    d(-17): {"pee": {"s": 2, "m": 1, "l": 0}, "poop": "normal", "poopTex": "normal", "eat": "some",
             "flags": {"cough": True}, "note": "", "weight": "4.65"},
    d(-20): {"pee": {"s": 1, "m": 1, "l": 0}, "poop": "normal", "poopTex": "soft", "eat": "well",
             "flags": {}, "note": "", "weight": ""},
    d(-22): {"pee": {"s": 2, "m": 2, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well",
             "flags": {}, "note": "장난감 새로 삼", "weight": ""},
    d(-24): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well",
             "flags": {}, "note": "", "weight": "4.72"},
    d(-26): {"pee": {"s": 2, "m": 1, "l": 0}, "poop": "little", "poopTex": "normal", "eat": "some",
             "flags": {}, "note": "", "weight": ""},
    d(-28): {"pee": {"s": 1, "m": 1, "l": 0}, "poop": "normal", "poopTex": "normal", "eat": "well",
             "flags": {}, "note": "", "weight": "4.8"},
}
PROFILE = {"name": "감자맛동산", "age": "3", "weight": "4.6", "birth": BIRTH}


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def log_message(self, *a):
        pass


def main():
    srv = Server(("127.0.0.1", 0), Quiet)
    url = "http://127.0.0.1:%d/" % srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"])
        ctx = browser.new_context(
            viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True,
            has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul",
        )
        page = ctx.new_page()
        page.on("console", lambda m: print("CONSOLE", m.type, m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: print("PAGEERROR", e))
        page.goto(url, wait_until="networkidle")
        page.evaluate(
            "([e, p]) => { localStorage.setItem('cat-health:entries:v2', JSON.stringify(e));"
            " localStorage.setItem('cat-health:profile:v1', JSON.stringify(p)); }",
            [SEED, PROFILE],
        )
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(700)

        def clean_shot(name, full=True):
            page.add_style_tag(content="#tabbar{display:none !important}")
            page.wait_for_timeout(200)
            page.screenshot(path=str(OUT / name), full_page=full)

        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "01-today-top.png"))
        page.locator(".hd").screenshot(path=str(OUT / "01b-header-cat.png"))
        clean_shot("01-today.png")
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(600)

        page.click('[data-act="tab"][data-v="calendar"]')
        page.wait_for_timeout(600)
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT / "02-calendar-top.png"))
        clean_shot("02-calendar.png")
        page.locator("#view .card").first.screenshot(path=str(OUT / "02b-glance.png"))
        page.locator(".glegend").screenshot(path=str(OUT / "02c-legend.png"))
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(600)

        page.click('[data-act="tab"][data-v="trend"]')
        page.wait_for_timeout(500)
        page.evaluate("window.scrollTo(0,0)")
        clean_shot("03-trend.png")
        page.locator(".weight-top").screenshot(path=str(OUT / "03b-weight-top.png"))
        page.locator("#view .card").last.screenshot(path=str(OUT / "03c-weight-card.png"))
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(500)

        page.click('[data-act="tab"][data-v="settings"]')
        page.wait_for_timeout(500)
        page.evaluate("window.scrollTo(0,0)")
        clean_shot("04-settings.png")
        page.locator("#view .card").first.screenshot(path=str(OUT / "04b-profile.png"))

        browser.close()
    srv.shutdown()
    print("saved to", OUT)


if __name__ == "__main__":
    main()
