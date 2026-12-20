/* ============================================================
   drag.js — 便利貼與紙卡的拖曳
   只有抓住「膠帶」(.tape) 或「黏膠條」(.glue) 才能拖。
   按鈕、滑桿、鍵盤圖都不會觸發拖曳。
   位置以「桌面寬高的百分比」儲存，iPad 不同畫面大小都會正確。
   ============================================================ */
(function () {
  'use strict';
  var zTop = 10;
  /* 紙張傾斜後的實際外框 */
  /* 用便利貼本身的位置＋傾斜角度計算，不受掉落動畫影響 */
  function box(item) {
    var r = item.getBoundingClientRect();
    var p = item.querySelector('.paper');
    var m = /rotate\(([-\d.]+)deg\)/.exec((p && p.style.transform) || '');
    var a = m ? Math.abs(parseFloat(m[1])) * Math.PI / 180 : 0;
    var W = r.width * Math.cos(a) + r.height * Math.sin(a), H = r.width * Math.sin(a) + r.height * Math.cos(a);
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return { left: cx - W / 2, right: cx + W / 2, top: cy - H / 2, bottom: cy + H / 2 };
  }

  /* desk：桌面元素；tabId：分頁；defaults：{ itemId: {x, y} }（百分比） */
  function setup(desk, tabId, defaults) {
    var store = JM.store;
    var items = Array.prototype.slice.call(desk.querySelectorAll('.item'));

    function saved() { return (store.data.layout[tabId] = store.data.layout[tabId] || {}); }

    function apply(animate) {
      items.forEach(function (item) {
        var id = item.dataset.item;
        var pos = saved()[id] || defaults[id] || { x: 0, y: 0 };
        if (animate) {
          item.classList.add('resetting');
          setTimeout(function () { item.classList.remove('resetting'); }, 420);
        }
        item.style.left = pos.x + '%';
        item.style.top = pos.y + '%';
      });
      requestAnimationFrame(clampAll);
    }

    /* 畫面大小改變後，確保沒有任何一張被推出畫面 */
    function clampAll() {
      var d = desk.getBoundingClientRect();
      if (!d.width) return;
      items.forEach(function (item) {
        var r = box(item);
        var dx = 0, dy = 0;
        if (r.right > d.right) dx = d.right - r.right;
        if (r.left + dx < d.left) dx = d.left - r.left;
        if (r.bottom > d.bottom) dy = d.bottom - r.bottom;
        if (r.top + dy < d.top) dy = d.top - r.top;
        if (dx || dy) {
          item.style.left = ((item.offsetLeft + dx) / d.width * 100) + '%';
          item.style.top = ((item.offsetTop + dy) / d.height * 100) + '%';
        }
      });
    }

    items.forEach(function (item) {
      var handles = item.querySelectorAll('.tape, .glue');
      Array.prototype.forEach.call(handles, function (h) {
        h.addEventListener('pointerdown', function (e) { begin(e, item, h); });
      });
    });

    function begin(e, item, handle) {
      if (e.button !== undefined && e.button > 0) return;
      e.preventDefault();
      var d = desk.getBoundingClientRect();
      var r = box(item);
      var ox = item.offsetLeft, oy = item.offsetTop;
      var minX = d.left - r.left, maxX = d.right - r.right;
      var minY = d.top - r.top, maxY = d.bottom - r.bottom;
      var sx = e.clientX, sy = e.clientY, dx = 0, dy = 0;
      item.style.zIndex = ++zTop;
      item.classList.add('dragging');
      try { handle.setPointerCapture(e.pointerId); } catch (err) {}

      function move(ev) {
        if (ev.pointerId !== e.pointerId) return;
        dx = Math.min(maxX, Math.max(minX, ev.clientX - sx));
        dy = Math.min(maxY, Math.max(minY, ev.clientY - sy));
        item.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      }
      function end(ev) {
        if (ev.pointerId !== e.pointerId) return;
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', end);
        handle.removeEventListener('pointercancel', end);
        item.classList.remove('dragging');
        item.style.transform = '';
        var x = (ox + dx) / desk.clientWidth * 100, y = (oy + dy) / desk.clientHeight * 100;
        item.style.left = x + '%'; item.style.top = y + '%';
        if (dx || dy) {
          saved()[item.dataset.item] = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
          store.save();
        }
        var drop = item.querySelector('.drop');
        if (drop && drop.animate && !JM.motion.reduced()) {
          drop.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-1.6deg)' }, { transform: 'rotate(1.1deg)' }, { transform: 'rotate(0deg)' }],
            { duration: 320, easing: 'ease-out' });
        }
      }
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    }

    function reset() {
      delete store.data.layout[tabId];
      store.save();
      apply(true);
    }

    window.addEventListener('resize', function () { requestAnimationFrame(clampAll); });
    apply(false);
    return { reset: reset, clamp: clampAll };
  }

  /* 每張便利貼的傾斜角度：第一次隨機決定（±3°），之後固定 */
  function tilt(tabId, itemId, el) {
    var t = JM.store.data.tilt, k = tabId + '.' + itemId;
    var range = el.classList.contains('sticky') ? 3 : 1.5;
    if (t[k] === undefined) { t[k] = Math.round((Math.random() * 2 - 1) * range * 10) / 10; JM.store.save(); }
    el.style.transform = 'rotate(' + t[k] + 'deg)';
  }

  window.JM = window.JM || {};
  window.JM.drag = { setup: setup, tilt: tilt };
})();
