#!/usr/bin/env python3
"""실제 Chrome(Playwright)으로 index.html 을 열어 전 기능을 검증하고
preview/ 최종 스크린샷을 저장합니다.

검증 범위
  · 4탭 렌더 · 감자/맛동산/식사/특이사항 입력(음수 항목 없음) · 저장/새로고침 유지
  · 날짜 이동 · 이상 징후 자동 주의 배너(2일 연속 식사 부족, 3일 연속 묽은 변, 구토/혈변)
  · 추이 7/30일 차트 · 수의사 요약 + 원문 복사 · 체중 입력/스파크라인
  · 달력 월 이동 · 날짜 탭 이동
  · 설정 프로필 · 백업 내보내기/가져오기 · 기존 앱 데이터 호환
  · Supabase 가족 공유(모의 서버): 첫 연결 업로드, 자동 저장, 15초 폴링,
    포커스 동기화, 두 번째 기기 수신, 방 충돌 시 선택 시트, 오류 처리
  · 320/360/390 가로 넘침 · 데스크톱 · 콘솔 오류 0건 · 외부 요청 0건(미설정 시)

실행:
  python3 downloads/cat-health-web/tools/test_app.py
"""
import base64
import calendar
import datetime
import http.server
import json
import os
import pathlib
import re
import socketserver
import threading
import time
import urllib.parse
import zoneinfo

os.environ.setdefault(
    "LD_LIBRARY_PATH",
    "/workspace/work/libs/usr/lib/x86_64-linux-gnu:/workspace/work/libs/usr/lib",
)

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PREVIEW = ROOT / "preview"
TMP = pathlib.Path("/workspace/work/tmp")
PREVIEW.mkdir(exist_ok=True)
TMP.mkdir(parents=True, exist_ok=True)

URL = ""
TODAY = datetime.datetime.now(zoneinfo.ZoneInfo("Asia/Seoul")).date()


def d(n):
    return (TODAY + datetime.timedelta(days=n)).isoformat()


def md(k):
    p = k.split("-")
    return "%02d.%s" % (int(p[1]), p[2])


def shift_months(date, n):
    y = date.year + (date.month - 1 + n) // 12
    m = (date.month - 1 + n) % 12 + 1
    day = min(date.day, calendar.monthrange(y, m)[1])
    return datetime.date(y, m, day)


def age_label(bd):
    """앱과 같은 방식의 만 나이 표기: 3살 6개월 / 2살"""
    months = (TODAY.year - bd.year) * 12 + (TODAY.month - bd.month)
    if TODAY.day < bd.day:
        months -= 1
    y, m = divmod(max(months, 0), 12)
    return "%d살 %d개월" % (y, m) if m else "%d살" % y


BIRTH = shift_months(TODAY, -42)    # 오늘 기준 3살 6개월
BIRTH2 = shift_months(TODAY, -24)   # 2살
BIRTH3 = shift_months(TODAY, -14)   # 1살 2개월


