/* 우리 고양이 건강수첩 — 단일 파일 PWA (토스풍 + 귀여운 포인트)
   기존 앱(localStorage: cat-health:entries:v2)과 데이터 100% 호환.
   4탭: 오늘 · 추이 · 달력 · 설정(+남편과 Supabase 실시간 공유). */
(function () {
  'use strict';

  /* ── 상수 ────────────────────────────────────────────────── */
  var STORE = 'cat-health:entries:v2';
  var PROFILE_KEY = 'cat-health:profile:v1';
  var SHARE_KEY = 'cat-health:share:v1';
  var META_KEY = 'cat-health:meta:v1';
  var SHARE_TABLE = 'cat_health_rooms';
  var VET_KEY = 'cat-health:vet:v1';
  var POLL_MS = 15000;
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  var LEVELS = [
    { k: 'none', l: '없음', v: 0, s: '없' },
    { k: 'little', l: '적음', v: 1, s: '적' },
    { k: 'normal', l: '보통', v: 2, s: '보' },
    { k: 'lots', l: '많음', v: 3, s: '많' }
  ];
  var STOOL = [
    { k: 'hard', l: '딱딱함', tone: 'warn', s: '딱' },
    { k: 'normal', l: '정상', tone: 'good', s: '정' },
    { k: 'soft', l: '묽음', tone: 'warn', s: '묽' },
    { k: 'watery', l: '설사', tone: 'bad', s: '설' },
    { k: 'blood', l: '혈변', tone: 'bad', s: '혈' }
  ];
  var EAT = [
    { k: 'well', l: '잘 먹음', tone: 'good', s: '잘' },
    { k: 'some', l: '조금', tone: 'warn', s: '조금' },
    { k: 'barely', l: '거의 안 먹음', tone: 'bad', s: '거의X' }
  ];
  /* 방울이(치즈 태비) 캐릭터 — 빌드 때 data URL 로 심어집니다 */
  var CHAR_BODY = '__BANGWOOL_DATA__';
  var CHAR_HEAD = '__BANGWOOL_HEAD_DATA__';
  var FLAGS = [
    { k: 'vomit', l: '구토', s: '토', ico: 'vomit' },
    { k: 'noAppetite', l: '식욕부진', s: '식', ico: 'bowl' },
    { k: 'lethargic', l: '활력저하', s: '활', ico: 'heart' },
    { k: 'hiding', l: '숨음', s: '숨', ico: 'home' },
    { k: 'cough', l: '기침·재채기', s: '기침', ico: 'pulse' },
    { k: 'discharge', l: '눈·코 분비물', s: '분비', ico: 'drop' }
  ];

  /* 병원 방문 이유 */
  var VET_REASONS = [
    { k: 'vac', l: '예방접종', tone: 'vac' },
    { k: 'check', l: '정기검진', tone: 'check' },
    { k: 'digest', l: '소화기', tone: 'digest' },
    { k: 'skin', l: '피부/귀', tone: 'skin' },
    { k: 'etc', l: '기타', tone: 'etc' }
  ];

  /* ── 아이콘 (토스 라인 스타일) ───────────────────────────── */
  var SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var I = {
    chevL: SVG_OPEN + '<path d="M14.5 5.5 8 12l6.5 6.5"/></svg>',
    chevR: SVG_OPEN + '<path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>',
    plus: SVG_OPEN + '<path d="M12 5.4v13.2M5.4 12h13.2"/></svg>',
    minus: SVG_OPEN + '<path d="M5.4 12h13.2"/></svg>',
    alert: SVG_OPEN + '<path d="M12 4.4 3.7 18.6a1.2 1.2 0 0 0 1 1.8h14.6a1.2 1.2 0 0 0 1-1.8L12 4.4Z"/><path d="M12 9.8v4"/><circle cx="12" cy="17.1" r=".9" fill="currentColor" stroke="none"/></svg>',
    copy: SVG_OPEN + '<rect x="8.6" y="8.6" width="11" height="11" rx="2.6"/><path d="M15.4 5.4H6.7A2.3 2.3 0 0 0 4.4 7.7v8.7"/></svg>',
    download: SVG_OPEN + '<path d="M12 4.2v10.4"/><path d="M7.9 10.7 12 14.8l4.1-4.1"/><path d="M4.8 18.6v1.2h14.4v-1.2"/></svg>',
    upload: SVG_OPEN + '<path d="M12 15V4.6"/><path d="M7.9 8.7 12 4.6l4.1 4.1"/><path d="M4.8 18.6v1.2h14.4v-1.2"/></svg>',
    refresh: SVG_OPEN + '<path d="M19.2 12a7.2 7.2 0 1 1-2.2-5.2"/><path d="M19.6 4.6v4.2h-4.2"/></svg>',
    x: SVG_OPEN + '<path d="M6.4 6.4l11.2 11.2M17.6 6.4 6.4 17.6"/></svg>',
    check: SVG_OPEN + '<path d="M5 12.6 9.7 17.2 19 6.9"/></svg>',
    note: SVG_OPEN + '<rect x="4.2" y="4.2" width="15.6" height="15.6" rx="4.4"/><path d="M8.4 9.4h7.2M8.4 13.2h4.6"/></svg>',
    chart: SVG_OPEN + '<path d="M4.4 17.2V11M11 17.2V5.8M17.6 17.2v-4"/></svg>',
    calendar: SVG_OPEN + '<rect x="3.6" y="5.2" width="16.8" height="15" rx="4"/><path d="M8.2 3.2v3.6M15.8 3.2v3.6M3.8 10h16.4"/></svg>',
    gear: SVG_OPEN + '<path d="M4 7.2h7.6M16.8 7.2H20M4 12h4.2M13.4 12H20M4 16.8h8.4M16.2 16.8H20"/><circle cx="13.8" cy="7.2" r="2.2"/><circle cx="10.8" cy="12" r="2.2"/><circle cx="14.4" cy="16.8" r="2.2"/></svg>',
    home: SVG_OPEN + '<path d="M3.8 10.2 12 3.4l8.2 6.8v8.6a1.4 1.4 0 0 1-1.4 1.4H5.2a1.4 1.4 0 0 1-1.4-1.4Z"/></svg>',
    drop: SVG_OPEN + '<path d="M12 3.4c3.2 4 5.8 6.8 5.8 9.9A5.8 5.8 0 0 1 12 19.1a5.8 5.8 0 0 1-5.8-5.8c0-3.1 2.6-5.9 5.8-9.9Z"/></svg>',
    bowl: SVG_OPEN + '<path d="M4 11.4h16"/><path d="M5 11.4a7 7 0 0 0 14 0"/><path d="M9.4 8.6c0-1.5 1.1-2.2 2.4-2.2"/></svg>',
    scale: SVG_OPEN + '<rect x="3.6" y="4.4" width="16.8" height="15.4" rx="4.2"/><path d="M7.8 15.4a4.4 4.4 0 0 1 8.4 0"/><path d="M12 12.4v2.8"/></svg>',
    users: SVG_OPEN + '<circle cx="9.2" cy="8.6" r="3"/><path d="M3.9 19c0-3 2.3-4.8 5.3-4.8s5.3 1.8 5.3 4.8"/><path d="M16.1 6.3a2.9 2.9 0 0 1 0 5.5"/><path d="M17.4 14.7c1.8.6 2.9 2.1 2.9 4.3"/></svg>',
    cloud: SVG_OPEN + '<path d="M7.4 18.2h9.7a3.6 3.6 0 0 0 .3-7.2 5 5 0 0 0-9.5-1.9 3.9 3.9 0 0 0-.5 9.1Z"/></svg>',
    phone: SVG_OPEN + '<rect x="6.6" y="2.9" width="10.8" height="18.2" rx="3"/><path d="M10.7 5.6h2.6"/><path d="M11 18.4h2"/></svg>',
    db: SVG_OPEN + '<ellipse cx="12" cy="6.4" rx="7.1" ry="2.7"/><path d="M4.9 6.4v11.2c0 1.5 3.2 2.7 7.1 2.7s7.1-1.2 7.1-2.7V6.4"/><path d="M4.9 12c0 1.5 3.2 2.7 7.1 2.7s7.1-1.2 7.1-2.7"/></svg>',
    paw: SVG_OPEN + '<circle cx="7.2" cy="9.3" r="1.6"/><circle cx="12" cy="7.6" r="1.6"/><circle cx="16.8" cy="9.3" r="1.6"/><path d="M12 11.4c2.5 0 4.6 1.7 4.6 3.9 0 1.9-1.6 3.1-4.6 3.1s-4.6-1.2-4.6-3.1c0-2.2 2.1-3.9 4.6-3.9Z"/></svg>',
    vomit: SVG_OPEN + '<circle cx="12" cy="12.6" r="5.2"/><path d="M8.4 4.6 10 6.6M15.6 4.6 14 6.6"/><path d="M10 12.4h.01M14 12.4h.01"/></svg>',
    heart: SVG_OPEN + '<path d="M12 19.2c-4.6-3-7.2-5.4-7.2-8.3a3.9 3.9 0 0 1 7.2-2.2 3.9 3.9 0 0 1 7.2 2.2c0 2.9-2.6 5.3-7.2 8.3Z"/></svg>',
    pulse: SVG_OPEN + '<path d="M3.6 12h3.2l1.8-4.4 3 8.8 1.8-5.4 1.4 2h5.6"/></svg>',
    info: SVG_OPEN + '<circle cx="12" cy="12" r="8.4"/><path d="M12 11v5.2"/><circle cx="12" cy="8.1" r=".9" fill="currentColor" stroke="none"/></svg>',
    lock: SVG_OPEN + '<rect x="4.8" y="10.4" width="14.4" height="10" rx="3"/><path d="M8.4 10.4V7.8a3.6 3.6 0 0 1 7.2 0v2.6"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6c.7 4.6 2.8 6.7 7.4 7.4-4.6.7-6.7 2.8-7.4 7.4-.7-4.6-2.8-6.7-7.4-7.4 4.6-.7 6.7-2.8 7.4-7.4Z"/></svg>',
    hosp: SVG_OPEN + '<rect x="3.9" y="3.9" width="16.2" height="16.2" rx="5"/><path d="M12 8.4v7.2M8.4 12h7.2"/></svg>',
    pill: SVG_OPEN + '<rect x="2.9" y="7.6" width="18.2" height="8.8" rx="4.4" transform="rotate(-38 12 12)"/><path d="M9.5 9.6l4.9 4.9"/></svg>',
    won: SVG_OPEN + '<path d="M5.6 6.8 8.4 16.4l3.6-6.8 3.6 6.8 2.8-9.6"/><path d="M6.6 17.6h10.8"/></svg>'
  };

  /* ── 귀여운 미니 일러스트 ─────────────────────────────────── */
  function potato(big) {
    var w = big || 15;
    return '<svg viewBox="0 0 24 24" width="' + w + '" height="' + w + '" aria-hidden="true">' +
      '<g transform="rotate(-14 12 12.6)">' +
      '<ellipse cx="12" cy="12.6" rx="9.3" ry="7.3" fill="#ECD3AE" stroke="#D3B183" stroke-width="1.1"/>' +
      '<circle cx="8.6" cy="10.8" r="1.05" fill="#B98F5B" opacity=".5"/>' +
      '<circle cx="14.6" cy="13.8" r=".85" fill="#B98F5B" opacity=".45"/>' +
      '<circle cx="12.7" cy="9.4" r=".7" fill="#B98F5B" opacity=".4"/>' +
      '<circle cx="10.4" cy="15.4" r=".6" fill="#B98F5B" opacity=".35"/>' +
      '</g></svg>';
  }

  function poopMini(size) {
    var w = size || 16;
    return '<svg viewBox="0 0 24 24" width="' + w + '" height="' + w + '" aria-hidden="true">' +
      '<path d="M12 20.6c-4 0-6.9-1.9-6.9-4.4 0-1.8 1.4-3.2 3.3-3.7-.4-2.3 1.3-4.2 3.5-4.2.5-1.9 3.3-2.8 4.7-1.2 2-.3 3.9 1.2 3.9 3.2 1.8.5 3.1 1.9 3.1 3.5 0 2.6-2.9 4.8-6.9 4.8Z" fill="#C08F70"/>' +
      '<circle cx="9.6" cy="14.4" r=".95" fill="#4C3128"/><circle cx="14.4" cy="14.4" r=".95" fill="#4C3128"/>' +
      '<path d="M10.8 16.4c.7.8 1.7.8 2.4 0" stroke="#4C3128" stroke-width="1.1" stroke-linecap="round" fill="none"/>' +
      '</svg>';
  }

  /* ── 날짜 도우미 ─────────────────────────────────────────── */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayKey() { return keyOf(new Date()); }
  function parseKey(k) { var p = String(k).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(k, n) { var d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); }
  function fmtMD(k) { var d = parseKey(k); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function fmtDow(k) { return WD[parseKey(k).getDay()] + '요일'; }
  function fmtFull(k) { var d = parseKey(k); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function fmtShort(k) { var d = parseKey(k); return pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }
  function fmtList(k) { var d = parseKey(k); return fmtShort(k) + ' ' + WD[d.getDay()]; }
  function monthKey(k) { return String(k).slice(0, 7); }
  function fmtMonth(ym) { var p = ym.split('-').map(Number); return p[0] + '년 ' + p[1] + '월'; }
  function shiftMonth(ym, n) { var p = ym.split('-').map(Number); var d = new Date(p[0], p[1] - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function hm(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }

  /* ── 생년월일 → 나이 ─────────────────────────────────────── */
  /* 'YYYY-MM-DD' 만 받습니다. 형식이 틀리거나 없는 날짜·미래면 빈 문자열 */
  function normBirth(v) {
    var s = String(v == null ? '' : v).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
    var d = parseKey(s);
    if (!isFinite(d.getTime()) || keyOf(d) !== s) return '';
    if (d.getTime() > new Date().getTime()) return '';
    if (d.getFullYear() < 1980) return '';
    return s;
  }

  /* 만 나이를 년·개월로 계산 (오늘 기준) */
  function ageParts(birth) {
    var b = normBirth(birth);
    if (!b) return null;
    var now = parseKey(todayKey()), bd = parseKey(b);
    var months = (now.getFullYear() - bd.getFullYear()) * 12 + (now.getMonth() - bd.getMonth());
    if (now.getDate() < bd.getDate()) months -= 1;
    if (months < 0) months = 0;
    var days = Math.max(0, Math.round((now.getTime() - bd.getTime()) / 86400000));
    return { years: Math.floor(months / 12), months: months % 12, totalMonths: months, days: days };
  }

  /* 3살 6개월 · 7개월 · 생후 18일 */
  function ageLabel(birth) {
    var a = ageParts(birth);
    if (!a) return '';
    if (a.totalMonths >= 12) return a.years + '살' + (a.months ? ' ' + a.months + '개월' : '');
    if (a.totalMonths >= 1) return a.totalMonths + '개월';
    if (a.days > 0) return '생후 ' + a.days + '일';
    return '태어난 날';
  }

  /* 만 3세 6개월 (보조 표기) */
  function ageFullLabel(birth) {
    var a = ageParts(birth);
    if (!a) return '';
    if (a.totalMonths >= 12) return '만 ' + a.years + '세' + (a.months ? ' ' + a.months + '개월' : '');
    if (a.totalMonths >= 1) return '만 ' + a.totalMonths + '개월';
    return a.days > 0 ? '만 ' + a.days + '일' : '태어난 날';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 받침에 맞춰 조사 고르기 (감자맛동산은 / 보리는) */
  function josa(word, withBatchim, withoutBatchim) {
    var t = String(word == null ? '' : word).replace(/\s/g, '');
    if (!t) return withoutBatchim;
    var c = t.charCodeAt(t.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return withoutBatchim;
    return ((c - 0xAC00) % 28) ? withBatchim : withoutBatchim;
  }

  /* ── 상태 & 저장 ─────────────────────────────────────────── */
  var state = {
    entries: {},
    profile: { name: '고양이', age: '', weight: '', birth: '' },
    sel: todayKey(),
    tab: 'today',
    range: 7,
    viewMonth: monthKey(todayKey()),
    updatedAt: 0,
    bump: null,
    vets: [],
    vFilter: 'all'
  };

  var share = { url: '', key: '', room: '', enabled: false, status: '', error: false, connecting: false, lastSync: 0 };

  try {
    var raw = localStorage.getItem(STORE);
    var parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) state.entries = parsed;
  } catch (e) { /* 손상된 저장값은 무시 */ }

  try {
    var rawP = localStorage.getItem(PROFILE_KEY);
    if (rawP) {
      var pObj = JSON.parse(rawP);
      if (pObj && typeof pObj === 'object') {
        state.profile = {
          name: typeof pObj.name === 'string' && pObj.name ? pObj.name : '고양이',
          age: pObj.age == null ? '' : String(pObj.age),
          weight: pObj.weight == null ? '' : String(pObj.weight),
          birth: normBirth(pObj.birth)
        };
      }
    }
  } catch (e) { /* 무시 */ }

  try {
    var rawV = localStorage.getItem(VET_KEY);
    if (rawV) {
      var vArr = JSON.parse(rawV);
      if (Array.isArray(vArr)) state.vets = vArr.filter(function (v) { return v && typeof v === 'object'; }).map(normVet);
    }
  } catch (e) { /* 무시 */ }
  /* 병원 기록은 수현님이 직접 남긴 것만 · 샘플은 넣지 않습니다 */

  try {
    var rawM = localStorage.getItem(META_KEY);
    if (rawM) { var mObj = JSON.parse(rawM); if (mObj && typeof mObj.updatedAt === 'number') state.updatedAt = mObj.updatedAt; }
  } catch (e) { /* 무시 */ }

  try {
    var rawS = localStorage.getItem(SHARE_KEY);
    if (rawS) {
      var sObj = JSON.parse(rawS);
      if (sObj && typeof sObj === 'object') {
        share.url = typeof sObj.url === 'string' ? sObj.url.replace(/\/+$/, '') : '';
        share.key = typeof sObj.key === 'string' ? sObj.key : '';
        share.room = typeof sObj.room === 'string' ? sObj.room : '';
        share.enabled = sObj.enabled === false ? false : !!(share.url && share.key && share.room);
      }
    }
  } catch (e) { /* 무시 */ }

  /* ── 데이터 정규화 (기존 앱 호환) ────────────────────────── */
  function num(v) { var n = parseInt(v, 10); return isFinite(n) && n > 0 ? n : 0; }

  function norm(e) {
    e = (e && typeof e === 'object') ? e : {};
    var pee = (e.pee && typeof e.pee === 'object') ? e.pee : {};
    var flags = (e.flags && typeof e.flags === 'object') ? e.flags : {};
    var out = Object.assign({}, e); /* 모르는 필드도 보존 (예전 water 기록 포함) */
    out.pee = { s: num(pee.s), m: num(pee.m), l: num(pee.l) };
    out.poop = (e.poop == null || e.poop === '') ? null : String(e.poop);
    out.poopTex = (e.poopTex == null || e.poopTex === '') ? null : String(e.poopTex);
    out.eat = (e.eat == null || e.eat === '') ? null : String(e.eat);
    out.flags = Object.assign({}, flags);
    out.note = typeof e.note === 'string' ? e.note : (e.note == null ? '' : String(e.note));
    out.weight = e.weight == null ? '' : String(e.weight);
    return out;
  }
  function entry(k) { return norm(state.entries[k]); }

  /* ── 병원 기록 데이터 ────────────────────────────────── */
  function normVet(v) {
    v = v && typeof v === 'object' ? v : {};
    var date = /^\d{4}-\d{2}-\d{2}$/.test(String(v.date || '')) ? String(v.date) : todayKey();
    var next = /^\d{4}-\d{2}-\d{2}$/.test(String(v.next || '')) ? String(v.next) : '';
    var reason = 'etc';
    for (var i = 0; i < VET_REASONS.length; i++) if (VET_REASONS[i].k === v.reason) reason = v.reason;
    return {
      id: String(v.id || ('v' + Math.random().toString(36).slice(2, 9))),
      date: date,
      hosp: String(v.hosp || '').trim(),
      reason: reason,
      diag: String(v.diag || ''),
      note: String(v.note || ''),
      meds: String(v.meds || ''),
      fee: Math.max(0, parseInt(v.fee, 10) || 0),
      next: next,
      nextLabel: String(v.nextLabel || '')
    };
  }
  function persistVets() {
    try { localStorage.setItem(VET_KEY, JSON.stringify(state.vets)); } catch (e) { }
  }
  /* 병원 기록 저장 · 가족 공유가 켜져 있으면 바로 올라가게 */
  function saveVets() {
    persistVets();
    state.updatedAt = Date.now();
    persistMeta();
    schedulePush();
  }
  function vetIdMap(list) {
    var m = {};
    (list || []).forEach(function (v) { if (v && v.id) m[v.id] = true; });
    return m;
  }
  /* 병원 기록 병합: id가 같은 기록은 그대로 두고, 없는 기록만 더해요 */
  function mergeVets(incoming) {
    if (!Array.isArray(incoming)) return 0;
    var seen = vetIdMap(state.vets);
    var added = 0;
    incoming.forEach(function (raw) {
      var v = normVet(raw);
      if (!v.hosp || seen[v.id]) return;
      state.vets.push(v);
      seen[v.id] = true;
      added++;
    });
    if (added) persistVets();
    return added;
  }
  function vetSorted() {
    return state.vets.slice().sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
  }
  function vetNext() {
    var t = todayKey(), best = null;
    state.vets.forEach(function (v) {
      if (!v.next || v.next < t) return;
      if (!best || v.next < best.next) best = v;
    });
    return best;
  }
  function vetYearSum(y) {
    var fee = 0, count = 0;
    state.vets.forEach(function (v) {
      if (String(v.date).slice(0, 4) === String(y)) { fee += v.fee || 0; count++; }
    });
    return { fee: fee, count: count };
  }
  function vetTag(k) {
    for (var i = 0; i < VET_REASONS.length; i++) if (VET_REASONS[i].k === k) return VET_REASONS[i];
    return VET_REASONS[VET_REASONS.length - 1];
  }
  function won(n) { return (Math.round(Number(n) || 0)).toLocaleString('ko-KR'); }
  function ddayText(k) {
    var n = Math.round((parseKey(k).getTime() - parseKey(todayKey()).getTime()) / 86400000);
    if (n === 0) return 'D-day';
    return n > 0 ? 'D-' + n : 'D+' + (0 - n);
  }
  function agoText(k) {
    var n = Math.round((parseKey(todayKey()).getTime() - parseKey(k).getTime()) / 86400000);
    if (n <= 0) return '오늘';
    if (n === 1) return '어제';
    if (n < 30) return n + '일 전';
    if (n < 365) return Math.max(1, Math.round(n / 30)) + '개월 전';
    return Math.round(n / 365) + '년 전';
  }

  function persistEntries() {
    try { localStorage.setItem(STORE, JSON.stringify(state.entries)); }
    catch (e) { toast('저장하지 못했어요 · 브라우저 저장 공간을 확인해 주세요'); }
  }
  function persistMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify({ updatedAt: state.updatedAt })); } catch (e) { }
  }
  function persistLocal(noPush) {
    persistMeta();
    persistEntries();
    if (!noPush) schedulePush();
  }
  function save() {
    state.updatedAt = Date.now();
    persistLocal();
  }
  function saveProfile() {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile)); } catch (e) { }
    state.updatedAt = Date.now();
    persistMeta();
    schedulePush();
  }
  function update(k, patch) {
    state.entries[k] = Object.assign(norm(state.entries[k]), patch);
    save();
  }

  /* ── 계산 ────────────────────────────────────────────────── */
  function peeTotal(e) { var p = (e && e.pee) || {}; return (p.s || 0) + (p.m || 0) + (p.l || 0); }
  function lab(arr, k) { for (var i = 0; i < arr.length; i++) if (arr[i].k === k) return arr[i].l; return '—'; }
  function shortLab(arr, k) { for (var i = 0; i < arr.length; i++) if (arr[i].k === k) return arr[i].s; return ''; }
  function poopLevel(e) { for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].k === e.poop) return LEVELS[i]; return null; }
  function activeFlags(e) { return FLAGS.filter(function (f) { return !!(e.flags && e.flags[f.k]); }); }
  function isBlank(e) {
    return peeTotal(e) === 0 && e.poop == null && e.eat == null &&
      activeFlags(e).length === 0 && !String(e.note || '').trim() && !String(e.weight || '').trim();
  }
  function isLoose(e) { return e.poopTex === 'soft' || e.poopTex === 'watery' || e.poopTex === 'blood'; }
  function hasIssue(e) { return activeFlags(e).length > 0 || e.poopTex === 'watery' || e.poopTex === 'blood'; }
  function completion(e) {
    var done = 0;
    if (peeTotal(e) > 0) done++;
    if (e.poop != null) done++;
    if (e.eat != null) done++;
    return Math.round(done / 3 * 100);
  }
  function recordedKeys() {
    return Object.keys(state.entries).filter(function (k) {
      return /^\d{4}-\d{2}-\d{2}$/.test(k) && !isBlank(norm(state.entries[k]));
    }).sort().reverse();
  }
  function weightKeys() {
    return Object.keys(state.entries).filter(function (k) {
      var w = state.entries[k] && state.entries[k].weight;
      return /^\d{4}-\d{2}-\d{2}$/.test(k) && w != null && String(w).trim() !== '' && isFinite(parseFloat(w));
    }).sort().reverse();
  }
  function streakDays() {
    var n = 0, d = todayKey(), guard = 0;
    while (guard++ < 400) {
      if (isBlank(entry(d))) break;
      n++;
      d = addDays(d, -1);
    }
    return n;
  }
  function bubbleFacts(e) {
    var bits = [];
    if (peeTotal(e) > 0) bits.push('감자 ' + peeTotal(e) + '개');
    if (e.poop) bits.push('맛동산 ' + lab(LEVELS, e.poop));
    if (!bits.length && e.eat) bits.push('식사 ' + lab(EAT, e.eat));
    return bits.join(' · ') || '기록을 남겼어요';
  }

  function summaryShort(e) {
    var bits = [];
    if (peeTotal(e) > 0) bits.push('감자 ' + peeTotal(e) + '개');
    if (e.poop) bits.push('맛동산 ' + lab(LEVELS, e.poop));
    if (e.eat) bits.push('식사 ' + lab(EAT, e.eat));
    return bits.join(' · ');
  }

  /* ── 이상 징후 자동 감지 ─────────────────────────────────── */
  function streakBack(k, test, max) {
    var n = 0, d = k, guard = 0;
    while (n < (max || 7) && guard++ < 60) {
      if (!test(d)) break;
      n++;
      d = addDays(d, -1);
    }
    return n;
  }
  function rangeText(k, n) {
    if (n <= 1) return fmtShort(k);
    return fmtShort(addDays(k, -(n - 1))) + '–' + fmtShort(k);
  }
  function alertsFor(k) {
    var e = entry(k);
    var out = [];
    if (isBlank(e)) return out;
    if (e.flags && e.flags.vomit) {
      out.push({ tone: 'bad', title: '구토를 기록했어요', desc: '언제 · 몇 번인지 메모에 남기면 진료에 도움이 돼요' });
    }
    if (e.poopTex === 'blood') {
      out.push({ tone: 'bad', title: '혈변이 기록됐어요', desc: '가까운 동물병원에 오늘 안에 보여주세요' });
    }
    var barely = streakBack(k, function (d) { return entry(d).eat === 'barely'; });
    if (barely >= 2) {
      out.push({ tone: 'warn', title: barely + '일 연속 식사를 거의 안 했어요', desc: rangeText(k, barely) + ' · 물과 기운도 함께 봐주세요' });
    }
    var loose = streakBack(k, function (d) { return isLoose(entry(d)); });
    if (loose >= 3) {
      out.push({ tone: 'warn', title: loose + '일 연속 묽은 변·설사예요', desc: rangeText(k, loose) + ' · 탈수와 체중을 함께 확인해 주세요' });
    }
    var noPee = streakBack(k, function (d) { var x = entry(d); return !isBlank(x) && peeTotal(x) === 0; });
    if (noPee >= 2) {
      out.push({ tone: 'warn', title: '감자가 ' + noPee + '일째 없어요', desc: rangeText(k, noPee) + ' · 화장실과 수분 섭취를 확인해 주세요' });
    }
    return out.slice(0, 3);
  }

  /* ── 상태 해석 (표정 · 멘트) ─────────────────────────────── */
  function analysis(k) {
    var e = entry(k);
    var al = alertsFor(k);
    var pct = completion(e);
    var isT = k === todayKey();
    var r = { mood: 'calm', head: '평소와 비슷해요', accent: '', bubble: '오늘도 무난하냥', sub: summaryShort(e), pct: pct, blank: false, alerts: al };
    if (isBlank(e)) {
      r.mood = 'sleepy'; r.head = '아직 기록이 없어요'; r.accent = '';
      r.bubble = isT ? '오늘은 아직 조용하냥' : '이 날은 기록이 없어요';
      r.sub = isT ? '감자부터 하나 가볍게 남겨볼까요?' : '지난 날 기록을 남겨볼 수 있어요';
      r.blank = true;
      return r;
    }
    if (al.some(function (a) { return a.tone === 'bad'; })) {
      r.mood = 'worry'; r.head = '조금 더 살펴봐 주세요'; r.accent = 'bad';
      r.bubble = '조금 신경 쓰이는 날이에요'; r.sub = '지금은 지켜보며 기록을 남겨요';
    } else if (e.eat === 'barely') {
      r.mood = 'hungry'; r.head = '밥을 거의 못 먹었어요'; r.accent = 'warn';
      r.bubble = '밥이 조금 부족했어요'; r.sub = '한 끼 더 챙겨줄까요? 사료 상태도 한번 봐주세요';
    } else if (al.length) {
      r.mood = 'worry'; r.head = '가볍게 지켜보는 중이에요'; r.accent = 'warn';
      r.bubble = '조금 지켜보고 있어요'; r.sub = al[0].title;
    } else if (isLoose(e)) {
      r.mood = 'worry'; r.head = '배가 조금 예민해요'; r.accent = 'warn';
      r.bubble = '배가 조금 예민한 하루예요'; r.sub = '수분과 스트레스를 함께 봐주세요';
    } else if (pct >= 100) {
      r.mood = 'happy'; r.head = '아주 건강해요'; r.accent = 'good';
      r.bubble = '오늘도 건강하게 잘 지냈냥!'; r.sub = bubbleFacts(e);
    } else {
      r.mood = 'calm'; r.head = '기록을 채우는 중이에요'; r.accent = '';
      r.bubble = '오늘도 무난하냥'; r.sub = bubbleFacts(e);
    }
    return r;
  }

  /* ── 토스트 / 클립보드 ───────────────────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }
  function copyText(text, okMsg) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast(okMsg || '복사했어요');
      } catch (e) { toast('복사하지 못했어요 · 길게 눌러 직접 복사해 주세요'); }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { toast(okMsg || '복사했어요'); }, fallback);
        return;
      }
    } catch (e) { }
    fallback();
  }

  /* ── Supabase 가족 공유 ──────────────────────────────────── */
  function shareReady() { return !!(share.enabled && share.url && share.key && share.room); }
  function saveShare() {
    try { localStorage.setItem(SHARE_KEY, JSON.stringify({ url: share.url, key: share.key, room: share.room, enabled: share.enabled })); } catch (e) { }
  }
  function sbUrl(path) { return share.url.replace(/\/+$/, '') + path; }
  function sbHeaders(extra) {
    var h = { apikey: share.key, Authorization: 'Bearer ' + share.key, 'Content-Type': 'application/json', Accept: 'application/json' };
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }
  function errText(status) {
    if (status === 401 || status === 403) return 'anon key · RLS 권한을 확인해 주세요 (' + status + ')';
    if (status === 404) return SHARE_TABLE + ' 표를 찾지 못했어요 (404)';
    if (status === 400) return '요청 형식이 올바르지 않아요 (400)';
    return 'HTTP ' + status;
  }
  function setShareStatus(text, isErr) {
    share.status = text;
    share.error = !!isErr;
  }
  function statusChip() {
    if (share.connecting) return '<span class="pill warn">확인 중</span>';
    if (pendingRemote) return '<span class="pill warn">선택 필요</span>';
    if (!shareReady()) return '<span class="pill mute">꺼짐</span>';
    if (share.error) return '<span class="pill bad">확인 필요</span>';
    return '<span class="pill good">연결됨</span>';
  }

  var pushTimer = null, pollTimer = null, pushBusy = false, pullBusy = false, pendingRemote = null, pendingMeta = null;

  function schedulePush() {
    if (!shareReady()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { syncPush(false); }, 900);
  }
  function startPolling() {
    stopPolling();
    if (!shareReady()) return;
    pollTimer = setInterval(function () { if (!document.hidden) syncPull(false); }, POLL_MS);
  }
  function stopPolling() { if (pollTimer) { clearInterval(pollTimer); pollTimer = 0; } }

  function timeoutSignal(ms) {
    try { var c = new AbortController(); setTimeout(function () { c.abort(); }, ms); return c.signal; }
    catch (e) { return undefined; }
  }

  function payload() {
    var ts = state.updatedAt || Date.now();
    return {
      id: share.room,
      data: { app: 'cat-health', v: 2, entries: state.entries, profile: state.profile, vets: state.vets, updatedAt: ts },
      updated_at: new Date(ts).toISOString()
    };
  }

  function syncPush(manual) {
    if (!shareReady() || pushBusy) return Promise.resolve(false);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setShareStatus('오프라인 · 연결되면 자동으로 올라가요', true);
      if (manual) { toast('오프라인이에요 · 연결되면 자동으로 올라가요'); render(); }
      return Promise.resolve(false);
    }
    pushBusy = true;
    if (!state.updatedAt) { state.updatedAt = Date.now(); persistMeta(); }
    if (manual) { setShareStatus('올리는 중…'); }
    return fetch(sbUrl('/rest/v1/' + SHARE_TABLE), {
      method: 'POST',
      headers: sbHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify(payload()),
      signal: timeoutSignal(9000)
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) {
          throw new Error(errText(r.status) + (t ? ' · ' + t.slice(0, 120) : ''));
        }, function () { throw new Error(errText(r.status)); });
      }
      share.lastSync = Date.now();
      setShareStatus('연결됨 · ' + hm(new Date()) + ' 동기화');
      if (manual) toast('가족 공유에 올렸어요');
      return true;
    }).catch(function (err) {
      setShareStatus('올리지 못했어요 · ' + (err && err.message ? err.message : '알 수 없는 오류'), true);
      if (manual) toast('가족 공유에 올리지 못했어요');
      return false;
    }).then(function (ok) {
      pushBusy = false;
      renderSoon();
      return ok;
    });
  }

  function sbFetchRoom() {
    var url = sbUrl('/rest/v1/' + SHARE_TABLE + '?select=id,data,updated_at&id=eq.' + encodeURIComponent(share.room));
    return fetch(url, { headers: sbHeaders(), cache: 'no-store', signal: timeoutSignal(9000) })
      .then(function (r) {
        if (!r.ok) throw new Error(errText(r.status));
        return r.json();
      })
      .then(function (rows) {
        if (!Array.isArray(rows)) throw new Error('응답 형식이 올바르지 않아요');
        if (!rows.length) return null;
        var row = rows[0];
        var remote = row.data;
        if (typeof remote === 'string') { try { remote = JSON.parse(remote); } catch (e) { remote = null; } }
        if (!remote || typeof remote !== 'object' || !remote.entries || typeof remote.entries !== 'object') {
          throw new Error('저장된 기록 형식이 올바르지 않아요');
        }
        return { data: remote, updated_at: row.updated_at };
      });
  }

  function remoteTime(remote) {
    if (remote && typeof remote.updatedAt === 'number') return remote.updatedAt;
    return 0;
  }

  /* 두 기기의 내용을 비교하기 위한 정규화 서명 */
  function stableVal(v) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return '{' + Object.keys(v).sort().map(function (k) { return k + ':' + stableVal(v[k]); }).join(',') + '}';
    }
    if (Array.isArray(v)) return '[' + v.map(stableVal).join(',') + ']';
    return JSON.stringify(v);
  }
  function vetSig(vets) {
    return (Array.isArray(vets) ? vets : []).slice()
      .sort(function (a, b) { return String(a && a.id) < String(b && b.id) ? -1 : String(a && a.id) > String(b && b.id) ? 1 : 0; })
      .map(function (v) { return stableVal(v); }).join('|');
  }
  function contentSig(entries, profile, vets) {
    var e = entries || {};
    return Object.keys(e).sort().filter(function (k) { return /^\d{4}-\d{2}-\d{2}$/.test(k); })
      .map(function (k) { return k + stableVal(e[k]); }).join('|') + '#' + stableVal(profile || {}) +
      '#vet' + vetSig(vets);
  }

  /* 원격 내용을 이 기기에 합칩니다. 반환값: 이 기기에만 있던 내용이 있어 다시 올려야 하면 true */
  function adoptRemote(remote, quiet) {
    if (!remote) return false;
    var remoteSig = contentSig(remote.entries, remote.profile, remote.vets);
    var rent = remote.entries || {};
    Object.keys(rent).forEach(function (k) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
      var inc = rent[k];
      if (!inc || typeof inc !== 'object') return;
      state.entries[k] = Object.assign({}, state.entries[k] || {}, inc);
    });
    if (remote.profile && typeof remote.profile === 'object') {
      var p = remote.profile;
      state.profile = {
        name: (typeof p.name === 'string' && p.name) ? p.name : state.profile.name,
        age: p.age == null ? state.profile.age : String(p.age),
        weight: p.weight == null ? state.profile.weight : String(p.weight),
        birth: normBirth(p.birth) || state.profile.birth || ''
      };
      try { localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile)); } catch (e) { }
    }
    /* 병원 기록도 id 기준으로 합칩니다 (방에만 있는 기록이 들어와요) */
    mergeVets(remote.vets);
    var extra = contentSig(state.entries, state.profile, state.vets) !== remoteSig;
    state.updatedAt = remoteTime(remote) || Date.now();
    if (extra) state.updatedAt = Date.now();
    persistMeta();
    persistEntries();
    if (!quiet) render();
    return extra;
  }

  function syncPull(manual) {
    if (!shareReady() || pullBusy) return Promise.resolve(false);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setShareStatus('오프라인 · 이 기기에만 저장 중', true);
      if (manual) { toast('오프라인이에요'); render(); }
      return Promise.resolve(false);
    }
    pullBusy = true;
    if (manual) setShareStatus('불러오는 중…');
    return sbFetchRoom().then(function (room) {
      if (!room) return syncPush(manual);
      var remote = room.data;
      var rt = remoteTime(remote) || (Date.parse(room.updated_at || '') || 0);
      var lt = state.updatedAt || 0;
      share.lastSync = Date.now();
      if (rt > lt + 300) {
        var extra = adoptRemote(remote, true);
        setShareStatus('연결됨 · ' + hm(new Date()) + (extra ? ' 가족 기록 반영 · 합친 기록 올리는 중' : ' 가족 기록 반영'));
        renderSoon();
        if (extra) syncPush(false);
        return true;
      }
      if (lt > rt + 300) return syncPush(manual);
      setShareStatus('연결됨 · ' + hm(new Date()) + ' 최신 상태');
      renderSoon();
      return true;
    }).catch(function (err) {
      setShareStatus('연결하지 못했어요 · ' + (err && err.message ? err.message : '알 수 없는 오류'), true);
      if (manual) toast('가족 공유에 연결하지 못했어요');
      renderSoon();
      return false;
    }).then(function (v) { pullBusy = false; return v; });
  }

  function countEntries(entries) {
    if (!entries || typeof entries !== 'object') return 0;
    return Object.keys(entries).filter(function (k) {
      return /^\d{4}-\d{2}-\d{2}$/.test(k) && !isBlank(norm(entries[k]));
    }).length;
  }

  /* 첫 연결: 방에 이미 기록이 있으면 덮어쓰지 않고 선택 */
  function connectRoom(values) {
    share.url = values.url.replace(/\/+$/, '');
    share.key = values.key;
    share.room = values.room;
    share.enabled = true;
    share.connecting = true;
    share.error = false;
    saveShare();
    setShareStatus('연결 확인 중…');
    renderSoon();
    return sbFetchRoom().then(function (row) {
      if (!row) {
        return syncPush(true).then(function (ok) {
          share.connecting = false;
          if (ok) setShareStatus('연결됨 · 방 "' + share.room + '"에 이 기기 기록을 올렸어요');
          startPolling();
          renderSoon();
          return ok;
        });
      }
      var remote = row.data;
      var localN = recordedKeys().length, remoteN = countEntries(remote.entries);
      if (localN === 0) {
        share.connecting = false;
        adoptRemote(remote, true);
        setShareStatus('연결됨 · 방 "' + share.room + '"의 기록을 불러왔어요');
        startPolling(); renderSoon();
        return true;
      }
      if (remoteN === 0) {
        /* 방에 병원 기록만 있을 수 있으니, 덮어쓰기 전에 합쳐 둡니다 */
        mergeVets(remote.vets);
        return syncPush(true).then(function (ok) {
          share.connecting = false;
          if (ok) setShareStatus('연결됨 · 이 기기 기록을 방 "' + share.room + '"에 올렸어요');
          startPolling(); renderSoon();
          return ok;
        });
      }
      share.connecting = false;
      pendingRemote = remote;
      pendingMeta = {
        localN: localN, remoteN: remoteN,
        localVets: state.vets.length,
        remoteVets: Array.isArray(remote.vets) ? remote.vets.length : 0
      };
      setShareStatus('이 방에는 이미 기록 ' + remoteN + '일이 있어요 · 아래에서 골라 주세요');
      renderSoon();
      openSheet(pendingMeta);
      return true;
    }).catch(function (err) {
      share.enabled = false;
      share.connecting = false;
      saveShare();
      setShareStatus('연결하지 못했어요 · ' + (err && err.message ? err.message : 'URL·키·SQL을 확인해 주세요'), true);
      toast('연결하지 못했어요 · URL · 키 · SQL을 확인해 주세요');
      renderSoon();
      return false;
    });
  }

  /* ── 시트 ────────────────────────────────────────────────── */
  function openSheet(meta) {
    var bg = document.getElementById('sheetBg');
    var sh = document.getElementById('sheet');
    if (!bg || !sh) return;
    sh.className = 'sheet';
    sh.innerHTML =
      '<h3>이 방에는 이미 기록이 있어요</h3>' +
      '<p>방 “' + esc(share.room) + '”에 <b>' + meta.remoteN + '일</b> 기록, 이 기기에 <b>' + meta.localN + '일</b> 기록이 있어요.' +
      ((meta.remoteVets || meta.localVets) ?
        ' 병원 기록도 방 <b>' + (meta.remoteVets || 0) + '건</b> · 이 기기 <b>' + (meta.localVets || 0) + '건</b>이 있어요.' : '') +
      ' 불러오면 두 기록을 날짜별로 합쳐요. 덮어쓰이는 기록은 없어요.</p>' +
      '<div class="btnrow">' +
        '<button type="button" class="btn primary" data-act="shareAdopt">방 기록 불러오기</button>' +
        '<button type="button" class="btn line" data-act="sharePushLocal">이 기기 기록 올리기</button>' +
      '</div>' +
      '<button type="button" class="close" data-act="sheetClose">나중에 할게요</button>';
    bg.classList.add('show');
    bg.setAttribute('aria-hidden', 'false');
  }
  function closeSheet() {
    var bg = document.getElementById('sheetBg');
    if (bg) { bg.classList.remove('show'); bg.setAttribute('aria-hidden', 'true'); }
  }

  /* ── 상단 바 / 탭바 ──────────────────────────────────────── */
  function renderTopbar() {
    var name = (state.profile.name || '').trim() || '고양이';
    document.title = name + ' 건강수첩';
    var k = state.sel;
    var a = analysis(k);
    var streak = streakDays();
    var left, head;
    if (state.tab === 'today') {
      left = '<span class="date">' + fmtMD(k) + ' ' + fmtDow(k) + '</span>' +
        (k === todayKey() && streak >= 2 ? '<span class="streak">' + streak + '일 연속 기록</span>' : (k === todayKey() && streak === 1 ? '<span class="streak">오늘부터 기록</span>' : ''));
      head = '<h1>' + (k === todayKey() ? '오늘 ' + esc(name) : fmtMD(k) + ' ' + esc(name)) + josa(name, '은', '는') +
        '<br><span class="accent ' + a.accent + '">' + esc(a.head) + '</span></h1>';
    } else if (state.tab === 'trend') {
      left = '<span class="date">최근 ' + state.range + '일 · 병원에 보여줄 요약</span>';
      head = '<h1>지난 흐름을<br><span class="accent">한눈에 봐요</span></h1>';
    } else if (state.tab === 'calendar') {
      left = '<span class="date">한 달 한눈에 · ' + fmtMonth(state.viewMonth) + '</span>';
      head = '<h1>한 달 기록을<br><span class="accent">한눈에 봐요</span></h1>';
    } else if (state.tab === 'vet') {
      var nx = vetNext();
      left = '<span class="date">병원 기록 · ' + (nx ? '다음 예약 ' + ddayText(nx.next) : '올해 ' + vetYearSum(new Date().getFullYear()).count + '번 방문') + '</span>';
      head = '<h1>병원 다녀온 날도<br><span class="accent">한 곳에 모아요</span></h1>';
    } else {
      left = '<span class="date">프로필 · 백업 · 가족 공유</span>';
      head = '<h1>' + esc(name) + '<br><span class="accent">우리 고양이</span></h1>';
    }
    document.getElementById('topbar').innerHTML =
      '<div class="hd-top"><div class="hd-txt"><div class="date-row">' + left + '</div>' + head + '</div>' +
      catTopHTML(state.tab === 'today' ? a : null) + '</div>';
  }

  /* 맨 위에 얹는 방울이 스티커 (말풍선·박스 없이 헤더에만) */
  function catTopHTML(a) {
    var tone = a && a.accent === 'bad' ? ' tone-bad' : (a && a.accent === 'warn' ? ' tone-warn' : '');
    return '<div class="cat-top' + tone + '" aria-hidden="true">' +
      '<img class="cat-face" src="' + CHAR_HEAD + '" alt="">' +
      (shareReady() && !share.error ? '<span class="live"></span>' : '') + '</div>';
  }

  function renderTabbar() {
    var tabs = [['today', '오늘', 'note'], ['calendar', '달력', 'calendar'], ['trend', '추이', 'chart'], ['vet', '병원', 'hosp'], ['settings', '설정', 'gear']];
    document.getElementById('tabbar').innerHTML = tabs.map(function (t) {
      var on = state.tab === t[0];
      return '<button type="button" class="tab' + (on ? ' on' : '') + '" data-act="tab" data-v="' + t[0] + '"' +
        ' aria-label="' + t[1] + '"' + (on ? ' aria-current="page"' : '') +
        '><span class="ico">' + I[t[2]] + '</span>' + t[1] + '</button>';
    }).join('');
  }

  /* ── 오늘 화면 ───────────────────────────────────────────── */
  function segBtn(act, val, label, on, tone) {
    return '<button type="button" class="segbtn' + (on ? ' on ' + (tone || '') : '') + '"' +
      ' data-act="' + act + '" data-v="' + val + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + label + '</button>';
  }
  function chipBtn(act, val, label, on, tone, ico) {
    return '<button type="button" class="chip' + (on ? ' on ' + (tone || '') : '') + '"' +
      ' data-act="' + act + '" data-v="' + val + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      (ico ? I[ico] : '') + label + '</button>';
  }

  function alertsHTML(al) {
    if (!al.length) return '';
    return '<div class="alerts">' + al.map(function (a) {
      return '<div class="alert ' + (a.tone === 'warn' ? 'warn' : '') + '">' +
        '<span class="alert-ico">' + I.alert + '</span>' +
        '<div><b>' + esc(a.title) + '</b><p>' + esc(a.desc) + '</p></div></div>';
    }).join('') + '</div>';
  }

  function peeTile(size, label, iconW, v) {
    return '<div class="pee" data-act="peeAdd" data-size="' + size + '">' +
      (v > 0 ? '<button type="button" class="mini" data-act="pee" data-size="' + size + '" data-dir="-1" aria-label="' + label + ' 감자 줄이기">−</button>' : '') +
      '<span class="sz">' + potato(iconW) + label + '</span>' +
      '<div class="row"><span class="num' + (v ? '' : ' zero') + '">' + v + '</span>' +
        '<button type="button" class="plus" data-act="peeAdd" data-size="' + size + '" aria-label="' + label + ' 감자 하나 추가">' + I.plus + '</button>' +
      '</div></div>';
  }

  function todayHTML() {
    var k = state.sel;
    var e = entry(k);
    var isT = k === todayKey();
    var a = analysis(k);
    var total = peeTotal(e);

    var poopChips = LEVELS.map(function (l) {
      return chipBtn('poop', l.k, l.l, e.poop === l.k, 'blue');
    }).join('');
    var stoolChips = STOOL.map(function (t) {
      return chipBtn('poopTex', t.k, t.l, e.poopTex === t.k, t.tone);
    }).join('');
    var eatSeg = EAT.map(function (x) { return segBtn('eat', x.k, x.l, e.eat === x.k, x.tone); }).join('');
    var flagChips = FLAGS.map(function (f) {
      return '<button type="button" class="flag' + (e.flags && e.flags[f.k] ? ' on' : '') + '" data-act="flag" data-v="' + f.k + '"' +
        ' aria-pressed="' + (e.flags && e.flags[f.k] ? 'true' : 'false') + '">' + I[f.ico] + f.l + '</button>';
    }).join('');

    return '<div class="datebar">' +
        '<button type="button" class="navbtn" data-act="dayShift" data-v="-1" aria-label="이전 날">' + I.chevL + '</button>' +
        '<label class="datebtn"><span>' + fmtDow(k) + (isT ? ' · 오늘' : '') + '</span><b>' + fmtMD(k) + '</b>' +
          '<input class="dateinput" id="dateInput" type="date" value="' + k + '" max="' + todayKey() + '" aria-label="날짜 선택"></label>' +
        '<button type="button" class="navbtn" data-act="dayShift" data-v="1" aria-label="다음 날"' + (isT ? ' disabled' : '') + '>' + I.chevR + '</button>' +
        (isT ? '' : '<button type="button" class="todaychip" data-act="goToday">오늘</button>') +
      '</div>' +
      alertsHTML(a.alerts) +

      '<section class="card">' +
        '<div class="card-hd"><div><div class="card-title"><span class="dot"></span>감자</div>' +
          '<div class="card-sub">소변 덩어리를 크기별로 · 타일을 누르면 +1</div></div>' +
          '<span class="pill">합계 <b id="peeSum">' + total + '</b>개</span></div>' +
        '<div class="pee-grid">' +
          peeTile('s', '소', 13, e.pee.s || 0) +
          peeTile('m', '중', 15, e.pee.m || 0) +
          peeTile('l', '대', 17, e.pee.l || 0) +
        '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-hd"><div><div class="card-title"><span class="dot mint"></span>맛동산</div>' +
          '<div class="card-sub">대변 양과 상태를 함께</div></div>' +
          '<span class="pill ' + (isLoose(e) ? 'warn' : 'good') + '">' + (e.poopTex ? lab(STOOL, e.poopTex) : (e.poop ? '기록됨' : '아직')) + '</span></div>' +
        '<div class="rowline"><span class="ricon b">' + poopMini(15) + '</span><span class="name">양</span>' +
          '<div class="chips qty">' + poopChips + '</div></div>' +
        '<div class="rowline"><span class="ricon m">' + I.drop + '</span><span class="name">상태</span>' +
          '<div class="chips" style="flex:1">' + stoolChips + '</div></div>' +
        (isLoose(e) ? '<p class="subtle" style="margin-top:8px">' + (e.poopTex === 'blood' ? '혈변은 병원에 보여주세요.' : '수분과 스트레스를 함께 살펴봐 주세요.') + '</p>' : '') +
      '</section>' +

      '<section class="card">' +
        '<div class="card-hd"><div><div class="card-title"><span class="dot"></span>식사</div>' +
          '<div class="card-sub">밥 먹은 정도</div></div>' +
          '<span class="pill ' + (e.eat === 'barely' ? 'warn' : 'good') + '">' + (e.eat === 'barely' ? '조금 걱정' : (e.eat ? '기록됨' : '아직')) + '</span></div>' +
        '<div class="rowline"><span class="ricon a">' + I.bowl + '</span><span class="name">식사</span>' +
          '<div class="seg">' + eatSeg + '</div></div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-hd"><div><div class="card-title"><span class="dot red"></span>특이사항</div>' +
          '<div class="card-sub">평소와 다른 점을 표시해 두세요</div></div>' +
          (activeFlags(e).length ? '<span class="pill bad">' + activeFlags(e).length + '가지</span>' : '<span class="pill mute">이상 없음</span>') + '</div>' +
        '<div class="chips grid3">' + flagChips + '</div>' +
        '<textarea class="memo" id="memo" rows="2" maxlength="400" placeholder="한 줄 메모 · 예: 사료 바꿈, 밤에 두 번 토함">' + esc(e.note) + '</textarea>' +
      '</section>' +

      '<p class="savehint">' + I.check + '이 기기에 자동 저장돼요' + (shareReady() ? ' · 남편과 공유 중' : '') + '</p>';
  }

  /* ── 추이 화면 ───────────────────────────────────────────── */
  function daysRange(n, endKey) {
    var end = endKey || todayKey(), out = [];
    for (var i = n - 1; i >= 0; i--) {
      var k = addDays(end, -i);
      var e = entry(k);
      var pl = poopLevel(e);
      out.push({
        k: k, e: e, has: !isBlank(e), pee: peeTotal(e),
        poop: pl ? pl.v : 0,
        loose: isLoose(e),
        today: k === todayKey()
      });
    }
    return out;
  }

  function barChart(days, o) {
    var W = 320, H = o.h || 96, top = 16, bottom = o.showX ? 18 : 8;
    var max = Math.max(o.minMax || 1, Math.max.apply(null, days.map(function (d) { return d.val; })));
    var baseY = H - bottom, plotH = baseY - top, slot = W / days.length;
    var bw = Math.min(o.bw || 22, slot * 0.6);
    var parts = [];
    [0, 0.5, 1].forEach(function (f) {
      var y = baseY - plotH * f;
      parts.push('<line x1="0" y1="' + y.toFixed(1) + '" x2="' + W + '" y2="' + y.toFixed(1) + '" stroke="' + (f === 0 ? '#E5E8EB' : '#F2F4F6') + '" stroke-width="1"' + (f > 0 ? ' stroke-dasharray="3 5"' : '') + '/>');
    });
    days.forEach(function (d, i) {
      var cx = slot * i + slot / 2;
      var h = (d.val / max) * plotH;
      var barH = Math.max(d.val > 0 ? 4 : 2, h);
      var r = Math.min(4.5, bw / 2, barH);
      var bx = cx - bw / 2, by = baseY - barH, bxe = bx + bw, bye = by + r;
      var fill = o.color(d);
      parts.push('<path d="M' + bx.toFixed(1) + ' ' + baseY.toFixed(1) + ' V' + bye.toFixed(1) +
        ' Q' + bx.toFixed(1) + ' ' + by.toFixed(1) + ' ' + (bx + r).toFixed(1) + ' ' + by.toFixed(1) +
        ' H' + (bxe - r).toFixed(1) + ' Q' + bxe.toFixed(1) + ' ' + by.toFixed(1) + ' ' + bxe.toFixed(1) + ' ' + bye.toFixed(1) +
        ' V' + baseY.toFixed(1) + ' Z" fill="' + fill + '" opacity="' + (d.has ? 1 : 0.4) + '"/>');
      if (o.showVals) {
        var vtxt = o.valueText(d);
        parts.push('<text x="' + cx.toFixed(1) + '" y="' + (by - 5).toFixed(1) + '" text-anchor="middle" font-size="9.5" font-weight="800" fill="' + (d.has ? (o.textColor || '#4E5968') : '#C6CDD5') + '">' + vtxt + '</text>');
      }
      if (o.showX && (!o.every || i % o.every === 0 || i === days.length - 1)) {
        parts.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle" font-size="8.6" font-weight="700" fill="' + (d.today ? '#1B64DA' : '#A9B2BC') + '">' + (o.xText(d)) + '</text>');
      }
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.aria) + '">' + parts.join('') + '</svg>';
  }

  function weightSeries(max) {
    return weightKeys().slice(0, max || 12).reverse().map(function (k) {
      return { k: k, w: parseFloat(state.entries[k].weight) };
    }).filter(function (x) { return isFinite(x.w); });
  }

  /* 0.1kg 단위로 반올림 — 그래프·목록·증감이 같은 값을 보이도록 */
  function w1(v) { var n = parseFloat(v); if (!isFinite(n)) return 0; return Math.round(n * 10 + (n < 0 ? -1e-9 : 1e-9)) / 10; }

  /* 체중 기록 전체 (최신순) */
  function weightRecs() {
    return weightKeys().map(function (k) {
      return { k: k, w: parseFloat(state.entries[k].weight) };
    }).filter(function (x) { return isFinite(x.w); });
  }

  /* 꺾은선 + 점마다 몸무게 숫자. 숫자는 위·아래로 번갈아 놓아 겹치지 않게 합니다. */
  function sparkline(series) {
    var W = 320, H = 116, padX = 18, top = 20, bottom = 18;
    var vals = series.map(function (s) { return s.w; });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (max - min < 0.2) { var mid = (max + min) / 2; min = mid - 0.1; max = mid + 0.1; }
    var range = max - min, plotTop = top, plotBottom = H - bottom;
    var pts = series.map(function (s, i) {
      var x = padX + i * (W - padX * 2) / Math.max(1, series.length - 1);
      var y = plotBottom - ((s.w - min) / range) * (plotBottom - plotTop);
      return [x, y];
    });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var area = line + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + plotBottom + ' L' + pts[0][0].toFixed(1) + ' ' + plotBottom + ' Z';
    var labels = pts.map(function (p, i) {
      var last = i === pts.length - 1;
      var cy = (i % 2 === 0) ? p[1] - 9 : p[1] + 13;
      if (cy - 6 < 2) cy = p[1] + 13;
      if (cy > H - 4) cy = p[1] - 9;
      if (cy - 6 < 2) cy = 8;
      return '<text x="' + p[0].toFixed(1) + '" y="' + cy.toFixed(1) + '" text-anchor="middle" font-size="' + (last ? '10' : '9') +
        '" font-weight="' + (last ? '850' : '750') + '" fill="' + (last ? '#1B64DA' : '#8B95A1') +
        '" paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round">' +
        (last ? w1(series[i].w).toFixed(1) + 'kg' : w1(series[i].w).toFixed(1)) + '</text>';
    }).join('');
    return '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="체중 변화 그래프">' +
      '<defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#3182F6" stop-opacity=".18"/><stop offset="100%" stop-color="#3182F6" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#wg)"/>' +
      '<path d="' + line + '" fill="none" stroke="#3182F6" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' +
      pts.map(function (p, i) {
        return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (i === pts.length - 1 ? 4 : 2.6) + '" fill="#fff" stroke="#3182F6" stroke-width="2"/>';
      }).join('') + labels +
      '</svg></div>';
  }

  /* 이전 체중 기록 리스트 (최신순 · 직전 기록 대비 증감) */
  var weightShowAll = false;
  var WEIGHT_LIST_MAX = 5;

  function weightListHTML(recs) {
    if (!recs.length) return '';
    var open = weightShowAll || recs.length <= WEIGHT_LIST_MAX;
    var rows = open ? recs : recs.slice(0, WEIGHT_LIST_MAX);
    var tk = todayKey();
    var html = rows.map(function (r, i) {
      var prev = recs[i + 1];
      var w = w1(r.w);
      var diff = prev ? w1(w - w1(prev.w)) : null;
      var dTxt = '첫 기록', dCls = 'first';
      if (diff != null) {
        if (Math.abs(diff) < 0.05) { dTxt = '그대로'; dCls = 'zero'; }
        else { dTxt = (diff > 0 ? '+' : '−') + Math.abs(diff).toFixed(1); dCls = diff > 0 ? 'up' : 'down'; }
      }
      return '<div class="wrec' + (i === 0 ? ' now' : '') + '">' +
        '<span class="d">' + (r.k === tk ? '오늘' : fmtList(r.k)) + '</span>' +
        '<b class="v">' + w.toFixed(1) + '<small>kg</small></b>' +
        '<span class="dl ' + dCls + '">' + dTxt + (dCls === 'up' || dCls === 'down' ? 'kg' : '') + '</span></div>';
    }).join('');
    return '<div class="wlist"><div class="wlist-hd"><span>이전 체중 기록</span><em>' + recs.length + '번</em></div>' + html +
      (recs.length > WEIGHT_LIST_MAX
        ? '<button type="button" class="morebtn" data-act="weightMore" aria-expanded="' + open + '">' +
          (open ? '접기' : '이전 기록 ' + (recs.length - WEIGHT_LIST_MAX) + '개 더 보기') + '</button>'
        : '') + '</div>';
  }

  function chartCardHTML() {
    var n = state.range;
    var days = daysRange(n);
    var recs = days.filter(function (d) { return d.has; });
    var peeDays = days.map(function (d) {
      return { k: d.k, val: d.pee, has: d.has, today: d.today };
    });
    var poopDays = days.map(function (d) {
      return { k: d.k, val: d.poop, has: d.has, today: d.today, loose: d.loose };
    });
    var every = n > 7 ? 5 : 0;
    var content;
    if (!recs.length) {
      content = '<div class="empty"><span class="em">' + I.paw + '</span><p>최근 ' + n + '일 기록이 없어요.<br>오늘 기록을 남기면 그래프가 그려져요.</p></div>';
    } else {
      content = '<div class="chartblock"><div class="chartcap"><i></i>감자 <em>하루 합계 · 개</em></div>' +
        '<div class="chart">' + barChart(peeDays, {
          h: n > 7 ? 92 : 96, bw: n > 7 ? 6 : 22, minMax: 4, showVals: n <= 7, showX: true, every: every,
          color: function () { return '#3182F6'; },
          valueText: function (d) { return d.has ? String(d.val) : '·'; },
          xText: function (d) { return n > 7 ? String(parseKey(d.k).getDate()) : d.k.slice(8) + ' ' + WD[parseKey(d.k).getDay()]; },
          aria: '최근 ' + n + '일 감자 개수'
        }) + '</div></div>' +
        '<div class="chartblock"><div class="chartcap mint"><i></i>맛동산 <em>없음–많음 0–3</em></div>' +
        '<div class="chart">' + barChart(poopDays, {
          h: n > 7 ? 84 : 78, bw: n > 7 ? 6 : 22, minMax: 3, showVals: n <= 7, showX: true, every: every,
          color: function (d) { return d.loose ? '#F04452' : '#00C471'; },
          valueText: function (d) { return d.has ? (d.val ? String(d.val) : '0') : '·'; },
          xText: function (d) { return n > 7 ? String(parseKey(d.k).getDate()) : d.k.slice(8) + ' ' + WD[parseKey(d.k).getDay()]; },
          aria: '최근 ' + n + '일 맛동산 양'
        }) + '</div></div>' +
        '<div class="legend"><span><i style="background:#3182F6"></i>감자</span><span><i style="background:#00C471"></i>맛동산</span><span><i style="background:#F04452"></i>묽음·설사·혈변</span></div>';
    }
    return '<section class="card"><div class="card-hd"><div><div class="card-title"><span class="dot"></span>최근 ' + n + '일 추이</div>' +
      '<div class="card-sub">' + fmtShort(days[0].k) + ' – ' + fmtShort(days[days.length - 1].k) + ' · 기록 ' + recs.length + '일</div></div>' +
      '<span class="pill ' + (recs.length ? '' : 'mute') + '">' + recs.length + '/' + n + '일</span></div>' + content + '</section>';
  }

  function summaryText() {
    var days = daysRange(7);
    var recs = days.filter(function (d) { return d.has; });
    var name = (state.profile.name || '고양이').trim() || '고양이';
    var out = ['[' + name + ' 건강 기록] ' + fmtShort(days[0].k) + ' ~ ' + fmtShort(days[6].k)];
    if (!recs.length) { out.push('· 최근 7일 기록이 없어요.'); return out.join('\n'); }
    var peeSum = recs.reduce(function (a, d) { return a + d.pee; }, 0);
    out.push('· 기록한 날: ' + recs.length + '/7일 · 하루 평균 감자 ' + (peeSum / recs.length).toFixed(1) + '개');

    var pc = {};
    recs.forEach(function (d) { if (d.e.poop) pc[d.e.poop] = (pc[d.e.poop] || 0) + 1; });
    var ptxt = LEVELS.filter(function (l) { return pc[l.k]; }).map(function (l) { return l.l + ' ' + pc[l.k] + '일'; }).join(', ');
    if (ptxt) out.push('· 맛동산(대변): ' + ptxt);

    var tex = { soft: '묽음', watery: '설사', blood: '혈변' };
    var tx = recs.filter(function (d) { return tex[d.e.poopTex]; }).map(function (d) { return fmtShort(d.k) + ' ' + tex[d.e.poopTex]; });
    if (tx.length) out.push('· 대변 상태: ' + tx.join(', '));

    var etxt = EAT.filter(function (x) { return recs.some(function (d) { return d.e.eat === x.k; }); })
      .map(function (x) { return x.l + ' ' + recs.filter(function (d) { return d.e.eat === x.k; }).length + '일'; }).join(', ');
    if (etxt) out.push('· 식사: ' + etxt);

    var fl = FLAGS.map(function (f) {
      var n = recs.filter(function (d) { return d.e.flags && d.e.flags[f.k]; }).length;
      return n ? f.l + ' ' + n + '일' : '';
    }).filter(Boolean);
    if (fl.length) out.push('· 특이: ' + fl.join(', '));

    var ws = days.filter(function (d) { return String(d.e.weight || '').trim() && isFinite(parseFloat(d.e.weight)); });
    if (ws.length) {
      var last = ws[ws.length - 1], first = ws[0];
      var line = '· 체중: ' + parseFloat(last.e.weight).toFixed(1) + 'kg (' + fmtShort(last.k) + ')';
      if (ws.length > 1) {
        var diff = parseFloat(last.e.weight) - parseFloat(first.e.weight);
        if (Math.abs(diff) >= 0.05) line += ', ' + fmtShort(first.k) + '보다 ' + (diff > 0 ? '+' : '-') + Math.abs(diff).toFixed(1) + 'kg';
      }
      out.push(line);
    }

    var notes = recs.filter(function (d) { return String(d.e.note || '').trim(); })
      .map(function (d) { return fmtShort(d.k) + ' "' + d.e.note.trim() + '"'; });
    if (notes.length) out.push('· 메모: ' + notes.join(' / '));
    return out.join('\n');
  }

  function vetHTML() {
    var days = daysRange(7);
    var recs = days.filter(function (d) { return d.has; });
    var name = (state.profile.name || '고양이').trim() || '고양이';
    var peeSum = recs.reduce(function (a, d) { return a + d.pee; }, 0);
    var peeAvg = recs.length ? (peeSum / recs.length) : 0;
    var poopBad = recs.filter(function (d) { return isLoose(d.e); }).length;
    var eatLow = recs.filter(function (d) { return d.e.eat === 'barely'; }).length;
    var vomit = recs.filter(function (d) { return d.e.flags && d.e.flags.vomit; }).length;

    var weightLine = '';
    var ws = days.filter(function (d) { return String(d.e.weight || '').trim() && isFinite(parseFloat(d.e.weight)); });
    if (ws.length) {
      var lastW = parseFloat(ws[ws.length - 1].e.weight);
      var wDiff = ws.length > 1 ? lastW - parseFloat(ws[0].e.weight) : 0;
      weightLine = '<p class="subtle" style="margin:-3px 0 10px">최근 체중 <b>' + lastW.toFixed(1) + 'kg</b> · ' + fmtShort(ws[ws.length - 1].k) +
        (ws.length > 1 && Math.abs(wDiff) >= 0.05 ? ' · ' + fmtShort(ws[0].k) + '보다 ' + (wDiff > 0 ? '+' : '−') + Math.abs(wDiff).toFixed(1) + 'kg' : '') + '</p>';
    }

    var rows = days.map(function (d) {
      var e = d.e;
      var poopCell = !d.has ? '<span class="mut">—</span>' : (e.poop == null ? '<span class="mut">—</span>'
        : '<span class="' + (isLoose(e) ? 'loose' : 'num') + '">' + shortLab(LEVELS, e.poop) + (e.poopTex ? '·' + shortLab(STOOL, e.poopTex) : '') + '</span>');
      var eatCell = !d.has ? '<span class="mut">—</span>' : (e.eat ? '<span class="num">' + shortLab(EAT, e.eat) + '</span>' : '<span class="mut">—</span>');
      var fl = activeFlags(e);
      var flagCell = fl.length ? '<span class="flagtxt">' + fl.slice(0, 2).map(function (f) { return f.s; }).join(' ') + (fl.length > 2 ? ' +' + (fl.length - 2) : '') + '</span>' : '<span class="mut">—</span>';
      return '<div class="vrow"><span class="d">' + fmtList(d.k) + '</span>' +
        '<span class="num">' + (d.has ? d.pee : '<span class="mut">—</span>') + '</span>' +
        '<span>' + poopCell + '</span><span>' + eatCell + '</span><span>' + (d.has ? flagCell : '<span class="mut">—</span>') + '</span></div>';
    }).join('');

    var body = recs.length
      ? '<div class="stats">' +
          '<div class="stat"><span>평균 감자</span><b>' + peeAvg.toFixed(1) + '<small>개</small></b></div>' +
          '<div class="stat"><span>대변 이상</span><b class="' + (poopBad ? 'warn' : 'good') + '">' + poopBad + '<small>일</small></b></div>' +
          '<div class="stat"><span>식사 부족</span><b class="' + (eatLow ? 'warn' : 'good') + '">' + eatLow + '<small>일</small></b></div>' +
          '<div class="stat"><span>구토 기록</span><b class="' + (vomit ? 'bad' : 'good') + '">' + vomit + '<small>일</small></b></div>' +
        '</div>' + weightLine +
        '<div class="vlist"><div class="vrow h"><span>날짜</span><span>감자</span><span>대변</span><span>식사</span><span>특이</span></div>' + rows + '</div>'
      : '<div class="empty"><span class="em">' + I.alert + '</span><p>최근 7일 기록이 없어요.<br>병원에 가기 전 며칠 기록해 두면 좋아요.</p></div>';

    return '<section class="card vet"><div class="vet-head"><span class="vet-tag">VET</span>' +
      '<div><h3>최근 7일 요약</h3><p>' + fmtShort(days[0].k) + ' – ' + fmtShort(days[6].k) + ' · ' + esc(name) + '</p></div>' +
      '<button type="button" class="ghostbtn" data-act="copySummary">' + I.copy + '복사</button></div>' +
      body + '</section>';
  }

  function weightHTML() {
    var recs = weightRecs();
    var series = weightSeries(12);
    var latest = recs.length ? recs[0] : null;
    var delta = series.length > 1 ? w1(w1(series[series.length - 1].w) - w1(series[0].w)) : null;
    var todayW = String(entry(todayKey()).weight || '').trim();
    var inputVal = todayW || (latest ? w1(latest.w).toFixed(1) : '');
    var pill = latest ? '<span class="pill">최근 <b>' + w1(latest.w).toFixed(1) + '</b>kg</span>' : '<span class="pill mute">기록 없음</span>';
    return '<section class="card"><div class="card-hd"><div><div class="card-title"><span class="dot mint"></span>체중</div>' +
      '<div class="card-sub">기록할수록 변화가 보여요</div></div>' + pill + '</div>' +
      (latest
        ? '<div class="weight-top"><span class="weight-now">' + w1(latest.w).toFixed(1) + '<small>kg</small></span>' +
          (delta != null && Math.abs(delta) >= 0.05 ? '<span class="weight-delta ' + (delta > 0 ? 'up' : 'down') + '">' + (delta > 0 ? '+' : '−') + Math.abs(delta).toFixed(1) + 'kg</span>' : '') +
          '<span class="subtle" style="margin-left:auto;margin-bottom:3px">최근 ' + fmtShort(latest.k) + '</span></div>' +
          (series.length >= 2 ? sparkline(series) : '<p class="subtle" style="margin-top:6px">두 번 이상 기록하면 그래프가 그려져요.</p>')
        : '<p class="subtle" style="margin-bottom:6px">아직 체중 기록이 없어요. 오늘 몸무게를 남겨보세요.</p>') +
      '<div class="wrow"><input class="winput" id="weightInput" type="number" inputmode="decimal" step="0.1" min="0" max="20" placeholder="오늘 체중" value="' + esc(inputVal) + '" aria-label="오늘 체중">' +
      '<span class="wunit">kg</span><button type="button" class="btn tint sm" data-act="saveWeight" style="height:44px;padding:0 14px">저장</button></div>' +
      '<p class="subtle" style="margin-top:7px">저장하면 오늘 기록과 프로필 몸무게에 함께 반영돼요.</p>' +
      weightListHTML(recs) + '</section>';
  }

  function trendHTML() {
    return '<div class="pagehead" style="display:none"><p class="eyebrow">TREND</p><h2>지난 기록</h2></div>' +
      '<div class="rangebar" role="group" aria-label="기간">' +
        '<button type="button" data-act="range" data-v="7" class="' + (state.range === 7 ? 'on' : '') + '" aria-pressed="' + (state.range === 7) + '">최근 7일</button>' +
        '<button type="button" data-act="range" data-v="30" class="' + (state.range === 30 ? 'on' : '') + '" aria-pressed="' + (state.range === 30) + '">최근 30일</button>' +
      '</div>' +
      chartCardHTML() + vetHTML() + weightHTML() +
      '<p class="disclaimer">이 수첩은 진단을 대신하지 않아요.<br>급격한 변화가 있으면 동물병원에 문의해 주세요.</p>';
  }

  /* ── 달력 화면 (한 달 한눈에) ────────────────────────────── */
  var EAT_MARK = { well: ['◎', 'good', '잘 먹음'], some: ['△', 'warn', '조금'], barely: ['✕', 'bad', '거의 안 먹음'] };

  function calCell(k, cls, inner, label) {
    return '<button type="button" class="c' + (cls ? ' ' + cls : '') + '" data-act="calPick" data-v="' + k + '"' +
      ' aria-label="' + esc(label) + '">' + inner + '</button>';
  }

  function glanceBlock(ym, y, m, from, to, today) {
    var n = to - from + 1;
    var cols = 'grid-template-columns:31px repeat(' + n + ',1fr)';
    var hdr = '<div class="grow hdr" style="' + cols + '"><span class="glab" aria-hidden="true"></span>';
    var rowPee = '<div class="grow" style="' + cols + '"><span class="glab">감자</span>';
    var rowPoop = '<div class="grow" style="' + cols + '"><span class="glab">맛동산</span>';
    var rowEat = '<div class="grow" style="' + cols + '"><span class="glab">식사</span>';
    var rowFlag = '<div class="grow" style="' + cols + '"><span class="glab">특이</span>';

    for (var d = from; d <= to; d++) {
      var k = ym + '-' + pad(d);
      var dow = new Date(y, m - 1, d).getDay();
      var e = entry(k);
      var has = !isBlank(e);
      var issue = has && hasIssue(e);
      var dayCls = (dow === 0 ? ' sun' : '') + (dow === 6 ? ' sat' : '') +
        (k === today ? ' today' : '') + (k > today ? ' future' : '');
      var recCls = (has ? ' rec' : '') + dayCls;
      var hasPoop = has && e.poop != null;
      var hasEat = has && e.eat != null;
      var hasFlag = has && (activeFlags(e).length > 0 || String(e.note || '').trim() !== '');
      var lbl = fmtMD(k) + ' ' + WD[dow] + '요일';

      hdr += calCell(k, dayCls.trim(), '<b>' + d + '</b><em>' + WD[dow] + '</em>', lbl + ' 기록 보기');

      /* 감자 — 그날 소변 합계 */
      var pv = peeTotal(e);
      rowPee += calCell(k, recCls, has ? '<span class="num' + (pv ? '' : ' zero') + '">' + pv + '</span>' : '<span class="gdash">·</span>', lbl + ' 감자 ' + (has ? pv + '개' : '기록 없음'));

      /* 맛동산 — 막대 높이 = 양, 빨강 = 묽음·설사 */
      var bar;
      if (!has || e.poop == null) {
        bar = '<span class="gdash">·</span>';
      } else {
        var pl = poopLevel(e);
        var lvl = pl ? pl.v : 0;
        if (!lvl) {
          bar = '<span class="bar" style="height:2px;background:#DDE2E7"></span>';
        } else {
          var bcls = isLoose(e) ? 'bad' : (e.poopTex === 'hard' ? 'soft' : '');
          bar = '<span class="bar' + (bcls ? ' ' + bcls : '') + '" style="height:' + (3 + lvl * 3) + 'px"></span>';
        }
      }
      rowPoop += calCell(k, (hasPoop ? ' rec' : '') + dayCls, bar, lbl + ' 맛동산 ' + (has && e.poop != null ? lab(LEVELS, e.poop) : '기록 없음') + (has && e.poopTex ? ' · ' + lab(STOOL, e.poopTex) : ''));

      /* 식사 — ◎ 잘 먹음 · △ 조금 · ✕ 거의 안 먹음 */
      var eatMark = has && e.eat ? EAT_MARK[e.eat] : null;
      rowEat += calCell(k, (hasEat ? ' rec' : '') + dayCls, eatMark ? '<span class="eat ' + eatMark[1] + '">' + eatMark[0] + '</span>' : '<span class="gdash">·</span>', lbl + ' 식사 ' + (eatMark ? eatMark[2] : '기록 없음'));

      /* 특이 — 토·식·활·숨… , 파란 점 = 메모 */
      var fl = has ? activeFlags(e) : [];
      var memoDot = (has && String(e.note || '').trim()) ? '<span class="memo-dot" aria-hidden="true"></span>' : '';
      var flTxt = fl.slice(0, 2).map(function (f) { return f.s; }).join('');
      var flInner = flTxt ? '<span class="fl">' + flTxt + '</span>' + memoDot : (memoDot ? '<span class="mm">✎</span>' : '<span class="gdash">·</span>');
      rowFlag += calCell(k, (hasFlag ? ' rec' : '') + dayCls + (issue ? ' issue' : ''), flInner,
        lbl + ' 특이사항 ' + (fl.length ? fl.map(function (f) { return f.l; }).join(', ') : (memoDot ? '메모 있음' : '없음')));
    }
    hdr += '</div>'; rowPee += '</div>'; rowPoop += '</div>'; rowEat += '</div>'; rowFlag += '</div>';
    return '<div class="gblock">' + hdr + rowPee + rowPoop + rowEat + rowFlag + '</div>';
  }

  function calendarHTML() {
    var ym = state.viewMonth;
    var mp = ym.split('-').map(Number);
    var y = mp[0], m = mp[1];
    var dim = new Date(y, m, 0).getDate();
    var today = todayKey();
    var canNext = ym < monthKey(today);

    var recCount = 0, issueCount = 0, noteCount = 0;
    for (var d = 1; d <= dim; d++) {
      var kk = ym + '-' + pad(d);
      var ee = entry(kk);
      if (!isBlank(ee)) recCount++;
      if (!isBlank(ee) && hasIssue(ee)) issueCount++;
      if (!isBlank(ee) && String(ee.note || '').trim()) noteCount++;
    }

    var blocks = '';
    for (var st = 1; st <= dim; st += 10) {
      blocks += glanceBlock(ym, y, m, st, Math.min(st + 9, dim), today);
    }

    var days = Object.keys(state.entries).filter(function (k) {
      return /^\d{4}-\d{2}-\d{2}$/.test(k) && monthKey(k) === ym && !isBlank(entry(k));
    }).sort().reverse();
    var notable = days.filter(function (k) { return hasIssue(entry(k)) || String(entry(k).note || '').trim(); }).slice(0, 6);
    var review = '';
    if (notable.length) {
      review = '<section class="card"><div class="card-hd"><div><div class="card-title"><span class="dot red"></span>이 달 돌아보기</div>' +
        '<div class="card-sub">특이사항과 메모가 있던 날</div></div><span class="pill mute">' + notable.length + '일</span></div>' +
        notable.map(function (k) {
          var e2 = entry(k);
          var fl = activeFlags(e2).map(function (f) { return f.l; });
          var parts = [];
          if (fl.length) parts.push(fl.join(' · '));
          else if (isLoose(e2)) parts.push(lab(STOOL, e2.poopTex));
          if (String(e2.note || '').trim()) parts.push('"' + e2.note.trim() + '"');
          var txt = parts.join(' · ') || '기록';
          return '<button type="button" class="dataline" data-act="calPick" data-v="' + k + '" style="width:100%;text-align:left;background:none;border:0;border-top:1px solid #F5F7F9">' +
            '<span>' + fmtList(k) + '</span><b style="font-weight:700;color:' + (hasIssue(e2) ? '#D2202F' : '#4E5968') + ';font-size:11.5px">' + esc(txt) + '</b></button>';
        }).join('') + '</section>';
    }

    return '<section class="card">' +
      '<div class="calbar"><button type="button" class="navbtn" data-act="calShift" data-v="-1" aria-label="이전 달">' + I.chevL + '</button>' +
        '<strong>' + fmtMonth(ym) + '</strong>' +
        '<button type="button" class="navbtn" data-act="calShift" data-v="1" aria-label="다음 달"' + (canNext ? '' : ' disabled') + '>' + I.chevR + '</button></div>' +
      '<div class="glance">' + blocks + '</div>' +
      '<div class="cal-foot"><span><b>' + recCount + '</b>일 기록</span><span class="sep">·</span>' +
        '<span><b>' + issueCount + '</b>일 특이사항</span>' +
        (noteCount ? '<span class="cal-legend">메모 ' + noteCount + '일</span>' : '') + '</div>' +
      '<div class="glegend">' +
        '<span><b>감자</b>그날 소변 개수</span>' +
        '<span><b>맛동산</b>막대 높이 = 양 · <i style="background:#F2B23C"></i>딱딱함 <i style="background:#00C471"></i>보통 <i style="background:#F04452"></i>묽음·설사</span>' +
        '<span><b>식사</b>◎ 잘 먹음 · △ 조금 · ✕ 거의 안 먹음</span>' +
        '<span><b>특이</b>토·식·활·숨·기침·분비, 파란 점 = 메모' + (noteCount ? ' (' + noteCount + '일)' : '') + '</span>' +
      '</div>' +
      '</section>' + review +
      '<p class="disclaimer">칸을 누르면 그 날 기록으로 바로 이동해요.</p>';
  }

  /* ── 설정 화면 ───────────────────────────────────────────── */
  var SETUP_SQL = [
    '-- 고양이 건강수첩 · 가족 공유 테이블',
    'create table if not exists public.cat_health_rooms (',
    '  id text primary key,',
    '  data jsonb not null,',
    '  updated_at timestamptz not null default now()',
    ');',
    '',
    'alter table public.cat_health_rooms enable row level security;',
    '',
    'drop policy if exists "cat_health_family" on public.cat_health_rooms;',
    'create policy "cat_health_family" on public.cat_health_rooms',
    '  for all',
    "  using (id = '우리집')",
    "  with check (id = '우리집');"
  ].join('\n');

  function setupGuideHTML() {
    return '<details class="setup"><summary>' + I.lock + '처음 설정하는 방법 (3분)</summary>' +
      '<ol class="steps">' +
      '<li><b>supabase.com</b>에서 무료 프로젝트를 만듭니다. <b>살림루틴 앱에서 쓰는 Supabase가 있다면 같은 프로젝트를 그대로</b> 쓰고 아래 표만 하나 더 추가하면 돼요.</li>' +
      '<li>왼쪽 <b>SQL Editor</b>에서 아래 SQL을 실행해 <code>cat_health_rooms</code> 표를 만듭니다.</li>' +
      '<li><b>Project Settings → API</b>의 <b>Project URL</b>과 <b>anon public key</b>를 복사해 위에 붙여넣습니다.</li>' +
      '<li>남편 휴대폰에도 이 페이지를 열고 <b>같은 URL · 키 · 방 코드</b>를 넣으면 끝이에요.</li>' +
      '</ol>' +
      '<pre class="sql" id="sqlCode">' + esc(SETUP_SQL) + '</pre>' +
      '<button type="button" class="btn line sm" data-act="copySql">' + I.copy + 'SQL 복사</button>' +
      '<p class="subtle" style="margin-top:8px">SQL 안의 <b>우리집</b>을 실제 방 코드로 바꾸면 그 방만 열려요. 방 코드를 바꾸면 SQL도 같이 고쳐 주세요.</p>' +
      '<p class="subtle" style="margin-top:4px">※ anon key는 이 페이지 소스에 담깁니다. 주소를 아는 사람은 이 방 기록을 볼 수 있으니 가족만 쓰는 주소로 두세요.</p>' +
      '</details>';
  }

  function shareHTML() {
    var ready = shareReady();
    var head = '<div class="card-hd"><div><div class="card-title"><span class="dot mint"></span>남편과 실시간 공유</div>' +
      '<div class="card-sub">같은 방 코드로 두 사람이 한 수첩을 써요</div></div>' + statusChip() + '</div>';
    var status = '<p class="share-status' + (share.error ? ' err' : '') + '" id="shareStatus" role="status" aria-live="polite">' +
      '<span class="dot-ind ' + (ready ? (share.error ? 'err' : 'on') : '') + '"></span>' +
      esc(share.status || (ready ? '연결됨 · 방 "' + share.room + '"' : '아직 연결하지 않았어요 · 이 기기에만 저장 중')) + '</p>';

    if (ready && !share.error) {
      return '<section class="card">' + head + status +
        '<div class="code-box"><span>방</span><b>' + esc(share.room) + '</b>' +
          '<button type="button" class="mini" data-act="copyRoom" aria-label="방 코드 복사">' + I.copy + '</button></div>' +
        '<div class="btnrow"><button type="button" class="btn line sm" data-act="shareNow">' + I.refresh + '지금 동기화</button>' +
          '<button type="button" class="btn danger sm" data-act="shareOff">' + I.x + '연결 해제</button></div>' +
        '<p class="subtle" style="margin-top:9px">기록하면 자동으로 올라가고, <b>15초마다</b> · 앱으로 돌아올 때 최신 내용을 받아와요. 남편 폰에도 같은 URL · 키 · 방 코드를 넣으면 끝이에요.</p>' +
        setupGuideHTML() + '</section>';
    }
    return '<section class="card">' + head + status +
      '<div class="inputfield"><label for="sbUrl">Supabase 프로젝트 URL</label>' +
        '<input id="sbUrl" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://abcdefgh.supabase.co" value="' + esc(share.url) + '"></div>' +
      '<div class="inputfield"><label for="sbKey">anon public key</label>' +
        '<input id="sbKey" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="eyJhbGciOi…" value="' + esc(share.key) + '"></div>' +
      '<div class="inputfield"><label for="sbRoom">방 코드 (부부가 같이 쓸 이름)</label>' +
        '<input id="sbRoom" type="text" maxlength="24" autocomplete="off" placeholder="우리집" value="' + esc(share.room) + '"></div>' +
      '<button type="button" class="btn primary block" data-act="shareConnect">' + I.cloud + '가족 공유 연결하기</button>' +
      '<p class="subtle" style="margin-top:9px">한쪽에서 먼저 연결해 기록을 올리고, 다른 쪽에서 같은 값을 넣으면 그대로 이어져요. 방에 이미 기록이 있으면 덮어쓰지 않고 물어봐요.</p>' +
      setupGuideHTML() + '</section>';
  }

  function settingsHTML() {
    var p = state.profile;
    var wkeys = weightKeys();
    var latestW = wkeys.length ? String(state.entries[wkeys[0]].weight) : '';
    var shownW = p.weight || latestW;
    var recs = recordedKeys();
    var birth = normBirth(p.birth);
    var manualAge = String(p.age || '').trim();
    var ageTxt = birth ? ageLabel(birth) : (manualAge ? manualAge + '살' : '—');
    var ageNote = birth ? '자동으로 센 나이' : (manualAge ? '직접 넣은 나이' : '생년월일을 넣어 주세요');
    return '<section class="card">' +
        '<div class="prof-top"><span class="avatar lg" aria-hidden="true"><img src="' + CHAR_HEAD + '" alt=""></span>' +
          '<div class="prof-txt"><input class="nameinput" id="catName" value="' + esc(p.name || '고양이') + '" maxlength="14" placeholder="이름" aria-label="고양이 이름">' +
          '<p class="prof-sub">' + (ageTxt === '—' ? '나이 미입력' : esc(ageTxt)) + ' · ' + (shownW ? esc(shownW) + 'kg' : '몸무게 미입력') + ' · ' + (recs.length ? recs.length + '일 기록' : '첫 기록 전') + '</p></div></div>' +
        '<div class="fgrid">' +
          '<div class="field span2"><label for="catBirth">생년월일</label><div class="datefield">' +
            '<input id="catBirth" type="date" min="1980-01-01" max="' + todayKey() + '" value="' + esc(birth) + '" aria-label="생년월일">' +
            '<span class="datetext' + (birth ? '' : ' ph') + '">' + (birth ? fmtFull(birth) : '생년월일 선택') + '</span>' +
            I.calendar + '</div>' +
            '<span class="fhint">' + (birth ? esc(ageFullLabel(birth)) + ' · 오늘 기준' : '넣으면 나이를 자동으로 계산해요') + '</span></div>' +
          '<div class="field"><label for="catWeight">몸무게</label><div class="frow"><input id="catWeight" type="number" inputmode="decimal" min="0" max="20" step="0.1" value="' + esc(shownW) + '" placeholder="0.0"><em>kg</em></div></div>' +
          '<div class="field"><span class="flabel">나이</span><div class="frow"><b class="ageval" id="catAgeText">' + esc(ageTxt) + '</b></div>' +
            '<span class="fhint" id="catAgeHint">' + esc(ageNote) + '</span></div>' +
        '</div>' +
        '<p class="subtle" style="margin-top:9px">몸무게를 바꾸면 오늘 기록에도 함께 저장돼요.</p>' +
      '</section>' +
      shareHTML() +
      '<section class="card"><div class="card-hd"><div><div class="card-title"><span class="dot"></span>백업 · 옮기기</div>' +
        '<div class="card-sub">JSON 파일 하나에 모든 기록이 담겨요</div></div>' + I.download + '</div>' +
        '<div class="btnrow"><button type="button" class="btn primary" data-act="export">' + I.download + '내보내기</button>' +
        '<button type="button" class="btn line" data-act="importPick">' + I.upload + '가져오기</button></div>' +
        '<input type="file" id="importFile" accept="application/json,.json" hidden>' +
        '<p class="subtle" style="margin-top:9px">기존 앱에서 내보낸 백업도 그대로 읽어요. 가져오면 날짜별로 합쳐지고, 같은 날짜는 가져온 값으로 채워져요.</p></section>' +
      '<section class="card"><div class="card-hd"><div><div class="card-title"><span class="dot"></span>홈 화면에 추가</div>' +
        '<div class="card-sub">앱처럼 바로 열려요</div></div>' + I.phone + '</div>' +
        '<p class="subtle">아이폰은 사파리 <b>공유 → 홈 화면에 추가</b>, 안드로이드는 크롬 메뉴 <b>→ 홈 화면에 추가</b>를 누르면 돼요.</p></section>' +
      '<section class="card"><div class="card-hd"><div><div class="card-title"><span class="dot mint"></span>데이터</div>' +
        '<div class="card-sub">공유하지 않으면 이 브라우저에만 저장돼요</div></div>' + I.db + '</div>' +
        '<div class="dataline"><span>기록한 날</span><b>' + recs.length + '일</b></div>' +
        '<div class="dataline"><span>첫 기록</span><b>' + (recs.length ? fmtShort(recs[recs.length - 1]) : '아직 없음') + '</b></div>' +
        '<div class="dataline"><span>최근 기록</span><b>' + (recs.length ? fmtShort(recs[0]) : '아직 없음') + '</b></div>' +
        '<div class="dataline"><span>마지막 저장</span><b>' + (state.updatedAt ? hm(new Date(state.updatedAt)) : '—') + '</b></div></section>' +
      '<p class="disclaimer">이 수첩은 진단을 대신하지 않아요.<br>급격한 변화가 있으면 동물병원에 문의해 주세요.</p>';
  }

  function vetTagHTML(v) {
    var tg = vetTag(v.reason);
    return '<span class="vtag ' + tg.tone + '">' + tg.l + '</span>';
  }

  function vetBannerHTML() {
    var nx = vetNext();
    var y = new Date().getFullYear();
    var ys = vetYearSum(y);
    var top;
    if (nx) {
      top = '<div class="vnext-top"><span class="vnext-ico">' + I.calendar + '</span>' +
          '<span class="vnext-eyebrow">다음 예약</span>' +
          '<span class="dday">' + ddayText(nx.next) + '</span></div>' +
        '<div class="vnext-title">' + esc(nx.nextLabel || (vetTag(nx.reason).l + ' 예약')) + '</div>' +
        '<div class="vnext-when">' + fmtMD(nx.next) + ' ' + fmtDow(nx.next) + ' · ' + esc(nx.hosp) + '</div>';
    } else {
      top = '<div class="vnext-top"><span class="vnext-ico">' + I.calendar + '</span>' +
          '<span class="vnext-eyebrow">다음 예약</span></div>' +
        '<div class="vnext-title">예정된 병원 방문이 없어요</div>' +
        '<div class="vnext-when">다음 접종·재진 날짜를 남겨두면 여기에 떠요</div>';
    }
    return '<section class="card vet-next">' + top +
      '<div class="vnext-sum"><span class="vsum-l">' + y + '년 병원비</span>' +
        '<b>' + won(ys.fee) + '원</b>' +
        '<span class="vsum-n">' + ys.count + '회 방문</span></div></section>';
  }

  function vetFilterHTML() {
    var rows = [{ k: 'all', l: '전체' }].concat(VET_REASONS);
    return '<div class="vfilter">' + rows.map(function (r) {
      var on = state.vFilter === r.k;
      return '<button type="button" class="vchip' + (on ? ' on' : '') + '" data-act="vetFilter" data-v="' + r.k + '"' +
        ' aria-pressed="' + (on ? 'true' : 'false') + '">' + r.l + '</button>';
    }).join('') + '</div>';
  }

  function vetCardHTML(v) {
    var d = parseKey(v.date);
    return '<article class="vcard">' +
      '<div class="vcard-hd">' +
        '<div class="vdate' + (v.date === todayKey() ? ' today' : '') + '">' +
          '<b>' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + '</b><span>' + WD[d.getDay()] + '요일</span></div>' +
        '<div class="vhosp"><b>' + esc(v.hosp) + '</b><span>' + agoText(v.date) + '</span></div>' +
        vetTagHTML(v) +
      '</div>' +
      '<p class="vdiag">' + esc(v.diag) + '</p>' +
      (v.note ? '<p class="vnote">' + esc(v.note) + '</p>' : '') +
      '<div class="vmeta">' +
        '<span class="m' + (v.meds ? '' : ' mute') + '">' + I.pill + (v.meds ? esc(v.meds) : '처방약 없음') + '</span>' +
        '<span class="m fee">' + I.won + won(v.fee) + '원</span>' +
      '</div>' +
      (v.next ? '<div class="vnextline">' + I.calendar + '<span>다음 예정 <b>' + fmtShort(v.next) + '</b> · ' + esc(v.nextLabel || '다음 방문') + '</span><em>' + ddayText(v.next) + '</em></div>' : '') +
    '</article>';
  }

  /* 병원 탭 화면 (추이 탭의 수의사용 요약 vetHTML 과 이름이 겹치지 않게) */
  function vetTabHTML() {
    var list = vetSorted();
    var filtered = list.filter(function (v) { return state.vFilter === 'all' || v.reason === state.vFilter; });
    var body = '', lastMonth = '';
    filtered.forEach(function (v) {
      var m = monthKey(v.date);
      if (m !== lastMonth) {
        var dd = parseKey(v.date);
        body += '<div class="vsep"><span>' + dd.getFullYear() + '년 ' + (dd.getMonth() + 1) + '월</span><i></i></div>';
        lastMonth = m;
      }
      body += vetCardHTML(v);
    });
    if (!state.vets.length) {
      /* 기록 0건 · 처음 쓰는 사람에게는 깔끔한 시작 카드만 */
      body = '<section class="card empty">' +
        '<span class="em">' + I.hosp + '</span>' +
        '<p>아직 병원 기록이 없어요<br><b>+ 기록</b>으로 첫 진료를 남겨보세요</p></section>';
    } else if (!filtered.length) {
      body = '<section class="card empty">' +
        '<span class="em">' + I.hosp + '</span>' +
        '<p>이 이유로 남긴 병원 기록이 아직 없어요<br>위 <b>+ 기록</b> 버튼으로 남겨보세요</p></section>';
    }
    return vetBannerHTML() +
      vetFilterHTML() +
      '<div class="vsec"><span class="vsec-t">다녀온 기록</span><span class="vsec-n">' + filtered.length + '건</span>' +
        '<button type="button" class="vadd" data-act="vetNew">' + I.plus + '기록</button></div>' +
      body +
      '<button type="button" class="vlink" data-act="vetTrend">' +
        '<span>' + I.chart + '<span><b>병원에 보여줄 요약</b><em>최근 7일 흐름 · 추이 탭</em></span></span>' + I.chevR +
      '</button>' +
      '<p class="vdisclaimer">진료 기록은 참고용이에요.<br>처방과 투약은 수의사 선생님 지시를 따라 주세요.</p>';
  }

  /* ── 병원 기록 시트 ──────────────────────────────────────── */
  function vetSheetHTML() {
    var hist = {}, latest = {};
    vetSorted().forEach(function (v) {
      if (!v.hosp) return;
      hist[v.hosp] = (hist[v.hosp] || 0) + 1;
      if (!latest[v.hosp]) latest[v.hosp] = v.date;
    });
    var quick = Object.keys(hist).sort(function (a, b) {
      return hist[b] - hist[a] || (latest[a] < latest[b] ? 1 : -1);
    }).slice(0, 3);
    return '<div class="grab" aria-hidden="true"></div>' +
      '<div class="vsheet-hd"><div><h3>병원 기록 추가</h3>' +
        '<p>' + esc(state.profile.name || '고양이') + '의 진료를 남겨두면 다음에 또 쓸 수 있어요</p></div>' +
        '<button type="button" class="xbtn" data-act="vetClose" aria-label="닫기">' + I.x + '</button></div>' +

      '<div class="vfield">' +
        '<div class="vlabel">병원</div>' +
        '<input class="vinput" id="vsHosp" placeholder="병원 이름" autocomplete="off">' +
        (quick.length ? '<div class="vquick">' + quick.map(function (h) {
          return '<button type="button" data-act="vetPickHosp" data-v="' + esc(h) + '">' + esc(h) + '</button>';
        }).join('') + '</div>' : '') +
      '</div>' +

      '<div class="vfield vtwo">' +
        '<div><div class="vlabel">방문 날짜</div>' +
          '<div class="vdatefield"><input id="vsDate" type="date" value="' + todayKey() + '" max="' + todayKey() + '" aria-label="방문 날짜">' +
            '<span class="datetext" id="vsDateText">' + fmtFull(todayKey()) + '</span>' + I.calendar + '</div></div>' +
        '<div><div class="vlabel">다음 예정일<span class="opt">선택</span></div>' +
          '<div class="vdatefield"><input id="vsNext" type="date" min="' + todayKey() + '" aria-label="다음 예정일">' +
            '<span class="datetext ph" id="vsNextText">아직 없어요</span>' + I.calendar + '</div></div>' +
      '</div>' +

      '<div class="vfield">' +
        '<div class="vlabel">방문 이유</div>' +
        '<div class="vtags" id="vsTags">' + VET_REASONS.map(function (r) {
          return '<button type="button" class="vt ' + r.tone + '" data-act="vetReason" data-v="' + r.k + '" aria-pressed="false">' + r.l + '</button>';
        }).join('') + '</div>' +
      '</div>' +

      '<div class="vfield">' +
        '<div class="vlabel">진료 내용 · 수의사 소견</div>' +
        '<textarea class="vtextarea" id="vsDiag" rows="3" maxlength="300" placeholder="예: 종합백신 1차 · 이상 반응 없음"></textarea>' +
      '</div>' +

      '<div class="vfield vtwo">' +
        '<div><div class="vlabel">처방약<span class="opt">선택</span></div>' +
          '<input class="vinput" id="vsMeds" placeholder="예: 오메프라졸 5일분" autocomplete="off"></div>' +
        '<div><div class="vlabel">진료비<span class="opt">선택</span></div>' +
          '<div class="vfeewrap"><input class="vinput" id="vsFee" inputmode="numeric" placeholder="0" autocomplete="off"><span>원</span></div></div>' +
      '</div>' +

      '<button type="button" class="btn primary block" data-act="vetSave">' + I.check + '기록 저장</button>' +
      '<button type="button" class="close" data-act="vetClose">취소</button>';
  }

  function openVetSheet() {
    var el = document.getElementById('sheet');
    el.className = 'sheet vetsheet';
    el.innerHTML = vetSheetHTML();
    var bg = document.getElementById('sheetBg');
    bg.classList.add('show');
    bg.setAttribute('aria-hidden', 'false');

    var dIn = document.getElementById('vsDate'), dTxt = document.getElementById('vsDateText');
    if (dIn) {
      dIn.addEventListener('click', function () { try { if (this.showPicker) this.showPicker(); } catch (e) { } });
      dIn.addEventListener('change', function () {
        if (!this.value) { this.value = todayKey(); return; }
        dTxt.textContent = fmtFull(this.value);
        dTxt.classList.remove('ph');
        var nIn = document.getElementById('vsNext');
        if (nIn) nIn.min = this.value;
      });
    }
    var nIn = document.getElementById('vsNext'), nTxt = document.getElementById('vsNextText');
    if (nIn) {
      nIn.addEventListener('click', function () { try { if (this.showPicker) this.showPicker(); } catch (e) { } });
      nIn.addEventListener('change', function () {
        nTxt.textContent = this.value ? fmtFull(this.value) : '아직 없어요';
        nTxt.classList.toggle('ph', !this.value);
      });
    }
    var feeIn = document.getElementById('vsFee');
    if (feeIn) {
      feeIn.addEventListener('input', function () {
        var dig = this.value.replace(/[^\d]/g, '').slice(0, 8);
        this.value = dig ? Number(dig).toLocaleString('ko-KR') : '';
      });
    }
    var hospIn = document.getElementById('vsHosp');
    if (hospIn) hospIn.addEventListener('input', clearQuick);
  }

  function clearQuick() {
    var q = document.querySelectorAll('.vquick button.on');
    for (var i = 0; i < q.length; i++) q[i].classList.remove('on');
  }

  function pickVetReason(k, btn) {
    var wrap = document.getElementById('vsTags');
    if (!wrap) return;
    var all = wrap.querySelectorAll('.vt');
    for (var i = 0; i < all.length; i++) {
      var on = all[i] === btn;
      all[i].classList.toggle('on', on);
      all[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function saveVet() {
    var hosp = (document.getElementById('vsHosp') || {}).value || '';
    var date = (document.getElementById('vsDate') || {}).value || todayKey();
    var diag = ((document.getElementById('vsDiag') || {}).value || '').trim();
    var note = '';
    var meds = ((document.getElementById('vsMeds') || {}).value || '').trim();
    var feeRaw = String((document.getElementById('vsFee') || {}).value || '').replace(/[^\d]/g, '');
    var next = (document.getElementById('vsNext') || {}).value || '';
    var reasonBtn = document.querySelector('#vsTags .vt.on');
    hosp = hosp.trim();
    if (!hosp) { toast('병원 이름을 넣어 주세요'); return; }
    if (!reasonBtn) { toast('방문 이유를 하나 골라 주세요'); return; }
    if (!diag) { toast('진료 내용을 한 줄 적어 주세요'); return; }
    var reason = reasonBtn.getAttribute('data-v');
    /* 진료 내용 첫 줄을 소견, 나머지를 메모로 나눠 담아요 */
    var parts = diag.split(/\n+/);
    var head = parts.shift();
    note = parts.join(' ').trim();
    state.vets.push(normVet({
      id: 'v' + Date.now(), date: date, hosp: hosp, reason: reason,
      diag: head, note: note, meds: meds, fee: parseInt(feeRaw, 10) || 0,
      next: next, nextLabel: next ? vetTag(reason).l + ' 예약' : ''
    }));
    saveVets();
    closeSheet();
    state.tab = 'vet';
    state.vFilter = 'all';
    render({ top: true });
    toast('병원 기록을 저장했어요');
  }

  /* ── 렌더 ────────────────────────────────────────────────── */
  var pendingRender = false;
  function isEditing() {
    var el = document.activeElement;
    return !!(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'));
  }
  function renderSoon() {
    if (isEditing()) { pendingRender = true; return; }
    render();
  }
  function render(opts) {
    opts = opts || {};
    var y = window.scrollY;
    renderTopbar();
    renderTabbar();
    var view = document.getElementById('view');
    if (state.tab === 'today') view.innerHTML = todayHTML();
    else if (state.tab === 'trend') view.innerHTML = trendHTML();
    else if (state.tab === 'calendar') view.innerHTML = calendarHTML();
    else if (state.tab === 'vet') view.innerHTML = vetTabHTML();
    else view.innerHTML = settingsHTML();
    wire();
    if (state.bump) {
      var el = view.querySelector('.pee[data-size="' + state.bump + '"] .num');
      if (el) {
        el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
      }
      state.bump = null;
    }
    if (opts.top) window.scrollTo(0, 0);
    else window.scrollTo(0, y);
    if (!isEditing()) pendingRender = false;
  }

  function wire() {
    var di = document.getElementById('dateInput');
    if (di) {
      di.addEventListener('change', function () {
        if (!this.value) return;
        state.sel = this.value > todayKey() ? todayKey() : this.value;
        render({ top: true });
      });
      di.addEventListener('click', function () { try { if (this.showPicker) this.showPicker(); } catch (e) { } });
    }
    var memo = document.getElementById('memo');
    if (memo) {
      memo.addEventListener('input', function () { update(state.sel, { note: this.value }); });
      memo.addEventListener('blur', function () { if (pendingRender) render(); });
    }
    var nameIn = document.getElementById('catName');
    if (nameIn) {
      nameIn.addEventListener('input', function () {
        state.profile.name = this.value.replace(/\s+/g, ' ').slice(0, 14);
        saveProfile();
        renderTopbar();
      });
      nameIn.addEventListener('change', function () {
        if (!this.value.trim()) { state.profile.name = '고양이'; this.value = '고양이'; saveProfile(); }
        render({});
      });
    }
    var birthIn = document.getElementById('catBirth');
    if (birthIn) {
      birthIn.addEventListener('click', function () { try { if (this.showPicker) this.showPicker(); } catch (e) { } });
      birthIn.addEventListener('change', function () {
        var v = normBirth(this.value);
        var a = v ? ageParts(v) : null;
        state.profile.birth = v;
        /* 예전 앱·다른 기기와 같이 쓸 때를 위해 age(살)도 같이 맞춰 둡니다 */
        if (v && a) state.profile.age = String(a.years);
        saveProfile();
        render({});
        if (v) toast('나이를 ' + ageLabel(v) + '로 계산했어요');
        else if (String(this.value || '').trim()) toast('생년월일을 확인해 주세요');
      });
    }
    var wIn = document.getElementById('catWeight');
    if (wIn) {
      wIn.addEventListener('change', function () {
        var rawV = String(this.value).replace(',', '.').trim();
        var v = parseFloat(rawV);
        if (rawV === '' || !isFinite(v) || v <= 0 || v > 20) {
          state.profile.weight = ''; saveProfile(); render({}); return;
        }
        v = Math.round(v * 100) / 100;
        state.profile.weight = String(v);
        saveProfile();
        update(todayKey(), { weight: String(v) });
        render({});
        toast('체중 ' + v + 'kg을 오늘 기록에 저장했어요');
      });
    }
    var wi = document.getElementById('weightInput');
    if (wi) {
      wi.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); saveWeight(); } });
    }
    var fi = document.getElementById('importFile');
    if (fi) {
      fi.addEventListener('change', function () {
        var f = this.files && this.files[0];
        if (f) importData(f);
        this.value = '';
      });
    }
  }

  /* ── 동작 ────────────────────────────────────────────────── */
  function setPee(size, dir) {
    var e = entry(state.sel);
    var v = Math.max(0, Math.min(30, (e.pee[size] || 0) + dir));
    var pee = Object.assign({}, e.pee);
    pee[size] = v;
    update(state.sel, { pee: pee });
    state.bump = size;
    render();
  }
  function toggleSingle(field, val) {
    var e = entry(state.sel);
    var patch = {};
    patch[field] = (e[field] === val) ? null : val;
    update(state.sel, patch);
    render();
  }
  function toggleFlag(k) {
    var e = entry(state.sel);
    var f = Object.assign({}, e.flags);
    f[k] = !f[k];
    update(state.sel, { flags: f });
    render();
  }
  function shiftDay(n) {
    var next = addDays(state.sel, n);
    if (next > todayKey()) return;
    state.sel = next;
    render({ top: true });
  }
  function saveWeight() {
    var el = document.getElementById('weightInput');
    if (!el) return;
    var raw = String(el.value).replace(',', '.').trim();
    var v = parseFloat(raw);
    if (raw === '' || !isFinite(v) || v <= 0 || v > 20) { toast('체중을 0.1 단위로 입력해 주세요'); return; }
    v = Math.round(v * 100) / 100;
    state.profile.weight = String(v);
    saveProfile();
    update(todayKey(), { weight: String(v) });
    render();
    toast('오늘 체중 ' + v + 'kg을 저장했어요');
  }

  function exportData() {
    var data = {
      app: 'cat-health', v: 2, exportedAt: new Date().toISOString(),
      profile: state.profile, entries: state.entries, vets: state.vets
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '고양이건강수첩_백업_' + todayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    toast('백업 파일을 내려받았어요');
  }

  function importData(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result));
        var inc = (obj && obj.entries && typeof obj.entries === 'object') ? obj.entries : obj;
        if (!inc || typeof inc !== 'object' || Array.isArray(inc)) throw new Error('형식 오류');
        var n = 0;
        Object.keys(inc).forEach(function (k) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(k) && inc[k] && typeof inc[k] === 'object') {
            state.entries[k] = Object.assign({}, state.entries[k] || {}, inc[k]);
            n++;
          }
        });
        /* v2 백업에는 vets가 없을 수도 있어요 (예전 파일도 그대로 읽힙니다) */
        var nv = (obj && Object.prototype.hasOwnProperty.call(obj, 'vets')) ? mergeVets(obj.vets) : 0;
        if (!n && !nv) throw new Error('기록 없음');
        if (obj && obj.profile && typeof obj.profile === 'object') {
          state.profile = Object.assign({}, state.profile, {
            name: typeof obj.profile.name === 'string' && obj.profile.name ? obj.profile.name : state.profile.name,
            age: obj.profile.age == null ? state.profile.age : String(obj.profile.age),
            weight: obj.profile.weight == null ? state.profile.weight : String(obj.profile.weight),
            birth: obj.profile.birth == null ? state.profile.birth : (normBirth(obj.profile.birth) || state.profile.birth || '')
          });
          try { localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile)); } catch (e) { }
        }
        save();
        render({ top: true });
        toast(n && nv ? n + '일 기록과 병원 ' + nv + '건, 바로 불러왔어요' :
          n ? n + '일 기록을 불러왔어요' :
          nv ? '병원 기록 ' + nv + '건을 불러왔어요' : '새로 더할 기록이 없어요');
      } catch (e) {
        toast('불러오기 실패 · 백업 파일을 확인해 주세요');
      }
    };
    reader.onerror = function () { toast('파일을 읽지 못했어요'); };
    reader.readAsText(file);
  }

  /* ── 클릭 위임 ───────────────────────────────────────────── */
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act');
    var v = t.getAttribute('data-v');
    var size = t.getAttribute('data-size');

    switch (act) {
      case 'tab':
        if (state.tab !== v) {
          state.tab = v;
          if (v === 'calendar') state.viewMonth = monthKey(state.sel > todayKey() ? todayKey() : state.sel);
          render({ top: true });
        }
        break;
      case 'dayShift': shiftDay(parseInt(v, 10)); break;
      case 'goToday': state.sel = todayKey(); render({ top: true }); break;
      case 'vetFilter':
        state.vFilter = v || 'all';
        render({});
        break;
      case 'vetNew': openVetSheet(); break;
      case 'vetClose': closeSheet(); break;
      case 'vetPickHosp':
        var hi = document.getElementById('vsHosp');
        if (hi) {
          hi.value = v;
          clearQuick();
          t.classList.add('on');
          hi.focus();
        }
        break;
      case 'vetReason': pickVetReason(v, t); break;
      case 'vetSave': saveVet(); break;
      case 'vetTrend': state.tab = 'trend'; render({ top: true }); break;
      case 'peeAdd': setPee(size, 1); break;
      case 'pee': setPee(size, parseInt(t.getAttribute('data-dir'),
        10)); break;
      case 'poop': toggleSingle('poop', v); break;
      case 'poopTex': toggleSingle('poopTex', v); break;
      case 'eat': toggleSingle('eat', v); break;
      case 'flag': toggleFlag(v); break;
      case 'range':
        state.range = parseInt(v, 10) === 30 ? 30 : 7;
        render({});
        break;
      case 'calShift':
        var nextMonth = shiftMonth(state.viewMonth, parseInt(v, 10));
        if (nextMonth <= monthKey(todayKey())) { state.viewMonth = nextMonth; render({}); }
        break;
      case 'calPick':
        if (v <= todayKey()) { state.sel = v; state.tab = 'today'; render({ top: true }); }
        break;
      case 'copySummary': copyText(summaryText(), '요약을 복사했어요'); break;
      case 'copySql': copyText(SETUP_SQL, 'SQL을 복사했어요'); break;
      case 'copyRoom': copyText(share.room, '방 코드를 복사했어요'); break;
      case 'saveWeight': saveWeight(); break;
      case 'weightMore':
        weightShowAll = !weightShowAll;
        render({});
        break;
      case 'export': exportData(); break;
      case 'importPick':
        var fi = document.getElementById('importFile');
        if (fi) fi.click();
        break;
      case 'shareConnect':
        var u = (document.getElementById('sbUrl') || {}).value || '';
        var kk = (document.getElementById('sbKey') || {}).value || '';
        var rm = (document.getElementById('sbRoom') || {}).value || '';
        u = u.trim(); kk = kk.trim(); rm = rm.trim();
        if (!/^https?:\/\/.+/i.test(u)) { toast('Supabase URL을 확인해 주세요'); return; }
        if (!kk) { toast('anon public key를 넣어 주세요'); return; }
        if (!rm) { toast('방 코드를 정해 주세요'); return; }
        connectRoom({ url: u, key: kk, room: rm });
        break;
      case 'shareNow': syncPull(true); break;
      case 'shareOff':
        share.enabled = false;
        saveShare();
        stopPolling();
        setShareStatus('공유를 껐어요 · 이 기기에만 저장 중');
        toast('가족 공유를 껐어요');
        render({});
        break;
      case 'shareAdopt':
        closeSheet();
        share.connecting = false;
        if (pendingRemote) {
          var extraMine = adoptRemote(pendingRemote, true);
          setShareStatus('연결됨 · 방 "' + share.room + '"의 기록을 불러왔어요' + (extraMine ? ' · 이 기기에만 있던 기록도 합쳤어요' : ''));
          startPolling();
          pendingRemote = null;
          render();
          if (extraMine) syncPush(false);
          toast('방 기록을 이 기기로 불러왔어요');
        }
        break;
      case 'sharePushLocal':
        closeSheet();
        share.connecting = false;
        if (pendingRemote) mergeVets(pendingRemote.vets);
        pendingRemote = null;
        syncPush(true).then(function (ok) {
          if (ok) { setShareStatus('연결됨 · 이 기기 기록을 방 "' + share.room + '"에 올렸어요'); startPolling(); render(); }
        });
        break;
      case 'sheetClose':
        closeSheet();
        pendingRemote = null;
        share.connecting = false;
        stopPolling();
        share.enabled = false;
        saveShare();
        setShareStatus('연결을 잠시 멈췄어요 · 다시 연결하면 방 기록을 골라서 이어갈 수 있어요');
        render({});
        break;
    }
  });

  /* 자정이 지나 앱으로 돌아오면 '오늘'을 새 날짜로 */
  var openedToday = todayKey();
  function refreshDayIfNeeded() {
    var nowT = todayKey();
    if (nowT !== openedToday) {
      if (state.sel === openedToday) state.sel = nowT;
      openedToday = nowT;
      renderSoon();
    }
  }

  /* 앱 복귀 · 포커스 시 즉시 동기화 */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      refreshDayIfNeeded();
      if (shareReady() && Date.now() - share.lastSync > 2500) syncPull(false);
      if (pendingRender) render();
    }
  });
  window.addEventListener('focus', function () {
    refreshDayIfNeeded();
    if (shareReady() && Date.now() - share.lastSync > 2500) syncPull(false);
  });
  document.addEventListener('focusout', function () {
    if (pendingRender) setTimeout(function () { if (!isEditing()) render(); }, 0);
  });

  /* ── 시작 ────────────────────────────────────────────────── */
  render({ top: true });
  if (shareReady()) {
    if (!share.status) share.status = '연결됨 · 방 "' + share.room + '"';
    startPolling();
    setTimeout(function () { syncPull(false); }, 700);
  }
  document.title = ((state.profile.name || '고양이') + ' 건강수첩');
})();
