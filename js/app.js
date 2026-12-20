/* ============================================================
   app.js — 分頁、全域狀態（主音、持續音）、共用介面元件、開始畫面、更新提示
   新增模組（第 2、3 版）時：在 js/modules/ 新增檔案，
   呼叫 JM.registerModule({...})，再到 index.html 加一行 <script>。
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory, store = JM.store, S = store.settings;
  var modules = [];
  var listeners = { key: [], prefs: [], drone: [], mode: [], progress: [] };

  /* ---------- 小工具 ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function on(evt, fn) { listeners[evt].push(fn); }
  function fire(evt) { listeners[evt].forEach(function (fn) { fn(); }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- 全域：主音 ---------- */
  function setKey(id) {
    if (S.key === id) return;
    S.key = id; store.save();
    fire('key');
    droneRefreshNotes();
  }
  /* 參考卡目前的調式（也是循環的起點）。抽籤抽到時會一起設定 */
  function setMode(id) {
    if (!T.MODE_BY_ID[id] || S.mode === id) return;
    S.mode = id; store.save();
    fire('mode');
  }
  function setPrefs(mutator) { mutator(S.prefs); store.save(); fire('prefs'); fire('key'); }
  function keyLabel(id) { return T.keyLabel(id || S.key, S.prefs); }

  /* ---------- 全域：持續音（各分頁的開關都控制同一個） ---------- */
  function droneNotes() {
    var info = T.modeInfo(S.key, 'ionian', S.prefs);
    var root = T.midiOf(info.tonicPc, S.droneOctave);
    return [root, root + 7];
  }
  function droneRefreshNotes() { if (JM.audio.ready) JM.audio.droneSetNotes(droneNotes()); }
  function ensurePad() {
    if (S.droneTimbre !== 'pad') return Promise.resolve();
    var type = S.padType;
    if (JM.audio.padLoaded(type)) return Promise.resolve();
    ui.padStatus = '音色載入中…';
    fire('drone');
    return JM.audio.loadPad(type, function (d, n) { ui.padStatus = '音色載入中 ' + d + '／' + n; fire('drone'); })
      .then(function () { ui.padStatus = ''; fire('drone'); },
        function () { ui.padStatus = '音色載入失敗，請檢查網路後再試一次'; fire('drone'); throw new Error('pad'); });
  }
  function droneToggle(force, fromHold) {
    if (!JM.audio.ready) return;
    var want = force === undefined ? !JM.audio.drone.on : force;
    if (!fromHold && held()) droneResume = false;     // 暫停期間使用者自己按了開關：以使用者的選擇為準
    if (!want) { JM.audio.droneStop(); fire('drone'); return; }
    if (JM.audio.drone.on) return;
    ensurePad().then(function () {
      if (JM.audio.drone.on) return;
      JM.audio.droneStart(droneNotes(), S.droneTimbre, S.padType);
      fire('drone');
    }, function () {});
  }
  /* 第 3 版：ii–V–I 伴奏、聽力測驗播放時暫停持續音，結束後恢復原本的開關狀態。
     先 hold 再開始播放；播放停止時 unhold。好幾個同時 hold 時，最後一個放開才恢復。 */
  var droneHolds = {}, droneResume = false;
  function held() { return Object.keys(droneHolds).length > 0; }
  function droneHold(name) {
    if (!held()) {
      droneResume = !!(JM.audio.ready && JM.audio.drone.on);
      if (droneResume) { JM.audio.droneStop(); fire('drone'); }
    }
    droneHolds[name] = true;
  }
  function droneUnhold(name) {
    if (!droneHolds[name]) return;
    delete droneHolds[name];
    if (!held() && droneResume) { droneResume = false; droneToggle(true, true); }
  }
  function droneSetTimbre(timbre, padType) {
    S.droneTimbre = timbre; S.padType = padType; store.save();
    fire('drone');
    if (!JM.audio.ready) return;
    ensurePad().then(function () {
      if (JM.audio.drone.on) JM.audio.droneSetTimbre(timbre, padType);
      fire('drone');
    }, function () {});
  }

  /* ---------- 共用介面元件 ---------- */
  var ui = { padStatus: '' };
  var sliderRegistry = {};

  /* 可拖曳的紙張。kind 例：'sticky yellow'、'card'；handle：'glue' 或 'tape' */
  ui.item = function (id, kind, html, extraClass) {
    var handle = kind.indexOf('sticky') >= 0
      ? '<div class="glue" aria-label="拖曳便利貼"></div>'
      : '<div class="tape tape-l" aria-label="拖曳紙卡"></div><div class="tape tape-r" aria-label="拖曳紙卡"></div>';
    return '<div class="item ' + (extraClass || '') + '" data-item="' + id + '"><div class="drop"><div class="paper ' + kind + '">' +
      handle + '<div class="content">' + html + '</div></div></div></div>';
  };

  /* 滑桿：同一個設定在不同分頁的滑桿會一起連動 */
  ui.slider = function (container, opt) {
    var wrap = document.createElement('label');
    wrap.className = 'ctl';
    wrap.innerHTML = '<span class="ctl-label">' + opt.label + '</span><input type="range" min="' + opt.min + '" max="' + opt.max +
      '" step="' + opt.step + '"><span class="ctl-val"></span>';
    var input = $('input', wrap), val = $('.ctl-val', wrap);
    function show(v) { input.value = v; val.textContent = opt.format ? opt.format(v) : v; }
    show(S[opt.setting]);
    input.addEventListener('input', function () {
      var v = parseFloat(input.value);
      S[opt.setting] = v; store.save();
      (sliderRegistry[opt.setting] || []).forEach(function (fn) { fn(v); });
      if (opt.onChange) opt.onChange(v);
    });
    (sliderRegistry[opt.setting] = sliderRegistry[opt.setting] || []).push(show);
    container.appendChild(wrap);
    return wrap;
  };
  ui.pct = function (v) { return Math.round(v * 100) + '%'; };
  ui.standardSliders = function (container, which) {
    which.forEach(function (w) {
      if (w === 'bpm') ui.slider(container, { setting: 'bpm', label: '速度', min: 40, max: 200, step: 1, format: function (v) { return v + ' BPM'; }, onChange: JM.audio.setBpm });
      if (w === 'demoVol') ui.slider(container, { setting: 'demoVol', label: '示範音量', min: 0, max: 1, step: 0.01, format: ui.pct, onChange: JM.audio.setDemoVolume });
      if (w === 'droneVol') ui.slider(container, { setting: 'droneVol', label: '持續音音量', min: 0, max: 1, step: 0.01, format: ui.pct, onChange: JM.audio.setDroneVolume });
    });
  };

  /* 分段選擇鈕 */
  ui.segmented = function (container, options, get, set, cls) {
    var g = document.createElement('div');
    g.className = 'seg ' + (cls || '');
    options.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn sticker'; b.dataset.value = o.value; b.innerHTML = o.label;
      b.addEventListener('click', function () { set(o.value); refresh(); });
      g.appendChild(b);
    });
    function refresh() { $$('button', g).forEach(function (b) { b.classList.toggle('active', String(get()) === b.dataset.value); b.setAttribute('aria-pressed', String(get()) === b.dataset.value); }); }
    refresh();
    container.appendChild(g);
    return { el: g, refresh: refresh };
  };

  /* 主音貼紙（模組 2～4）：點了展開 12 個主音 */
  ui.keyChip = function (container) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn sticker key-chip';
    function refresh() { b.innerHTML = '<small>主音</small> ' + keyLabel() + ' <span class="caret"></span>'; }
    refresh(); on('key', refresh);
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      ui.popover(b, T.KEYS.map(function (k) {
        return { label: T.keyChooserLabel(k.id), value: k.id, active: k.id === S.key };
      }), setKey, 'keys');
    });
    container.appendChild(b);
    return b;
  };
  /* 模式選擇貼紙 */
  ui.modeChip = function (container, prefix, get, set) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn sticker mode-chip';
    function refresh() { b.innerHTML = '<small>' + prefix + '</small> ' + T.MODE_BY_ID[get()].name + ' <span class="caret"></span>'; }
    refresh();
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      ui.popover(b, T.MODES.map(function (m) { return { label: m.name, value: m.id, active: m.id === get() }; }),
        function (v) { set(v); refresh(); }, 'modes');
    });
    container.appendChild(b);
    return { el: b, refresh: refresh };
  };
  var openPop = null;
  ui.popover = function (anchor, items, choose, cls) {
    ui.closePopover();
    var p = document.createElement('div');
    p.className = 'popover paper card ' + (cls || '');
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn sticker' + (it.active ? ' active' : ''); b.innerHTML = it.label;
      b.addEventListener('click', function (e) { e.stopPropagation(); choose(it.value); ui.closePopover(); });
      p.appendChild(b);
    });
    document.body.appendChild(p);
    var r = anchor.getBoundingClientRect();
    var pw = p.offsetWidth, ph = p.offsetHeight;
    p.style.left = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left + r.width / 2 - pw / 2)) + 'px';
    p.style.top = Math.max(8, r.top - ph - 10) + 'px';
    openPop = p;
  };
  ui.closePopover = function () { if (openPop) { openPop.remove(); openPop = null; } };
  document.addEventListener('click', function (e) { if (openPop && !openPop.contains(e.target)) ui.closePopover(); });

  /* 持續音開關（每個分頁都有，控制同一個持續音） */
  ui.droneButton = function (container, big) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn sticker drone-btn' + (big ? ' big' : '');
    function refresh() {
      var isOn = JM.audio.ready && JM.audio.drone.on;
      b.classList.toggle('active', isOn);
      b.setAttribute('aria-pressed', isOn);
      b.innerHTML = big
        ? (isOn ? '<span class="ico stop"></span>停止持續音' : '<span class="ico play"></span>開始持續音')
        : (isOn ? '持續音：開' : '持續音：關');
    }
    refresh(); on('drone', refresh);
    b.addEventListener('click', function () { droneToggle(); });
    container.appendChild(b);
    return b;
  };

  /* 確認便利貼（例如「重設進度」）：回傳 Promise，按確定為 true */
  ui.confirm = function (title, body, okLabel) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'overlay soft confirm';
      ov.innerHTML = '<div class="paper sticky pink tip-note confirm-note" role="alertdialog" aria-modal="true">' +
        '<div class="glue-fake"></div><div class="content"><p class="tip-big">' + esc(title) + '</p>' +
        '<p class="small-note confirm-body">' + esc(body) + '</p><div class="confirm-btns">' +
        '<button type="button" class="btn sticker" data-ok="0">取消</button>' +
        '<button type="button" class="btn sticker danger" data-ok="1">' + esc(okLabel) + '</button></div></div></div>';
      ov.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ok]');
        if (!b && e.target !== ov) return;
        ov.remove();
        resolve(!!b && b.dataset.ok === '1');
      });
      document.body.appendChild(ov);
    });
  };

  /* 拼法說明與切換鈕（同音異名） */
  ui.spellingNote = function (info) {
    var sp = info.spelling, k = T.KEY_BY_ID[info.keyId], html = '';
    var orig = T.noteName(sp.original), alt = sp.alternative ? T.noteName(sp.alternative) : '';
    if (sp.auto) {
      html = '<p class="small-note">同音異名：原拼法為 ' + esc(info.originalTitle) + '（會出現 ' + T.SYM.dflat + '）</p>' +
        '<button type="button" class="btn sticker mini" data-spell="force">改回 ' + orig + ' 拼法</button>';
    } else if (sp.canSwitch) {
      html = '<p class="small-note">目前是原拼法（含 ' + T.SYM.dflat + '）</p>' +
        '<button type="button" class="btn sticker mini" data-spell="unforce">改用 ' + alt + ' 拼法</button>';
    } else if (k.choosable) {
      var other = S.prefs.gbBase === 'flat' ? T.noteName(k.primary) : T.noteName(k.alt);
      html = '<button type="button" class="btn sticker mini" data-spell="base">改用 ' + other + ' 拼法</button>';
    }
    return html;
  };
  ui.bindSpelling = function (root) {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-spell]');
      if (!b) return;
      var act = b.dataset.spell;
      setPrefs(function (p) {
        if (act === 'force') p.forceOriginal[S.key] = true;
        if (act === 'unforce') p.forceOriginal[S.key] = false;
        if (act === 'base') { p.gbBase = p.gbBase === 'flat' ? 'sharp' : 'flat'; p.forceOriginal[S.key] = false; }
      });
    });
  };

  /* 音名＋級數的格子 */
  ui.noteGrid = function (info, opts) {
    opts = opts || {};
    var cells = info.notes.map(function (n, i) {
      var cls = [];
      if (info.charIdx.indexOf(i) >= 0) cls.push('char');
      if (opts.red && opts.red.indexOf(i) >= 0) cls.push('red');
      return '<div class="ng-cell ' + cls.join(' ') + '"><span class="ng-note">' + n.name + '</span><span class="ng-deg">' + info.degrees[i] + '</span></div>';
    }).join('');
    return '<div class="note-grid' + (opts.compact ? ' compact' : '') + '">' + cells + '</div>';
  };

  /* ---------- 分頁 ---------- */
  function registerModule(m) { modules.push(m); }

  function buildTabs() {
    var tabs = $('#tabs');
    modules.forEach(function (m, i) {
      if (m.version > 3) return;     // 還沒做好的模組先不顯示
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tab tab-' + m.color; b.textContent = m.label; b.dataset.tab = m.id;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { show(m.id); });
      tabs.appendChild(b);
      var page = document.createElement('section');
      page.className = 'page'; page.id = 'page-' + m.id; page.dataset.tab = m.id;
      page.innerHTML = '<div class="desk"></div><div class="controls"><div class="row row1"></div><div class="row row2"></div></div>';
      $('#pages').appendChild(page);
      m.page = page;
      m.desk = $('.desk', page);
      m.build(page, m.desk, $('.row1', page), $('.row2', page));
      // 便利貼的傾斜角度
      $$('.item', m.desk).forEach(function (it) {
        if (!it.classList.contains('no-tilt')) JM.drag.tilt(m.id, it.dataset.item, $('.paper', it));
      });
      m.layout = JM.drag.setup(m.desk, m.id, m.defaults);
    });
  }
  var current = null;
  function show(id) {
    ui.closePopover();
    current = id;
    $$('.tab').forEach(function (t) { var a = t.dataset.tab === id; t.classList.toggle('active', a); t.setAttribute('aria-selected', a); });
    modules.forEach(function (m) {
      if (!m.page) return;
      var a = m.id === id;
      m.page.classList.toggle('active', a);
      if (a) { m.layout.clamp(); JM.motion.enter(m.page, m.id); if (m.onEnter) m.onEnter(); }
    });
  }

  /* ---------- 開始畫面 ---------- */
  function startScreen() {
    var ov = $('#start'), bar = $('#start-bar'), txt = $('#start-txt'), btn = $('#start-btn'), retry = $('#start-retry');
    function load() {
      retry.classList.add('hidden');
      txt.classList.remove('pen-red');
      txt.textContent = '鋼琴音色載入中…';
      JM.audio.init(function (d, n) {
        bar.style.transform = 'scaleX(' + (d / n) + ')';
        txt.textContent = '鋼琴音色載入中 ' + d + '／' + n;
      }).then(function () {
        txt.textContent = '鋼琴音色準備好了';
        btn.disabled = false;
      }, function () {
        // 失敗後不再更新進度（audio.js 已停止回報），顯示重新載入按鈕；重試只會補下載缺的檔案
        txt.classList.add('pen-red');
        txt.textContent = '音色載入失敗：請檢查網路後按「重新載入」';
        retry.classList.remove('hidden');
      });
    }
    retry.addEventListener('click', load);
    load();
    btn.addEventListener('click', function () {
      btn.disabled = true;
      JM.audio.start().then(function () {
        ov.classList.add('hidden');
        JM.audio.onActivity(JM.wakelock.set);
        fire('drone');
        homeTip();
      });
    });
  }

  /* 第一次啟動：提醒從主畫面開啟 */
  function isStandalone() {
    return window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }
  function homeTip() {
    store.requestPersist();
    if (isStandalone() || store.data.ui.homeTipDismissed) return;
    var t = $('#home-tip');
    t.classList.remove('hidden');
    $('button', t).addEventListener('click', function () {
      t.classList.add('hidden');
      store.data.ui.homeTipDismissed = true; store.save();
    });
  }

  /* ---------- Service Worker 與更新提示 ---------- */
  function setupSW() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:' || /[?&](test|nosw)=1/.test(location.search)) return;   // ?nosw=1：開發時不使用離線快取
    var refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (refreshing) return; refreshing = true; location.reload();
    });
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      function waiting(w) {
        var u = $('#update');
        u.classList.remove('hidden');
        u.onclick = function () { w.postMessage('SKIP_WAITING'); u.querySelector('.content').textContent = '更新中…'; };
      }
      if (reg.waiting && navigator.serviceWorker.controller) waiting(reg.waiting);
      reg.addEventListener('updatefound', function () {
        var nw = reg.installing;
        nw.addEventListener('statechange', function () {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) waiting(nw);
        });
      });
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') reg.update().catch(function () {});
      });
    }).catch(function () {});
  }

  /* 給 tests.html 的缺字掃描用：程式執行時才會出現的字串 */
  function uiStrings() {
    var out = [ui.padStatus, '音色載入中 0／0', '音色載入失敗，請檢查網路後再試一次', '鋼琴音色載入中 0／0',
      '音色載入失敗：請檢查網路後按「重新載入」', '鋼琴音色準備好了'];
    modules.forEach(function (m) { if (m.strings) out = out.concat(m.strings()); });
    return out;
  }

  /* ---------- 啟動 ---------- */
  function boot() {
    if (/[?&]failboot=1/.test(location.search)) throw new Error('測試用：模擬啟動失敗');
    buildTabs();
    show(modules[0].id);
    startScreen();
    setupSW();
    $('#reset-layout').addEventListener('click', function () {
      var m = modules.filter(function (x) { return x.id === current; })[0];
      if (m) m.layout.reset();
    });
  }

  window.JM.registerModule = registerModule;
  window.JM.app = {
    get settings() { return S; }, setKey: setKey, setMode: setMode, setPrefs: setPrefs, on: on, fire: fire, keyLabel: keyLabel,
    droneToggle: droneToggle, droneSetTimbre: droneSetTimbre, droneRefreshNotes: droneRefreshNotes, droneNotes: droneNotes,
    droneHold: droneHold, droneUnhold: droneUnhold, get droneHeld() { return held(); },
    get current() { return current; }, show: show, esc: esc, $: $, $$: $$
  };
  window.JM.ui = ui;
  window.JM.uiStrings = uiStrings;
  window.JM.boot = boot;
})();
