/* 고양이 수첩 서비스 워커
   - 화면(HTML)은 네트워크 우선 → 새로 배포하면 바로 반영, 오프라인일 때만 캐시
   - 아이콘·매니페스트는 캐시 우선 → 두 번째부터 빠르게
   - 캐시 이름의 버전을 올리면 예전 캐시는 자동 삭제
   - /preview/ 시안 페이지는 캐시하지 않고 그대로 통과 (앱 화면 캐시를 덮지 않게)
   - Supabase 등 외부 요청은 손대지 않고 그대로 통과 */
var VERSION = 'cat-health-2026-12-16-v6';   /* v6: 오늘 탭에서 체중(선택 입력) 바로 기록 — 비우면 미입력, 추이 체중 그래프·목록과 양방향 연동 */
var CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(VERSION).then(function(c){
      return Promise.all(CORE.map(function(u){
        return c.add(new Request(u, { cache: 'reload' })).catch(function(){});
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== VERSION; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* 시안 미리보기 페이지는 서비스 워커가 가로채지 않습니다 */
  if (url.pathname.indexOf('/preview/') >= 0) return;

  var isPage = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') >= 0;
  if (isPage){
    /* 앱 본체(루트·index.html)만 오프라인 사본으로 저장 */
    var isAppShell = /\/$/.test(url.pathname) || /\/index\.html$/.test(url.pathname);
    e.respondWith(
      fetch(req).then(function(res){
        if (isAppShell){
          var copy = res.clone();
          caches.open(VERSION).then(function(c){ c.put('./index.html', copy); });
        }
        return res;
      }).catch(function(){
        return caches.match(req).then(function(hit){ return hit || caches.match('./index.html'); });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function(hit){
      if (hit) return hit;
      return fetch(req).then(function(res){
        if (res && res.status === 200 && res.type === 'basic'){
          var copy = res.clone();
          caches.open(VERSION).then(function(c){ c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
