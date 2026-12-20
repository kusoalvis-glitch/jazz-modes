/* ============================================================
   storage.js — 設定與進度存在 localStorage
   資料有版本號（schema），以後加欄位時會自動補上預設值。
   schema 1：第 1、2 版（第 2 版的抽籤、進度也是 schema 1，ear 欄位只是預留的空物件）
   schema 2：第 3 版（聽力測驗作答紀錄、ii–V–I 設定）。舊資料會先 migrate 再逐欄驗證。
   ============================================================ */
(function () {
  'use strict';
  var KEY = 'jazzModes';
  var SCHEMA = 2;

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
      drawKind: 'current',    // 抽籤方式：current 最新主音 | review 累積複習
      earLevel: 1,            // 第 3 版：聽力測驗難度 1～4
      earFormat: 'scale',     // 第 3 版：題目形式 scale 音階 | phrase 短句
      iiviForm: '112',        // 第 3 版：ii–V–I 和弦長度 112（1–1–2 小節）| 224（2–2–4 小節）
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
    ear: { log: [] }          // 第 3 版：聽力測驗作答紀錄 [{ t, key, mode: 正解, choice: 我的答案, level, format }]，最多 500 筆
  };
  var EAR_LOG_MAX = 500;

  /* ---------- 逐欄驗證：不合法的欄位只把那一欄換回預設值 ---------- */
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function obj(v, d) { return isObj(v) ? v : copy(d); }

  var T = (window.JM && window.JM.theory) || null;
  var KEY_IDS = T ? T.KEYS.map(function (k) { return k.id; }) : ['C', 'G', 'D', 'F', 'Bb', 'Eb', 'A', 'Ab', 'E', 'Db', 'B', 'Gb'];
  var MODE_IDS = T ? T.MODES.map(function (m) { return m.id; }) : ['ionian', 'mixolydian', 'dorian', 'aeolian', 'harmonic', 'melodic'];
  var MODE_CHORDS = {};
  if (T) T.MODES.forEach(function (m) { MODE_CHORDS[m.id] = m.chords; });
  else MODE_CHORDS = { dorian: ['m7', 'm6'], melodic: ['m6', 'm(maj7)'] };

  /* 每個欄位的規則：回傳 true 代表合法 */
  function oneOf(list) { return function (v) { return list.indexOf(v) >= 0; }; }
  function range(min, max, integer) {
    return function (v) { return isNum(v) && v >= min && v <= max && (!integer || Math.round(v) === v); };
  }
  var SETTING_RULES = {
    key: oneOf(KEY_IDS),
    mode: oneOf(MODE_IDS),
    bpm: range(40, 200, true),
    droneOctave: range(2, 4, true),
    droneTimbre: oneOf(['piano', 'pad']),
    padType: oneOf(['harmonium', 'organ']),
    droneVol: range(0, 1),
    demoVol: range(0, 1),
    metronome: function (v) { return typeof v === 'boolean'; },
    barsPerMode: range(1, 16, true),
    direction: oneOf([1, -1]),
    compareA: oneOf(MODE_IDS),
    compareB: oneOf(MODE_IDS),
    compareWhat: oneOf(['chord', 'both']),
    drawKind: oneOf(['current', 'review']),
    earLevel: range(1, 4, true),
    earFormat: oneOf(['scale', 'phrase']),
    iiviForm: oneOf(['112', '224'])
  };

  /* ---------- 舊版資料移轉 ----------
     schema 1 → 2：ear 原本是預留的 { stats: {}, confusions: {} }（第 2 版從來沒寫進東西），
     換成作答紀錄 { log: [] }。其他欄位格式沒變，新欄位由下面的逐欄驗證補上預設值。
     回傳移轉前的版本號（給測試頁看）。 */
  function migrate(d) {
    var from = isNum(d.schema) ? d.schema : 1;
    if (from < 2) {
      if (isObj(d.ear)) {
        var log = Array.isArray(d.ear.log) ? d.ear.log : [];
        d.ear = { log: log };
      }
    }
    return from;
  }

  /* 傳入任何東西（可能是壞掉的資料），回傳一份每個欄位都合法的資料。
     fixed 會記下被換回預設值的欄位名稱（給測試頁看）。 */
  function sanitize(raw, fixed) {
    fixed = fixed || [];
    function fix(name) { fixed.push(name); }
    var d = isObj(raw) ? raw : (raw !== undefined && raw !== null && fix('(整筆資料)'), {});
    lastMigratedFrom = isObj(raw) ? migrate(d) : null;

    if (!isObj(d.settings)) { if (d.settings !== undefined) fix('settings'); d.settings = copy(DEFAULTS.settings); }
    var s = d.settings, D = DEFAULTS.settings;
    Object.keys(SETTING_RULES).forEach(function (k) {
      if (!SETTING_RULES[k](s[k])) { if (s[k] !== undefined) fix('settings.' + k); s[k] = copy(D[k]); }
    });

    if (!isObj(s.prefs)) { if (s.prefs !== undefined) fix('settings.prefs'); s.prefs = copy(D.prefs); }
    var p = s.prefs;
    if (!oneOf(['sharp', 'flat'])(p.gbBase)) { if (p.gbBase !== undefined) fix('prefs.gbBase'); p.gbBase = D.prefs.gbBase; }
    if (!isObj(p.forceOriginal)) { if (p.forceOriginal !== undefined) fix('prefs.forceOriginal'); p.forceOriginal = {}; }
    Object.keys(p.forceOriginal).forEach(function (k) {
      if (KEY_IDS.indexOf(k) < 0 || typeof p.forceOriginal[k] !== 'boolean') { fix('prefs.forceOriginal.' + k); delete p.forceOriginal[k]; }
    });
    if (!isObj(p.chords)) { if (p.chords !== undefined) fix('prefs.chords'); p.chords = copy(D.prefs.chords); }
    Object.keys(D.prefs.chords).forEach(function (m) {
      if ((MODE_CHORDS[m] || []).indexOf(p.chords[m]) < 0) { if (p.chords[m] !== undefined) fix('prefs.chords.' + m); p.chords[m] = D.prefs.chords[m]; }
    });
    Object.keys(p.chords).forEach(function (m) {
      if (!(m in D.prefs.chords)) { fix('prefs.chords.' + m); delete p.chords[m]; }
    });

    // 便利貼位置：{ tabId: { itemId: {x, y} } }，x、y 是百分比
    if (!isObj(d.layout)) { if (d.layout !== undefined) fix('layout'); d.layout = {}; }
    Object.keys(d.layout).forEach(function (tab) {
      var t = d.layout[tab];
      if (!isObj(t)) { fix('layout.' + tab); delete d.layout[tab]; return; }
      Object.keys(t).forEach(function (id) {
        var pos = t[id];
        if (!isObj(pos) || !isNum(pos.x) || !isNum(pos.y) || pos.x < -50 || pos.x > 150 || pos.y < -50 || pos.y > 150) {
          fix('layout.' + tab + '.' + id); delete t[id];
        }
      });
    });
    // 傾斜角度：{ 'tab.item': 度數 }
    if (!isObj(d.tilt)) { if (d.tilt !== undefined) fix('tilt'); d.tilt = {}; }
    Object.keys(d.tilt).forEach(function (k) {
      if (!isNum(d.tilt[k]) || Math.abs(d.tilt[k]) > 10) { fix('tilt.' + k); delete d.tilt[k]; }
    });

    if (!isObj(d.ui)) { if (d.ui !== undefined) fix('ui'); d.ui = copy(DEFAULTS.ui); }
    if (typeof d.ui.homeTipDismissed !== 'boolean') { if (d.ui.homeTipDismissed !== undefined) fix('ui.homeTipDismissed'); d.ui.homeTipDismissed = false; }

    // 第 2 版：進度。解鎖一定是依順序的「前幾個」主音；以存檔中最後面的那個為準
    if (!isObj(d.progress)) { if (d.progress !== undefined) fix('progress'); d.progress = copy(DEFAULTS.progress); }
    var pg = d.progress;
    if (!Array.isArray(pg.unlocked)) { if (pg.unlocked !== undefined) fix('progress.unlocked'); pg.unlocked = copy(DEFAULTS.progress.unlocked); }
    var last = 0;
    pg.unlocked.forEach(function (k) { var i = KEY_IDS.indexOf(k); if (i > last) last = i; });
    var norm = KEY_IDS.slice(0, last + 1);
    if (norm.join() !== pg.unlocked.join()) { fix('progress.unlocked'); pg.unlocked = norm; }
    if (!isObj(pg.checklist)) { if (pg.checklist !== undefined) fix('progress.checklist'); pg.checklist = {}; }
    Object.keys(pg.checklist).forEach(function (k) {
      var c = pg.checklist[k];
      if (KEY_IDS.indexOf(k) < 0 || !isObj(c)) { fix('progress.checklist.' + k); delete pg.checklist[k]; return; }
      Object.keys(c).forEach(function (m) {
        if (MODE_IDS.indexOf(m) < 0 || c[m] !== true) { fix('progress.checklist.' + k + '.' + m); delete c[m]; }
      });
      if (!Object.keys(c).length) delete pg.checklist[k];
    });
    // 第 2 版：抽籤紀錄 [{ t: 時間, key, mode, kind }]，只保留最近 200 筆
    if (!isObj(d.draws)) { if (d.draws !== undefined) fix('draws'); d.draws = copy(DEFAULTS.draws); }
    if (!Array.isArray(d.draws.history)) { if (d.draws.history !== undefined) fix('draws.history'); d.draws.history = []; }
    var before = d.draws.history.length;
    d.draws.history = d.draws.history.filter(function (h) {
      return isObj(h) && isNum(h.t) && KEY_IDS.indexOf(h.key) >= 0 && MODE_IDS.indexOf(h.mode) >= 0;
    });
    if (d.draws.history.length !== before) fix('draws.history（移除 ' + (before - d.draws.history.length) + ' 筆壞掉的紀錄）');
    d.draws.history.forEach(function (h) { if (h.kind !== 'current' && h.kind !== 'review') h.kind = 'current'; });
    if (d.draws.history.length > 200) d.draws.history = d.draws.history.slice(-200);
    // 第 3 版：聽力測驗作答紀錄。壞掉的項目移除，只保留最近 500 筆
    if (!isObj(d.ear)) { if (d.ear !== undefined) fix('ear'); d.ear = copy(DEFAULTS.ear); }
    if (!Array.isArray(d.ear.log)) { if (d.ear.log !== undefined) fix('ear.log'); d.ear.log = []; }
    Object.keys(d.ear).forEach(function (k) { if (k !== 'log') { fix('ear.' + k); delete d.ear[k]; } });
    var earBefore = d.ear.log.length;
    d.ear.log = d.ear.log.filter(function (e) {
      return isObj(e) && isNum(e.t) && KEY_IDS.indexOf(e.key) >= 0 && MODE_IDS.indexOf(e.mode) >= 0 && MODE_IDS.indexOf(e.choice) >= 0 &&
        range(1, 4, true)(e.level) && (e.format === 'scale' || e.format === 'phrase');
    });
    if (d.ear.log.length !== earBefore) fix('ear.log（移除 ' + (earBefore - d.ear.log.length) + ' 筆壞掉的紀錄）');
    if (d.ear.log.length > EAR_LOG_MAX) d.ear.log = d.ear.log.slice(-EAR_LOG_MAX);

    d.schema = SCHEMA;
    return d;
  }

  var data, fixedFields = [], lastMigratedFrom = null, loadedFrom = null;
  function load() {
    var raw;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = {}; fixedFields.push('(整筆資料)'); }
    try { data = sanitize(raw, fixedFields); }
    catch (e) { data = sanitize({}); fixedFields.push('(整筆資料)'); }
    loadedFrom = lastMigratedFrom;     // 存檔原本的 schema（沒有存檔時是 null）
    return data;
  }
  /* 「資料有問題，點此重設」用：清掉全部資料 */
  function resetAll() {
    clearTimeout(timer);
    try { localStorage.removeItem(KEY); } catch (e) {}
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
    sanitize: sanitize, resetAll: resetAll,
    get fixedFields() { return fixedFields.slice(); },
    get migratedFrom() { return loadedFrom; },
    KEY: KEY, SCHEMA: SCHEMA,
    DEFAULTS: DEFAULTS
  };
})();
