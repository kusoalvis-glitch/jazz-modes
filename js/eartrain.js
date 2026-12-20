/* ============================================================
   eartrain.js — 第 3 版：聽力測驗的規則（不碰畫面也不碰聲音，tests.html 直接測試）

   - 出題：主音從「已解鎖的主音」平均隨機挑；正解從 6 個調式平均隨機挑（不依答錯率調整比重）
   - 難度：1 = 二選一、循環中相鄰；2 = 二選一、任意；3 = 四選一；4 = 六選一
   - 題目：音階（上行＋下行）或短句（6～10 個音，以主音開始或結束）
   - 短句一定包含「正解與每個錯誤選項之間不同的音」（checkQuestion 會驗證）
   - 一題只能作答一次；作答紀錄只保留最近 500 題
   旋律用「音階第幾級」記錄（0 = 主音，7 = 高八度主音，-1 = 低一個音……），
   所以同一個短句可以用任何調式彈出來（對照播放就是這樣做的）。
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory;
  var MODE_IDS = T.CYCLE.slice();
  var LOG_MAX = 500;
  var LEVELS = [
    { n: 1, choices: 2, text: '二選一（循環中相鄰的兩個調式）' },
    { n: 2, choices: 2, text: '二選一（任意兩個調式）' },
    { n: 3, choices: 4, text: '四選一' },
    { n: 4, choices: 6, text: '六選一' }
  ];
  var PHRASE_MIN = 6, PHRASE_MAX = 10;
  var WALK_LOW = -3, WALK_HIGH = 9;     // 短句的音域：主音下方 3 級到高八度上方 2 級

  function mod7(x) { return ((x % 7) + 7) % 7; }
  function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }
  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* 兩個調式在哪幾級不同（0 起算，例如 Dorian 與 Aeolian → [5]，也就是第 6 音） */
  function diffDegrees(a, b) {
    var sa = T.MODE_BY_ID[a].steps, sb = T.MODE_BY_ID[b].steps, out = [];
    for (var i = 0; i < 7; i++) if (sa[i] !== sb[i]) out.push(i);
    return out;
  }
  /* 正解與所有錯誤選項的差異音（聯集） */
  function requiredDegrees(answer, options) {
    var need = {};
    options.forEach(function (o) { if (o !== answer) diffDegrees(answer, o).forEach(function (i) { need[i] = 1; }); });
    return Object.keys(need).map(Number).sort();
  }

  /* 選項（依循環順序排列，正解不會固定在同一個位置） */
  function makeOptions(answer, level, rng) {
    var others = MODE_IDS.filter(function (m) { return m !== answer; }), chosen;
    if (level === 1) chosen = [pick([T.cycleNeighbor(answer, 1), T.cycleNeighbor(answer, -1)], rng)];
    else if (level === 2) chosen = [pick(others, rng)];
    else if (level === 3) chosen = shuffle(others, rng).slice(0, 3);
    else chosen = others;
    var set = chosen.concat([answer]);
    return MODE_IDS.filter(function (m) { return set.indexOf(m) >= 0; });
  }

  /* ---------- 旋律 ---------- */
  function scaleMelody() {
    var degs = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0], t = 0;
    return degs.map(function (d, i) {
      var len = i === degs.length - 1 ? 4 : 2;          // 單位：八分音符
      var n = { deg: d, start: t, len: len }; t += len; return n;
    });
  }
  /* 隨機走動：多半走一級或兩級，偶爾跳三、四級 */
  function walk(len, rng) {
    var degs = [0], cur = 0;
    while (degs.length < len) {
      var r = rng(), size = r < 0.5 ? 1 : r < 0.82 ? 2 : r < 0.94 ? 3 : 4;
      var dir = rng() < 0.5 ? -1 : 1;
      var next = cur + dir * size;
      if (next < WALK_LOW || next > WALK_HIGH) next = cur - dir * size;
      if (next === cur || next < WALK_LOW || next > WALK_HIGH) continue;
      degs.push(next); cur = next;
    }
    return degs;
  }
  function covers(degs, need) {
    var have = {}; degs.forEach(function (d) { have[mod7(d)] = 1; });
    return need.every(function (i) { return have[i]; });
  }
  /* 一定能用的備用短句：從主音一級一級往下走（6 個音就會經過第 7、6、5、4、3 音） */
  function fallback(len) {
    var degs = [];
    for (var i = 0; i < len; i++) degs.push(-i);
    return degs;
  }
  function rhythm(len, rng) {
    var out = [], t = 0;
    for (var i = 0; i < len; i++) {
      var l = i === len - 1 ? 4 : (rng() < 0.6 ? 2 : 1);
      out.push({ start: t, len: l }); t += l;
    }
    return out;
  }
  function phraseMelody(answer, options, rng) {
    var need = requiredDegrees(answer, options);
    var len = PHRASE_MIN + Math.floor(rng() * (PHRASE_MAX - PHRASE_MIN + 1));
    var degs = null;
    for (var tries = 0; tries < 300 && !degs; tries++) {
      var w = walk(len, rng);
      if (covers(w, need)) degs = w;
    }
    if (!degs) degs = fallback(len);
    if (rng() < 0.5) degs = degs.slice().reverse();   // 一半以主音開始，一半以主音結束
    var rh = rhythm(len, rng);
    return degs.map(function (d, i) { return { deg: d, start: rh[i].start, len: rh[i].len }; });
  }

  /* ---------- 出題 ---------- */
  /* opts：{ level: 1～4, format: 'scale' | 'phrase', bpm, prev }。rng 可換成固定亂數（測試用）
     prev＝上一題：下一題的「主音＋正解」不會和上一題完全相同（只有一種組合時除外）。
     做法是在「主音 × 調式」全部組合裡，扣掉上一題那一組後平均抽一個。 */
  var qid = 0;
  function makeQuestion(d, opts, rng) {
    rng = rng || Math.random;
    var keys = d.progress.unlocked, prev = opts.prev;
    var key = pick(keys, rng);
    var answer = pick(MODE_IDS, rng);
    if (prev && keys.length * MODE_IDS.length > 1) {
      while (key === prev.key && answer === prev.answer) { key = pick(keys, rng); answer = pick(MODE_IDS, rng); }
    }
    var level = opts.level, options = makeOptions(answer, level, rng);
    var tonicPc = T.pcOf(T.KEY_BY_ID[key].primary);
    var droneOct = opts.droneOctave || 2;
    return {
      id: ++qid, key: key, answer: answer, options: options, level: level, format: opts.format,
      bpm: Math.max(50, Math.min(120, opts.bpm || 80)),
      tonicMidi: T.midiOf(tonicPc, 4),
      drone: [T.midiOf(tonicPc, droneOct), T.midiOf(tonicPc, droneOct) + 7],
      melody: opts.format === 'phrase' ? phraseMelody(answer, options, rng) : scaleMelody(),
      choice: null
    };
  }

  /* 用某個調式把旋律彈出來：[{ start, len, midi, deg }]（start、len 的單位是八分音符） */
  function render(q, modeId) {
    var steps = T.MODE_BY_ID[modeId].steps;
    return q.melody.map(function (n) {
      return { start: n.start, len: n.len, deg: n.deg, midi: q.tonicMidi + 12 * Math.floor(n.deg / 7) + steps[mod7(n.deg)] };
    });
  }
  function melodyLength(q) { var last = q.melody[q.melody.length - 1]; return last.start + last.len; }

  /* 鍵盤圖的顯示範圍：用「旋律在所有選項調式下彈出來的所有音」決定，
     從 C 或 F 開始、固定 17 個白鍵。同一題（含重播、對照播放）不變，換題才更新。
     範圍只跟選項有關、跟正解無關，所以不會洩漏答案。 */
  var KB_WHITES = 17;
  function allMidis(q) {
    var out = [];
    q.options.forEach(function (o) { render(q, o).forEach(function (n) { if (out.indexOf(n.midi) < 0) out.push(n.midi); }); });
    return out.sort(function (a, b) { return a - b; });
  }
  function displayRange(q) { return JM.keyboard.rangeFor(allMidis(q), { whites: KB_WHITES, starts: [0, 5] }); }

  /* ---------- 驗證：這一題能不能作答 ---------- */
  function checkQuestion(q) {
    var errors = [], degs = q.melody.map(function (n) { return n.deg; });
    if (q.options.indexOf(q.answer) < 0) errors.push('選項裡沒有正解');
    var lv = LEVELS[q.level - 1];
    if (!lv) errors.push('難度不對：' + q.level);
    else if (q.options.length !== lv.choices) errors.push('第 ' + q.level + ' 級應有 ' + lv.choices + ' 個選項，實際 ' + q.options.length);
    if (q.level === 1 && q.options.length === 2) {
      var other = q.options[0] === q.answer ? q.options[1] : q.options[0];
      if (T.cycleNeighbor(q.answer, 1) !== other && T.cycleNeighbor(q.answer, -1) !== other) errors.push('第 1 級的兩個調式在循環中不相鄰');
    }
    if (new Set(q.options).size !== q.options.length) errors.push('選項重複');
    if (q.format === 'phrase') {
      if (degs.length < PHRASE_MIN || degs.length > PHRASE_MAX) errors.push('短句長度 ' + degs.length + '（應為 6～10 個音）');
      if (mod7(degs[0]) !== 0 && mod7(degs[degs.length - 1]) !== 0) errors.push('短句沒有以主音開始或結束');
    }
    var have = {}; degs.forEach(function (x) { have[mod7(x)] = 1; });
    var answerSet = {}; render(q, q.answer).forEach(function (n) { answerSet[n.midi % 12] = 1; });
    q.options.forEach(function (o) {
      if (o === q.answer) return;
      var miss = diffDegrees(q.answer, o).filter(function (i) { return !have[i]; });
      if (miss.length) errors.push('跟 ' + T.MODE_BY_ID[o].name + ' 分不出來：缺少第 ' + miss.map(function (i) { return i + 1; }).join('、') + ' 音');
      // 再確認一次：短句裡至少有一個音不在錯誤選項的音階裡
      var oSet = {}; T.MODE_BY_ID[o].steps.forEach(function (s) { oSet[(q.tonicMidi + s) % 12] = 1; });
      if (Object.keys(answerSet).every(function (pc) { return oSet[pc]; })) errors.push('短句的每個音都在 ' + T.MODE_BY_ID[o].name + ' 裡');
    });
    return { ok: errors.length === 0, errors: errors, required: requiredDegrees(q.answer, q.options) };
  }

  /* ---------- 作答與統計 ---------- */
  /* 送出答案：同一題只算一次（第二次呼叫回傳 null，不會再記錄） */
  function answer(d, q, choice, now) {
    if (q.choice || q.options.indexOf(choice) < 0) return null;
    q.choice = choice;
    var e = { t: now === undefined ? Date.now() : now, key: q.key, mode: q.answer, choice: choice, level: q.level, format: q.format };
    d.ear.log.push(e);
    if (d.ear.log.length > LOG_MAX) d.ear.log.splice(0, d.ear.log.length - LOG_MAX);
    return e;
  }
  function resetStats(d) { d.ear.log = []; }

  /* 混淆矩陣：m[正解][我的答案] = 次數；另外算出每個調式的答對率 */
  function matrix(log) {
    var m = {}, total = {}, correct = {};
    MODE_IDS.forEach(function (a) { m[a] = {}; total[a] = 0; correct[a] = 0; MODE_IDS.forEach(function (b) { m[a][b] = 0; }); });
    log.forEach(function (e) {
      if (!m[e.mode] || m[e.mode][e.choice] === undefined) return;
      m[e.mode][e.choice]++; total[e.mode]++;
      if (e.mode === e.choice) correct[e.mode]++;
    });
    var rate = {};
    MODE_IDS.forEach(function (a) { rate[a] = total[a] ? correct[a] / total[a] : null; });
    return { m: m, total: total, correct: correct, rate: rate };
  }
  /* 最常混淆的組合：把「X 答成 Y」和「Y 答成 X」合在一起算，取前 n 組（同分時依循環順序） */
  function topConfusions(log, n) {
    var mx = matrix(log).m, pairs = [];
    for (var i = 0; i < MODE_IDS.length; i++) for (var j = i + 1; j < MODE_IDS.length; j++) {
      var a = MODE_IDS[i], b = MODE_IDS[j], ab = mx[a][b], ba = mx[b][a];
      if (ab + ba > 0) pairs.push({ a: a, b: b, ab: ab, ba: ba, total: ab + ba, order: i * 10 + j });
    }
    pairs.sort(function (p, q) { return q.total - p.total || p.order - q.order; });
    return pairs.slice(0, n || 3);
  }

  window.JM.ear = {
    MODE_IDS: MODE_IDS, LOG_MAX: LOG_MAX, LEVELS: LEVELS, PHRASE_MIN: PHRASE_MIN, PHRASE_MAX: PHRASE_MAX,
    diffDegrees: diffDegrees, requiredDegrees: requiredDegrees, makeOptions: makeOptions,
    makeQuestion: makeQuestion, render: render, melodyLength: melodyLength, checkQuestion: checkQuestion,
    answer: answer, resetStats: resetStats, matrix: matrix, topConfusions: topConfusions,
    fallbackPhrase: fallback, allMidis: allMidis, displayRange: displayRange, KB_WHITES: KB_WHITES
  };
})();
