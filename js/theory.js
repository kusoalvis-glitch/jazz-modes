/* ============================================================
   theory.js — 樂理核心
   調式資料、循環順序、主音解鎖順序、音名拼寫、同音異名、對比說明
   這個檔案不碰畫面也不碰聲音，tests.html 會直接測試它。
   ============================================================ */
(function () {
  'use strict';

  var LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  var NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];
  var MAJOR = [0, 2, 4, 5, 7, 9, 11];
  var ACC_SYMBOL = { '-2': '\uD834\uDD2B', '-1': '\u266D', '0': '', '1': '\u266F', '2': '\uD834\uDD2A' };
  // ♭ = U+266D, ♯ = U+266F, 𝄫 = U+1D12B, 𝄪 = U+1D12A, ♮ = U+266E
  var SYM = { flat: '\u266D', sharp: '\u266F', dflat: '\uD834\uDD2B', dsharp: '\uD834\uDD2A', natural: '\u266E' };

  /* ---------- 調式（依「每次只改一個音」的循環排序） ---------- */
  var MODES = [
    { id: 'ionian', name: 'Ionian', zh: '自然大調', steps: [0, 2, 4, 5, 7, 9, 11],
      char: [], charNote: '循環的起點，其他調式都跟它比較',
      chords: ['maj7'] },
    { id: 'mixolydian', name: 'Mixolydian', zh: '', steps: [0, 2, 4, 5, 7, 9, 10],
      char: [6], charNote: '特徵音 ♭7',
      chords: ['7'] },
    { id: 'dorian', name: 'Dorian', zh: '', steps: [0, 2, 3, 5, 7, 9, 10],
      char: [5], charNote: '特徵音 6',
      chords: ['m7', 'm6'] },
    { id: 'aeolian', name: 'Aeolian', zh: '自然小調', steps: [0, 2, 3, 5, 7, 8, 10],
      char: [5], charNote: '特徵音 ♭6',
      chords: ['m7'] },
    { id: 'harmonic', name: 'Harmonic Minor', zh: '和聲小音階', steps: [0, 2, 3, 5, 7, 8, 11],
      char: [6], charNote: '特徵音 7（以及 ♭6–7 的增二度）', charExtra: '以及 ♭6–7 的增二度',
      chords: ['m(maj7)'] },
    { id: 'melodic', name: 'Melodic Minor', zh: '旋律小音階', steps: [0, 2, 3, 5, 7, 9, 11],
      char: [5, 6], charNote: '特徵音 6 與 7（爵士用法，上下行相同）', charExtra: '爵士用法：上行下行都一樣',
      chords: ['m6', 'm(maj7)'] }
  ];
  var MODE_BY_ID = {};
  MODES.forEach(function (m, i) { m.index = i; MODE_BY_ID[m.id] = m; });
  var CYCLE = MODES.map(function (m) { return m.id; });

  /* 和弦：用調式音階中的第幾個音（0 起算）組成，拼法自然與音階一致 */
  var CHORDS = {
    'maj7':    { idx: [0, 2, 4, 6], label: 'maj7' },
    '7':       { idx: [0, 2, 4, 6], label: '7' },
    'm7':      { idx: [0, 2, 4, 6], label: 'm7' },
    'm6':      { idx: [0, 2, 4, 5], label: 'm6' },
    'm(maj7)': { idx: [0, 2, 4, 6], label: 'm(maj7)' }
  };

  /* ---------- 主音（依解鎖順序） ----------
     alt：同音異名的另一種拼法。F♯/G♭ 由使用者決定基本拼法。 */
  function sp(letter, acc) { return { letter: LETTERS.indexOf(letter), acc: acc }; }
  var KEYS = [
    { id: 'C',  primary: sp('C', 0) },
    { id: 'G',  primary: sp('G', 0) },
    { id: 'D',  primary: sp('D', 0) },
    { id: 'F',  primary: sp('F', 0) },
    { id: 'Bb', primary: sp('B', -1) },
    { id: 'Eb', primary: sp('E', -1) },
    { id: 'A',  primary: sp('A', 0) },
    { id: 'Ab', primary: sp('A', -1) },
    { id: 'E',  primary: sp('E', 0) },
    { id: 'Db', primary: sp('D', -1), alt: sp('C', 1) },
    { id: 'B',  primary: sp('B', 0) },
    { id: 'Gb', primary: sp('F', 1), alt: sp('G', -1), choosable: true } // F♯/G♭
  ];
  var KEY_BY_ID = {};
  KEYS.forEach(function (k, i) { k.order = i; KEY_BY_ID[k.id] = k; });

  function noteName(s) { return LETTERS[s.letter] + ACC_SYMBOL[String(s.acc)]; }
  function pcOf(s) { return ((NATURAL_PC[s.letter] + s.acc) % 12 + 12) % 12; }

  /* 依照「七個不同字母」規則拼出整個音階 */
  function spellScale(tonic, mode) {
    var tpc = pcOf(tonic);
    var notes = [];
    for (var i = 0; i < 7; i++) {
      var letter = (tonic.letter + i) % 7;
      var target = (tpc + mode.steps[i]) % 12;
      var acc = ((target - NATURAL_PC[letter]) % 12 + 18) % 12 - 6; // -6..5
      notes.push({ letter: letter, acc: acc, pc: target, name: noteName({ letter: letter, acc: acc }) });
    }
    return notes;
  }
  function hasDouble(notes) { return notes.some(function (n) { return Math.abs(n.acc) >= 2; }); }

  /* 主音的兩種拼法：[基本, 另一種]。G♭ 鍵看使用者偏好 */
  function keySpellings(keyId, prefs) {
    var k = KEY_BY_ID[keyId];
    if (!k.alt) return { main: k.primary, other: null };
    if (k.choosable) {
      var flat = prefs && prefs.gbBase === 'flat';
      return flat ? { main: k.alt, other: k.primary } : { main: k.primary, other: k.alt };
    }
    return { main: k.primary, other: k.alt };
  }

  /* 以程式實際算出的拼法判斷：出現重升／重降才自動改用同音異名 */
  function chooseTonic(keyId, modeIds, prefs) {
    var s = keySpellings(keyId, prefs);
    var force = prefs && prefs.forceOriginal && prefs.forceOriginal[keyId];
    var mainHasDouble = modeIds.some(function (id) { return hasDouble(spellScale(s.main, MODE_BY_ID[id])); });
    if (mainHasDouble && s.other) {
      var otherOk = modeIds.every(function (id) { return !hasDouble(spellScale(s.other, MODE_BY_ID[id])); });
      if (otherOk) {
        if (force) return { tonic: s.main, auto: false, canSwitch: true, original: s.main, alternative: s.other };
        return { tonic: s.other, auto: true, canSwitch: true, original: s.main, alternative: s.other };
      }
    }
    return { tonic: s.main, auto: false, canSwitch: false, original: s.main, alternative: s.other };
  }

  function degreeLabel(mode, i) {
    var d = mode.steps[i] - MAJOR[i];
    return (d < 0 ? SYM.flat : d > 0 ? SYM.sharp : '') + (i + 1);
  }

  /* 完整的調式資訊（畫面要用的全部資料） */
  function modeInfo(keyId, modeId, prefs, pairWith) {
    var mode = MODE_BY_ID[modeId];
    var choice = chooseTonic(keyId, pairWith ? [modeId, pairWith] : [modeId], prefs);
    var notes = spellScale(choice.tonic, mode);
    var chordId = chordChoice(modeId, prefs);
    var chord = CHORDS[chordId];
    var tonicName = noteName(choice.tonic);
    return {
      keyId: keyId, mode: mode, notes: notes,
      tonicName: tonicName,
      tonicPc: pcOf(choice.tonic),
      degrees: mode.steps.map(function (_, i) { return degreeLabel(mode, i); }),
      charIdx: mode.char.slice(),
      chordId: chordId,
      chordSymbol: tonicName + chord.label,
      chordIdx: chord.idx.slice(),
      chordNames: chord.idx.map(function (i) { return notes[i].name; }),
      spelling: choice,
      title: tonicName + ' ' + mode.name,
      originalTitle: noteName(choice.original) + ' ' + mode.name
    };
  }

  function chordChoice(modeId, prefs) {
    var mode = MODE_BY_ID[modeId];
    var c = prefs && prefs.chords && prefs.chords[modeId];
    return mode.chords.indexOf(c) >= 0 ? c : mode.chords[0];
  }

  /* 對比說明：由程式依照「從哪個調式到哪個調式」產生，方向一定正確 */
  function describeChange(keyId, fromId, toId, prefs) {
    var a = modeInfo(keyId, fromId, prefs, toId);
    var b = modeInfo(keyId, toId, prefs, fromId);
    var diffs = [];
    for (var i = 0; i < 7; i++) {
      var delta = b.mode.steps[i] - a.mode.steps[i];
      if (delta !== 0) {
        diffs.push({
          index: i, pc: b.notes[i].pc, fromPc: a.notes[i].pc,
          fromDeg: a.degrees[i], toDeg: b.degrees[i],
          fromNote: a.notes[i].name, toNote: b.notes[i].name,
          dir: delta > 0 ? 'up' : 'down'
        });
      }
    }
    var head = a.mode.name + ' → ' + b.mode.name;
    var lines = diffs.map(function (d) {
      return '第 ' + (d.index + 1) + ' 音' + (d.dir === 'up' ? '升高' : '降低') + '半音：' +
        d.fromDeg + ' → ' + d.toDeg + '（' + d.fromNote + ' → ' + d.toNote + '）';
    });
    var text;
    if (diffs.length === 0) text = head + '：兩者相同';
    else if (diffs.length === 1) text = head + '：' + lines[0];
    else text = head + '：差 ' + diffs.length + ' 個音。' + lines.join('；');
    return { from: a, to: b, diffs: diffs, head: head, lines: lines, text: text };
  }

  function cycleNeighbor(modeId, step) {
    var i = CYCLE.indexOf(modeId);
    return CYCLE[(i + step + CYCLE.length * 2) % CYCLE.length];
  }

  function keyLabel(keyId, prefs) {
    var s = keySpellings(keyId, prefs);
    return noteName(s.main);
  }
  function keyChooserLabel(keyId) {
    var k = KEY_BY_ID[keyId];
    if (k.choosable) return noteName(k.primary) + '/' + noteName(k.alt);
    return noteName(k.primary);
  }

  /* MIDI：把音階音放到指定八度（主音所在八度 octave） */
  function midiOf(pc, octave) { return 12 * (octave + 1) + pc; }
  function scaleMidi(info, octave) {
    var base = midiOf(info.tonicPc, octave);
    return info.mode.steps.map(function (s) { return base + s; }).concat([base + 12]);
  }

  /* ---------- 驗證函式 ---------- */
  function validateSpelling(tonic, mode) {
    var notes = spellScale(tonic, mode);
    var errors = [];
    var letters = notes.map(function (n) { return n.letter; });
    if (new Set(letters).size !== 7) errors.push('字母重複');
    for (var i = 0; i < 7; i++) {
      if (notes[i].letter !== (tonic.letter + i) % 7) errors.push('第 ' + (i + 1) + ' 音字母不連續');
      if (notes[i].pc !== (pcOf(tonic) + mode.steps[i]) % 12) errors.push('第 ' + (i + 1) + ' 音音高錯誤');
      if (Math.abs(notes[i].acc) > 2) errors.push('第 ' + (i + 1) + ' 音變音記號超過兩個');
    }
    return { ok: errors.length === 0, errors: errors, notes: notes };
  }

  window.JM = window.JM || {};
  window.JM.theory = {
    LETTERS: LETTERS, MODES: MODES, MODE_BY_ID: MODE_BY_ID, CYCLE: CYCLE, KEYS: KEYS, KEY_BY_ID: KEY_BY_ID,
    CHORDS: CHORDS, SYM: SYM,
    noteName: noteName, pcOf: pcOf, spellScale: spellScale, hasDouble: hasDouble,
    keySpellings: keySpellings, chooseTonic: chooseTonic, modeInfo: modeInfo, chordChoice: chordChoice,
    degreeLabel: degreeLabel, describeChange: describeChange, cycleNeighbor: cycleNeighbor,
    keyLabel: keyLabel, keyChooserLabel: keyChooserLabel, midiOf: midiOf, scaleMidi: scaleMidi,
    validateSpelling: validateSpelling
  };
})();
