/* ============================================================
   wakelock.js — 播放時讓螢幕不要自動關閉
   不支援的瀏覽器會靜默略過，不顯示任何錯誤。
   ============================================================ */
(function () {
  'use strict';
  var lock = null, wanted = false;

  function acquire() {
    if (!('wakeLock' in navigator) || lock) return;
    navigator.wakeLock.request('screen').then(function (l) {
      lock = l;
      l.addEventListener('release', function () { lock = null; });
      if (!wanted) release();
    }).catch(function () {});
  }
  function release() {
    if (lock) { try { lock.release(); } catch (e) {} lock = null; }
  }
  function set(active) {
    wanted = active;
    if (active) acquire(); else release();
  }
  // 離開再回到畫面時，系統會自動解除，需要重新申請
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && wanted) acquire();
  });

  window.JM = window.JM || {};
  window.JM.wakelock = { set: set };
})();
