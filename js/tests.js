/* ============================================================
   tests.js — tests.html 的所有檢查
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory;
  var out = document.getElementById('out');
  var totalFail = 0, totalPass = 0;

  function section(title) {
    var h = document.createElement('h2'); h.textContent = title; out.appendChild(h);
    var div = document.createElement('div'); out.appendChild(div);
    return div;
  }
  function report(div, name, fails, passCount, detailsHtml) {
    var p = document.createElement('div');
    if (fails.length === 0) { totalPass++; p.innerHTML = '<span class="pass">✅ ' + name + '（' + passCount + ' 項通過）</span>'; }
    else {
      totalFail++;
      p.innerHTML = '<span class="fail">❌ ' + name + '（' + fails.length + ' 項失敗）</span><ul>' +
        fails.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>';
    }
    if (detailsHtml) p.innerHTML += '<details><summary>看明細</summary>' + detailsHtml + '</details>';
    div.appendChild(p);
  }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function names(notes) { return notes.map(function (n) { return n.name; }).join(' '); }

  /* ---------- 1. 拼法：兩種拼法都驗 ---------- */
  (function () {
    var div = section('1. 音名拼寫（12 主音 × 6 調式，原拼法與同音異名拼法都驗）');
    var fails = [], count = 0, rows = '';
    T.KEYS.forEach(function (k) {
      var spellings = [k.primary].concat(k.alt ? [k.alt] : []);
      spellings.forEach(function (s) {
        T.MODES.forEach(function (m) {
          var r = T.validateSpelling(s, m);
          count++;
          var label = T.noteName(s) + ' ' + m.name;
          if (!r.ok) fails.push(label + '：' + r.errors.join('、'));
          rows += '<tr><td>' + label + '</td><td>' + names(r.notes) + '</td><td>' + (r.ok ? '✅' : '❌') + '</td></tr>';
        });
      });
    });
    report(div, '每個音階七個字母都不同、字母連續、音高正確', fails, count,
      '<table><tr><th>音階</th><th>音名</th><th></th></tr>' + rows + '</table>');
  })();

  /* ---------- 2. 預設拼法下沒有重升重降 ---------- */
  (function () {
    var div = section('2. 預設拼法（自動同音異名）');
    [['F♯/G♭ 基本拼法 = F♯', { gbBase: 'sharp' }], ['F♯/G♭ 基本拼法 = G♭', { gbBase: 'flat' }]].forEach(function (cfg) {
      var fails = [], count = 0, rows = '';
      T.KEYS.forEach(function (k) {
        T.MODES.forEach(function (m) {
          var info = T.modeInfo(k.id, m.id, cfg[1]);
          count++;
          if (T.hasDouble(info.notes)) fails.push(info.title + ' 出現重升／重降：' + names(info.notes));
          var v = T.validateSpelling(info.spelling.tonic, m);
          if (!v.ok) fails.push(info.title + '：' + v.errors.join('、'));
          if (info.spelling.auto) rows += '<tr><td>' + info.originalTitle + '</td><td>→ ' + info.title + '</td><td>' + names(info.notes) + '</td></tr>';
        });
      });
      report(div, cfg[0] + '：72 組都沒有 𝄫／𝄪', fails, count,
        '<p>自動改用同音異名的組合：</p><table>' + rows + '</table>');
    });
  })();

  /* ---------- 3. 已知案例 ---------- */
  (function () {
    var div = section('3. 已知案例');
    var fails = [], count = 0;
    function expect(desc, actual, expected) {
      count++;
      if (actual !== expected) fails.push(desc + '：得到「' + actual + '」，應為「' + expected + '」');
    }
    var p = { gbBase: 'flat' };
    expect('C Aeolian', names(T.modeInfo('C', 'aeolian').notes), 'C D E♭ F G A♭ B♭');
    expect('C Mixolydian', names(T.modeInfo('C', 'mixolydian').notes), 'C D E F G A B♭');
    expect('D♭ Dorian 不切換', names(T.modeInfo('Db', 'dorian').notes), 'D♭ E♭ F♭ G♭ A♭ B♭ C♭');
    expect('D♭ 旋律小音階 不切換', names(T.modeInfo('Db', 'melodic').notes), 'D♭ E♭ F♭ G♭ A♭ B♭ C');
    expect('D♭ Aeolian 自動改 C♯', names(T.modeInfo('Db', 'aeolian').notes), 'C♯ D♯ E F♯ G♯ A B');
    expect('D♭ 和聲小音階 自動改 C♯', names(T.modeInfo('Db', 'harmonic').notes), 'C♯ D♯ E F♯ G♯ A B♯');
    expect('G♭ Mixolydian 不切換', names(T.modeInfo('Gb', 'mixolydian', p).notes), 'G♭ A♭ B♭ C♭ D♭ E♭ F♭');
    ['dorian', 'aeolian', 'harmonic', 'melodic'].forEach(function (m) {
      expect('G♭ ' + m + ' 自動改 F♯', T.modeInfo('Gb', m, p).tonicName, 'F♯');
    });
    expect('手動改回原拼法：D♭ Aeolian', names(T.modeInfo('Db', 'aeolian', { forceOriginal: { Db: true } }).notes),
      'D♭ E♭ F♭ G♭ A♭ B' + T.SYM.dflat + ' C♭');
    expect('Dorian 預設和弦', T.modeInfo('C', 'dorian').chordSymbol, 'Cm7');
    expect('Dorian 改 m6', T.modeInfo('C', 'dorian', { chords: { dorian: 'm6' } }).chordNames.join(' '), 'C E♭ G A');
    expect('和聲小音階和弦', T.modeInfo('A', 'harmonic').chordSymbol + ' ' + T.modeInfo('A', 'harmonic').chordNames.join(' '), 'Am(maj7) A C E G♯');
    report(div, '指定的拼法與和弦', fails, count);
  })();

  /* ---------- 4. 對比說明的方向 ---------- */
  (function () {
    var div = section('4. 對比說明（正向與反向循環的方向）');
    var EXPECT = {
      'ionian>mixolydian': [6, '7', '♭7', 'down'],
      'mixolydian>dorian': [2, '3', '♭3', 'down'],
      'dorian>aeolian':    [5, '6', '♭6', 'down'],
      'aeolian>harmonic':  [6, '♭7', '7', 'up'],
      'harmonic>melodic':  [5, '♭6', '6', 'up'],
      'melodic>ionian':    [2, '♭3', '3', 'up']
    };
    var fails = [], count = 0, rows = '';
    T.KEYS.forEach(function (k) {
      [{ gbBase: 'sharp' }, { gbBase: 'flat' }].forEach(function (prefs) {
        T.CYCLE.forEach(function (from) {
          [1, -1].forEach(function (step) {
            var to = T.cycleNeighbor(from, step);
            var key = step === 1 ? from + '>' + to : to + '>' + from;
            var e = EXPECT[key];
            var exp = step === 1 ? e : [e[0], e[2], e[1], e[3] === 'up' ? 'down' : 'up'];
            var r = T.describeChange(k.id, from, to, prefs);
            count++;
            var label = T.keyLabel(k.id, prefs) + ' ' + T.MODE_BY_ID[from].name + ' → ' + T.MODE_BY_ID[to].name;
            if (r.diffs.length !== 1) { fails.push(label + '：應該只差 1 個音，實際 ' + r.diffs.length); return; }
            var d = r.diffs[0];
            if (d.index !== exp[0] || d.fromDeg !== exp[1] || d.toDeg !== exp[2] || d.dir !== exp[3])
              fails.push(label + '：得到 ' + d.fromDeg + '→' + d.toDeg + '（' + d.dir + '），應為 ' + exp[1] + '→' + exp[2] + '（' + exp[3] + '）');
            var word = exp[3] === 'up' ? '升高' : '降低';
            if (r.text.indexOf(word) < 0) fails.push(label + '：說明文字沒有寫「' + word + '」：' + r.text);
            if (r.text.indexOf(d.fromNote + ' → ' + d.toNote) < 0) fails.push(label + '：說明文字的音名不對：' + r.text);
            if (k.id === 'C' || k.id === 'Db') rows += '<tr><td>' + esc(r.text) + '</td></tr>';
          });
        });
      });
    });
    var r2 = T.describeChange('C', 'ionian', 'aeolian');
    count++;
    if (r2.diffs.length !== 3) fails.push('C Ionian → Aeolian 應差 3 個音');
    rows += '<tr><td>' + esc(r2.text) + '</td></tr>';
    report(div, '相鄰調式只差一個音，且升／降方向正確', fails, count, '<table>' + rows + '</table>');
  })();

  /* ---------- 5. 符號顯示 ---------- */
  var asyncTests = [];
  asyncTests.push(function () {
    var div = section('5. 符號顯示測試（♭ ♯ 𝄫 𝄪 ♮）');
    var symbols = ['\u266D', '\u266F', '\uD834\uDD2B', '\uD834\uDD2A', '\u266E'];
    var stacks = [
      ['音名字（JM Hand 搭配符號備用字型）', "'JM Music', 'JM Hand', 'JM WenKai', sans-serif"],
      ['中文字（JM WenKai 搭配符號備用字型）', "'JM Music', 'JM WenKai', sans-serif"],
      ['標題字（JM Title 搭配符號備用字型）', "'JM Music', 'JM Title', 'JM WenKai', sans-serif"]
    ];
    return document.fonts.load("40px 'JM Music'", symbols.join('')).then(function () {
      var html = '<table class="sym"><tr><th>字型</th>' + symbols.map(function (s) { return '<th>' + s + '</th>'; }).join('') + '<th>範例</th></tr>';
      stacks.forEach(function (st) {
        html += '<tr><th>' + st[0] + '</th>' + symbols.map(function (s) {
          return '<td style="font-family:' + st[1].replace(/"/g, '') + '">' + s + '</td>';
        }).join('') + '<td style="font-family:' + st[1] + '">B' + symbols[2] + ' E♭ F♯ C♮</td></tr>';
      });
      html += '</table><p>請用眼睛確認：上表沒有任何方塊或問號。</p>';
      var fails = [];
      symbols.forEach(function (s) {
        if (!glyphIn('JM Music', s)) fails.push('符號備用字型沒有 ' + s);
      });
      report(div, '符號備用字型（Noto Music 子集）包含全部五個符號', fails, symbols.length);
      div.insertAdjacentHTML('beforeend', html);
    });
  });

  /* 檢查某個字是否真的由指定字型畫出：
     分別用兩種不同的後備字型畫，若畫出來一模一樣，代表兩次都用到指定字型。 */
  var cv = document.createElement('canvas'); cv.width = 60; cv.height = 60;
  var cx = cv.getContext('2d', { willReadFrequently: true });
  function draw(font, ch) {
    cx.clearRect(0, 0, 60, 60); cx.font = '40px ' + font; cx.textBaseline = 'alphabetic'; cx.fillText(ch, 5, 42);
    return cx.getImageData(0, 0, 60, 60).data;
  }
  function same(a, b) { for (var i = 3; i < a.length; i += 4) if (a[i] !== b[i]) return false; return true; }
  /* 字型裡有這個字的條件：換不同後備字型畫出來都一樣，而且跟只用系統字型畫的不一樣 */
  function glyphIn(family, ch) {
    var a = draw("'" + family + "', monospace", ch);
    var b = draw("'" + family + "', serif", ch);
    if (!same(a, b)) return false;
    return !same(a, draw('serif', ch)) || !same(a, draw('monospace', ch));
  }

  /* ---------- 6. 中文字型子集缺字掃描 ---------- */
  asyncTests.push(function () {
    var div = section('6. 介面文字缺字掃描');
    var sources = ['index.html'];   // 測試頁本身不算介面
    return fetch('sw.js').then(function (r) { return r.text(); }).then(function (sw) {
      var list = assetList(sw);
      list.forEach(function (f) { if (/^js\/.*\.js$/.test(f) && f.indexOf('vendor') < 0) sources.push(f); });
      return Promise.all(sources.map(function (f) { return fetch(f).then(function (r) { return r.text(); }); }));
    }).then(function (texts) {
      var strings = texts.map(stripComments);
      // 程式執行時產生的字串
      T.KEYS.forEach(function (k) {
        T.MODES.forEach(function (m) {
          [{}, { gbBase: 'flat' }].forEach(function (p) {
            var info = T.modeInfo(k.id, m.id, p);
            strings.push(info.title, info.originalTitle, info.chordSymbol, info.mode.zh, info.mode.charNote);
            T.MODES.forEach(function (m2) { strings.push(T.describeChange(k.id, m.id, m2.id, p).text); });
          });
        });
      });
      return appText().then(function (t) { strings.push(t); return strings; });
    }).then(function (strings) {
      var all = strings.join('\n');
      var zh = {}, latin = {};
      for (var ch of all) {
        var cp = ch.codePointAt(0);
        if (cp >= 0x266D && cp <= 0x266F || cp === 0x1D12A || cp === 0x1D12B) continue;
        if (cp === 0xFEFF || cp === 0x3000 || cp === 0xA0 || cp >= 0xD800 && cp <= 0xDFFF) continue;   // 空白字元不用檢查
        if (cp >= 0x80) zh[ch] = 1;
        else if (cp >= 0x21 && cp <= 0x7E) latin[ch] = 1;
      }
      var zhChars = Object.keys(zh), latinChars = Object.keys(latin);
      return Promise.all([
        document.fonts.load("40px 'JM WenKai'", zhChars.join('')),
        document.fonts.load("40px 'JM Hand'", latinChars.join(''))
      ]).then(function () {
        var missZh = zhChars.filter(function (c) { return !glyphIn('JM WenKai', c) && !glyphIn('JM Hand', c); });
        var missLatin = latinChars.filter(function (c) { return !glyphIn('JM Hand', c); });
        report(div, '中文字型子集涵蓋全部 ' + zhChars.length + ' 個介面用字',
          missZh.length ? ['缺少的字：' + missZh.join(' ') + '　（請執行 tools/update-fonts.ps1 重新產生字型）'] : [], zhChars.length);
        report(div, '英文手寫字型涵蓋全部 ' + latinChars.length + ' 個英數字',
          missLatin.length ? ['缺少的字：' + missLatin.join(' ')] : [], latinChars.length);
      });
    });
  });

  function stripComments(src) {
    return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '');
  }
  function assetList(sw) {
    var m = sw.match(/ASSETS\s*=\s*\[([\s\S]*?)\]/);
    return m ? (m[1].match(/'[^']+'/g) || []).map(function (s) { return s.slice(1, -1).replace(/^\.\//, ''); }) : [];
  }
  function appText() {
    return new Promise(function (resolve) {
      var fr = document.getElementById('appframe');
      var done = false;
      function finish() {
        if (done) return; done = true;
        try { resolve(fr.contentDocument.body.textContent + ' ' + (fr.contentWindow.JM && fr.contentWindow.JM.uiStrings ? fr.contentWindow.JM.uiStrings().join(' ') : '')); }
        catch (e) { resolve(''); }
      }
      fr.onload = function () { setTimeout(finish, 800); };
      setTimeout(finish, 6000);
      fr.src = 'index.html?test=1';
    });
  }

  /* ---------- 7. 離線快取清單 ---------- */
  asyncTests.push(function () {
    var div = section('7. 離線快取清單（sw.js 列出的檔案都存在）');
    return fetch('sw.js').then(function (r) { return r.text(); }).then(function (sw) {
      var list = assetList(sw);
      return Promise.all(list.map(function (f) {
        return fetch(f, { method: 'HEAD', cache: 'no-store' }).then(function (r) { return r.ok ? null : f + '（' + r.status + '）'; },
          function () { return f + '（讀取失敗）'; });
      })).then(function (res) {
        report(div, '快取清單共 ' + list.length + ' 個檔案', res.filter(Boolean), list.length);
      });
    });
  });

  /* ============================================================
     回歸測試（8～11）：在隱藏的 iframe 裡開啟真正的 App 來測
     ============================================================ */
  var STORE_KEY = 'jazzModes';
  var TAB_COUNT = 6;     // 第 1 版 4 個分頁＋第 2 版的抽籤、進度
  var savedData = localStorage.getItem(STORE_KEY);     // 測完要還原使用者自己的資料
  function restoreData() {
    if (savedData === null) localStorage.removeItem(STORE_KEY); else localStorage.setItem(STORE_KEY, savedData);
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function waitFor(fn, timeout, what) {
    var t0 = Date.now();
    return new Promise(function (resolve, reject) {
      (function poll() {
        var v; try { v = fn(); } catch (e) { v = null; }
        if (v) return resolve(v);
        if (Date.now() - t0 > timeout) return reject(new Error('等太久：' + (what || '')));
        setTimeout(poll, 40);
      })();
    });
  }
  /* 開一個 App：stored 為 undefined 代表沒有存檔，否則是 localStorage 裡的原始字串 */
  function openApp(query, stored, visibleIn) {
    if (stored === undefined) localStorage.removeItem(STORE_KEY); else localStorage.setItem(STORE_KEY, stored);
    return new Promise(function (resolve, reject) {
      var fr = document.createElement('iframe');
      fr.setAttribute('allow', 'autoplay');
      fr.title = '回歸測試用';
      if (visibleIn) { fr.className = 'testframe'; visibleIn.appendChild(fr); }
      else { fr.style.cssText = 'width:1180px;height:820px;position:absolute;left:-9999px;top:0'; document.body.appendChild(fr); }
      var timer = setTimeout(function () { reject(new Error('App 開不起來')); }, 15000);
      fr.onload = function () { clearTimeout(timer); fr.onload = null; resolve(fr); };
      fr.src = 'index.html?test=1' + (query || '');
    });
  }
  function closeApp(fr) {
    try { var c = fr.contentWindow.Tone.getContext().rawContext; if (c.close) c.close(); } catch (e) {}
    fr.remove();
  }

  /* 獨立的「合法資料」檢查（不使用 storage.js 的程式，避免自己驗自己） */
  function settingsProblems(d) {
    var p = [], s = d && d.settings;
    if (!s || typeof s !== 'object') return ['settings 不是物件'];
    var keyIds = T.KEYS.map(function (k) { return k.id; }), modeIds = T.MODES.map(function (m) { return m.id; });
    if (keyIds.indexOf(s.key) < 0) p.push('key=' + s.key);
    ['mode', 'compareA', 'compareB'].forEach(function (k) { if (modeIds.indexOf(s[k]) < 0) p.push(k + '=' + s[k]); });
    function num(k, a, b, int) { var v = s[k]; if (typeof v !== 'number' || !isFinite(v) || v < a || v > b || (int && v % 1)) p.push(k + '=' + v); }
    num('bpm', 40, 200, true); num('droneOctave', 2, 4, true); num('droneVol', 0, 1); num('demoVol', 0, 1); num('barsPerMode', 1, 16, true);
    if (['piano', 'pad'].indexOf(s.droneTimbre) < 0) p.push('droneTimbre');
    if (['harmonium', 'organ'].indexOf(s.padType) < 0) p.push('padType');
    if (typeof s.metronome !== 'boolean') p.push('metronome');
    if (s.direction !== 1 && s.direction !== -1) p.push('direction');
    if (['chord', 'both'].indexOf(s.compareWhat) < 0) p.push('compareWhat');
    var pr = s.prefs;
    if (!pr || typeof pr !== 'object') p.push('prefs');
    else {
      if (['sharp', 'flat'].indexOf(pr.gbBase) < 0) p.push('prefs.gbBase');
      if (!pr.forceOriginal || typeof pr.forceOriginal !== 'object') p.push('prefs.forceOriginal');
      if (!pr.chords || ['m7', 'm6'].indexOf(pr.chords.dorian) < 0 || ['m6', 'm(maj7)'].indexOf(pr.chords.melodic) < 0) p.push('prefs.chords');
    }
    if (!d.layout || typeof d.layout !== 'object' || Array.isArray(d.layout)) p.push('layout');
    else Object.keys(d.layout).forEach(function (t) {
      var o = d.layout[t];
      if (!o || typeof o !== 'object') p.push('layout.' + t);
      else Object.keys(o).forEach(function (i) { if (!o[i] || typeof o[i].x !== 'number' || typeof o[i].y !== 'number') p.push('layout.' + t + '.' + i); });
    });
    if (!d.tilt || typeof d.tilt !== 'object') p.push('tilt');
    if (!d.ui || typeof d.ui.homeTipDismissed !== 'boolean') p.push('ui');
    if (['current', 'review'].indexOf(s.drawKind) < 0) p.push('drawKind');
    if (!d.draws || !Array.isArray(d.draws.history) || d.draws.history.length > 200) p.push('draws.history');
    else d.draws.history.forEach(function (h, i) {
      if (!h || typeof h.t !== 'number' || keyIds.indexOf(h.key) < 0 || modeIds.indexOf(h.mode) < 0 || ['current', 'review'].indexOf(h.kind) < 0) p.push('draws.history[' + i + ']');
    });
    var pg = d.progress;
    if (!pg || !Array.isArray(pg.unlocked) || !pg.unlocked.length || pg.unlocked.join() !== keyIds.slice(0, pg.unlocked.length).join()) p.push('progress.unlocked');
    if (!pg || !pg.checklist || typeof pg.checklist !== 'object' || Array.isArray(pg.checklist)) p.push('progress.checklist');
    else Object.keys(pg.checklist).forEach(function (k) {
      var c = pg.checklist[k];
      if (keyIds.indexOf(k) < 0 || !c || typeof c !== 'object') { p.push('progress.checklist.' + k); return; }
      Object.keys(c).forEach(function (m) { if (modeIds.indexOf(m) < 0 || c[m] !== true) p.push('progress.checklist.' + k + '.' + m); });
    });
    return p;
  }
  /* 各種不合法的存檔。keep：其他合法欄位要保留下來 */
  var BAD_DATA = [
    ['settings.key 不在 KEYS 中', '{"settings":{"key":"H","bpm":123}}', { bpm: 123 }],
    ['settings.mode 不在 MODES 中', '{"settings":{"mode":"lydian","key":"G"}}', { key: 'G' }],
    ['settings.prefs 為 null', '{"settings":{"prefs":null,"key":"D"}}', { key: 'D' }],
    ['settings.bpm 不是數字', '{"settings":{"bpm":"fast","key":"A"}}', { key: 'A' }],
    ['settings.bpm 超出範圍', '{"settings":{"bpm":999}}', null],
    ['layout 不是物件', '{"layout":5,"settings":{"key":"E"}}', { key: 'E' }],
    ['layout 內的位置壞掉', '{"layout":{"drone":{"info":{"x":"a","y":null},"kb":7},"cycle":"x"}}', null],
    ['settings 為 null', '{"settings":null}', null],
    ['整筆資料不是 JSON', '{oops', null],
    ['整筆資料是陣列', '[1,2,3]', null],
    ['droneOctave 超出範圍', '{"settings":{"droneOctave":9,"droneTimbre":"pad"}}', { droneTimbre: 'pad' }],
    ['prefs 內容不合法', '{"settings":{"prefs":{"gbBase":"x","forceOriginal":"y","chords":{"dorian":"maj7","melodic":null}}}}', null],
    ['音量、方向、比較設定不合法', '{"settings":{"droneVol":-1,"demoVol":"loud","direction":0,"compareB":7,"compareWhat":3,"metronome":"yes","barsPerMode":0}}', null],
    ['tilt、ui 不合法', '{"tilt":"x","ui":null}', null],
    ['抽籤紀錄超過 200 筆', '{"draws":{"history":' + JSON.stringify(Array.apply(null, Array(300)).map(function (_, i) { return { t: i, key: 'C', mode: 'ionian', kind: 'current' }; })) + '}}', null],
    ['抽籤紀錄裡有壞掉的項目', '{"draws":{"history":[{"t":1,"key":"G","mode":"dorian","kind":"review"},5,{"t":"x","key":"C","mode":"ionian"},{"t":2,"key":"H","mode":"ionian"},{"t":3,"key":"D","mode":"aeolian","kind":"??"}]},"settings":{"key":"Bb"}}', { key: 'Bb' }],
    ['進度資料不合法', '{"progress":{"unlocked":["C","D","X"],"checklist":{"C":{"ionian":true,"lydian":true,"dorian":"yes"},"H":{"ionian":true},"G":5}},"settings":{"drawKind":"all","key":"F"}}', { key: 'F' }],
    ['進度為 null、抽籤紀錄是字串', '{"progress":null,"draws":"x","settings":{"bpm":66}}', { bpm: 66 }]
  ];

  /* ---------- 8. 儲存資料驗證 ---------- */
  asyncTests.push(function () {
    var div = section('8. 儲存資料驗證（不合法的欄位只恢復那一欄，App 都能正常開啟）');
    var fails = [], count = 0;
    var chain = Promise.resolve();
    BAD_DATA.forEach(function (c) {
      chain = chain.then(function () {
        return openApp('', c[1]).then(function (fr) {
          var w = fr.contentWindow, doc = fr.contentDocument;
          return waitFor(function () { return doc.querySelectorAll('.tab').length === TAB_COUNT || !doc.getElementById('boot-error').classList.contains('hidden'); }, 5000, c[0])
            .then(function () {
              count++;
              if (!doc.getElementById('boot-error').classList.contains('hidden')) fails.push(c[0] + '：出現「資料有問題」便利貼（應該自動修好才對）');
              if (doc.querySelectorAll('.tab').length !== TAB_COUNT) fails.push(c[0] + '：分頁沒有建立');
              var probs = settingsProblems(w.JM.store.data);
              if (probs.length) fails.push(c[0] + '：修正後仍不合法：' + probs.join('、'));
              if (c[2]) Object.keys(c[2]).forEach(function (k) {
                if (w.JM.store.settings[k] !== c[2][k]) fails.push(c[0] + '：合法的 ' + k + ' 被改掉了（' + w.JM.store.settings[k] + '）');
              });
            }).then(function () { closeApp(fr); }, function (e) { closeApp(fr); count++; fails.push(c[0] + '：' + e.message); });
        });
      });
    });
    // 啟動失敗時：出現「資料有問題，點此重設」，點了會清掉資料並重新開啟
    chain = chain.then(function () {
      return openApp('&failboot=1', '{"settings":{"key":"G"}}').then(function (fr) {
        var doc = fr.contentDocument;
        count++;
        var box = doc.getElementById('boot-error');
        if (box.classList.contains('hidden')) { fails.push('模擬啟動失敗時，沒有出現「資料有問題」便利貼'); closeApp(fr); return; }
        if (box.textContent.indexOf('資料有問題，點此重設') < 0) fails.push('便利貼文字不對：' + box.textContent.trim());
        return new Promise(function (resolve) {
          fr.onload = function () { resolve(); };
          box.querySelector('button').click();
          setTimeout(resolve, 5000);
        }).then(function () {
          if (localStorage.getItem(STORE_KEY) && JSON.parse(localStorage.getItem(STORE_KEY)).settings.key === 'G') fails.push('點了重設之後，舊資料沒有被清掉');
          closeApp(fr);
        });
      });
    });
    return chain.then(function () {
      restoreData();
      report(div, BAD_DATA.length + ' 種不合法資料＋啟動失敗的重設便利貼', fails, count);
    }, function (e) { restoreData(); throw e; });
  });

  /* ---------- 9. 柔和墊底的音量（離線算出聲音再量） ---------- */
  asyncTests.push(function () {
    var div = section('9. 柔和墊底：12 個主音 × 八度 2～4，持續 30 秒，每個聲部的音量起伏都小於 2 dB');
    var fr, w;
    return openApp('').then(function (f) {
      fr = f; w = fr.contentWindow;
      return Promise.all([w.JM.audio.loadPad('harmonium'), w.JM.audio.loadPad('organ')]);
    }).then(function () {
      var fails = [], count = 0, rows = '', worst = { range: 0 }, worstBoth = { range: 0 };
      var jobs = [];
      /* 音量起伏：每 0.5 秒量一次（每次往後移 0.25 秒），略過開頭 3 秒的淡入 */
      function levelRange(buf) {
        var d = buf.getChannelData(0), sr = buf.sampleRate, win = Math.round(sr * 0.5), db = [];
        for (var s = 3 * sr; s + win <= d.length - sr * 0.5; s += win / 2) {
          var e = 0; for (var i = s; i < s + win; i++) e += d[i] * d[i];
          db.push(10 * Math.log10(e / win + 1e-12));
        }
        var mx = Math.max.apply(null, db);
        return { range: mx - Math.min.apply(null, db), max: mx };
      }
      ['harmonium', 'organ'].forEach(function (type) {
        T.KEYS.forEach(function (k) {
          [2, 3, 4].forEach(function (oct) { jobs.push([type, k, oct]); });
        });
      });
      var chain = Promise.resolve();
      jobs.forEach(function (j) {
        chain = chain.then(function () {
          var info = T.modeInfo(j[1].id, 'ionian');
          var root = T.midiOf(info.tonicPc, j[2]);
          var notes = [root, root + 7];
          var label = (j[0] === 'harmonium' ? '簧風琴' : '管風琴') + ' ' + T.keyLabel(j[1].id) + j[2];
          var r = [];
          return w.JM.audio.padRender(j[0], notes, 30, 0).then(function (b) { r.push(levelRange(b)); return w.JM.audio.padRender(j[0], notes, 30, 1); })
            .then(function (b) { r.push(levelRange(b)); return w.JM.audio.padRender(j[0], notes, 30); })
            .then(function (b) {
              var both = levelRange(b);
              ['主音', '五度'].forEach(function (nm, k) {
                count++;
                if (r[k].range >= 2) fails.push(label + ' ' + nm + '：起伏 ' + r[k].range.toFixed(2) + ' dB');
                if (r[k].max < -40) fails.push(label + ' ' + nm + '：幾乎沒有聲音（' + r[k].max.toFixed(1) + ' dB）');
                if (r[k].range > worst.range) worst = { range: r[k].range, label: label + ' ' + nm };
              });
              if (both.range > worstBoth.range) worstBoth = { range: both.range, label: label };
              rows += '<tr><td>' + label + '</td><td>' + r[0].range.toFixed(2) + ' dB</td><td>' + r[1].range.toFixed(2) + ' dB</td><td>' +
                both.range.toFixed(2) + ' dB</td><td>' + w.JM.audio.padPeriod(j[0], notes).toFixed(1) + ' 秒</td></tr>';
            });
        });
      });
      return chain.then(function () {
        closeApp(fr);
        report(div, '72 種組合 × 主音／五度兩個聲部（最大起伏：' + (worst.label || '') + ' ' + worst.range.toFixed(2) + ' dB）', fails, count,
          '<p>「合起來」一欄只供參考：主音和五度是兩支真實樂器的錄音，同時響時泛音會自然地互相拍打，' +
          '造成輕微的起伏（最大：' + worstBoth.label + ' ' + worstBoth.range.toFixed(2) + ' dB）。這不是交叉淡入造成的音量下降。</p>' +
          '<table><tr><th>音色與主音</th><th>主音</th><th>五度</th><th>合起來（參考）</th><th>每層長度</th></tr>' + rows + '</table>');
      });
    }, function (e) { if (fr) closeApp(fr); throw e; }).then(restoreData, function (e) { restoreData(); throw e; });
  });

  /* ---------- 10. 音色下載失敗與重試 ---------- */
  asyncTests.push(function () {
    var div = section('10. 音色下載失敗：顯示訊息、不被進度蓋掉、可以重試');
    var fails = [], count = 0, fr;
    return openApp('&failonce=piano/C4,harmonium/C2').then(function (f) {
      fr = f;
      var doc = fr.contentDocument, w = fr.contentWindow;
      var txt = doc.getElementById('start-txt'), retry = doc.getElementById('start-retry'), btn = doc.getElementById('start-btn');
      return waitFor(function () { return txt.textContent.indexOf('失敗') >= 0; }, 15000, '鋼琴失敗訊息')
        .then(function () { return sleep(2000); })
        .then(function () {
          count += 3;
          if (txt.textContent.indexOf('失敗') < 0) fails.push('鋼琴：失敗訊息被進度蓋掉了，現在顯示「' + txt.textContent + '」');
          if (retry.classList.contains('hidden')) fails.push('鋼琴：沒有出現「重新載入」按鈕');
          if (!btn.disabled) fails.push('鋼琴：失敗了「開始」卻可以按');
          retry.click();
          return waitFor(function () { return txt.textContent.indexOf('準備好了') >= 0; }, 15000, '鋼琴重試成功');
        })
        .then(function () {
          count += 2;
          if (btn.disabled) fails.push('鋼琴：重試成功後「開始」仍不能按');
          if (!retry.classList.contains('hidden')) fails.push('鋼琴：重試成功後「重新載入」按鈕沒有消失');
          return w.JM.audio.loadPad('harmonium').then(function () { return 'ok'; }, function () { return 'fail'; });
        })
        .then(function (first) {
          count++;
          if (first !== 'fail') fails.push('墊底：第一次應該失敗（測試設定沒生效）');
          return w.JM.audio.loadPad('harmonium').then(function () { return 'ok'; }, function () { return 'fail'; });
        })
        .then(function (second) {
          count++;
          if (second !== 'ok' || !w.JM.audio.padLoaded('harmonium')) fails.push('墊底：網路恢復後重試仍然失敗');
          closeApp(fr);
          restoreData();
          report(div, '鋼琴與墊底音色的失敗處理', fails, count);
        });
    }).catch(function (e) { if (fr) closeApp(fr); restoreData(); throw e; });
  });

  /* ---------- 11. 第 2 版：進度與抽籤（在 App 裡真的按按鈕） ---------- */
  function progressData(unlocked, checklist, history, settings) {
    return JSON.stringify({ progress: { unlocked: unlocked, checklist: checklist || {} }, draws: { history: history || [] }, settings: settings || {} });
  }
  function allSix() { var c = {}; T.MODES.forEach(function (m) { c[m.id] = true; }); return c; }
  asyncTests.push(function () {
    var div = section('11. 第 2 版：解鎖進度與抽籤');
    var KEYS = T.KEYS.map(function (k) { return k.id; });
    var groups = [];       // [名稱, 失敗清單, 項數]
    function group(name, fn) {
      return function () {
        var fails = [], n = { c: 0 };
        function check(ok, msg) { n.c++; if (!ok) fails.push(msg); }
        return Promise.resolve(fn(check)).catch(function (e) { fails.push('執行錯誤：' + e.message); })
          .then(function () { groups.push([name, fails, n.c]); });
      };
    }
    function withApp(stored, fn) {
      return openApp('', stored).then(function (fr) {
        var w = fr.contentWindow, doc = fr.contentDocument;
        return waitFor(function () { return doc.querySelectorAll('.tab').length === TAB_COUNT; }, 5000, '分頁建立')
          .then(function () { doc.getElementById('start').classList.add('hidden'); return fn(w, doc); })
          .then(function (v) { closeApp(fr); return v; }, function (e) { closeApp(fr); throw e; });
      });
    }
    function q(doc, sel) { return doc.querySelector(sel); }
    function drawN(w, doc, kind, n) {
      doc.querySelector('.tab[data-tab=draw]').click();
      q(doc, '#page-draw .seg [data-value=' + kind + ']').click();
      var out = [];
      for (var i = 0; i < n; i++) { q(doc, '#page-draw [data-act=draw]').click(); out.push(w.JM.store.data.draws.history.slice(-1)[0]); }
      return out;
    }

    var steps = [
      group('勾完 6 個才出現「解鎖下一個主音」，按了才解鎖（不會自動解鎖）', function (check) {
        return withApp(undefined, function (w, doc) {
          var d = w.JM.store.data;
          doc.querySelector('.tab[data-tab=progress]').click();
          check(d.progress.unlocked.join() === 'C', '剛開始應該只解鎖 C（實際：' + d.progress.unlocked.join() + '）');
          var btns = doc.querySelectorAll('#page-progress .check-btn');
          check(btns.length === 6, '練習清單應有 6 個調式（實際 ' + btns.length + '）');
          for (var i = 0; i < 5; i++) {
            btns[i].click();
            check(!q(doc, '#page-progress [data-act=unlock]'), '只勾了 ' + (i + 1) + ' 個就出現解鎖按鈕');
          }
          btns[5].click();
          check(!!q(doc, '#page-progress [data-act=unlock]'), '6 個都勾完，沒有出現解鎖按鈕');
          check(d.progress.unlocked.join() === 'C', '勾完後自動解鎖了（應該要按按鈕才解鎖）');
          q(doc, '#page-progress [data-act=unlock]').click();
          check(d.progress.unlocked.join() === 'C,G', '按了解鎖按鈕後應解鎖 G（實際：' + d.progress.unlocked.join() + '）');
          check(!q(doc, '#page-progress [data-act=unlock]'), '解鎖後按鈕應該消失（G 還沒勾）');
          return sleep(300).then(function () {
            var saved = JSON.parse(localStorage.getItem(STORE_KEY));
            check(saved && saved.progress.unlocked.join() === 'C,G', '解鎖結果沒有存起來');
          });
        });
      }),
      group('解鎖後取消勾選不會重新上鎖；最後一個主音解鎖後不再出現按鈕', function (check) {
        return withApp(progressData(['C', 'G'], { C: allSix() }), function (w, doc) {
          var d = w.JM.store.data;
          doc.querySelector('.tab[data-tab=progress]').click();
          q(doc, '#page-progress .map-key[data-key=C]').click();
          q(doc, '#page-progress .check-btn[data-mode=ionian]').click();
          q(doc, '#page-progress .check-btn[data-mode=dorian]').click();
          check(d.progress.checklist.C && !d.progress.checklist.C.ionian, '取消勾選沒有生效');
          check(d.progress.unlocked.join() === 'C,G', '取消勾選後主音被重新上鎖了（' + d.progress.unlocked.join() + '）');
          check(!q(doc, '#page-progress [data-act=unlock]'), '看舊主音時不應出現解鎖按鈕');
          q(doc, '#page-progress .map-key[data-key=D]').click();
          check(q(doc, '#page-progress [data-f=checkTitle]').textContent.indexOf('C') === 0, '按未解鎖的 D 不應切換練習清單');
        }).then(function () {
          var full = {}; KEYS.forEach(function (k) { full[k] = allSix(); });
          return withApp(progressData(KEYS, full), function (w, doc) {
            doc.querySelector('.tab[data-tab=progress]').click();
            check(!q(doc, '#page-progress [data-act=unlock]'), '12 個都解鎖後不應再出現解鎖按鈕');
            check(w.JM.practice.unlockNext(w.JM.store.data) === null, '12 個都解鎖後 unlockNext 應該不做事');
          });
        });
      }),
      group('「重設進度」：取消不動；確定後只剩 C、勾選清空、抽籤紀錄保留', function (check) {
        var hist = [{ t: 1, key: 'G', mode: 'dorian', kind: 'current' }];
        return withApp(progressData(['C', 'G', 'D'], { C: allSix(), G: allSix(), D: { ionian: true } }, hist), function (w, doc) {
          var d = w.JM.store.data;
          doc.querySelector('.tab[data-tab=progress]').click();
          q(doc, '#page-progress [data-act=reset-progress]').click();
          var cancel = q(doc, '.overlay.confirm [data-ok="0"]');
          check(!!cancel, '按「重設進度」沒有跳出確認便利貼');
          if (cancel) cancel.click();
          return sleep(50).then(function () {
            check(d.progress.unlocked.join() === 'C,G,D', '按取消後進度被改了');
            check(!q(doc, '.overlay.confirm'), '按取消後確認便利貼沒有關掉');
            q(doc, '#page-progress [data-act=reset-progress]').click();
            q(doc, '.overlay.confirm [data-ok="1"]').click();
            return sleep(50);
          }).then(function () {
            check(d.progress.unlocked.join() === 'C', '重設後應只剩 C（實際：' + d.progress.unlocked.join() + '）');
            check(Object.keys(d.progress.checklist).length === 0, '重設後勾選沒有清空');
            check(d.draws.history.length === 1, '重設進度不應刪除抽籤紀錄');
            check(q(doc, '#page-progress [data-f=checkTitle]').textContent.indexOf('C') === 0, '重設後練習清單應回到 C');
          });
        });
      }),
      group('未解鎖的主音不會被抽到，但其他分頁仍可選全部 12 個主音', function (check) {
        var unl = KEYS.slice(0, 5);
        return withApp(progressData(unl, {}), function (w, doc) {
          var cur = drawN(w, doc, 'current', 60), rev = drawN(w, doc, 'review', 300);
          check(cur.every(function (e) { return e.key === 'Bb'; }), '「目前主音」抽到了 B♭ 以外的主音：' + cur.map(function (e) { return e.key; }).filter(function (k) { return k !== 'Bb'; }).join(','));
          var bad = rev.filter(function (e) { return unl.indexOf(e.key) < 0; });
          check(!bad.length, '累積複習抽到未解鎖的主音：' + bad.map(function (e) { return e.key; }).join(','));
          var seen = {}; rev.forEach(function (e) { seen[e.key + e.mode] = 1; });
          check(Object.keys(seen).length === 30, '累積複習 300 次應該抽遍 5×6＝30 種組合（實際 ' + Object.keys(seen).length + ' 種）');
          check(q(doc, '#page-draw [data-f=few]').textContent === '', '已解鎖 5 個主音時不應顯示「解鎖更多主音」提示');
          var keyBtns = doc.querySelectorAll('#page-drone .key-row .key');
          check(keyBtns.length === 12 && Array.prototype.every.call(keyBtns, function (b) { return !b.disabled; }), '持續音分頁應有 12 個可以按的主音');
          q(doc, '#page-drone .key-row .key[data-key=Gb]').click();
          check(w.JM.store.settings.key === 'Gb', '在持續音分頁選未解鎖的 F♯/G♭ 沒有成功');
          doc.querySelector('.tab[data-tab=reference]').click();
          q(doc, '#page-reference .key-chip').click();
          var pop = doc.querySelectorAll('.popover.keys .btn');
          check(pop.length === 12, '參考卡的主音選單應有 12 個（實際 ' + pop.length + '）');
          w.JM.ui.closePopover();
        });
      }),
      group('累積複習：少於 3 個主音時從已解鎖的抽，並顯示提示', function (check) {
        return withApp(progressData(['C', 'G']), function (w, doc) {
          var rev = drawN(w, doc, 'review', 120);
          check(rev.every(function (e) { return e.key === 'C' || e.key === 'G'; }), '抽到 C、G 以外的主音');
          check(rev.some(function (e) { return e.key === 'C'; }) && rev.some(function (e) { return e.key === 'G'; }), 'C 和 G 都應該抽得到');
          check(q(doc, '#page-draw [data-f=few]').textContent === '解鎖更多主音後才會進入累積複習模式', '沒有顯示「解鎖更多主音後才會進入累積複習模式」');
        }).then(function () {
          return withApp(progressData(['C']), function (w, doc) {
            var rev = drawN(w, doc, 'review', 30);
            check(rev.every(function (e) { return e.key === 'C'; }), '只解鎖 C 時累積複習抽到其他主音');
            check(q(doc, '#page-draw [data-f=few]').textContent !== '', '只解鎖 C 時也要顯示提示');
            q(doc, '#page-draw .seg [data-value=current]').click();
            check(q(doc, '#page-draw [data-f=few]').textContent === '', '「目前主音」模式不應顯示提示');
          });
        });
      }),
      group('抽到的組合會設定全域主音與調式，其他分頁跟著換；不會連續抽到同一個', function (check) {
        return withApp(progressData(KEYS.slice(0, 8), {}, [], { key: 'C', mode: 'ionian' }), function (w, doc) {
          var S = w.JM.store.settings, prev = null, repeats = 0;
          for (var i = 0; i < 40; i++) {
            var e = drawN(w, doc, i % 2 ? 'review' : 'current', 1)[0];
            if (prev && prev.key === e.key && prev.mode === e.mode && e.kind === prev.kind) repeats++;
            prev = e;
            if (S.key !== e.key || S.mode !== e.mode) { check(false, '抽到 ' + e.key + ' ' + e.mode + '，但全域是 ' + S.key + ' ' + S.mode); break; }
          }
          check(true, '');
          var cur = drawN(w, doc, 'current', 80), rep = 0;
          for (var k = 1; k < cur.length; k++) if (cur[k].mode === cur[k - 1].mode) rep++;
          check(rep === 0, '「目前主音」連續抽到同一個組合 ' + rep + ' 次');
          var last = cur[cur.length - 1];
          var title = w.JM.theory.modeInfo(last.key, last.mode, S.prefs).title;
          doc.querySelector('.tab[data-tab=reference]').click();
          check(doc.getElementById('page-reference').innerText.indexOf(title) >= 0, '參考卡沒有跟著換成 ' + title);
          q(doc, '.tab[data-tab=cycle]').click();
          check(q(doc, '#page-cycle [data-f=title]').textContent === title, '循環的起點沒有跟著換成 ' + title);
          q(doc, '.tab[data-tab=drone]').click();
          var tonic = w.JM.theory.modeInfo(last.key, 'ionian', S.prefs).notes[0].name;
          check(q(doc, '#page-drone [data-f=tonic]').textContent === tonic, '持續音分頁的主音沒有跟著換成 ' + tonic);
          q(doc, '.tab[data-tab=draw]').click();
          q(doc, '#page-draw [data-go=reference]').click();
          check(w.JM.app.current === 'reference', '「看參考卡」沒有切到參考卡');
        });
      }),
      group('抽籤紀錄最多保留 200 筆（最舊的先刪）', function (check) {
        var hist = [];
        for (var i = 0; i < 199; i++) hist.push({ t: 1000 + i, key: 'C', mode: T.MODES[i % 6].id, kind: 'current' });
        return withApp(progressData(['C'], {}, hist), function (w, doc) {
          var h = w.JM.store.data.draws.history;
          check(h.length === 199, '載入 199 筆後應有 199 筆（實際 ' + h.length + '）');
          drawN(w, doc, 'current', 1);
          check(w.JM.store.data.draws.history.length === 200, '抽 1 次後應為 200 筆');
          drawN(w, doc, 'current', 5);
          h = w.JM.store.data.draws.history;
          check(h.length === 200, '超過後應維持 200 筆（實際 ' + h.length + '）');
          check(h[0].t === 1005, '應該刪掉最舊的 5 筆（第一筆時間：' + h[0].t + '）');
          check(h[199].t > 100000, '最新一筆應該是剛抽的');
          check(q(doc, '#page-draw [data-f=histCount]').textContent.indexOf('共 200 筆') === 0, '畫面上的筆數不對');
          return sleep(300).then(function () {
            check(JSON.parse(localStorage.getItem(STORE_KEY)).draws.history.length === 200, '存檔裡不是 200 筆');
          });
        });
      })
    ];
    return steps.reduce(function (p, s) { return p.then(s); }, Promise.resolve()).then(function () {
      restoreData();
      groups.forEach(function (g) { report(div, g[0], g[1], g[2]); });
    }, function (e) { restoreData(); throw e; });
  });

  /* ---------- 12. 播放時序與壞資料播放示範（需要按一下才能出聲） ---------- */
  var audioDiv;
  asyncTests.push(function () {
    audioDiv = section('12. 播放時序（循環開頭不錯拍）與壞資料下播放示範');
    audioDiv.innerHTML = '<p>瀏覽器規定要先按一下才能出聲。按下面的按鈕開始（約 2 分鐘，會發出聲音）。</p>' +
      '<button type="button" id="audio-run" style="font:inherit;font-size:22px;padding:12px 26px">▶ 開始聲音測試</button>' +
      '<p id="audio-status"></p><div id="audio-frame"></div>';
    document.getElementById('audio-run').addEventListener('click', runAudioTests);
    return Promise.resolve();
  });

  /* 開一個可以出聲的 App（已經按過「開始」、蓋板已關掉） */
  function openAudioApp(query, stored) {
    var holder = document.getElementById('audio-frame');
    return openApp(query, stored, holder).then(function (fr) {
      var w = fr.contentWindow, doc = fr.contentDocument;
      return waitFor(function () { return doc.querySelectorAll('.tab').length === TAB_COUNT && !doc.getElementById('start-btn').disabled; }, 15000, '鋼琴音色載入')
        .then(function () { return w.JM.audio.start(); })
        .then(function () { return waitFor(function () { return w.Tone.getContext().state === 'running'; }, 3000, '聲音啟動（瀏覽器可能擋住自動出聲）'); })
        .then(function () { doc.getElementById('start').classList.add('hidden'); return fr; },
          function (e) { closeApp(fr); throw e; });
    });
  }

  function runAudioTests() {
    var btn = document.getElementById('audio-run'), status = document.getElementById('audio-status');
    btn.disabled = true;
    var BPMS = [100, 132, 168, 200, 120, 152, 184, 92, 140, 176];

    /* A. 改速度 → 切分頁 → 400ms 後開始循環，重複 20 次 */
    var timingFails = [], timingCount = 0, fr;
    var chain = openAudioApp('').then(function (f) {
      fr = f;
      var w = fr.contentWindow, doc = fr.contentDocument;
      var c = Promise.resolve();
      for (var i = 0; i < 20; i++) (function (i) {
        c = c.then(function () {
          var bpm = BPMS[i % BPMS.length], beat = 60 / bpm, rec = [], clicks = [];
          status.textContent = '循環時序測試 ' + (i + 1) + '／20（' + bpm + ' BPM）';
          // 改速度（用畫面上的滑桿）
          var slider = doc.querySelector('#page-drone input[type=range][max="200"]');
          slider.value = bpm; slider.dispatchEvent(new w.Event('input', { bubbles: true }));
          // 切分頁
          doc.querySelector('.tab[data-tab=drone]').click();
          doc.querySelector('.tab[data-tab=cycle]').click();
          w.JM.audio.debug = function (e) { if (e.name === 'cycle') rec.push(e); };
          var realClick = w.JM.audio.click;
          w.JM.audio.click = function (time, down) { clicks.push({ time: time, down: !!down }); return realClick(time, down); };
          return sleep(400).then(function () {
            doc.querySelector('#page-cycle .play-btn').click();
            if (i % 2) { var t = performance.now(); while (performance.now() - t < 180) {} }   // 故意讓主執行緒忙一下
            return waitFor(function () { return rec.length >= 8 && clicks.length >= 8; }, beat * 8 * 1000 + 4000, '前 8 拍');
          }).then(function () {
            w.JM.audio.stopSequence();
            w.JM.audio.debug = null; w.JM.audio.click = realClick;
            if (w.JM.audio.drone.on) w.JM.app.droneToggle(false);
            timingCount++;
            var label = '第 ' + (i + 1) + ' 次（' + bpm + ' BPM）';
            var p = [];
            if (rec[0].ticks !== 0 || rec[0].n !== 0) p.push('第一拍的 tick 是 ' + rec[0].ticks + '（應為 0）');
            for (var k = 0; k < 8; k++) if (rec[k].n !== k) { p.push('拍子編號不連續：' + rec.slice(0, 8).map(function (r) { return r.n; }).join(',')); break; }
            for (k = 1; k < 8; k++) {
              var dt = rec[k].time - rec[k - 1].time;
              if (Math.abs(dt - beat) >= 0.002) p.push('第 ' + k + '→' + (k + 1) + ' 拍間隔 ' + (dt * 1000).toFixed(1) + 'ms（應為 ' + (beat * 1000).toFixed(1) + 'ms）');
            }
            var c8 = clicks.slice(0, 8);
            for (k = 0; k < 8; k++) {
              if (Math.abs(c8[k].time - rec[k].time) > 0.001) { p.push('節拍器第 ' + (k + 1) + ' 下時間不對（重複觸發？）'); break; }
              if (c8[k].down !== (k % 4 === 0)) { p.push('節拍器重音位置不對'); break; }
            }
            if (p.length) timingFails.push(label + '：' + p.join('；'));
            return sleep(250);
          });
        });
      })(i);
      return c.then(function () { closeApp(fr); });
    }).then(function () {
      report(audioDiv, '改速度 → 切分頁 → 400ms 後開始循環，連續 20 次：第一拍 tick 為 0、前 8 拍間隔誤差 < 2ms、節拍器不重複', timingFails, timingCount);
    }, function (e) {
      if (fr && fr.parentNode) closeApp(fr);
      totalFail++; audioDiv.insertAdjacentHTML('beforeend', '<p class="fail">❌ 循環時序測試無法執行：' + esc(e.message) + '</p>');
    });

    /* B. 每一種壞資料都能播放示範 */
    var demoFails = [], demoCount = 0;
    chain = chain.then(function () {
      var c = Promise.resolve();
      BAD_DATA.forEach(function (bd, idx) {
        c = c.then(function () {
          status.textContent = '壞資料播放示範 ' + (idx + 1) + '／' + BAD_DATA.length + '：' + bd[0];
          return openAudioApp('', bd[1]).then(function (f) {
            var w = f.contentWindow, doc = f.contentDocument, rec = [];
            w.JM.audio.debug = function (e) { if (e.name === 'demo') rec.push(e); };
            doc.querySelector('.tab[data-tab=reference]').click();
            doc.querySelector('#page-reference .play-btn').click();
            return waitFor(function () { return rec.length >= 4; }, 5000, '示範開始發聲').then(function () {
              demoCount++;
              w.JM.audio.stopSequence(); closeApp(f);
            }, function (e) { demoCount++; demoFails.push(bd[0] + '：' + e.message); closeApp(f); });
          }, function (e) { demoCount++; demoFails.push(bd[0] + '：' + e.message); });
        });
      });
      return c;
    }).then(function () {
      restoreData();
      report(audioDiv, BAD_DATA.length + ' 種不合法資料都能開啟並播放示範', demoFails, demoCount);
      status.textContent = '聲音測試完成';
      finish();
    });
  }

  function finish() {
    var o = document.getElementById('overall');
    o.className = 'summary ' + (totalFail ? 'fail' : 'pass');
    var waiting = document.getElementById('audio-run') && !document.getElementById('audio-run').disabled;
    o.textContent = totalFail ? '❌ 有 ' + totalFail + ' 組測試失敗'
      : '✅ 全部 ' + totalPass + ' 組測試通過' + (waiting ? '（第 12 項聲音測試要按按鈕才會跑）' : '');
  }
  asyncTests.reduce(function (p, fn) {
    return p.then(fn).catch(function (e) { totalFail++; out.insertAdjacentHTML('beforeend', '<p class="fail">❌ 測試執行錯誤：' + esc(e && e.message || e) + '</p>'); });
  }, document.fonts.ready).then(finish);
})();
