/* ============================================================
   iivi.js — 第 3 版：大調 ii–V–I 的樂理（不碰畫面也不碰聲音，tests.html 直接測試）

   - 只做大調 iim7–V7–Imaj7（不做小調 ii–V–i）
   - 「主音」＝ I 和弦的根音。三個和弦都從這個大調音階的音拼出來，
     所以拼法一定符合調號（例如 G♭ 調：A♭m7–D♭7–G♭maj7）
   - 對應的調式各自用自己的根音命名：Dm7 → D Dorian、G7 → G Mixolydian、Cmaj7 → C Ionian
   - 右手：三音＋七音，再加五音或九音（三個音），自動挑出聲部移動最小的排法；
     左手：根音
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory;
  var DEFS = [
    { roman: 'ii', deg: 1, mode: 'dorian', quality: 'm7', intervals: [0, 3, 7, 10] },
    { roman: 'V', deg: 4, mode: 'mixolydian', quality: '7', intervals: [0, 4, 7, 10] },
    { roman: 'I', deg: 0, mode: 'ionian', quality: 'maj7', intervals: [0, 4, 7, 11] }
  ];
  var FORMS = { '112': [1, 1, 2], '224': [2, 2, 4] };     // 每個和弦幾小節
  var RH_LOW = 52, RH_HIGH = 74;     // 右手音域 E3～D5
  var LH_LOW = 38;                   // 左手根音 D2～C♯3
  var KB_LOW = 36, KB_HIGH = 76;     // 鍵盤圖顯示 C2～E5（左右手都看得到）

  /* 三個和弦（含拼好的調式音階） */
  function chords(keyId, prefs) {
    var tonic = T.keySpellings(keyId, prefs).main;
    var major = T.spellScale(tonic, T.MODE_BY_ID.ionian);
    return DEFS.map(function (def) {
      var r = major[def.deg], mode = T.MODE_BY_ID[def.mode];
      var notes = T.spellScale({ letter: r.letter, acc: r.acc }, mode);
      var root = notes[0].name;
      return {
        roman: def.roman, mode: mode, quality: def.quality, intervals: def.intervals,
        notes: notes, rootPc: notes[0].pc,
        symbol: root + def.quality,
        modeTitle: root + ' ' + mode.name,
        tones: [0, 2, 4, 6].map(function (i) { return notes[i]; }),
        degrees: mode.steps.map(function (_, i) { return T.degreeLabel(mode, i); }),
        charIdx: mode.char.slice(),
        // 給鍵盤圖用（跟 theory.modeInfo 的欄位一樣）
        tonicPc: notes[0].pc
      };
    });
  }

  /* 一個和弦所有可能的右手排法：{3,5,7} 或 {3,7,9}，密集排列，各種轉位，限制在右手音域 */
  function candidates(ch) {
    var sets = [[2, 4, 6], [2, 6, 1]];       // 音階的第幾個音（0 起算）：3-5-7、3-7-9
    var out = [];
    sets.forEach(function (set) {
      var pcs = set.map(function (i) { return ch.notes[i].pc; });
      for (var rot = 0; rot < 3; rot++) {
        var order = pcs.slice(rot).concat(pcs.slice(0, rot));
        for (var bottom = RH_LOW; bottom <= RH_HIGH; bottom++) {
          if (bottom % 12 !== order[0]) continue;
          var v = [bottom];
          for (var k = 1; k < 3; k++) { var m = v[k - 1] + 1; while (m % 12 !== order[k]) m++; v.push(m); }
          if (v[2] <= RH_HIGH) out.push(v);
        }
      }
    });
    return out;
  }
  function moves(a, b) { return a.map(function (x, i) { return Math.abs(b[i] - x); }); }

  /* 選出聲部進行最平順的排法（循環回到 ii 也算進去）：
     先比「最大的移動」，再比「移動總和」，再比「離中央 C 附近多近」 */
  var cache = {};
  function voicing(keyId, prefs) {
    var chs = chords(keyId, prefs);
    var ck = chs.map(function (c) { return c.symbol; }).join();
    if (cache[ck]) return cache[ck];
    var cand = chs.map(candidates), best = null;
    cand[0].forEach(function (a) {
      cand[1].forEach(function (b) {
        cand[2].forEach(function (c) {
          var all = moves(a, b).concat(moves(b, c), moves(c, a));
          var mx = Math.max.apply(null, all), sum = all.reduce(function (p, q) { return p + q; }, 0);
          var center = Math.abs((a[1] + b[1] + c[1]) / 3 - 62);
          var score = [mx, sum, center];
          if (!best || score[0] < best.score[0] || (score[0] === best.score[0] && (score[1] < best.score[1] ||
            (score[1] === best.score[1] && score[2] < best.score[2])))) best = { rh: [a, b, c], score: score };
        });
      });
    });
    var out = chs.map(function (ch, i) {
      var rh = best.rh[i];
      var lh = LH_LOW + ((ch.rootPc - LH_LOW) % 12 + 12) % 12;
      var names = {}; ch.notes.forEach(function (n) { names[n.pc] = n.name; });
      return { chord: ch, lh: lh, rh: rh, rhNames: rh.map(function (m) { return names[m % 12]; }), lhName: ch.notes[0].name };
    });
    out.maxMove = best.score[0];
    cache[ck] = out;
    return out;
  }

  /* 第 n 拍（0 起算、由時間換算而來）在整個循環中的位置 */
  function beatInfo(form, n) {
    var bars = FORMS[form], beatsPerLoop = 4 * bars.reduce(function (a, b) { return a + b; }, 0);
    var loop = Math.floor(n / beatsPerLoop), pos = n - loop * beatsPerLoop, acc = 0;
    for (var i = 0; i < 3; i++) {
      var len = bars[i] * 4;
      if (pos < acc + len) {
        var inChord = pos - acc;
        return { loop: loop, pos: pos, chord: i, beatInChord: inChord, beatInBar: inChord % 4,
          barStart: inChord % 4 === 0, chordStart: inChord === 0, loopStart: pos === 0, beatsPerLoop: beatsPerLoop, chordBeats: len };
      }
      acc += len;
    }
    return null;
  }

  window.JM.iivi = {
    DEFS: DEFS, FORMS: FORMS, RH_LOW: RH_LOW, RH_HIGH: RH_HIGH, LH_LOW: LH_LOW, KB_LOW: KB_LOW, KB_HIGH: KB_HIGH,
    chords: chords, candidates: candidates, voicing: voicing, beatInfo: beatInfo
  };
})();
