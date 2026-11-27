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
  var WATER = [
    { k: 'none', l: '거의 안 마심', tone: 'bad', s: '거의X' },
    { k: 'little', l: '적음', tone: 'warn', s: '적' },
    { k: 'normal', l: '보통', tone: 'blue', s: '보' },
    { k: 'lots', l: '많음', tone: 'blue', s: '많' }
  ];
  var FLAGS = [
    { k: 'vomit', l: '구토', s: '토', ico: 'vomit' },
    { k: 'noAppetite', l: '식욕부진', s: '식', ico: 'bowl' },
    { k: 'lethargic', l: '활력저하', s: '활', ico: 'heart' },
    { k: 'hiding', l: '숨음', s: '숨', ico: 'home' },
    { k: 'cough', l: '기침·재채기', s: '기침', ico: 'pulse' },
    { k: 'discharge', l: '눈·코 분비물', s: '분비', ico: 'drop' }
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
    spark: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6c.7 4.6 2.8 6.7 7.4 7.4-4.6.7-6.7 2.8-7.4 7.4-.7-4.6-2.8-6.7-7.4-7.4 4.6-.7 6.7-2.8 7.4-7.4Z"/></svg>'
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

  /* 고양이 얼굴(아바타) */
  function catHead(mood) {
    var eyes = '';
    if (mood === 'happy' || mood === 'proud') {
      eyes = '<path d="M20.4 35.4c1.5-2 4.2-2 5.7 0M37.9 35.4c1.5-2 4.2-2 5.7 0" stroke="#5B4636" stroke-width="2.1" stroke-linecap="round" fill="none"/>';
    } else if (mood === 'sleepy') {
      eyes = '<path d="M20.4 34.6c1.5 2 4.2 2 5.7 0M37.9 34.6c1.5 2 4.2 2 5.7 0" stroke="#5B4636" stroke-width="2.1" stroke-linecap="round" fill="none"/>';
    } else {
      eyes = '<g class="eye-pop"><ellipse cx="23.2" cy="34.8" rx="2.4" ry="2.7" fill="#43342A"/><ellipse cx="40.8" cy="34.8" rx="2.4" ry="2.7" fill="#43342A"/>' +
        '<circle cx="23.9" cy="33.9" r=".75" fill="#fff"/><circle cx="41.5" cy="33.9" r=".75" fill="#fff"/></g>';
    }
    if (mood === 'worry') {
      eyes += '<path d="M19.6 29.4l5.2 1.6M44.4 29.4l-5.2 1.6" stroke="#B08A6E" stroke-width="1.5" stroke-linecap="round"/>';
    }
    var mouth = '<path d="M32 41.4v1.7M32 43.1c-1.2 1.3-3 .9-3.5-.3M32 43.1c1.2 1.3 3 .9 3.5-.3" stroke="#A5805F" stroke-width="1.3" stroke-linecap="round" fill="none"/>';
    if (mood === 'hungry') mouth = '<ellipse cx="32" cy="45.6" rx="2.6" ry="2.1" fill="#E98B7A"/><path d="M30.6 46.4c.9.7 1.9.7 2.8 0" stroke="#C96B5B" stroke-width="1" stroke-linecap="round" fill="none"/>';
    if (mood === 'worry') mouth = '<path d="M29.4 45.4c1.6-1.2 3.4-1.2 5.2 0" stroke="#A5805F" stroke-width="1.4" stroke-linecap="round" fill="none"/>';
    var extra = '';
    if (mood === 'thirsty' || mood === 'worry') {
      extra += '<g class="sweat"><path d="M53 22.6c1.7 2.2 3 3.6 3 5.2a3 3 0 0 1-6 0c0-1.6 1.3-3 3-5.2Z" fill="#7EC0FF" opacity=".95"/><path d="M51.7 26.6c.2.7.6 1.2 1.1 1.4" stroke="#fff" stroke-width=".9" stroke-linecap="round"/></g>';
    }
    return '<svg class="cat" viewBox="0 0 64 64" aria-hidden="true">' +
      '<g class="ear-l"><path d="M14.6 27.4 11.4 8.6l16 10.2Z" fill="#FFE8D4" stroke="#F0C9A8" stroke-width="1.4" stroke-linejoin="round"/><path d="M16.2 24.2 15 12.8l7.4 6.2Z" fill="#FFC3A6"/></g>' +
      '<g class="ear-r"><path d="M49.4 27.4 52.6 8.6l-16 10.2Z" fill="#FFE8D4" stroke="#F0C9A8" stroke-width="1.4" stroke-linejoin="round"/><path d="M47.8 24.2 49 12.8l-7.4 6.2Z" fill="#FFC3A6"/></g>' +
      '<ellipse cx="32" cy="36" rx="21.5" ry="18.6" fill="#FFE8D4" stroke="#F0C9A8" stroke-width="1.4"/>' +
      '<ellipse cx="32" cy="43.4" rx="10.6" ry="7.4" fill="#FFF8F0"/>' +
      '<ellipse cx="17.6" cy="41" rx="4.4" ry="2.7" fill="#FFB6A3" opacity=".55"/>' +
      '<ellipse cx="46.4" cy="41" rx="4.4" ry="2.7" fill="#FFB6A3" opacity=".55"/>' +
      eyes + extra +
      '<path d="M29.5 39.4h5l-2.5 2.7Z" fill="#E98B7A"/>' + mouth +
      '<path d="M9.4 36.6H4.2M9.8 40l-5 1.8M54.6 36.6h5.2M54.2 40l5 1.8" stroke="#E9C4A6" stroke-width="1.1" stroke-linecap="round"/>' +
      '</svg>';
  }

  /* 앉아 있는 고양이(히어로) */
  function catSit(mood) {
    var eyes = '';
    if (mood === 'happy' || mood === 'proud') {
      eyes = '<path d="M35.4 43.4c1.9-2.6 5.4-2.6 7.3 0M57.3 43.4c1.9-2.6 5.4-2.6 7.3 0" stroke="#5B4636" stroke-width="2.5" stroke-linecap="round" fill="none"/>';
    } else if (mood === 'sleepy') {
      eyes = '<path d="M35.4 42.6c1.9 2.4 5.4 2.4 7.3 0M57.3 42.6c1.9 2.4 5.4 2.4 7.3 0" stroke="#5B4636" stroke-width="2.5" stroke-linecap="round" fill="none"/>';
    } else {
      eyes = '<g class="eye-pop"><ellipse cx="39" cy="43" rx="2.9" ry="3.2" fill="#43342A"/><ellipse cx="61" cy="43" rx="2.9" ry="3.2" fill="#43342A"/>' +
        '<circle cx="39.9" cy="41.9" r=".9" fill="#fff"/><circle cx="61.9" cy="41.9" r=".9" fill="#fff"/></g>';
    }
    if (mood === 'worry') {
      eyes += '<path d="M34.6 36.2l6.2 1.9M65.4 36.2l-6.2 1.9" stroke="#B08A6E" stroke-width="1.7" stroke-linecap="round"/>';
    }
    var mouth = '<path d="M50 50.6v2M50 52.6c-1.4 1.5-3.6 1-4.2-.4M50 52.6c1.4 1.5 3.6 1 4.2-.4" stroke="#A5805F" stroke-width="1.5" stroke-linecap="round" fill="none"/>';
    if (mood === 'hungry') mouth = '<ellipse cx="50" cy="55" rx="3" ry="2.4" fill="#E98B7A"/><path d="M48.4 55.8c1 .8 2.2.8 3.2 0" stroke="#C96B5B" stroke-width="1.1" stroke-linecap="round" fill="none"/>';
    if (mood === 'worry') mouth = '<path d="M47 55.4c2-1.4 4-1.4 6 0" stroke="#A5805F" stroke-width="1.6" stroke-linecap="round" fill="none"/>';
    var extra = '';
    if (mood === 'thirsty' || mood === 'worry') {
      extra += '<g class="sweat"><path d="M78 28.6c2 2.6 3.5 4.3 3.5 6.2a3.5 3.5 0 0 1-7 0c0-1.9 1.5-3.6 3.5-6.2Z" fill="#7EC0FF"/><path d="M76.5 33.4c.2.8.7 1.4 1.3 1.6" stroke="#fff" stroke-width="1" stroke-linecap="round"/></g>';
    }
    if (mood === 'happy' || mood === 'proud') {
      extra += '<path d="M22 18.6c.5 3.3 2 4.8 5.3 5.3-3.3.5-4.8 2-5.3 5.3-.5-3.3-2-4.8-5.3-5.3 3.3-.5 4.8-2 5.3-5.3Z" fill="#FFD166" opacity=".75"/>' +
        '<path d="M80 20.6c.4 2.4 1.5 3.5 3.9 3.9-2.4.4-3.5 1.5-3.9 3.9-.4-2.4-1.5-3.5-3.9-3.9 2.4-.4 3.5-1.5 3.9-3.9Z" fill="#8FE8C2" opacity=".8"/>';
    }
    return '<svg class="cat" viewBox="0 0 100 112" aria-hidden="true">' +
      '<g class="tail"><path d="M70 100c16 3 25-11 19-23" stroke="#FFD9BC" stroke-width="9" stroke-linecap="round" fill="none"/></g>' +
      '<g class="ear-l"><path d="M28.6 41 25 14.4l20 13.6Z" fill="#FFE8D4" stroke="#F0C9A8" stroke-width="1.7" stroke-linejoin="round"/><path d="M30.4 37.4 28.8 20l11.2 8.2Z" fill="#FFC3A6"/></g>' +
      '<g class="ear-r"><path d="M71.4 41 75 14.4 55 28Z" fill="#FFE8D4" stroke="#F0C9A8" stroke-width="1.7" stroke-linejoin="round"/><path d="M69.6 37.4 71.2 20l-11.2 8.2Z" fill="#FFC3A6"/></g>' +
      '<path d="M31 108c-6-20-1-40 19-40s25 20 19 40Z" fill="#FFE8D4" stroke="#F0C9A8" stroke-width="1.7" stroke-linejoin="round"/>' +
      '<ellipse cx="40" cy="105.4" rx="8.6" ry="4.6" fill="#FFF6EC"/>' +
      '<ellipse cx="60" cy="105.4" rx="8.6" ry="4.6" fill="#FFF6EC"/>' +
      '<ellipse cx="50" cy="46" rx="26" ry="22.4" fill="#FFE8D4" stroke="#F0C9A8" stroke-width="1.7"/>' +
      '<path d="M41.4 65.4q8.6 5.6 17.2 0" stroke="#00C471" stroke-width="3.4" stroke-linecap="round" fill="none"/>' +
      '<circle cx="50" cy="67.6" r="2.7" fill="#00C471"/>' +
      '<ellipse cx="50" cy="54" rx="12.4" ry="8.6" fill="#FFF8F0"/>' +
      '<ellipse cx="33.4" cy="51.6" rx="5.4" ry="3.3" fill="#FFB6A3" opacity=".55"/>' +
      '<ellipse cx="66.6" cy="51.6" rx="5.4" ry="3.3" fill="#FFB6A3" opacity=".55"/>' +
      eyes + extra +
      '<path d="M46.9 50.2h6.2L50 53.4Z" fill="#E98B7A"/>' + mouth +
      '<path d="M21.6 46.6h-6.4M22 50.6l-6.2 2.1M78.4 46.6h6.4M78 50.6l6.2 2.1" stroke="#E9C4A6" stroke-width="1.3" stroke-linecap="round"/>' +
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
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ── 상태 & 저장 ─────────────────────────────────────────── */
  var state = {
    entries: {},
    profile: { name: '고양이', age: '', weight: '' },
    sel: todayKey(),
    tab: 'today',
    range: 7,
    viewMonth: monthKey(todayKey()),
    updatedAt: 0,
    bump: null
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
          weight: pObj.weight == null ? '' : String(pObj.weight)
        };
      }
    }
  } catch (e) { /* 무시 */ }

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
    var out = Object.assign({}, e); /* 모르는 필드도 보존 */
    out.pee = { s: num(pee.s), m: num(pee.m), l: num(pee.l) };
    out.poop = (e.poop == null || e.poop === '') ? null : String(e.poop);
    out.poopTex = (e.poopTex == null || e.poopTex === '') ? null : String(e.poopTex);
    out.eat = (e.eat == null || e.eat === '') ? null : String(e.eat);
    out.water = (e.water == null || e.water === '') ? null : String(e.water);
    out.flags = Object.assign({}, flags);
    out.note = typeof e.note === 'string' ? e.note : (e.note == null ? '' : String(e.note));
    out.weight = e.weight == null ? '' : String(e.weight);
    return out;
  }
  function entry(k) { return norm(state.entries[k]); }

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
    return peeTotal(e) === 0 && e.poop == null && e.eat == null && e.water == null &&
      activeFlags(e).length === 0 && !String(e.note || '').trim() && !String(e.weight || '').trim();
  }
  function isLoose(e) { return e.poopTex === 'soft' || e.poopTex === 'watery' || e.poopTex === 'blood'; }
  function hasIssue(e) { return activeFlags(e).length > 0 || e.poopTex === 'watery' || e.poopTex === 'blood'; }
  function completion(e) {
    var done = 0;
    if (peeTotal(e) > 0) done++;
    if (e.poop != null) done++;
    if (e.eat != null) done++;
    if (e.water != null) done++;
    return Math.round(done / 4 * 100);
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
    if (!bits.length && e.water) bits.push('물 ' + lab(WATER, e.water));
    return bits.join(' · ') || '기록을 남겼어요';
  }

  function summaryShort(e) {
    var bits = [];
    if (peeTotal(e) > 0) bits.push('감자 ' + peeTotal(e) + '개');
    if (e.poop) bits.push('맛동산 ' + lab(LEVELS, e.poop));
    if (e.eat) bits.push('식사 ' + lab(EAT, e.eat));
    if (e.water) bits.push('물 ' + lab(WATER, e.water));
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
      r.bubble = '밥이 조금 부족했어요'; r.sub = '물 한 모금 더 챙겨주세요';
    } else if (al.length) {
      r.mood = 'worry'; r.head = '가볍게 지켜보는 중이에요'; r.accent = 'warn';
      r.bubble = '조금 지켜보고 있어요'; r.sub = al[0].title;
    } else if (e.water === 'none' || e.water === 'little') {
      r.mood = 'thirsty'; r.head = '물이 조금 부족해요'; r.accent = 'warn';
      r.bubble = '물이 모자라냥'; r.sub = '물그릇을 새로 채워줄까요?';
    } else if (isLoose(e)) {
      r.mood = 'worry'; r.head = '배가 조금 예민해요'; r.accent = 'warn';
      r.bubble = '배가 조금 예민한 하루예요'; r.sub = '수분과 스트레스를 함께 봐주세요';
    } else if (pct >= 100) {
      r.mood = 'happy'; r.head = '아주 건강해요'; r.accent = 'good';
      r.bubble = '오늘도 건강하게 캤다냥!'; r.sub = bubbleFacts(e);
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
      data: { app: 'cat-health', v: 2, entries: state.entries, profile: state.profile, updatedAt: ts },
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
  function contentSig(entries, profile) {
    var e = entries || {};
    return Object.keys(e).sort().filter(function (k) { return /^\d{4}-\d{2}-\d{2}$/.test(k); })
      .map(function (k) { return k + stableVal(e[k]); }).join('|') + '#' + stableVal(profile || {});
  }

  /* 원격 내용을 이 기기에 합칩니다. 반환값: 이 기기에만 있던 내용이 있어 다시 올려야 하면 true */
  function adoptRemote(remote, quiet) {
    if (!remote) return false;
    var remoteSig = contentSig(remote.entries, remote.profile);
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
        weight: p.weight == null ? state.profile.weight : String(p.weight)
      };
      try { localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile)); } catch (e) { }
    }
    var extra = contentSig(state.entries, state.profile) !== remoteSig;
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
        return syncPush(true).then(function (ok) {
          share.connecting = false;
          if (ok) setShareStatus('연결됨 · 이 기기 기록을 방 "' + share.room + '"에 올렸어요');
          startPolling(); renderSoon();
          return ok;
        });
      }
      share.connecting = false;
      pendingRemote = remote;
      pendingMeta = { localN: localN, remoteN: remoteN };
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
    sh.innerHTML =
      '<h3>이 방에는 이미 기록이 있어요</h3>' +
      '<p>방 “' + esc(share.room) + '”에 <b>' + meta.remoteN + '일</b> 기록, 이 기기에 <b>' + meta.localN + '일</b> 기록이 있어요.' +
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
      head = '<h1>' + (k === todayKey() ? '오늘 ' + esc(name) + '는' : fmtMD(k) + ' ' + esc(name) + '는') +
        '<br><span class="accent ' + a.accent + '">' + esc(a.head) + '</span></h1>';
    } else if (state.tab === 'trend') {
      left = '<span class="date">최근 ' + state.range + '일 · 병원에 보여줄 요약</span>';
      head = '<h1>지난 흐름을<br><span class="accent">한눈에 봐요</span></h1>';
    } else if (state.tab === 'calendar') {
      left = '<span class="date">기록 달력 · ' + fmtMonth(state.viewMonth) + '</span>';
      head = '<h1>기록한 날을<br><span class="accent">달력으로 봐요</span></h1>';
    } else {
      left = '<span class="date">프로필 · 백업 · 가족 공유</span>';
      head = '<h1>' + esc(name) + '<br><span class="accent">우리 고양이</span></h1>';
    }
    document.getElementById('topbar').innerHTML =
      '<div class="hd-top"><div class="hd-txt"><div class="date-row">' + left + '</div>' + head + '</div>' +
      '<div class="avatar" aria-hidden="true">' + catHead(a.mood) +
      (shareReady() && !share.error ? '<span class="live"></span>' : '') + '</div></div>';
  }

  function renderTabbar() {
    var tabs = [['today', '오늘', 'note'], ['trend', '추이', 'chart'], ['calendar', '달력', 'calendar'], ['settings', '설정', 'gear']];
    document.getElementById('tabbar').innerHTML = tabs.map(function (t) {
      var on = state.tab === t[0];
      return '<button type="button" class="tab' + (on ? ' on' : '') + '" data-act="tab" data-v="' + t[0] + '"' +
        (on ? ' aria-current="page"' : '') + '><span class="ico">' + I[t[2]] + '</span>' + t[1] + '</button>';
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

  function heroHTML(a, e) {
    var tone = a.mood === 'worry' ? 'tone-bad' : (a.mood === 'hungry' || a.mood === 'thirsty' ? 'tone-warn' : (a.blank ? 'tone-mute' : ''));
    var badges = [];
    if (peeTotal(e) > 0) badges.push('<span class="badge b"><i></i>감자 ' + peeTotal(e) + '개</span>');
    if (e.poop) badges.push('<span class="badge"><i></i>맛동산 ' + lab(LEVELS, e.poop) + '</span>');
    if (e.eat) badges.push('<span class="badge"><i></i>식사 ' + lab(EAT, e.eat) + '</span>');
    if (e.water) badges.push('<span class="badge b"><i></i>물 ' + lab(WATER, e.water) + '</span>');
    if (a.alerts.length) badges.push('<span class="badge r"><i></i>주의 ' + a.alerts.length + '</span>');
    if (String(e.weight || '').trim()) badges.push('<span class="badge a"><i></i>' + esc(e.weight) + 'kg</span>');
    if (!badges.length) badges.push('<span class="badge muted">감자 · 맛동산 · 식사 · 물</span>');
    var done = Math.round(a.pct / 25);
    return '<section class="hero ' + tone + '">' +
      '<span class="sparkle s1">' + I.spark + '</span><span class="sparkle s2">' + I.spark + '</span>' +
      '<div class="hero-inner"><div class="cat-wrap">' + catSit(a.mood) + '</div>' +
        '<div class="bubble"><p class="bub-line">' + esc(a.bubble) + '</p>' +
        '<p class="bub-sub">' + esc(a.sub || '오늘도 잘 지내고 있어요') + '</p></div></div>' +
      '<div class="badges">' + badges.join('') + '</div>' +
      '<div class="meter"><span>기록 완성도</span><div class="meter-bar"><i style="width:' + a.pct + '%"></i></div><span>' + done + '/4 · ' + a.pct + '%</span></div>' +
      '</section>';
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
    var waterSeg = WATER.map(function (x) { return segBtn('water', x.k, x.l, e.water === x.k, x.tone); }).join('');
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
      heroHTML(a, e) +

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
        '<div class="card-hd"><div><div class="card-title"><span class="dot"></span>식사 · 음수</div>' +
          '<div class="card-sub">밥 먹은 정도와 물 마신 양</div></div>' +
          '<span class="pill ' + (e.eat === 'barely' ? 'warn' : 'good') + '">' + (e.eat === 'barely' ? '조금 걱정' : (e.eat ? '기록됨' : '아직')) + '</span></div>' +
        '<div class="rowline"><span class="ricon a">' + I.bowl + '</span><span class="name">식사</span>' +
          '<div class="seg">' + eatSeg + '</div></div>' +
        '<div class="rowline"><span class="ricon b">' + I.drop + '</span><span class="name">음수</span>' +
          '<div class="seg">' + waterSeg + '</div></div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-hd"><div><div class="card-title"><span class="dot red"></span>특이사항</div>' +
          '<div class="card-sub">평소와 다른 점을 표시해 두세요</div></div>' +
          (activeFlags(e).length ? '<span class="pill bad">' + activeFlags(e).length + '가지</span>' : '<span class="pill mute">이상 없음</span>') + '</div>' +
        '<div class="chips grid3">' + flagChips + '</div>' +
        '<textarea class="memo" id="memo" rows="2" maxlength="400" placeholder="한 줄 메모 · 예: 사료 바꿈, 토 2번, 물 많이 마심">' + esc(e.note) + '</textarea>' +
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
    return weightKeys().slice(0, max || 10).reverse().map(function (k) {
      return { k: k, w: parseFloat(state.entries[k].weight) };
    }).filter(function (x) { return isFinite(x.w); });
  }

  function sparkline(series) {
    var W = 320, H = 86, padX = 10, top = 14, bottom = 16;
    var vals = series.map(function (s) { return s.w; });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (max - min < 0.2) { var mid = (max + min) / 2; min = mid - 0.1; max = mid + 0.1; }
    var range = max - min;
    var pts = series.map(function (s, i) {
      var x = padX + i * (W - padX * 2) / Math.max(1, series.length - 1);
      var y = H - bottom - ((s.w - min) / range) * (H - bottom - top);
      return [x, y];
    });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var area = line + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + (H - bottom) + ' L' + pts[0][0].toFixed(1) + ' ' + (H - bottom) + ' Z';
    var last = pts[pts.length - 1];
    return '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="체중 변화 그래프">' +
      '<defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#3182F6" stop-opacity=".2"/><stop offset="100%" stop-color="#3182F6" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#wg)"/>' +
      '<path d="' + line + '" fill="none" stroke="#3182F6" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' +
      pts.map(function (p, i) {
        return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (i === pts.length - 1 ? 4 : 2.6) + '" fill="#fff" stroke="#3182F6" stroke-width="2"/>';
      }).join('') +
      '<text x="' + last[0].toFixed(1) + '" y="' + (last[1] - 9).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="800" fill="#1B64DA">' + series[series.length - 1].w.toFixed(1) + 'kg</text>' +
      '<text x="' + padX + '" y="' + (H - 3) + '" font-size="8.6" font-weight="700" fill="#A9B2BC">' + fmtShort(series[0].k) + '</text>' +
      '<text x="' + (W - padX) + '" y="' + (H - 3) + '" text-anchor="end" font-size="8.6" font-weight="700" fill="#A9B2BC">' + fmtShort(series[series.length - 1].k) + '</text>' +
      '</svg></div>';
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

    var wtxt = WATER.filter(function (x) { return recs.some(function (d) { return d.e.water === x.k; }); })
      .map(function (x) { return x.l + ' ' + recs.filter(function (d) { return d.e.water === x.k; }).length + '일'; }).join(', ');
    if (wtxt) out.push('· 음수: ' + wtxt);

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
      weightLine = '<p class="subtle" style="margin:-3px 0 10px">최근 체중 <b>' + lastW.toFixed(1) + 'kg</b> · ' + fmtShort(ws[ws.length - 1].k) +
        (ws.length > 1 ? ' · ' + fmtShort(ws[0].k) + '보다 ' + (lastW - parseFloat(ws[0].e.weight) >= 0 ? '+' : '−') + Math.abs(lastW - parseFloat(ws[0].e.weight)).toFixed(1) + 'kg' : '') + '</p>';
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
    var series = weightSeries(12);
    var latest = series.length ? series[series.length - 1] : null;
    var delta = series.length > 1 ? series[series.length - 1].w - series[0].w : null;
    var todayW = String(entry(todayKey()).weight || '').trim();
    var inputVal = todayW || (latest ? latest.w.toFixed(1) : '');
    var pill = latest ? '<span class="pill">최근 <b>' + latest.w.toFixed(1) + '</b>kg</span>' : '<span class="pill mute">기록 없음</span>';
    return '<section class="card"><div class="card-hd"><div><div class="card-title"><span class="dot mint"></span>체중</div>' +
      '<div class="card-sub">기록할수록 변화가 보여요</div></div>' + pill + '</div>' +
      (latest
        ? '<div class="weight-top"><span class="weight-now">' + latest.w.toFixed(1) + '<small>kg</small></span>' +
          (delta != null && Math.abs(delta) >= 0.05 ? '<span class="weight-delta ' + (delta > 0 ? 'up' : 'down') + '">' + (delta > 0 ? '+' : '−') + Math.abs(delta).toFixed(1) + 'kg</span>' : '') +
          '<span class="subtle" style="margin-left:auto;margin-bottom:3px">최근 ' + fmtShort(latest.k) + '</span></div>' +
          (series.length >= 2 ? sparkline(series) : '<p class="subtle" style="margin-top:6px">두 번 이상 기록하면 그래프가 그려져요.</p>')
        : '<p class="subtle" style="margin-bottom:6px">아직 체중 기록이 없어요. 오늘 몸무게를 남겨보세요.</p>') +
      '<div class="wrow"><input class="winput" id="weightInput" type="number" inputmode="decimal" step="0.1" min="0" max="20" placeholder="오늘 체중" value="' + esc(inputVal) + '" aria-label="오늘 체중">' +
      '<span class="wunit">kg</span><button type="button" class="btn tint sm" data-act="saveWeight" style="height:44px;padding:0 14px">저장</button></div>' +
      '<p class="subtle" style="margin-top:7px">저장하면 오늘 기록과 프로필 몸무게에 함께 반영돼요.</p></section>';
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

  /* ── 달력 화면 ───────────────────────────────────────────── */
  function calendarHTML() {
    var ym = state.viewMonth;
    var mp = ym.split('-').map(Number);
    var y = mp[0], m = mp[1];
    var firstDow = new Date(y, m - 1, 1).getDay();
    var dim = new Date(y, m, 0).getDate();
    var today = todayKey();
    var cells = [], i, recCount = 0, issueCount = 0;
    for (i = 0; i < firstDow; i++) cells.push('<div class="day blank"></div>');
    for (var d = 1; d <= dim; d++) {
      var kk = ym + '-' + pad(d);
      var ee = entry(kk);
      var has = !isBlank(ee);
      var issue = has && hasIssue(ee);
      if (has) recCount++;
      if (issue) issueCount++;
      var cls = 'day' + (has ? ' rec' : '') + (kk === today ? ' today' : '') + (kk > today ? ' future' : '');
      var dots = (has || issue) ? '<span class="dots">' + (has ? '<i></i>' : '') + (issue ? '<i class="issue"></i>' : '') + '</span>' : '';
      cells.push('<button type="button" class="' + cls + '" data-act="calPick" data-v="' + kk + '" aria-label="' + fmtMD(kk) + ' 기록 보기">' + d + dots + '</button>');
    }
    while (cells.length % 7 !== 0) cells.push('<div class="day blank"></div>');
    var canNext = ym < monthKey(today);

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
      '<div class="week"><span class="sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="sat">토</span></div>' +
      '<div class="grid">' + cells.join('') + '</div>' +
      '<div class="cal-foot"><span><b>' + recCount + '</b>일 기록</span><span class="sep">·</span>' +
        '<span><b>' + issueCount + '</b>일 특이사항</span>' +
        '<span class="cal-legend"><span><i style="background:#3182F6"></i>기록</span><span><i style="background:#F04452"></i>주의</span></span></div>' +
      '</section>' + review +
      '<p class="disclaimer">날짜를 누르면 그 날 기록으로 바로 이동해요.</p>';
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
    return '<section class="card">' +
        '<div class="prof-top"><span class="avatar lg" aria-hidden="true">' + catHead('happy') + '</span>' +
          '<div class="prof-txt"><input class="nameinput" id="catName" value="' + esc(p.name || '고양이') + '" maxlength="14" placeholder="이름" aria-label="고양이 이름">' +
          '<p class="prof-sub">' + (p.age ? esc(p.age) + '살 · ' : '나이 미입력 · ') + (shownW ? esc(shownW) + 'kg' : '몸무게 미입력') + ' · ' + (recs.length ? recs.length + '일 기록' : '첫 기록 전') + '</p></div></div>' +
        '<div class="fgrid">' +
          '<div class="field"><label for="catAge">나이</label><div class="frow"><input id="catAge" type="number" inputmode="numeric" min="0" max="40" step="1" value="' + esc(p.age) + '" placeholder="0"><em>살</em></div></div>' +
          '<div class="field"><label for="catWeight">몸무게</label><div class="frow"><input id="catWeight" type="number" inputmode="decimal" min="0" max="20" step="0.1" value="' + esc(shownW) + '" placeholder="0.0"><em>kg</em></div></div>' +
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
    var ageIn = document.getElementById('catAge');
    if (ageIn) {
      ageIn.addEventListener('input', function () { state.profile.age = this.value.replace(/[^0-9]/g, '').slice(0, 2); saveProfile(); });
      ageIn.addEventListener('change', function () { render({}); });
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
      profile: state.profile, entries: state.entries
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
        if (!n) throw new Error('기록 없음');
        if (obj && obj.profile && typeof obj.profile === 'object') {
          state.profile = Object.assign({}, state.profile, {
            name: typeof obj.profile.name === 'string' && obj.profile.name ? obj.profile.name : state.profile.name,
            age: obj.profile.age == null ? state.profile.age : String(obj.profile.age),
            weight: obj.profile.weight == null ? state.profile.weight : String(obj.profile.weight)
          });
          try { localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile)); } catch (e) { }
        }
        save();
        render({ top: true });
        toast(n + '일 기록을 불러왔어요');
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
      case 'peeAdd': setPee(size, 1); break;
      case 'pee': setPee(size, parseInt(t.getAttribute('data-dir'),
        10)); break;
      case 'poop': toggleSingle('poop', v); break;
      case 'poopTex': toggleSingle('poopTex', v); break;
      case 'eat': toggleSingle('eat', v); break;
      case 'water': toggleSingle('water', v); break;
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
