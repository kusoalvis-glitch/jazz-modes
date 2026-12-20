/* ============================================================
   sw.js — Service Worker：快取全部檔案，之後可以離線使用
   版本號 __BUILD_VERSION__ 會在部署時自動換成這次修改的編號
   （GitHub Actions 自動處理；本機預覽則由 tools/serve.ps1 處理），不用手動改。
   新增檔案時，記得把路徑加進下面的 ASSETS 清單（tests.html 會檢查清單裡的檔案都存在）。
   ============================================================ */
var VERSION = '__BUILD_VERSION__';
var CACHE = 'jazz-modes-' + VERSION;
var ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/fonts.css',
  'css/paper.css',
  'css/layout.css',
  'css/motion.css',
  'fonts/LXGWWenKaiTC-subset.woff2',
  'fonts/PatrickHand.woff2',
  'fonts/Caveat.woff2',
  'fonts/NotoMusic-subset.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'js/vendor/Tone.js',
  'js/theory.js',
  'js/storage.js',
  'js/audio.js',
  'js/keyboard.js',
  'js/wakelock.js',
  'js/motion.js',
  'js/drag.js',
  'js/app.js',
  'js/modules/drone.js',
  'js/modules/reference.js',
  'js/modules/compare.js',
  'js/modules/cycle.js',
  'js/practice.js',
  'js/modules/draw.js',
  'js/modules/progress.js',
  'js/eartrain.js',
  'js/modules/ear.js',
  'js/iivi.js',
  'js/modules/iivi.js',
  'samples/piano/A0.mp3', 'samples/piano/C1.mp3', 'samples/piano/Ds1.mp3', 'samples/piano/Fs1.mp3', 'samples/piano/A1.mp3',
  'samples/piano/C2.mp3', 'samples/piano/Ds2.mp3', 'samples/piano/Fs2.mp3', 'samples/piano/A2.mp3',
  'samples/piano/C3.mp3', 'samples/piano/Ds3.mp3', 'samples/piano/Fs3.mp3', 'samples/piano/A3.mp3',
  'samples/piano/C4.mp3', 'samples/piano/Ds4.mp3', 'samples/piano/Fs4.mp3', 'samples/piano/A4.mp3',
  'samples/piano/C5.mp3', 'samples/piano/Ds5.mp3', 'samples/piano/Fs5.mp3', 'samples/piano/A5.mp3',
  'samples/piano/C6.mp3', 'samples/piano/Ds6.mp3', 'samples/piano/Fs6.mp3', 'samples/piano/A6.mp3',
  'samples/piano/C7.mp3', 'samples/piano/Ds7.mp3', 'samples/piano/Fs7.mp3', 'samples/piano/A7.mp3',
  'samples/piano/C8.mp3',
  'samples/harmonium/C2.mp3', 'samples/harmonium/Fs2.mp3', 'samples/harmonium/C3.mp3', 'samples/harmonium/Fs3.mp3',
  'samples/harmonium/C4.mp3', 'samples/harmonium/Ds4.mp3', 'samples/harmonium/A4.mp3', 'samples/harmonium/D5.mp3',
  'samples/organ/C2.mp3', 'samples/organ/Fs2.mp3', 'samples/organ/C3.mp3', 'samples/organ/Fs3.mp3',
  'samples/organ/C4.mp3', 'samples/organ/Fs4.mp3', 'samples/organ/C5.mp3', 'samples/organ/Fs5.mp3'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }));
  // 不自動跳過等待：等使用者點「有新版本，點此更新」
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('jazz-modes-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (/\/tests\.html|\/js\/tests\.js|\/sw\.js/.test(req.url)) return;     // 測試頁永遠讀最新的
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: req.mode === 'navigate' }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res.ok && res.type === 'basic') c.put(req, res.clone());
        return res;
      }).catch(function () {
        if (req.mode === 'navigate') return c.match('index.html');
        throw new Error('offline');
      });
    });
  }));
});
