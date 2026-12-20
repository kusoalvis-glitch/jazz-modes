/* ============================================================
   keyboard.js — 手繪感鍵盤（預設兩個八度 C4–B5，可以用 { low, high } 指定音域）
   手繪線條在建立時算一次，之後只是普通 SVG，不使用濾鏡，iPad 上不吃效能。
   筆的語言：
     藍色原子筆圈 = 組成音      黃色螢光筆 = 特徵音
     紅筆圈＋閃爍 = 對比中不同的音   粉紅螢光筆刷過 = 正在播放
     墨點 = 實際彈到的音        綠筆框 = 左手根音
     邊緣的紅色箭頭 = 有音超出鍵盤範圍（在左邊＝更低、右邊＝更高）
   ============================================================ */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var LOW = 60, HIGH = 83;                 // C4..B5
  var WW = 44, WH = 172, BW = 28, BH = 106;
  var WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
  var BLACK_OFFSET = { 1: -4, 3: 4, 6: -5, 8: 0, 10: 5 }; // 黑鍵中心相對於兩個白鍵交界的位移

  function rng(seed) {
    return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function f(n) { return Math.round(n * 10) / 10; }

  /* 有點抖動的矩形邊框 */
  function roughRect(x, y, w, h, r, amp) {
    var pts = [], steps = 4;
    function edge(x1, y1, x2, y2) {
      for (var i = 0; i < steps; i++) {
        var t = i / steps;
        pts.push([x1 + (x2 - x1) * t + (r() - 0.5) * amp, y1 + (y2 - y1) * t + (r() - 0.5) * amp]);
      }
    }
    edge(x, y, x + w, y); edge(x + w, y, x + w, y + h); edge(x + w, y + h, x, y + h); edge(x, y + h, x, y);
    return 'M' + pts.map(function (p) { return f(p[0]) + ' ' + f(p[1]); }).join(' L') + ' Z';
  }
  /* 手畫的圈：起點和終點稍微錯開，像真的用筆圈 */
  function roughEllipse(cx, cy, rx, ry, r, turns) {
    var n = 28, pts = [], start = r() * Math.PI * 2, total = Math.PI * 2 * (turns || 1.12);
    for (var i = 0; i <= n; i++) {
      var a = start + total * i / n;
      var k = 1 + (r() - 0.5) * 0.08 + (i / n) * 0.06;
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    var d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    for (var j = 1; j < pts.length - 1; j++) {
      var mx = (pts[j][0] + pts[j + 1][0]) / 2, my = (pts[j][1] + pts[j + 1][1]) / 2;
      d += ' Q' + f(pts[j][0]) + ' ' + f(pts[j][1]) + ' ' + f(mx) + ' ' + f(my);
    }
    return d;
  }
  /* 螢光筆塗抹的形狀 */
  function marker(cx, cy, w, h, r) {
    var x = cx - w / 2, y = cy - h / 2;
    return 'M' + f(x + r() * 3) + ' ' + f(y + 2) +
      ' Q' + f(cx) + ' ' + f(y - 2 + r() * 3) + ' ' + f(x + w) + ' ' + f(y + r() * 3) +
      ' L' + f(x + w - r() * 3) + ' ' + f(y + h) +
      ' Q' + f(cx) + ' ' + f(y + h + 2 - r() * 3) + ' ' + f(x) + ' ' + f(y + h - r() * 2) + ' Z';
  }

  function isWhite(m) { return WHITE_PCS.indexOf(((m % 12) + 12) % 12) >= 0; }
  /* 從 start 開始數 n 個白鍵，回傳最後一個白鍵的 MIDI 音 */
  function whiteEnd(start, n) {
    var m = start, c = isWhite(m) ? 1 : 0;
    while (c < n) { m++; if (isWhite(m)) c++; }
    return m;
  }
  /* 依照一組 MIDI 音決定鍵盤的顯示範圍：
     從 C 或 F（starts，音高類別）開始、固定 whites 個白鍵，挑能把所有音都包進去、而且最靠近這些音的範圍。
     真的包不下時（音域太寬），從最低音附近開始，超出的音由鍵盤邊緣的箭頭提示。 */
  function rangeFor(midis, opts) {
    opts = opts || {};
    var whites = opts.whites || 17, starts = opts.starts || [0, 5];
    if (!midis || !midis.length) return { low: LOW, high: whiteEnd(LOW, whites) };
    var lo = Math.min.apply(null, midis), hi = Math.max.apply(null, midis);
    var cands = [];
    for (var s = lo; s >= lo - 24; s--) if (starts.indexOf(((s % 12) + 12) % 12) >= 0) cands.push(s);
    for (var i = 0; i < cands.length; i++) {
      var end = whiteEnd(cands[i], whites);
      if (end >= hi) return { low: cands[i], high: end };
    }
    return { low: cands[0], high: whiteEnd(cands[0], whites) };
  }

  /* opts：{ low, high }（都要是白鍵），不給就是 C4～B5 */
  function create(container, seed, opts) {
    opts = opts || {};
    var low = opts.low || LOW, high = opts.high || HIGH;
    var keys, svg, arrows, lastState = null;

    function build() {
      var r = rng(seed || 7);
      keys = {};      // midi -> {x, w, black, labelY, mark…}
      var whiteIndex = 0, m, pc;
      for (m = low; m <= high; m++) {
        if (isWhite(m)) { keys[m] = { x: whiteIndex * WW, w: WW, black: false }; whiteIndex++; }
      }
      for (m = low; m <= high; m++) {
        pc = m % 12;
        if (pc in BLACK_OFFSET && keys[m - 1]) {
          var left = keys[m - 1];
          keys[m] = { x: left.x + WW + BLACK_OFFSET[pc] - BW / 2, w: BW, black: true };
        }
      }
      var W = whiteIndex * WW, H = WH;
      var nsvg = el('svg', { viewBox: '-4 -4 ' + (W + 8) + ' ' + (H + 8), class: 'kb', role: 'img', 'aria-label': '鍵盤圖',
        'data-low': low, 'data-high': high });

      var gWhite = el('g', {}, nsvg), gWhiteMarks = el('g', {}, nsvg), gBlack = el('g', {}, nsvg), gBlackMarks = el('g', {}, nsvg);
      Object.keys(keys).forEach(function (k) {
        var key = keys[k];
        var parent = key.black ? gBlack : gWhite;
        var h = key.black ? BH : WH;
        el('path', { d: roughRect(key.x, 0, key.w, h, r, key.black ? 1.2 : 1.6), class: key.black ? 'kb-black' : 'kb-white' }, parent);
        key.labelY = key.black ? BH - 24 : WH - 30;
        key.cx = key.x + key.w / 2;
        var mg = el('g', { class: 'kb-mark' + (key.black ? ' black' : ''), 'data-midi': k }, key.black ? gBlackMarks : gWhiteMarks);
        key.sweep = el('path', { d: marker(key.cx, key.black ? BH / 2 : WH / 2 + 10, key.w - 6, key.black ? BH - 14 : WH - 40, r), class: 'kb-sweep' }, mg);
        key.hi = el('path', { d: marker(key.cx, key.labelY, key.w - 4, 30, r), class: 'kb-hi' }, mg);
        key.circle = el('path', { d: roughEllipse(key.cx, key.labelY, key.w / 2 - 2, 17, r), class: 'kb-circle' }, mg);
        key.circle2 = el('path', { d: roughEllipse(key.cx, key.labelY, key.w / 2 + 1, 20, r, 1.05), class: 'kb-circle2' }, mg);
        key.red = el('path', { d: roughEllipse(key.cx, key.labelY, key.w / 2 + 3, 23, r, 1.2), class: 'kb-red' }, mg);
        // 實際彈到的音：鍵上方的一顆墨點；左手根音：綠筆框住整個鍵
        // 白鍵的墨點放在黑鍵下緣和音名圈之間，才不會被黑鍵擋住
        el('path', { d: roughEllipse(key.cx, key.black ? 24 : BH + 10, 8, 8, r, 1.02), class: 'kb-dot' }, mg);
        el('path', { d: roughRect(key.x + 3, 4, key.w - 6, (key.black ? BH : WH) - 8, r, 2), class: 'kb-lh' }, mg);
        key.text = el('text', { x: key.cx, y: key.labelY + 7, class: 'kb-label' + (key.black ? ' on-black' : '') }, mg);
        key.mark = mg;
      });
      // 超出顯示範圍的音：在左右邊緣畫紅筆箭頭，音不會靜悄悄消失
      arrows = {
        left: el('g', { class: 'kb-arrow left' }, nsvg),
        right: el('g', { class: 'kb-arrow right' }, nsvg)
      };
      el('path', { d: 'M46 8 L2 48 L46 88 L36 48 Z', class: 'kb-arrow-shape' }, arrows.left);
      el('path', { d: 'M' + f(W - 46) + ' 8 L' + f(W - 2) + ' 48 L' + f(W - 46) + ' 88 L' + f(W - 36) + ' 48 Z', class: 'kb-arrow-shape' }, arrows.right);
      if (svg && svg.parentNode) svg.parentNode.replaceChild(nsvg, svg); else container.appendChild(nsvg);
      svg = nsvg;
      api.svg = svg;
    }

    function side(midi) { return midi < low ? 'left' : midi > high ? 'right' : null; }

    function render(state) {
      // state: { names: {pc: '名稱'}, scale: [pc], char: [pc], tonic: pc, red: [pc],
      //          notes: [midi]（實際彈到的音，畫墨點）, lh: [midi]（左手根音，綠筆框） }
      lastState = state;
      var notes = state.notes || [], lh = state.lh || [];
      Object.keys(keys).forEach(function (k) {
        var key = keys[k], pc = k % 12, mi = +k;
        var inScale = state.scale.indexOf(pc) >= 0;
        key.mark.classList.toggle('on', inScale);
        key.mark.classList.toggle('char', inScale && (state.char || []).indexOf(pc) >= 0);
        key.mark.classList.toggle('tonic', pc === state.tonic);
        key.mark.classList.toggle('diff', (state.red || []).indexOf(pc) >= 0);
        key.mark.classList.toggle('note', notes.indexOf(mi) >= 0);
        key.mark.classList.toggle('lh', lh.indexOf(mi) >= 0);
        key.text.textContent = inScale ? (state.names[pc] || '') : '';
      });
      var out = { left: false, right: false };
      notes.concat(lh).forEach(function (m) { var s = side(m); if (s) out[s] = true; });
      arrows.left.classList.toggle('on', out.left);
      arrows.right.classList.toggle('on', out.right);
    }
    /* 螢光筆從左到右刷過（只用 transform 與 opacity）；超出範圍的音改成邊緣箭頭閃一下 */
    function sweep(midi, holdMs) {
      var key = keys[midi], dur = Math.max(260, holdMs || 400);
      var s = side(midi);
      if (s) {
        var a = arrows[s];
        a.classList.add('flash');
        if (a.animate) a.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0.25 }], { duration: dur, easing: 'ease-out' });
        clearTimeout(a._t); a._t = setTimeout(function () { a.classList.remove('flash'); }, dur);
        return;
      }
      if (!key || !key.sweep.animate) return;
      key.sweep.animate([
        { transform: 'scaleX(0)', opacity: 1 },
        { transform: 'scaleX(1)', opacity: 1, offset: 0.25 },
        { transform: 'scaleX(1)', opacity: 1, offset: 0.7 },
        { transform: 'scaleX(1)', opacity: 0 }
      ], { duration: dur, easing: 'ease-out' });
    }
    function sweepMany(midis, holdMs) { midis.forEach(function (m) { sweep(m, holdMs); }); }
    function inRange(midi) { return !!keys[midi]; }
    /* 換顯示範圍：範圍一樣就不動；不一樣就重畫鍵盤並套回上一次的標示 */
    function setRange(lo, hi) {
      if (lo === low && hi === high) return false;
      low = lo; high = hi; build();
      if (lastState) render(lastState);
      return true;
    }
    var api = {
      render: render, sweep: sweep, sweepMany: sweepMany, inRange: inRange, setRange: setRange,
      get low() { return low; }, get high() { return high; },
      get LOW() { return low; }, get HIGH() { return high; },
      /* 白鍵畫出來的寬度（像素） */
      whiteWidth: function () { var n = 0; for (var k in keys) if (!keys[k].black) n++; return svg.getBoundingClientRect().width * (WW / (n * WW + 8)); }
    };
    build();
    return api;
  }

  /* 依照調式資料組成 render 需要的狀態 */
  function stateFromInfo(info, extra) {
    var names = {};
    info.notes.forEach(function (n) { names[n.pc] = n.name; });
    var s = {
      names: names,
      scale: info.notes.map(function (n) { return n.pc; }),
      char: info.charIdx.map(function (i) { return info.notes[i].pc; }),
      tonic: info.tonicPc,
      red: []
    };
    if (extra) for (var k in extra) s[k] = extra[k];
    return s;
  }

  window.JM = window.JM || {};
  window.JM.keyboard = { create: create, stateFromInfo: stateFromInfo, rangeFor: rangeFor, whiteEnd: whiteEnd, isWhite: isWhite, LOW: LOW, HIGH: HIGH };
})();
