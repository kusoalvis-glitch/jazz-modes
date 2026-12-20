/* ============================================================
   practice.js — 第 2 版的規則：解鎖進度與抽籤（不碰畫面，方便測試）
   所有函式都直接讀寫傳進來的資料（JM.store.data），存檔由呼叫的人負責。

   規則：
   - 主音依固定順序解鎖：C G D F B♭ E♭ A A♭ E D♭ B F♯/G♭
   - 最新解鎖的主音，6 個調式全部勾完，才可以按「解鎖下一個主音」（不會自動解鎖）
   - 已解鎖之後取消勾選，不會重新上鎖；只有「重設進度」會回到只解鎖 C
   - 未解鎖的主音只是不會被抽到，其他分頁仍然可以選全部 12 個主音
   - 抽籤紀錄只保留最近 200 筆
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory;
  var ORDER = T.KEYS.map(function (k) { return k.id; });
  var MODE_IDS = T.MODES.map(function (m) { return m.id; });
  var HISTORY_MAX = 200;
  var REVIEW_MIN_KEYS = 3;     // 少於 3 個主音時，累積複習只是「從已解鎖的主音抽」並顯示提示

  /* ---------- 進度 ---------- */
  function unlocked(d) { return d.progress.unlocked.slice(); }
  function isUnlocked(d, key) { return d.progress.unlocked.indexOf(key) >= 0; }
  function latestKey(d) { var u = d.progress.unlocked; return u[u.length - 1]; }
  function nextKey(d) {
    var i = ORDER.indexOf(latestKey(d)) + 1;
    return i < ORDER.length ? ORDER[i] : null;
  }
  function checked(d, key) {
    var c = d.progress.checklist[key] || {};
    return MODE_IDS.filter(function (m) { return c[m] === true; });
  }
  function isChecked(d, key, mode) { return !!(d.progress.checklist[key] && d.progress.checklist[key][mode] === true); }
  function isComplete(d, key) { return checked(d, key).length === MODE_IDS.length; }

  /* 勾選／取消勾選（只有已解鎖的主音可以勾）。回傳勾選後的狀態 */
  function setChecked(d, key, mode, value) {
    if (!isUnlocked(d, key) || MODE_IDS.indexOf(mode) < 0) return false;
    var c = d.progress.checklist[key] = d.progress.checklist[key] || {};
    if (value) c[mode] = true; else delete c[mode];
    if (!Object.keys(c).length) delete d.progress.checklist[key];
    return !!value;
  }
  function toggle(d, key, mode) { return setChecked(d, key, mode, !isChecked(d, key, mode)); }

  function canUnlock(d) { return !!nextKey(d) && isComplete(d, latestKey(d)); }
  /* 按下「解鎖下一個主音」：條件不符就什麼都不做，回傳 null */
  function unlockNext(d) {
    if (!canUnlock(d)) return null;
    var k = nextKey(d);
    d.progress.unlocked.push(k);
    return k;
  }
  /* 重設進度：只留下 C，清除所有勾選（抽籤紀錄保留） */
  function resetProgress(d) {
    d.progress.unlocked = [ORDER[0]];
    d.progress.checklist = {};
  }

  /* ---------- 抽籤 ---------- */
  /* kind：'current'（最新主音）或 'review'（累積複習） */
  function pool(d, kind) {
    var keys = kind === 'review' ? unlocked(d) : [latestKey(d)];
    var pairs = [];
    keys.forEach(function (k) { MODE_IDS.forEach(function (m) { pairs.push({ key: k, mode: m }); }); });
    return { kind: kind, keys: keys, pairs: pairs, fewKeys: kind === 'review' && keys.length < REVIEW_MIN_KEYS };
  }

  /* 每個組合的權重：最近抽過的比較不容易再出現，上一次抽到的完全不會連續出現 */
  function weights(d, pairs) {
    var recent = d.draws.history.slice(-24).reverse();     // 0 = 最新
    return pairs.map(function (p) {
      var w = 1;
      recent.forEach(function (h, i) {
        if (h.key === p.key && h.mode === p.mode) w *= i === 0 ? 0 : Math.min(1, 0.15 + i * 0.07);
      });
      return w;
    });
  }

  /* 抽一次，寫進紀錄（最多 200 筆）。rng 可以換成固定的亂數（測試用） */
  function draw(d, kind, rng, now) {
    rng = rng || Math.random;
    var p = pool(d, kind), w = weights(d, p.pairs);
    var total = w.reduce(function (a, b) { return a + b; }, 0);
    if (total <= 0) { w = p.pairs.map(function () { return 1; }); total = w.length; }
    var r = rng() * total, pick = p.pairs[p.pairs.length - 1];
    for (var i = 0; i < p.pairs.length; i++) { r -= w[i]; if (r < 0) { pick = p.pairs[i]; break; } }
    var entry = { t: now === undefined ? Date.now() : now, key: pick.key, mode: pick.mode, kind: kind };
    d.draws.history.push(entry);
    if (d.draws.history.length > HISTORY_MAX) d.draws.history.splice(0, d.draws.history.length - HISTORY_MAX);
    return entry;
  }

  window.JM.practice = {
    ORDER: ORDER, MODE_IDS: MODE_IDS, HISTORY_MAX: HISTORY_MAX, REVIEW_MIN_KEYS: REVIEW_MIN_KEYS,
    unlocked: unlocked, isUnlocked: isUnlocked, latestKey: latestKey, nextKey: nextKey,
    checked: checked, isChecked: isChecked, isComplete: isComplete, setChecked: setChecked, toggle: toggle,
    canUnlock: canUnlock, unlockNext: unlockNext, resetProgress: resetProgress,
    pool: pool, weights: weights, draw: draw
  };
})();
