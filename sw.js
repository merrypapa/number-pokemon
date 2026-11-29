// 서비스 워커 (PWA). 홈 화면에 추가한 뒤 오프라인에서도 열리고, 큰 모델 파일은 한 번 받으면 기기에 남아 다음부터 바로 뜬다.
//  - 앱 껍데기(index.html·style.css·src/*.js·data/*.json·vendor) : 설치 때 미리 받아 두는 캐시 'np-shell-<VERSION>' — 코드를 고칠 때마다 VERSION 을 올린다(그래야 새 버전이 깔린다)
//  - 모델·그림 등 나머지 같은 출처 파일 : 'np-assets-<ASSET_VERSION>' 에 처음 받을 때 넣고 다음부터는 캐시에서 (모델 파일을 바꿔 올렸으면 ASSET_VERSION 을 올린다)
//  - www.gstatic.com 의 Firebase SDK : 'np-vendor' 에 처음 받을 때 넣고 다음부터는 캐시에서 (주소에 버전이 있어 안전)
//  - 그 밖의 다른 출처(Firebase 인증·데이터 서버) : 건드리지 않는다 (네트워크 그대로)
// 새 버전이 설치되면 게임이 "새 버전이 있어요 · 다시 열기" 안내를 띄우고, 누르면 이 워커에게 SKIP_WAITING 을 보내 바로 바꾼다.
// 버전은 version.js(처음 화면 표시)와 여기 둘 다 올린다. 여기 글자가 바뀌어야 브라우저가 "워커가 달라졌다"고 보고 새로 설치한다
// (importScripts 로 읽으면 sw.js 가 그대로라 브라우저·HTTP 캐시에 따라 새 버전을 못 알아챈다 — 태블릿이 -9 에 머물렀던 원인)
const VERSION = 'v2026-11-29-4';
const ASSET_VERSION = '3';
// 같은 파일 이름으로 모델을 바꿔 올렸을 때 여기에 적는다 (모델 캐시 전체를 버리지 않고 그 파일만 새로 받는다). 라티아스: 보라 → 빨강 (2026-11-28)
const REFRESH_ASSETS = ['./assets/models/라티아스.glb'];
const SHELL = `np-shell-${VERSION}`, ASSETS = `np-assets-${ASSET_VERSION}`, VENDOR = 'np-vendor'; // VENDOR: gstatic 의 Firebase SDK (주소에 버전이 있어 오래 둬도 된다)
const SHELL_FILES = [
  './', './index.html', './install.html', './reset.html', './style.css', './manifest.webmanifest', './version.js',
  './data/creatures.json', './data/numberblocks.json', './data/zones.json',
  './vendor/three/three.module.js', './vendor/three/loaders/GLTFLoader.js', './vendor/three/utils/BufferGeometryUtils.js', './vendor/three/utils/SkeletonUtils.js',
  './src/arena.js', './src/fx.js', './src/reach.js', './src/hallstatt.js', './src/giverny.js', './src/olympia.js', './src/colosseum.js', './src/uyuni.js', './src/kilauea.js', './src/maldives.js', './src/sondoong.js', './src/skyenv.js', './src/ambient.js', './src/yakushima.js', './src/gym.js', './src/offscreen.js', './src/balls.js', './src/battle.js', './src/bgm.js', './src/boat.js', './src/car.js', './src/cave.js', './src/cloud-config.js', './src/cloud.js', './src/creatures.js', './src/deepsea.js', './src/dex.js', './src/duel.js', './src/duelstage.js', './src/effects.js', './src/goals.js', './src/hive.js', './src/home.js', './src/input.js', './src/intro.js', './src/items.js', './src/lab.js', './src/learn.js', './src/main.js', './src/mega.js', './src/models.js', './src/npc.js', './src/numberblocks.js', './src/palette.js', './src/photo.js', './src/party.js', './src/planetquiz.js', './src/planets.js', './src/player.js', './src/portrait.js', './src/presence.js', './src/quiz.js', './src/rank.js', './src/rocket.js', './src/save.js', './src/school.js', './src/sea.js', './src/space.js', './src/study.js', './src/thunder.js', './src/tower.js', './src/trainers.js', './src/typelesson.js', './src/types.js', './src/ufo.js', './src/util.js', './src/view3d.js', './src/volcano.js', './src/world.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    // 하나가 실패해도 나머지는 넣는다 (파일 목록이 조금 어긋나도 설치가 막히지 않게)
    // cache: 'reload' — 브라우저 HTTP 캐시(깃허브 페이지 10분)를 건너뛰고 늘 서버에서 받는다. 전에는 버전을 연달아 올리면 새 워커가 HTTP 캐시의 옛 파일로
    // 새 캐시를 채워, 버전 이름만 바뀌고 화면은 옛 버전에 굳어 버렸다 (업데이트가 안 된다)
    await Promise.all(SHELL_FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch((err) => console.warn('[sw] 미리 받기 실패', f, err))));
    // 설치되면 기다리지 않고 바로 넘겨받는다 — 태블릿이 앱을 몇 주씩 닫지 않아 새 버전이 "대기" 상태로 영영 머무르던 일을 막는다.
    // 게임 중이던 화면은 controllerchange 에서 저장한 뒤 새로고침한다 (main.js)
    self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SHELL && k !== ASSETS && k !== VENDOR) await caches.delete(k); // 옛 버전 캐시 정리
    { const c = await caches.open(ASSETS); for (const f of REFRESH_ASSETS) await c.delete(new URL(f, self.location).href).catch(() => {}); } // 같은 이름으로 바꿔 올린 모델은 기기에 남은 옛 파일을 지워 새로 받게 한다
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) { // Firebase SDK: 한 번 받으면 캐시에서 (시작이 빨라지고 오프라인에서도 로그인 화면까지 뜬다)
    e.respondWith(caches.open(VENDOR).then(async (c) => (await c.match(req)) || fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  if (url.origin !== location.origin) return; // Firebase 서버(인증·데이터)는 그대로
  const isShell = url.pathname.endsWith('/') || /\.(html|css|js|json|webmanifest)$/.test(url.pathname);
  e.respondWith((async () => {
    const cacheName = isShell ? SHELL : ASSETS;
    const cache = await caches.open(cacheName);
    const hit = await cache.match(req, { ignoreSearch: isShell }); // index.html?debug 같은 쿼리도 같은 껍데기
    if (hit) return hit;
    try {
      const res = await fetch(isShell ? new Request(req.url, { cache: 'no-cache' }) : req); /* 앱 파일은 HTTP 캐시의 옛 파일을 쓰지 않게 서버에 확인 (페이지 이동 요청에 옵션을 붙이면 오류라 주소로 새로 만든다) */
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (isShell && url.pathname.endsWith('/')) return (await cache.match('./index.html')) || Response.error();
      throw err;
    }
  })());
});
