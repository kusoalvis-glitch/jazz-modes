/* ============================================================
   storage.js — 設定與進度存在 localStorage
   資料有版本號（schema），以後加欄位時會自動補上預設值。
   第 2 版（抽籤、進度追蹤）與第 3 版（聽力測驗）的欄位已預留。
   ============================================================ */
(function () {
  'use strict';
  var KEY = 'jazzModes';
  var SCHEMA = 1;

  var DEFAULTS = {
    schema: SCHEMA,
    settings: {
      key: 'C',               // 目前主音（五個地方共用）
      mode: 'ionian',         // 參考卡目前的調式
      bpm: 80,                // 全域速度
      droneOctave: 2,         // 持續音主音所在八度（2～4）
      droneTimbre: 'piano',   // piano | pad
      padType: 'harmonium',   // harmonium | organ
      droneVol: 0.6,
      demoVol: 0.8,
      metronome: true,
      barsPerMode: 4,
      direction: 1,           // 1 正向，-1 反向
      compareA: 'ionian',
      compareB: 'mixolydian',
      compareWhat: 'chord',   // chord | both
      prefs: {                // 拼法與和弦偏好（傳給 theory.js）
        gbBase: 'sharp',
        forceOriginal: {},
        chords: { dorian: 'm7', melodic: 'm6' }
      }
    },
    layout: {},               // 每個分頁的便利貼擺放位置 { tabId: { itemId: {x, y} } }
    tilt: {},                 // 每張便利貼的傾斜角度（第一次決定後固定）
    ui: { homeTipDismissed: false },
    progress: { unlocked: ['C'], checklist: {} },   // 第 2 版：進度追蹤
    draws: { history: [] },                          // 第 2 版：抽籤紀錄
    ear: { stats: {}, confusions: {} }               // 第 3 版：聽力測驗
  };

  function merge(target, defaults) {
    Object.keys(defaults).forEach(function (k) {
      var d = defaults[k];
      if (target[k] === undefined) target[k] = JSON.parse(JSON.stringify(d));
      else if (d && typeof d === 'object' && !Array.isArray(d) && typeof target[k] === 'object') merge(target[k], d);
    });
    return target;
  }

  var data;
  function load() {
    try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { data = {}; }
    merge(data, DEFAULTS);
    data.schema = SCHEMA;
    return data;
  }
  var timer = null;
  function save() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 空間不足時略過 */ }
    }, 150);
  }

  /* 請瀏覽器長期保存資料（加入主畫面後最有效） */
  function requestPersist() {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  }

  load();
  window.JM = window.JM || {};
  window.JM.store = {
    get data() { return data; },
    get settings() { return data.settings; },
    save: save,
    requestPersist: requestPersist,
    DEFAULTS: DEFAULTS
  };
})();
