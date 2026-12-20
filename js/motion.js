/* ============================================================
   motion.js — 進入分頁的動畫
   第一次進入：便利貼與紙卡從上方掉落、輕微彈跳，依序錯開 70ms，全部在 0.6 秒內結束
   再次進入：只做很輕的淡入
   系統開啟「減少動態」時：直接顯示
   動畫只用 transform 與 opacity，而且由 CSS 執行，不影響聲音排程。
   ============================================================ */
(function () {
  'use strict';
  var seen = {};
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(mq && mq.matches); }

  function enter(page, tabId) {
    var drops = page.querySelectorAll('.item .drop');
    var cls = seen[tabId] ? 'fade-in' : 'drop-in';
    seen[tabId] = true;
    if (reduced()) return;
    Array.prototype.forEach.call(drops, function (d, i) {
      d.classList.remove('drop-in', 'fade-in');
      d.style.animationDelay = cls === 'drop-in' ? (i * 70) + 'ms' : '0ms';
      void d.offsetWidth;            // 讓動畫重新開始
      d.classList.add(cls);
    });
  }

  window.JM = window.JM || {};
  window.JM.motion = { enter: enter, reduced: reduced };
})();