SEED = {
    d(0): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well", "water": "normal", "flags": {}, "note": "", "weight": "4.6"},
    d(-1): {"pee": {"s": 2, "m": 1, "l": 1}, "poop": "lots", "poopTex": "normal", "eat": "some", "water": "lots", "flags": {}, "note": "물 많이 마심", "weight": ""},
    d(-2): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well", "water": "normal", "flags": {}, "note": "", "weight": "4.55"},
    d(-3): {"pee": {"s": 2, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well", "water": "normal", "flags": {}, "note": "새 장난감", "weight": ""},
    d(-4): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "little", "poopTex": "hard", "eat": "some", "water": "little", "flags": {}, "note": "사료 바꿈", "weight": "4.75"},
    d(-5): {"pee": {"s": 1, "m": 0, "l": 1}, "poop": "little", "poopTex": "watery", "eat": "barely", "water": "little", "flags": {"vomit": True, "lethargic": True}, "note": "아침에 토함", "weight": ""},
    d(-6): {"pee": {"s": 2, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well", "water": "normal", "flags": {}, "note": "", "weight": "4.8"},
    d(-12): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well", "water": "normal", "flags": {}, "note": "", "weight": "4.75"},
    d(-20): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well", "water": "normal", "flags": {}, "note": "", "weight": "4.7"},
}
PROFILE = {"name": "보리", "age": "3", "weight": "4.6", "birth": BIRTH.isoformat()}

# 2일 연속 식사 거의 없음 + 3일 연속 묽은 변
ALERT_SEED = {
    d(0): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "little", "poopTex": "watery", "eat": "barely", "water": "little", "flags": {}, "note": "", "weight": ""},
    d(-1): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "little", "poopTex": "soft", "eat": "barely", "water": "normal", "flags": {}, "note": "", "weight": ""},
    d(-2): {"pee": {"s": 1, "m": 1, "l": 1}, "poop": "normal", "poopTex": "soft", "eat": "some", "water": "normal", "flags": {}, "note": "", "weight": ""},
    d(-3): {"pee": {"s": 2, "m": 1, "l": 1}, "poop": "normal", "poopTex": "normal", "eat": "well", "water": "normal", "flags": {}, "note": "", "weight": "5.0"},
}

LEGACY = {
    d(-3): {"pee": {"s": 1, "m": 2, "l": 0}, "poop": "normal", "poopTex": "soft", "eat": "some", "water": "little",
            "flags": {"vomit": True}, "note": "예전 기록", "weight": "4.4", "mood": "good"},
    d(-2): {"pee": {"s": 0, "m": 0, "l": 0}, "poop": "none", "poopTex": None, "eat": "well",
            "flags": {}, "note": "", "weight": ""},
}

RESULTS = []
errors = []
net_notes = []


def log_console(m, tag=""):
    """콘솔 오류 수집. 모의 Supabase가 의도적으로 낸 401 리소스 로그는 따로 모읍니다."""
    if m.type != "error":
        return
    loc = (m.location or {}).get("url", "") or ""
    if "mock-cat.supabase.co" in loc or "mock-cat.supabase.co" in m.text:
        net_notes.append((tag, m.text))
    else:
        errors.append((tag + ": " if tag else "CONSOLE: ") + m.text)


def check(name, ok, detail=""):
    RESULTS.append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS  " if ok else "FAIL  ") + name + ("  · " + str(detail) if detail else ""))


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def log_message(self, *a):
        pass


class MockSupabase:
    """cat_health_rooms REST 모의 서버 (PostgREST 흉내)."""

    def __init__(self):
        self.rows = {}
        self.requests = []
        self.fail_with = None

    def handler(self, route, request):
        self.requests.append((request.method, request.url))
        headers = {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "*",
            "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
            "Content-Type": "application/json",
        }
        if request.method == "OPTIONS":
            route.fulfill(status=204, headers=headers)
            return
        key = request.headers.get("apikey", "")
        if key == "bad-key" or self.fail_with:
            route.fulfill(status=401, headers=headers, body='{"message":"invalid api key"}')
            return
        parsed = urllib.parse.urlparse(request.url)
        q = urllib.parse.parse_qs(parsed.query)
        if request.method == "GET":
            rid = q.get("id", [None])[0]
            rid = rid.replace("eq.", "") if rid else None
            rows = []
            for k, v in self.rows.items():
                if rid is None or k == rid:
                    rows.append({"id": k, "data": v["data"], "updated_at": v["updated_at"]})
            route.fulfill(status=200, headers=headers, body=json.dumps(rows, ensure_ascii=False))
            return
        if request.method == "POST":
            obj = json.loads(request.post_data or "{}")
            if "id" not in obj or "data" not in obj:
                route.fulfill(status=400, headers=headers, body='{"message":"bad request"}')
                return
            self.rows[obj["id"]] = {"data": obj["data"], "updated_at": obj.get("updated_at")}
            route.fulfill(status=201, headers=headers, body="")
            return
        route.fulfill(status=405, headers=headers, body="{}")

    def entries(self, room):
        row = self.rows.get(room)
        return (row or {}).get("data", {}).get("entries", {})


MOCK = MockSupabase()
SHARE_URL = "https://mock-cat.supabase.co"
SHARE_KEY = "mock-anon-key"
ROOM = "우리집"


def seed_page(page, entries, profile=None):
    page.goto(URL, wait_until="networkidle")
    page.evaluate(
        "([e, p]) => { localStorage.setItem('cat-health:entries:v2', JSON.stringify(e));"
        " localStorage.setItem('cat-health:profile:v1', JSON.stringify(p)); }",
        [entries, profile or PROFILE],
    )
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(350)


def set_share(page, url=SHARE_URL, key=SHARE_KEY, room=ROOM):
    page.evaluate(
        "(s) => localStorage.setItem('cat-health:share:v1', JSON.stringify(s))",
        {"url": url, "key": key, "room": room, "enabled": True},
    )


def main():
    global URL
    srv = Server(("127.0.0.1", 0), Quiet)
    URL = "http://127.0.0.1:%d/" % srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    external = []

    with sync_playwright() as p:
        browser = p.chromium.launch(args=[
            "--no-sandbox", "--disable-dev-shm-usage", "--force-color-profile=srgb",
            "--font-render-hinting=none",
        ])

        ctx = browser.new_context(
            viewport={"width": 390, "height": 844}, device_scale_factor=2,
            is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul",
            accept_downloads=True,
        )
        ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=URL)
        page = ctx.new_page()
        reqs = []
        page.on("request", lambda r: reqs.append(r.url))
        page.on("console", lambda m: log_console(m))
        page.on("pageerror", lambda e: errors.append("PAGEERROR: " + str(e)))

        seed_page(page, SEED)

        # ── 1. 오늘 화면 ─────────────────────────────────────
        check("오늘 · 카드 4장", page.locator("#view .card").count() == 4, page.locator("#view .card").count())
        check("오늘 · 헤더 이름", "보리" in page.inner_text(".hd h1"), page.inner_text(".hd h1").replace("\n", " / "))
        check("오늘 · 건강 문구", "아주 건강해요" in page.inner_text(".hd h1"), page.inner_text(".hd h1"))
        check("오늘 · 히어로/말풍선 없음", page.locator(".hero").count() == 0 and page.locator(".bubble").count() == 0,
              page.locator(".hero, .bubble").count())
        check("오늘 · 말풍선 문구 없음", "지냈냥" not in page.inner_text("body"))
        check("오늘 · 감자 카드가 맨 위", page.evaluate(
            "() => document.querySelector('#view .card .card-title').textContent.trim()") == "감자",
            page.evaluate("() => document.querySelector('#view .card .card-title').textContent.trim()"))
        check("오늘 · 조사 맞춤", "보리는" in page.inner_text(".hd h1"), page.inner_text(".hd h1").replace("\n", " / "))
        check("오늘 · 맨 위 방울이", page.locator(".hd .cat-top img.cat-face").count() == 1,
              page.locator(".hd .cat-top img.cat-face").count())
        check("오늘 · 캐릭터 내장(data URL)", page.get_attribute(".cat-top img", "src").startswith("data:image/"))
        check("오늘 · 캐릭터 로드됨", page.evaluate("document.querySelector('.cat-top img').naturalWidth") > 100,
              page.evaluate("document.querySelector('.cat-top img').naturalWidth"))
        check("오늘 · 고양이 스티커 1개", page.locator(".hd .cat-top").count() == 1, page.locator(".hd .cat-top").count())
        check("오늘 · 기록 완성도 없음", page.locator(".meter").count() == 0)
        check("오늘 · 감자 합계 3", page.inner_text("#peeSum") == "3", page.inner_text("#peeSum"))
        check("오늘 · 선택 세그먼트 1개(식사)", page.locator(".seg button.on").count() == 1, page.locator(".seg button.on").count())
        check("오늘 · 선택 칩 2개(양·상태)", page.locator(".chip.on").count() == 2, page.locator(".chip.on").count())
        check("오늘 · 음수 항목 없음", "음수" not in page.inner_text("#view") and page.locator('[data-act="water"]').count() == 0)
        check("오늘 · 탭 4개", page.locator(".tabbar .tab").count() == 4, page.locator(".tabbar .tab").count())
        check("오늘 · 탭 이름", page.locator(".tabbar .tab").all_inner_texts() == ["오늘", "추이", "달력", "설정"],
              page.locator(".tabbar .tab").all_inner_texts())
        check("오늘 · 주의 배너 없음(정상일)", page.locator(".alert").count() == 0, page.locator(".alert").count())
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(350)
        page.screenshot(path=str(PREVIEW / "final-01-today.png"))

        # ── 2. 입력 · 저장 ──────────────────────────────────
        page.click('.pee[data-size="m"]')
        page.wait_for_timeout(200)
        check("감자 타일 탭 +1 (중 2)", page.locator('.pee[data-size="m"] .num').inner_text() == "2",
              page.locator('.pee[data-size="m"] .num').inner_text())
        check("감자 합계 갱신 4", page.inner_text("#peeSum") == "4", page.inner_text("#peeSum"))
        check("감자 +1 숫자 애니메이션", page.locator('.pee[data-size="m"] .num.bump').count() == 1)
        page.click('[data-act="pee"][data-size="m"][data-dir="-1"]')
        page.wait_for_timeout(150)
        check("감자 − 버튼 (중 1)", page.locator('.pee[data-size="m"] .num').inner_text() == "1")
        stored = page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:entries:v2'))['%s']" % d(0))
        check("감자 저장 형식 유지 pee{s,m,l}", stored["pee"] == {"s": 1, "m": 1, "l": 1}, stored.get("pee"))
        check("예전 음수 값은 지우지 않고 보존", stored.get("water") == "normal", stored.get("water"))

        page.click('[data-act="eat"][data-v="well"]')
        page.wait_for_timeout(150)
        check("같은 값 재탭 시 해제", page.locator(".seg button.on").count() == 0, page.locator(".seg button.on").count())
        page.click('[data-act="eat"][data-v="well"]')
        page.wait_for_timeout(150)
        check("다시 선택", page.locator(".seg button.on").count() == 1)

        page.click('[data-act="poop"][data-v="none"]')
        page.wait_for_timeout(150)
        check("맛동산 양 '없음' 선택", "없음" in page.inner_text(".chip.on"), page.inner_text(".chip.on"))
        page.click('[data-act="poopTex"][data-v="blood"]')
        page.wait_for_timeout(250)
        check("혈변 → 주의 배너", "혈변이 기록됐어요" in page.inner_text(".alerts"), page.inner_text(".alerts"))
        check("혈변 → 헤더 톤 변경", "살펴봐" in page.inner_text(".hd h1"), page.inner_text(".hd h1").replace("\n", " / "))
        page.click('[data-act="poop"][data-v="normal"]')
        page.click('[data-act="poopTex"][data-v="normal"]')
        page.wait_for_timeout(200)

        page.click('[data-act="flag"][data-v="cough"]')
        page.wait_for_timeout(200)
        check("특이사항 토글", "기침" in page.inner_text(".flag.on"), page.inner_text(".flag.on"))

        page.click("#memo")
        page.type("#memo", "오늘은 물을 평소보다 많이 마심", delay=6)
        page.wait_for_timeout(300)
        page.evaluate("document.activeElement.blur()")
        page.wait_for_timeout(250)
        note = page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:entries:v2'))['%s'].note" % d(0))
        check("메모 저장", note == "오늘은 물을 평소보다 많이 마심", note)
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(400)
        check("새로고침 후 메모 유지", page.input_value("#memo") == "오늘은 물을 평소보다 많이 마심", page.input_value("#memo"))
        check("새로고침 후 특이사항 유지", page.locator(".flag.on").count() == 1, page.locator(".flag.on").count())
        page.click('[data-act="flag"][data-v="cough"]')
        page.wait_for_timeout(150)

        # ── 3. 날짜 이동 ────────────────────────────────────
        page.click('[data-act="dayShift"][data-v="-1"]')
        page.wait_for_timeout(250)
        check("이전 날짜 이동", page.inner_text(".datebtn b") == "%d월 %d일" % (int(d(-1)[5:7]), int(d(-1)[8:10])),
              page.inner_text(".datebtn b"))
        check("이전 날 메모 로드", page.input_value("#memo") == "물 많이 마심", page.input_value("#memo"))
        page.click('[data-act="goToday"]')
        page.wait_for_timeout(250)
        check("오늘로 복귀", page.inner_text(".datebtn b") == "%d월 %d일" % (TODAY.month, TODAY.day),
              page.inner_text(".datebtn b"))
        check("다음 날 버튼 비활성", page.locator('[data-act="dayShift"][data-v="1"]').is_disabled())
        page.evaluate("() => { const i = document.getElementById('dateInput'); i.value = '%s'; i.dispatchEvent(new Event('change')); }" % d(-3))
        page.wait_for_timeout(300)
        check("날짜 선택기 이동", page.inner_text(".datebtn b") == "%d월 %d일" % (int(d(-3)[5:7]), int(d(-3)[8:10])),
              page.inner_text(".datebtn b"))
        check("3일 전 기록 로드", page.input_value("#memo") == "새 장난감", page.input_value("#memo"))
        page.click('[data-act="goToday"]')
        page.wait_for_timeout(200)

        # 이상 징후가 있던 날짜
        page.evaluate("() => { const i = document.getElementById('dateInput'); i.value = '%s'; i.dispatchEvent(new Event('change')); }" % d(-5))
        page.wait_for_timeout(300)
        check("구토 기록일 · 주의 배너", "구토를 기록했어요" in page.inner_text(".alerts"), page.inner_text(".alerts"))
        check("구토 기록일 · 헤더 톤", "살펴봐" in page.inner_text(".hd h1"), page.inner_text(".hd h1").replace("\n", " / "))
        check("구토 기록일 · 걱정 톤", "tone-bad" in page.get_attribute(".cat-top", "class"),
              page.get_attribute(".cat-top", "class"))
        page.screenshot(path=str(TMP / "qa-alert-day.png"))
        page.click('[data-act="goToday"]')
        page.wait_for_timeout(200)

        # ── 4. 추이 화면 ────────────────────────────────────
        page.click('[data-act="tab"][data-v="trend"]')
        page.wait_for_timeout(400)
        check("추이 · 막대 차트 2개 + 체중 스파크", page.locator(".chart svg").count() == 3, page.locator(".chart svg").count())
        check("추이 · 수의사 표 8행", page.locator(".vrow").count() == 8, page.locator(".vrow").count())
        check("추이 · 통계 4칸", page.locator(".stat").count() == 4, page.locator(".stat").count())
        check("추이 · 요약 기간", "%s – %s" % (md(d(-6)).replace(".", "."), md(d(0))) in page.inner_text("#view"),
              page.inner_text(".card-sub"))
        vet = page.inner_text(".vet")
        check("추이 · 요약 값", "평균 감자" in vet and "대변 이상" in vet and "구토 기록" in vet)
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(400)
        page.screenshot(path=str(PREVIEW / "final-02-trend.png"))

        # ── 4b. 체중 그래프 숫자 · 이전 체중 기록 ──────────────
        wcount = len([k for k in SEED if SEED[k].get("weight")])
        spark = page.locator("svg[aria-label='체중 변화 그래프']")
        wlabels = [t.strip() for t in spark.locator("text").all_text_contents()]
        check("체중 그래프 · 점 %d개" % wcount, spark.locator("circle").count() == wcount,
              spark.locator("circle").count())
        check("체중 그래프 · 점마다 숫자 %d개" % wcount, len(wlabels) == wcount, wlabels)
        check("체중 그래프 · 숫자 형식", all(re.fullmatch(r"\d+\.\d(kg)?", t) for t in wlabels), wlabels)
        check("체중 그래프 · 마지막은 kg 붙임", wlabels[-1] == "%.1fkg" % float(SEED[d(0)]["weight"]), wlabels[-1])
        boxes = [spark.locator("text").nth(i).bounding_box() for i in range(len(wlabels))]
        overlap = []
        for i in range(len(boxes)):
            for j in range(i + 1, len(boxes)):
                a, b2 = boxes[i], boxes[j]
                if a and b2 and a["x"] < b2["x"] + b2["width"] and b2["x"] < a["x"] + a["width"] \
                        and a["y"] < b2["y"] + b2["height"] and b2["y"] < a["y"] + a["height"]:
                    overlap.append((wlabels[i], wlabels[j]))
        check("체중 그래프 · 숫자끼리 안 겹침", not overlap, overlap)
        check("체중 그래프 · 카드 안에 들어감", page.evaluate(
            "() => { const s = document.querySelector(\"svg[aria-label='체중 변화 그래프']\");"
            " const c = s.closest('.card').getBoundingClientRect(); return s.getBoundingClientRect().right <= c.right + 1; }"), True)

        wrecs = page.locator(".wrec")
        check("체중 기록 목록 · 5개까지", wrecs.count() == 5, wrecs.count())
        first_rec = wrecs.first.inner_text().replace("\n", " | ")
        check("체중 기록 목록 · 오늘 행", "오늘" in first_rec and "4.6" in first_rec, first_rec)
        deltas = [wrecs.nth(i).locator(".dl").inner_text() for i in range(wrecs.count())]
        check("체중 기록 목록 · 증감 표시", all(re.fullmatch(r"[+−]\d\.\dkg|그대로|첫 기록", d) for d in deltas), deltas)
        check("체중 기록 목록 · 직전 기록 대비", deltas[0] == "그대로" and deltas[1] == "−0.2kg", deltas)
        check("체중 기록 목록 · 더 보기 버튼", "1개 더 보기" in page.inner_text(".morebtn"), page.inner_text(".morebtn"))
        page.click("[data-act='weightMore']")
        page.wait_for_timeout(350)
        check("체중 기록 목록 · 펼치면 전부", page.locator(".wrec").count() == wcount, page.locator(".wrec").count())
        check("체중 기록 목록 · 접기 버튼", page.inner_text(".morebtn").strip() == "접기", page.inner_text(".morebtn"))
        page.click("[data-act='weightMore']")
        page.wait_for_timeout(350)
        check("체중 기록 목록 · 다시 접힘", page.locator(".wrec").count() == 5, page.locator(".wrec").count())
        page.locator("#view .card").last.screenshot(path=str(TMP / "qa-weight-card.png"))

        page.click('[data-act="range"][data-v="30"]')
        page.wait_for_timeout(400)
        check("추이 · 30일 전환", page.locator(".rangebar button.on").inner_text() == "최근 30일",
              page.locator(".rangebar button.on").inner_text())
        check("추이 · 30일 제목", "최근 30일 추이" in page.inner_text("#view"), page.inner_text(".card-title"))
        page.screenshot(path=str(TMP / "qa-trend-30.png"))
        page.click('[data-act="range"][data-v="7"]')
        page.wait_for_timeout(300)

        page.click('[data-act="copySummary"]')
        page.wait_for_timeout(400)
        clip = page.evaluate("() => navigator.clipboard.readText()")
        check("요약 복사 · 이름/지표", ("보리" in clip) and ("감자" in clip) and ("맛동산" in clip), clip.split("\n")[0])
        check("요약 복사 · 기간", "%s ~ %s" % (md(d(-6)), md(d(0))) in clip, clip.split("\n")[0])
        check("요약 복사 · 음수 없음", "음수" not in clip, clip[:200])

        page.fill("#weightInput", "4.58")
        page.click('[data-act="saveWeight"]')
        page.wait_for_timeout(400)
        tw = page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:entries:v2'))['%s'].weight" % d(0))
        check("체중 저장 → 오늘 기록", tw == "4.58", tw)
        check("체중 저장 → 프로필", page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:profile:v1')).weight") == "4.58",
              page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:profile:v1')).weight"))
        check("체중 스파크라인", page.locator("#view .chart svg").count() == 3)

        # ── 5. 달력 화면 ────────────────────────────────────
        page.click('[data-act="tab"][data-v="calendar"]')
        page.wait_for_timeout(400)
        check("달력 · 이번 달", page.inner_text(".calbar strong") == "%d년 %d월" % (TODAY.year, TODAY.month),
              page.inner_text(".calbar strong"))
        check("달력 · 10일 블록", page.locator(".gblock").count() == 3, page.locator(".gblock").count())
        check("달력 · 감자/맛동산/식사/특이 행", page.locator(".gblock").first.locator(".glab").all_inner_texts()[1:5] == ["감자", "맛동산", "식사", "특이"],
              page.locator(".gblock").first.locator(".glab").all_inner_texts()[1:5])
        dim = calendar.monthrange(TODAY.year, TODAY.month)[1]
        check("달력 · 날짜 칸 %d개" % dim, page.locator(".gblock .hdr .c").count() == dim, page.locator(".gblock .hdr .c").count())
        check("달력 · 기록일 표시", page.locator(".gblock .c.rec").count() >= 7 * 4, page.locator(".gblock .c.rec").count())
        glance = page.inner_text(".glance")
        check("달력 · 감자 숫자", "3" in glance, glance.replace("\n", " ")[:60])
        check("달력 · 식사 기호", "◎" in glance and "△" in glance and "✕" in glance, glance.replace("\n", " ")[:80])
        check("달력 · 특이 글자", "토" in glance and "활" in glance, glance.replace("\n", " ")[:100])
        check("달력 · 오늘 칸 강조", page.locator(".gblock .hdr .c.today").count() == 1, page.locator(".gblock .hdr .c.today").count())
        check("달력 · 메모 점", page.locator(".gblock .memo-dot").count() >= 1, page.locator(".gblock .memo-dot").count())
        check("달력 · 음수 없음", "음수" not in page.inner_text("#view"))
        check("달력 · 읽는 법 안내", all(x in page.inner_text(".glegend") for x in ("감자", "맛동산", "식사", "특이")), page.inner_text(".glegend")[:40])
        check("달력 · 돌아보기 카드", page.locator(".card").count() >= 2, page.locator(".card").count())
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(2400)
        page.screenshot(path=str(PREVIEW / "final-03-calendar.png"))

        page.click('[data-act="calShift"][data-v="-1"]')
        page.wait_for_timeout(300)
        prev = (TODAY.replace(day=1) - datetime.timedelta(days=1))
        check("달력 · 이전 달", page.inner_text(".calbar strong") == "%d년 %d월" % (prev.year, prev.month),
              page.inner_text(".calbar strong"))
        page.click('[data-act="calShift"][data-v="1"]')
        page.wait_for_timeout(300)
        check("달력 · 다음 달 버튼 비활성", page.locator('[data-act="calShift"][data-v="1"]').is_disabled())
        page.locator('[data-act="calPick"][data-v="%s"]' % d(-5)).first.click()
        page.wait_for_timeout(350)
        check("달력 → 그날 기록으로", page.inner_text(".datebtn b") == "%d월 %d일" % (int(d(-5)[5:7]), int(d(-5)[8:10])),
              page.inner_text(".datebtn b"))
        check("달력 → 오늘 탭 전환", page.locator('.tab.on').inner_text().strip() == "오늘", page.locator('.tab.on').inner_text())
        page.click('[data-act="goToday"]')
        page.wait_for_timeout(200)

        # ── 6. 설정 · 프로필 · 백업 ──────────────────────────
        page.click('[data-act="tab"][data-v="settings"]')
        page.wait_for_timeout(400)
        check("설정 · 이름", page.input_value("#catName") == "보리", page.input_value("#catName"))
        check("설정 · 생년월일", page.input_value("#catBirth") == BIRTH.isoformat(), page.input_value("#catBirth"))
        check("설정 · 생년월일 보이는 글자", page.inner_text(".datefield .datetext") == "%d년 %d월 %d일" % (BIRTH.year, BIRTH.month, BIRTH.day),
              page.inner_text(".datefield .datetext"))
        check("설정 · 나이 자동 계산", page.inner_text("#catAgeText") == age_label(BIRTH), page.inner_text("#catAgeText"))
        check("설정 · 나이 달까지", age_label(BIRTH) == "3살 6개월", age_label(BIRTH))
        check("설정 · 만 나이 보조", "만 3세 6개월" in page.inner_text(".field.span2"), page.inner_text(".field.span2").replace("\n", " | "))
        check("설정 · 프로필 요약에 나이", "3살 6개월" in page.inner_text(".prof-sub"), page.inner_text(".prof-sub"))
        check("설정 · 생년월일 칸 누를 수 있음", page.evaluate(
            "() => { const r = document.querySelector('.datefield').getBoundingClientRect();"
            " const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && t.id === 'catBirth'; }"), True)
        check("설정 · 몸무게", page.input_value("#catWeight") == "4.58", page.input_value("#catWeight"))
        check("설정 · 공유 꺼짐 상태", "아직 연결하지 않았어요" in page.inner_text(".share-status"), page.inner_text(".share-status"))

        # 생년월일 바꾸면 나이가 따라 계산되고, 예전 age(살)도 같이 맞춰짐
        page.evaluate("(v) => { const i = document.getElementById('catBirth'); i.value = v; i.dispatchEvent(new Event('change')); }",
                      BIRTH2.isoformat())
        page.wait_for_timeout(450)
        check("생년월일 변경 · 나이 갱신", page.inner_text("#catAgeText") == age_label(BIRTH2), page.inner_text("#catAgeText"))
        check("생년월일 변경 · 저장", page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:profile:v1')).birth") == BIRTH2.isoformat(),
              page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:profile:v1')).birth"))
        check("생년월일 변경 · age 호환 저장", page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:profile:v1')).age") == "2",
              page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:profile:v1')).age"))

        page.evaluate("(v) => { const i = document.getElementById('catBirth'); i.value = v; i.dispatchEvent(new Event('change')); }",
                      BIRTH3.isoformat())
        page.wait_for_timeout(400)
        check("생년월일 · 1살 2개월", page.inner_text("#catAgeText") == "1살 2개월", page.inner_text("#catAgeText"))

        # 지우면 생년월일 없이 예전처럼 저장된 나이(살)로 표시
        page.evaluate("() => { const i = document.getElementById('catBirth'); i.value = ''; i.dispatchEvent(new Event('change')); }")
        page.wait_for_timeout(450)
        check("생년월일 지움 · 안내", page.inner_text(".datefield .datetext") == "생년월일 선택", page.inner_text(".datefield .datetext"))
        check("생년월일 지움 · 나이는 유지", page.inner_text("#catAgeText") == "1살", page.inner_text("#catAgeText"))
        check("생년월일 지움 · birth 비움", page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:profile:v1')).birth") == "",
              page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:profile:v1')).birth"))

        page.evaluate("(v) => { const i = document.getElementById('catBirth'); i.value = v; i.dispatchEvent(new Event('change')); }",
                      BIRTH2.isoformat())
        page.wait_for_timeout(450)
        check("생년월일 다시 넣기", page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:profile:v1')).birth") == BIRTH2.isoformat(),
              page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:profile:v1')).birth"))
        page.fill("#catWeight", "4.5")
        page.dispatch_event("#catWeight", "change")
        page.wait_for_timeout(450)
        check("설정 · 몸무게 → 오늘 기록", page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:entries:v2'))['%s'].weight" % d(0)) == "4.5",
              page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:entries:v2'))['%s'].weight" % d(0)))

        page.click("details.setup summary")
        page.wait_for_timeout(250)
        check("설정 · 3분 가이드 펼침", page.locator("details.setup").get_attribute("open") is not None)
        sql = page.inner_text("#sqlCode")
        check("설정 · SQL 테이블", "cat_health_rooms" in sql and "create policy" in sql, sql.split("\n")[1])
        page.click('[data-act="copySql"]')
        page.wait_for_timeout(300)
        check("설정 · SQL 복사", "cat_health_rooms" in page.evaluate("() => navigator.clipboard.readText()"))
        page.click("details.setup summary")
        page.wait_for_timeout(200)

        with page.expect_download() as dl_info:
            page.click('[data-act="export"]')
        dl = dl_info.value
        out_path = TMP / "export.json"
        dl.save_as(str(out_path))
        payload = json.loads(out_path.read_text(encoding="utf-8"))
        check("백업 · 파일명", dl.suggested_filename.startswith("고양이건강수첩_백업_"), dl.suggested_filename)
        check("백업 · JSON 형식", payload.get("app") == "cat-health" and payload.get("v") == 2)
        check("백업 · 기록 9일", len(payload.get("entries", {})) == 9, len(payload.get("entries", {})))
        check("백업 · 프로필 포함", payload.get("profile", {}).get("name") == "보리")
        check("백업 · 생년월일 포함", payload.get("profile", {}).get("birth") == BIRTH2.isoformat(), payload.get("profile"))
        check("백업 · 메모 포함", payload["entries"][d(0)]["note"] == "오늘은 물을 평소보다 많이 마심")

        imp = {
            "app": "cat-health", "v": 2, "exportedAt": "2026-11-01T00:00:00.000Z",
            "entries": {
                d(-40): {"pee": {"s": 1, "m": 1, "l": 0}, "poop": "normal", "poopTex": "normal", "eat": "well", "flags": {}, "note": "가져온 기록", "weight": ""},
                d(-1): {"pee": {"s": 2, "m": 1, "l": 1}, "poop": "little", "poopTex": "hard", "eat": "well", "flags": {}, "note": "가져오기로 덮어씀", "weight": ""},
            },
        }
        imp_path = TMP / "import.json"
        imp_path.write_text(json.dumps(imp, ensure_ascii=False), encoding="utf-8")
        page.set_input_files("#importFile", str(imp_path))
        page.wait_for_timeout(800)
        store = page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:entries:v2'))")
        check("가져오기 · 새 날짜 추가", d(-40) in store, len(store))
        check("가져오기 · 같은 날짜 덮어쓰기", store[d(-1)]["note"] == "가져오기로 덮어씀", store[d(-1)]["note"])
        check("가져오기 · 나머지 유지", len(store) == 10, len(store))

        bad_path = TMP / "bad.json"
        bad_path.write_text("{ not json", encoding="utf-8")
        page.set_input_files("#importFile", str(bad_path))
        page.wait_for_timeout(700)
        check("잘못된 백업 · 데이터 유지", page.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('cat-health:entries:v2'))).length") == 10)
        check("잘못된 백업 · 안내", "불러오기 실패" in page.inner_text("#toast"), page.inner_text("#toast"))

        # ── 7. 레이아웃 · PWA ───────────────────────────────
        page.evaluate("window.scrollTo(0,0)")
        for w in (390, 360, 320):
            page.set_viewport_size({"width": w, "height": 800 if w != 390 else 844})
            page.wait_for_timeout(250)
            for tab in ("today", "trend", "calendar", "settings"):
                page.click('[data-act="tab"][data-v="%s"]' % tab)
                page.wait_for_timeout(220)
                ov = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
                check("%dpx · %s 가로 넘침 없음" % (w, tab), ov <= 0, ov)
        page.screenshot(path=str(TMP / "qa-320-settings.png"))

        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(250)
        manifest_url = page.get_attribute('link[rel="manifest"]', "href")
        manifest = json.loads(base64.b64decode(manifest_url.split("base64,")[1]).decode("utf-8"))
        check("PWA · standalone", manifest["display"] == "standalone")
        check("PWA · 아이콘 내장", manifest["icons"][0]["src"].startswith("data:image/png;base64,"))
        check("PWA · 테마 컬러", page.get_attribute('meta[name="theme-color"]', "content") == "#F2F4F6",
              page.get_attribute('meta[name="theme-color"]', "content"))
        check("PWA · 애플 터치 아이콘", page.get_attribute('link[rel="apple-touch-icon"]', "href").startswith("data:image/png;base64,"))
        external += [u for u in reqs if not u.startswith(URL)]
        check("외부 요청 0건(미설정 상태)", len(external) == 0, external)

        # ── 8. Supabase 가족 공유 ───────────────────────────
        ctx.route(SHARE_URL + "/**", MOCK.handler)
        page.click('[data-act="tab"][data-v="settings"]')
        page.wait_for_timeout(300)
        page.fill("#sbUrl", SHARE_URL)
        page.fill("#sbKey", SHARE_KEY)
        page.fill("#sbRoom", ROOM)
        page.click('[data-act="shareConnect"]')
        page.wait_for_timeout(1500)
        check("공유 · 첫 연결 업로드", ROOM in MOCK.rows, list(MOCK.rows.keys()))
        check("공유 · 방 데이터 10일", len(MOCK.entries(ROOM)) == 10, len(MOCK.entries(ROOM)))
        check("공유 · 프로필 생년월일함께", MOCK.rows[ROOM]["data"]["profile"].get("birth") == BIRTH2.isoformat(),
              MOCK.rows[ROOM]["data"]["profile"].get("birth"))
        check("공유 · 연결 상태 문구", "연결됨" in page.inner_text(".share-status"), page.inner_text(".share-status"))
        check("공유 · 연결 후 방 코드 표시", ROOM in page.inner_text(".code-box"), page.inner_text(".code-box"))
        check("공유 · 고양이 라이브 점", page.locator(".cat-top .live").count() == 1)

        page.click('[data-act="tab"][data-v="today"]')
        page.wait_for_timeout(300)
        before_sum = int(page.inner_text("#peeSum"))
        page.click('.pee[data-size="s"]')
        page.wait_for_timeout(1700)
        check("공유 · 변경 자동 저장", MOCK.entries(ROOM)[d(0)]["pee"]["s"] == 2,
              MOCK.entries(ROOM)[d(0)]["pee"]["s"])

        # 최종 공유 화면 캡처
        page.click('[data-act="tab"][data-v="settings"]')
        page.wait_for_timeout(400)
        page.click("details.setup summary")
        page.wait_for_timeout(300)
        page.evaluate("() => { const el = document.querySelector('.code-box'); if (el) el.scrollIntoView({block:'start'}); window.scrollBy(0, -110); }")
        page.wait_for_timeout(400)
        page.screenshot(path=str(PREVIEW / "final-04-share.png"))

        # 남편 폰: 같은 설정으로 처음 열면 방 기록을 받아옴
        husband = browser.new_context(
            viewport={"width": 390, "height": 844}, device_scale_factor=2,
            is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul",
        )
        husband.route(SHARE_URL + "/**", MOCK.handler)
        hpage = husband.new_page()
        hpage.on("console", lambda m: log_console(m, "husband"))
        hpage.on("pageerror", lambda e: errors.append("PAGEERROR(husband): " + str(e)))
        hpage.goto(URL, wait_until="networkidle")
        set_share(hpage)
        hpage.reload(wait_until="networkidle")
        hpage.wait_for_timeout(2200)
        hlocal = hpage.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('cat-health:entries:v2')||'{}')).length")
        check("공유 · 남편 폰 첫 수신", hlocal == 10, hlocal)
        check("공유 · 남편 폰 이름 동기화", "보리" in hpage.inner_text(".hd h1"), hpage.inner_text(".hd h1").replace("\n", " / "))
        hpage.click('[data-act="tab"][data-v="settings"]')
        hpage.wait_for_timeout(300)
        check("공유 · 남편 폰 상태", "연결됨" in hpage.inner_text(".share-status"), hpage.inner_text(".share-status"))
        check("공유 · 남편 폰 나이 동기화", hpage.inner_text("#catAgeText") == age_label(BIRTH2), hpage.inner_text("#catAgeText"))
        hpage.screenshot(path=str(TMP / "qa-husband.png"))
        hpage.click('[data-act="tab"][data-v="today"]')
        hpage.wait_for_timeout(300)

        # 남편이 기록 → 내 폰이 15초 폴링으로 받음
        hpage.click('.pee[data-size="l"]')
        hpage.wait_for_timeout(1700)
        check("공유 · 남편 변경 업로드", MOCK.entries(ROOM)[d(0)]["pee"]["l"] == 2,
              MOCK.entries(ROOM)[d(0)]["pee"]["l"])

        page.click('[data-act="tab"][data-v="today"]')
        page.wait_for_timeout(400)
        page.click('[data-act="goToday"]') if page.locator('[data-act="goToday"]').count() else None
        page.wait_for_timeout(16500)
        mine = page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:entries:v2'))['%s'].pee.l" % d(0))
        check("공유 · 15초 폴링 수신", str(mine) == "2", mine)
        check("공유 · 폴링 후 화면 갱신", page.locator('.pee[data-size="l"] .num').inner_text() == "2",
              page.locator('.pee[data-size="l"] .num').inner_text())

        # 포커스 복귀 즉시 동기화
        time.sleep(3)
        MOCK.rows[ROOM]["data"]["entries"][d(0)]["pee"]["s"] = 5
        MOCK.rows[ROOM]["data"]["updatedAt"] = int(time.time() * 1000) + 5000
        page.evaluate("() => window.dispatchEvent(new Event('focus'))")
        page.wait_for_timeout(2200)
        mine_s = page.evaluate("() => JSON.parse(localStorage.getItem('cat-health:entries:v2'))['%s'].pee.s" % d(0))
        check("공유 · 포커스 복귀 동기화", str(mine_s) == "5", mine_s)

        # 방에 이미 기록이 있는데 이 기기에도 기록이 있을 때 → 선택 시트
        third = browser.new_context(
            viewport={"width": 390, "height": 844}, device_scale_factor=2,
            is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul",
        )
        third.route(SHARE_URL + "/**", MOCK.handler)
        tpage = third.new_page()
        tpage.on("console", lambda m: log_console(m, "third"))
        tpage.on("pageerror", lambda e: errors.append("PAGEERROR(third): " + str(e)))
        tpage.goto(URL, wait_until="networkidle")
        local_only = {d(-50): {"pee": {"s": 3, "m": 0, "l": 0}, "poop": "normal", "poopTex": "normal", "eat": "well", "flags": {}, "note": "이 기기에만 있던 기록", "weight": ""}}
        tpage.evaluate("(e) => localStorage.setItem('cat-health:entries:v2', JSON.stringify(e))", local_only)
        tpage.reload(wait_until="networkidle")
        tpage.wait_for_timeout(400)
        tpage.click('[data-act="tab"][data-v="settings"]')
        tpage.wait_for_timeout(300)
        tpage.fill("#sbUrl", SHARE_URL)
        tpage.fill("#sbKey", SHARE_KEY)
        tpage.fill("#sbRoom", ROOM)
        tpage.click('[data-act="shareConnect"]')
        tpage.wait_for_timeout(1500)
        check("공유 · 충돌 시 선택 시트", tpage.locator(".sheet-bg.show").count() == 1)
        check("공유 · 시트 안내 문구", "이미 기록" in tpage.inner_text("#sheet"), tpage.inner_text("#sheet")[:60])
        tpage.screenshot(path=str(TMP / "qa-share-conflict.png"))
        tpage.click('[data-act="shareAdopt"]')
        tpage.wait_for_timeout(2000)
        tlocal = tpage.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('cat-health:entries:v2'))).length")
        check("공유 · 충돌 후 합치기(로컬 유지)", tlocal == 11, tlocal)
        check("공유 · 충돌 후 방 기록 유지", tpage.evaluate("() => !!JSON.parse(localStorage.getItem('cat-health:entries:v2'))['%s']" % d(-5)))
        check("공유 · 시트 닫힘", tpage.locator(".sheet-bg.show").count() == 0)

        # 오류 처리 (잘못된 키 → 401)
        err_ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                                      locale="ko-KR", timezone_id="Asia/Seoul")
        err_ctx.route(SHARE_URL + "/**", MOCK.handler)
        epage = err_ctx.new_page()
        epage.on("console", lambda m: log_console(m, "error"))
        epage.on("pageerror", lambda e: errors.append("PAGEERROR(error): " + str(e)))
        epage.goto(URL, wait_until="networkidle")
        set_share(epage, key="bad-key")
        epage.reload(wait_until="networkidle")
        epage.wait_for_timeout(2200)
        epage.click('[data-act="tab"][data-v="settings"]')
        epage.wait_for_timeout(300)
        check("공유 · 오류 상태 표시", "연결하지 못했어요" in epage.inner_text(".share-status"), epage.inner_text(".share-status"))
        check("공유 · 오류 시 입력 폼 유지", epage.locator("#sbUrl").count() == 1)
        epage.fill("#sbUrl", SHARE_URL)
        epage.fill("#sbKey", SHARE_KEY)
        epage.fill("#sbRoom", "다른방")
        epage.click('[data-act="shareConnect"]')
        epage.wait_for_timeout(1500)
        check("공유 · 새 방 연결", "다른방" in MOCK.rows, list(MOCK.rows.keys()))

        husband.close()
        third.close()
        err_ctx.close()

        # ── 9. 기존 앱 데이터 호환 ──────────────────────────
        old = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                  is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul")
        opage = old.new_page()
        opage.on("console", lambda m: log_console(m, "legacy"))
        opage.on("pageerror", lambda e: errors.append("PAGEERROR(legacy): " + str(e)))
        opage.goto(URL, wait_until="networkidle")
        opage.evaluate("(e) => localStorage.setItem('cat-health:entries:v2', JSON.stringify(e))", LEGACY)
        opage.reload(wait_until="networkidle")
        opage.wait_for_timeout(300)
        for _ in range(3):
            opage.click('[data-act="dayShift"][data-v="-1"]')
            opage.wait_for_timeout(180)
        check("구버전 · 화면 표시", opage.inner_text(".datebtn b") == "%d월 %d일" % (int(d(-3)[5:7]), int(d(-3)[8:10])),
              opage.inner_text(".datebtn b"))
        check("구버전 · 묽음 칩 표시", opage.locator(".chip.on").count() == 2, opage.locator(".chip.on").count())
        check("구버전 · 메모 유지", opage.input_value("#memo") == "예전 기록", opage.input_value("#memo"))
        check("구버전 · 음수 항목 숨김", "음수" not in opage.inner_text("#view"))
        opage.click('[data-act="peeAdd"][data-size="s"]')
        opage.wait_for_timeout(300)
        lstore = opage.evaluate("() => JSON.parse(localStorage.getItem('cat-health:entries:v2'))")
        check("구버전 · 알 수 없는 필드 보존", lstore[d(-3)].get("mood") == "good", lstore[d(-3)].get("mood"))
        check("구버전 · 기존 값 보존", lstore[d(-3)]["poopTex"] == "soft" and lstore[d(-3)]["note"] == "예전 기록")
        check("구버전 · 음수 데이터 보존", lstore[d(-3)].get("water") == "little", lstore[d(-3)].get("water"))
        opage.screenshot(path=str(TMP / "qa-legacy.png"))
        old.close()

        # ── 10. 빈 상태 · 데스크톱 ──────────────────────────
        fresh = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                                    locale="ko-KR", timezone_id="Asia/Seoul")
        fpage = fresh.new_page()
        fpage.on("console", lambda m: log_console(m, "fresh"))
        fpage.on("pageerror", lambda e: errors.append("PAGEERROR(fresh): " + str(e)))
        fpage.goto(URL, wait_until="networkidle")
        fpage.wait_for_timeout(350)
        check("빈 상태 · 문구", "아직 기록이 없어요" in fpage.inner_text(".hd"), fpage.inner_text(".hd h1").replace("\n", " / "))
        check("빈 상태 · 기본 이름", "고양이" in fpage.inner_text(".hd h1"), fpage.inner_text(".hd h1").replace("\n", " / "))
        check("빈 상태 · 캐릭터", fpage.locator(".cat-top img.cat-face").count() == 1)
        check("빈 상태 · 합계 0", fpage.inner_text("#peeSum") == "0")
        fpage.screenshot(path=str(TMP / "qa-empty.png"))
        fresh.close()

        desk = browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=2,
                                   locale="ko-KR", timezone_id="Asia/Seoul")
        dpage = desk.new_page()
        dpage.on("console", lambda m: log_console(m, "desktop"))
        dpage.on("pageerror", lambda e: errors.append("PAGEERROR(desktop): " + str(e)))
        dpage.goto(URL, wait_until="networkidle")
        dpage.evaluate("([e, p]) => { localStorage.setItem('cat-health:entries:v2', JSON.stringify(e));"
                       " localStorage.setItem('cat-health:profile:v1', JSON.stringify(p)); }", [SEED, PROFILE])
        dpage.reload(wait_until="networkidle")
        dpage.wait_for_timeout(500)
        check("데스크톱 · 카드 4장", dpage.locator("#view .card").count() == 4, dpage.locator("#view .card").count())
        check("데스크톱 · 앱 폭 460 이하", dpage.evaluate("() => document.querySelector('.phone').getBoundingClientRect().width") <= 460)
        dpage.screenshot(path=str(PREVIEW / "final-05-desktop.png"))
        desk.close()

        check("콘솔 오류 0건", len(errors) == 0, errors)
        print("참고: 의도적으로 유발한 모의 서버 401 로그 %d건(앱 오류 아님)" % len(net_notes))
        browser.close()

    srv.shutdown()

    fails = [r for r in RESULTS if not r["ok"]]
    print("\n=== %d checks · %d failed ===" % (len(RESULTS), len(fails)))
    for f in fails:
        print("FAIL:", f["name"], f["detail"])
    (TMP / "test-report.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=1), encoding="utf-8")
    return 1 if fails else 0


if __name__ == "__main__":
    raise SystemExit(main())
