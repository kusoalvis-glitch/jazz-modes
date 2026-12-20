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
     回歸測試（8～12）：在隱藏的 iframe 裡開啟真正的 App 來測
     ============================================================ */
  var STORE_KEY = 'jazzModes';
  var TAB_COUNT = 8;     // 第 1 版 4 個分頁＋第 2 版的抽籤、進度＋第 3 版的聽力、ii–V–I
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
    // 第 3 版
    if (d.schema !== 2) p.push('schema=' + d.schema);
    if ([1, 2, 3, 4].indexOf(s.earLevel) < 0) p.push('earLevel=' + s.earLevel);
    if (['scale', 'phrase'].indexOf(s.earFormat) < 0) p.push('earFormat=' + s.earFormat);
    if (['112', '224'].indexOf(s.iiviForm) < 0) p.push('iiviForm=' + s.iiviForm);
    if (!d.ear || !Array.isArray(d.ear.log) || d.ear.log.length > 500) p.push('ear.log');
    else d.ear.log.forEach(function (e, i) {
      if (!e || typeof e.t !== 'number' || keyIds.indexOf(e.key) < 0 || modeIds.indexOf(e.mode) < 0 || modeIds.indexOf(e.choice) < 0 ||
        [1, 2, 3, 4].indexOf(e.level) < 0 || ['scale', 'phrase'].indexOf(e.format) < 0) p.push('ear.log[' + i + ']');
    });
    if (d.ear && Object.keys(d.ear).join() !== 'log') p.push('ear 有多餘的欄位：' + Object.keys(d.ear).join());
    return p;
  }
  function earEntry(i, extra) {
    var e = { t: 1000 + i, key: 'C', mode: T.CYCLE[i % 6], choice: T.CYCLE[(i + (i % 3 ? 0 : 1)) % 6], level: 1 + i % 4, format: i % 2 ? 'phrase' : 'scale' };
    if (extra) for (var k in extra) e[k] = extra[k];
    return e;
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
    ['進度為 null、抽籤紀錄是字串', '{"progress":null,"draws":"x","settings":{"bpm":66}}', { bpm: 66 }],
    // 第 3 版的新欄位
    ['聽力與 ii–V–I 設定不合法', '{"schema":2,"settings":{"earLevel":9,"earFormat":"song","iiviForm":"1-1-2","key":"Eb"}}', { key: 'Eb' }],
    ['聽力設定型別錯誤', '{"schema":2,"settings":{"earLevel":"2","earFormat":null,"iiviForm":224,"bpm":99}}', { bpm: 99 }],
    ['聽力作答紀錄有壞掉的項目', '{"schema":2,"ear":{"log":[' + JSON.stringify(earEntry(1)) + ',7,{"t":1,"key":"C","mode":"lydian","choice":"ionian","level":1,"format":"scale"},' +
      '{"t":2,"key":"C","mode":"ionian","choice":"ionian","level":5,"format":"scale"},{"t":3,"key":"H","mode":"ionian","choice":"ionian","level":1,"format":"scale"},' +
      '{"t":4,"key":"C","mode":"ionian","choice":"ionian","level":1,"format":"tune"}],"extra":1},"settings":{"earLevel":3}}', { earLevel: 3 }],
    ['聽力作答紀錄超過 500 筆', '{"schema":2,"ear":{"log":' + JSON.stringify(Array.apply(null, Array(620)).map(function (_, i) { return earEntry(i); })) + '}}', null],
    ['ear 是陣列、schema 是字串', '{"schema":"x","ear":[1,2],"settings":{"iiviForm":"224"}}', { iiviForm: '224' }],
    ['第 2 版的 ear 預留欄位被改壞', '{"schema":1,"ear":{"stats":5,"confusions":null},"settings":{"earFormat":"phrase"}}', { earFormat: 'phrase' }]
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
          check(cur.every(function (e) { return e.key === 'Bb'; }), '「最新主音」抽到了 B♭ 以外的主音：' + cur.map(function (e) { return e.key; }).filter(function (k) { return k !== 'Bb'; }).join(','));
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
            check(q(doc, '#page-draw [data-f=few]').textContent === '', '「最新主音」模式不應顯示提示');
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
          check(rep === 0, '「最新主音」連續抽到同一個組合 ' + rep + ' 次');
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

  /* ---------- 12. 第 3 版：ii–V–I 與聽力測驗 ---------- */
  var V = JM.iivi, E = JM.ear;
  function groupRunner(groups) {
    return function (name, fn) {
      return function () {
        var fails = [], n = { c: 0 };
        function check(ok, msg) { n.c++; if (!ok) fails.push(msg); }
        return Promise.resolve().then(function () { return fn(check); }).catch(function (e) { fails.push('執行錯誤：' + e.message); })
          .then(function () { groups.push([name, fails, n.c]); });
      };
    };
  }
  function withApp3(stored, fn) {
    return openApp('', stored).then(function (fr) {
      var w = fr.contentWindow, doc = fr.contentDocument;
      return waitFor(function () { return doc.querySelectorAll('.tab').length === TAB_COUNT; }, 5000, '分頁建立')
        .then(function () { doc.getElementById('start').classList.add('hidden'); return fn(w, doc); })
        .then(function (v) { closeApp(fr); return v; }, function (e) { closeApp(fr); throw e; });
    });
  }
  var MODE_WORDS = [];
  T.MODES.forEach(function (m) { MODE_WORDS.push(m.name); if (m.zh) MODE_WORDS.push(m.zh); });

  asyncTests.push(function () {
    var div = section('12. 第 3 版：ii–V–I 伴奏與聽力測驗');
    var groups = [], group = groupRunner(groups);
    var KEYS = T.KEYS.map(function (k) { return k.id; });
    var PREFS = [['F♯', { gbBase: 'sharp' }], ['G♭', { gbBase: 'flat' }]];

    var EXPECT_IIVI = {
      C: 'Dm7 G7 Cmaj7', G: 'Am7 D7 Gmaj7', D: 'Em7 A7 Dmaj7', F: 'Gm7 C7 Fmaj7', Bb: 'Cm7 F7 B♭maj7', Eb: 'Fm7 B♭7 E♭maj7',
      A: 'Bm7 E7 Amaj7', Ab: 'B♭m7 E♭7 A♭maj7', E: 'F♯m7 B7 Emaj7', Db: 'E♭m7 A♭7 D♭maj7', B: 'C♯m7 F♯7 Bmaj7',
      'Gb/F♯': 'G♯m7 C♯7 F♯maj7', 'Gb/G♭': 'A♭m7 D♭7 G♭maj7'
    };
    var EXPECT_TONES = {
      C: 'D F A C | G B D F | C E G B',
      Db: 'E♭ G♭ B♭ D♭ | A♭ C E♭ G♭ | D♭ F A♭ C',
      'Gb/F♯': 'G♯ B D♯ F♯ | C♯ E♯ G♯ B | F♯ A♯ C♯ E♯',
      'Gb/G♭': 'A♭ C♭ E♭ G♭ | D♭ F A♭ C♭ | G♭ B♭ D♭ F'
    };
    function eachKey(fn) {
      KEYS.forEach(function (k) {
        if (k === 'Gb') PREFS.forEach(function (p) { fn(k, p[1], 'Gb/' + p[0]); });
        else fn(k, { gbBase: 'sharp' }, k);
      });
    }

    var steps = [
      group('12 個主音的 ii–V–I 和弦與調式拼法（F♯／G♭ 兩種拼法都驗）', function (check) {
        var rows = '';
        eachKey(function (k, prefs, label) {
          var chs = V.chords(k, prefs);
          var sym = chs.map(function (c) { return c.symbol; }).join(' ');
          check(sym === EXPECT_IIVI[label], label + '：得到「' + sym + '」，應為「' + EXPECT_IIVI[label] + '」');
          var tones = chs.map(function (c) { return c.tones.map(function (n) { return n.name; }).join(' '); }).join(' | ');
          if (EXPECT_TONES[label]) check(tones === EXPECT_TONES[label], label + ' 和弦音：得到「' + tones + '」，應為「' + EXPECT_TONES[label] + '」');
          var major = T.spellScale(T.keySpellings(k, prefs).main, T.MODE_BY_ID.ionian).map(function (n) { return n.name; });
          chs.forEach(function (c, i) {
            var root = c.notes[0].name;
            check(c.modeTitle === root + ' ' + ['Dorian', 'Mixolydian', 'Ionian'][i], label + ' ' + c.symbol + ' 的調式應為 ' + root + ' ' + ['Dorian', 'Mixolydian', 'Ionian'][i] + '（得到 ' + c.modeTitle + '）');
            check(c.notes.every(function (n) { return major.indexOf(n.name) >= 0; }), label + ' ' + c.modeTitle + ' 的音不在 ' + major[0] + ' 大調音階裡：' + names(c.notes));
            check(T.validateSpelling(c.notes[0], c.mode).ok && !T.hasDouble(c.notes), label + ' ' + c.modeTitle + ' 拼法不合規則：' + names(c.notes));
            var ivs = c.tones.map(function (n) { return (n.pc - c.rootPc + 12) % 12; }).join();
            check(ivs === c.intervals.join(), label + ' ' + c.symbol + ' 音程不對：' + ivs);
            for (var j = 1; j < 4; j++) check(c.tones[j].letter === (c.tones[j - 1].letter + 2) % 7, label + ' ' + c.symbol + ' 和弦音不是隔一個字母疊上去：' + tones);
          });
          rows += '<tr><td>' + esc(label.replace('Gb/', '')) + ' 大調</td><td>' + esc(sym) + '</td><td>' + esc(chs.map(function (c) { return c.modeTitle; }).join(' → ')) + '</td><td>' + esc(tones) + '</td></tr>';
        });
        groups.detail = '<table><tr><th>主音</th><th>和弦</th><th>對應調式</th><th>和弦音</th></tr>' + rows + '</table>';
      }),
      group('伴奏聲部：左手根音、右手含三音和七音，每個聲部每次移動不超過 2 個半音（包含循環接回 ii）', function (check) {
        var worst = 0;
        eachKey(function (k, prefs, label) {
          var v = V.voicing(k, prefs);
          v.forEach(function (x) {
            var c = x.chord, pcs = x.rh.map(function (m) { return m % 12; });
            check(x.rh.length === 3 && x.rh[0] < x.rh[1] && x.rh[1] < x.rh[2], label + ' ' + c.symbol + ' 右手應為由低到高 3 個音');
            check(pcs.indexOf(c.tones[1].pc) >= 0 && pcs.indexOf(c.tones[3].pc) >= 0, label + ' ' + c.symbol + ' 右手沒有同時包含三音和七音：' + x.rhNames.join(' '));
            check(pcs.every(function (p) { return c.notes.some(function (n) { return n.pc === p; }); }), label + ' ' + c.symbol + ' 右手有調式以外的音');
            check(x.lh % 12 === c.rootPc && x.lh < x.rh[0], label + ' ' + c.symbol + ' 左手應彈根音、在右手下面');
            check(x.rh[0] >= V.RH_LOW && x.rh[2] <= V.RH_HIGH, label + ' ' + c.symbol + ' 右手超出音域');
          });
          [[0, 1], [1, 2], [2, 0]].forEach(function (p) {
            var a = v[p[0]].rh, b = v[p[1]].rh;
            for (var i = 0; i < 3; i++) {
              var mv = Math.abs(a[i] - b[i]); worst = Math.max(worst, mv);
              check(mv <= 2, label + ' ' + v[p[0]].chord.symbol + ' → ' + v[p[1]].chord.symbol + ' 第 ' + (i + 1) + ' 聲部移動 ' + mv + ' 個半音');
            }
          });
        });
        check(worst <= 2, '最大移動 ' + worst);
      }),
      group('循環排程：1–1–2 與 2–2–4 小節連續三輪，每一拍都有和弦、接縫處沒有空拍', function (check) {
        Object.keys(V.FORMS).forEach(function (form) {
          var bars = V.FORMS[form], bpl = 4 * (bars[0] + bars[1] + bars[2]), seq = [];
          for (var n = 0; n < bpl * 3; n++) {
            var b = V.beatInfo(form, n);
            if (!b) { check(false, form + ' 第 ' + n + ' 拍沒有和弦（空拍）'); continue; }
            var pos = n % bpl, expect = pos < bars[0] * 4 ? 0 : pos < (bars[0] + bars[1]) * 4 ? 1 : 2;
            check(b.chord === expect, form + ' 第 ' + n + ' 拍應是第 ' + (expect + 1) + ' 個和弦（得到 ' + (b.chord + 1) + '）');
            check(b.barStart === (pos % 4 === 0), form + ' 第 ' + n + ' 拍的小節開頭判斷錯誤');
            check(b.loopStart === (pos === 0) && b.loop === Math.floor(n / bpl), form + ' 第 ' + n + ' 拍的循環判斷錯誤');
            if (b.barStart) seq.push(['ii', 'V', 'I'][b.chord]);
          }
          var one = bars.map(function (len, i) { return Array(len + 1).join(['ii', 'V', 'I'][i] + ',').split(',').slice(0, len); }).reduce(function (a, b) { return a.concat(b); }, []);
          check(seq.join() === one.concat(one, one).join(), form + ' 每小節的和弦順序：' + seq.join(' '));
        });
      }),
      group('短句可作答性：短句一定包含正解與每個錯誤選項不同的音（驗證函式＋隨機 6000 題）', function (check) {
        var d = { progress: { unlocked: KEYS }, ear: { log: [] } }, bad = 0, n = 0, dorAeo = 0;
        for (var i = 0; i < 6000; i++) {
          var q = E.makeQuestion(d, { level: 1 + i % 4, format: 'phrase', bpm: 80 });
          var r = E.checkQuestion(q); n++;
          if (!r.ok) { bad++; if (bad <= 5) check(false, '第 ' + i + ' 題不能作答：' + r.errors.join('、') + '（' + q.answer + ' / ' + q.options.join(',') + '）'); }
          if (q.answer === 'dorian' && q.options.indexOf('aeolian') >= 0) {
            dorAeo++;
            check(q.melody.some(function (m) { return ((m.deg % 7) + 7) % 7 === 5; }), 'Dorian vs Aeolian 的短句沒有第 6 音');
          }
          var len = q.melody.length, first = q.melody[0].deg, last = q.melody[len - 1].deg;
          if (len < 6 || len > 10 || (first % 7 !== 0 && last % 7 !== 0)) check(false, '短句長度或開頭結尾不對：' + q.melody.map(function (m) { return m.deg; }).join(','));
        }
        check(bad === 0, n + ' 題中有 ' + bad + ' 題不能作答');
        check(dorAeo > 50, 'Dorian vs Aeolian 的題目太少（' + dorAeo + '），測不到');
        for (i = 0; i < 600; i++) {
          var qs = E.makeQuestion(d, { level: 1 + i % 4, format: 'scale', bpm: 80 });
          if (!E.checkQuestion(qs).ok) { check(false, '音階題不能作答：' + E.checkQuestion(qs).errors.join('、')); break; }
        }
        for (var L = 6; L <= 10; L++) {
          var fb = E.fallbackPhrase(L).map(function (x) { return ((x % 7) + 7) % 7; });
          check([2, 5, 6].every(function (k) { return fb.indexOf(k) >= 0; }), '備用短句（' + L + ' 個音）沒有包含第 3、6、7 音');
        }
        // 驗證函式本身要抓得到錯：故意做壞的題目
        function fake(answer, options, degs, level) {
          return { answer: answer, options: options, level: level || 2, format: 'phrase', tonicMidi: 60,
            melody: degs.map(function (x, i) { return { deg: x, start: i * 2, len: 2 }; }) };
        }
        var noSixth = fake('dorian', ['dorian', 'aeolian'], [0, 1, 2, 3, 4, 3, 2, 0]);
        var r1 = E.checkQuestion(noSixth);
        check(!r1.ok && r1.errors.join().indexOf('第 6') >= 0, 'Dorian vs Aeolian 沒有第 6 音的短句應該判定為不能作答（' + r1.errors.join('、') + '）');
        check(E.checkQuestion(fake('dorian', ['dorian', 'aeolian'], [0, 1, 2, 5, 4, 3, 2, 0])).ok, '有第 6 音的短句應該判定為可以作答');
        var four = fake('ionian', ['ionian', 'mixolydian', 'dorian', 'aeolian'], [0, 1, 2, 3, 4, 6, 7], 3);
        var r2 = E.checkQuestion(four);
        check(!r2.ok && r2.errors.join().indexOf('Aeolian') >= 0, '四選一缺少第 6 音時應指出跟 Aeolian 分不出來');
        check(!E.checkQuestion(fake('dorian', ['dorian', 'aeolian'], [0, 5, 0, 5, 0])).ok, '只有 5 個音的短句應判定不合格');
        check(!E.checkQuestion(fake('dorian', ['dorian', 'aeolian'], [1, 2, 5, 4, 3, 2])).ok, '沒有以主音開始或結束的短句應判定不合格');
        check(E.requiredDegrees('dorian', ['dorian', 'aeolian']).join() === '5', 'Dorian vs Aeolian 的差異音應為第 6 音');
        check(E.requiredDegrees('ionian', T.CYCLE).join() === '2,5,6', 'Ionian 六選一的差異音應為第 3、6、7 音');
      }),
      group('出題：主音只從已解鎖的主音挑，調式平均隨機（不依答錯率調整），難度的選項數正確', function (check) {
        var unl = ['C', 'G', 'D'];
        var wrongLog = []; for (var i = 0; i < 400; i++) wrongLog.push({ t: i, key: 'C', mode: 'dorian', choice: 'aeolian', level: 1, format: 'scale' });
        var d = { progress: { unlocked: unl }, ear: { log: wrongLog } };
        var cnt = {}, kc = {}, pairs = {}, N = 6000;
        for (i = 0; i < N; i++) {
          var lv = 1 + i % 4, q = E.makeQuestion(d, { level: lv, format: i % 2 ? 'phrase' : 'scale', bpm: 80 });
          cnt[q.answer] = (cnt[q.answer] || 0) + 1; kc[q.key] = (kc[q.key] || 0) + 1;
          if (unl.indexOf(q.key) < 0) { check(false, '抽到未解鎖的主音 ' + q.key); break; }
          var r = E.checkQuestion(q);
          if (!r.ok) { check(false, '第 ' + lv + ' 級題目不合格：' + r.errors.join('、')); break; }
          check(q.options.length === [2, 2, 4, 6][lv - 1], '第 ' + lv + ' 級的選項數應為 ' + [2, 2, 4, 6][lv - 1]);
          if (lv === 2) pairs[q.options.join()] = 1;
        }
        T.CYCLE.forEach(function (m) {
          check(Math.abs(cnt[m] - N / 6) < 120, m + ' 當正解的次數 ' + cnt[m] + '（應接近 ' + N / 6 + '；Dorian 答錯很多次也不應變多）');
        });
        unl.forEach(function (k) { check(Math.abs(kc[k] - N / 3) < 200, k + ' 被選到 ' + kc[k] + ' 次（應接近 ' + N / 3 + '）'); });
        check(Object.keys(pairs).length === 15, '第 2 級應出現全部 15 種兩兩組合（實際 ' + Object.keys(pairs).length + '）');
        var q1 = E.makeQuestion(d, { level: 1, format: 'phrase', bpm: 80 });
        check(JSON.stringify(E.render(q1, q1.answer)) === JSON.stringify(E.render(q1, q1.answer)), '同一題彈兩次的內容應完全相同');
        check(E.makeQuestion(d, { level: 1, format: 'scale', bpm: 300 }).bpm === 120, '題目速度最快 120');
      }),
      group('混淆矩陣、答對率、最常混淆的三組；同一題只能作答一次；紀錄最多 500 題', function (check) {
        function L(mode, choice) { return { t: 1, key: 'C', mode: mode, choice: choice, level: 4, format: 'scale' }; }
        var log = [L('dorian', 'aeolian'), L('dorian', 'aeolian'), L('dorian', 'aeolian'), L('aeolian', 'dorian'), L('aeolian', 'dorian'),
          L('ionian', 'mixolydian'), L('ionian', 'mixolydian'), L('mixolydian', 'ionian'), L('mixolydian', 'ionian'),
          L('harmonic', 'melodic'), L('melodic', 'harmonic'), L('melodic', 'harmonic'), L('melodic', 'harmonic'),
          L('ionian', 'ionian'), L('dorian', 'dorian'), L('dorian', 'dorian'), L('melodic', 'melodic'), L('aeolian', 'ionian')];
        var mx = E.matrix(log);
        check(mx.m.dorian.aeolian === 3 && mx.m.aeolian.dorian === 2 && mx.m.melodic.harmonic === 3 && mx.m.harmonic.melodic === 1, '矩陣的次數不對');
        check(mx.m.dorian.dorian === 2 && mx.m.ionian.ionian === 1 && mx.m.aeolian.ionian === 1 && mx.m.ionian.dorian === 0, '矩陣對角線或其他格子不對');
        check(mx.total.dorian === 5 && mx.correct.dorian === 2 && Math.abs(mx.rate.dorian - 0.4) < 1e-9, 'Dorian 答對率應為 2/5');
        check(mx.total.ionian === 3 && Math.abs(mx.rate.ionian - 1 / 3) < 1e-9, 'Ionian 答對率應為 1/3');
        check(mx.rate.harmonic === 0 && mx.total.harmonic === 1, 'Harmonic Minor 答對率應為 0/1');
        var sum = 0; T.CYCLE.forEach(function (a) { T.CYCLE.forEach(function (b) { sum += mx.m[a][b]; }); });
        check(sum === log.length, '矩陣總和應等於作答數');
        var top = E.topConfusions(log, 3).map(function (p) { return p.a + '↔' + p.b + '=' + p.total + '(' + p.ab + '/' + p.ba + ')'; }).join(' ');
        // Dorian↔Aeolian 5、Ionian↔Mixolydian 4、Harmonic↔Melodic 4（同分依循環順序：Ionian 在前）
        check(top === 'dorian↔aeolian=5(3/2) ionian↔mixolydian=4(2/2) harmonic↔melodic=4(1/3)', '最常混淆的三組應依次數排序、同分依循環順序：' + top);
        check(E.topConfusions([L('ionian', 'ionian')], 3).length === 0, '全部答對時不應列出混淆');
        check(E.matrix([]).rate.ionian === null, '沒有作答時答對率應為「—」');
        // 只能作答一次
        var d = { progress: { unlocked: ['C'] }, ear: { log: [] } };
        var q = E.makeQuestion(d, { level: 2, format: 'scale', bpm: 80 });
        var first = E.answer(d, q, q.options[0]);
        check(!!first && d.ear.log.length === 1, '第一次作答應記錄');
        check(E.answer(d, q, q.options[1]) === null && E.answer(d, q, q.options[0]) === null && d.ear.log.length === 1, '同一題再按一次不應重複計分');
        check(q.choice === q.options[0], '第二次按不應改掉答案');
        // 500 筆上限
        for (var i = 0; i < 520; i++) { var qq = E.makeQuestion(d, { level: 1, format: 'scale', bpm: 80 }); E.answer(d, qq, qq.options[0], 10000 + i); }
        check(d.ear.log.length === 500, '超過後應保留 500 筆（實際 ' + d.ear.log.length + '）');
        check(d.ear.log[0].t === 10020 && d.ear.log[499].t === 10519, '應該刪掉最舊的紀錄');
      }),
      group('資料移轉：第 2 版的存檔升級到第 3 版，舊資料全部保留、新欄位補上預設值', function (check) {
        var v2 = { schema: 1, settings: { key: 'A', mode: 'dorian', bpm: 132, droneOctave: 3, droneTimbre: 'pad', padType: 'organ', droneVol: 0.3, demoVol: 0.5,
          metronome: false, barsPerMode: 2, direction: -1, compareA: 'dorian', compareB: 'aeolian', compareWhat: 'both', drawKind: 'review',
          prefs: { gbBase: 'flat', forceOriginal: { Db: true }, chords: { dorian: 'm6', melodic: 'm(maj7)' } } },
          layout: { drone: { info: { x: 10, y: 20 } } }, tilt: { 'drone.info': 2 }, ui: { homeTipDismissed: true },
          progress: { unlocked: ['C', 'G', 'D'], checklist: { C: { ionian: true }, D: { dorian: true } } },
          draws: { history: [{ t: 5, key: 'G', mode: 'dorian', kind: 'review' }] }, ear: { stats: {}, confusions: {} } };
        var raw = JSON.stringify(v2);
        return withApp3(raw, function (w, doc) {
          var st = w.JM.store, d = st.data;
          check(st.migratedFrom === 1, '應該從 schema 1 移轉（實際 ' + st.migratedFrom + '）');
          check(st.fixedFields.length === 0, '合法的第 2 版資料不應被當成壞資料修正：' + st.fixedFields.join('、'));
          check(d.schema === 2, 'schema 應升到 2');
          Object.keys(v2.settings).forEach(function (k) {
            check(JSON.stringify(d.settings[k]) === JSON.stringify(v2.settings[k]), '設定 ' + k + ' 被改掉了：' + JSON.stringify(d.settings[k]));
          });
          ['ui', 'progress', 'draws'].forEach(function (k) {
            check(JSON.stringify(d[k]) === JSON.stringify(v2[k]), k + ' 沒有完整保留：' + JSON.stringify(d[k]));
          });
          // 便利貼位置與傾斜：App 啟動時會替新的便利貼補上傾斜角度，所以只檢查舊的有沒有保留
          check(JSON.stringify(d.layout.drone) === JSON.stringify(v2.layout.drone), '便利貼位置沒有保留：' + JSON.stringify(d.layout.drone));
          check(d.tilt['drone.info'] === 2, '便利貼傾斜角度沒有保留');
          check(d.settings.earLevel === 1 && d.settings.earFormat === 'scale' && d.settings.iiviForm === '112', '新設定沒有補上預設值');
          check(JSON.stringify(d.ear) === '{"log":[]}', 'ear 應改成 { log: [] }（實際 ' + JSON.stringify(d.ear) + '）');
          check(!settingsProblems(d).length, '移轉後的資料不合法：' + settingsProblems(d).join('、'));
          w.JM.store.save();
          return sleep(300).then(function () {
            var saved = JSON.parse(localStorage.getItem(STORE_KEY));
            check(saved.schema === 2 && saved.settings.key === 'A' && saved.progress.unlocked.join() === 'C,G,D' && saved.draws.history.length === 1,
              '存回去的資料不對');
          });
        }).then(function () {
          // 第 1 版的資料（沒有 schema、沒有進度和抽籤）
          return withApp3('{"settings":{"key":"E","bpm":90}}', function (w) {
            var d = w.JM.store.data;
            check(w.JM.store.migratedFrom === 1 && d.schema === 2 && d.settings.key === 'E' && d.settings.bpm === 90, '第 1 版資料移轉失敗');
            check(!settingsProblems(d).length, '第 1 版資料移轉後不合法：' + settingsProblems(d).join('、'));
          });
        }).then(function () {
          return withApp3(undefined, function (w) {
            check(w.JM.store.migratedFrom === null && w.JM.store.data.schema === 2, '沒有存檔時應直接是 schema 2');
          });
        });
      }),
      group('聽力測驗畫面：作答前不洩漏答案、只能作答一次、只出已解鎖的主音', function (check) {
        var stored = JSON.stringify({ schema: 2, progress: { unlocked: KEYS, checklist: {} }, settings: { earLevel: 4, earFormat: 'phrase' } });
        return withApp3(stored, function (w, doc) {
          var pg = doc.getElementById('page-ear'), d = w.JM.store.data;
          doc.querySelector('.tab[data-tab=ear]').click();
          var levels = [1, 2, 3, 4], seen = {};
          for (var i = 0; i < 48; i++) {
            if (i % 12 === 0) { pg.querySelector('.ear-levels [data-value="' + levels[i / 12] + '"]').click(); pg.querySelector('[data-value=' + (i % 24 ? 'scale' : 'phrase') + ']').click(); }
            var statsBefore = pg.querySelector('[data-item=stats]').innerHTML;
            pg.querySelector(i === 0 ? '[data-act=play]' : '[data-act=next]').click();
            var q = w.JM.earDebug.question;
            seen[q.key + q.answer] = 1;
            // 1. 作答前：除了選項按鈕，題目便利貼和鍵盤圖都不能出現調式名稱
            var quiz = pg.querySelector('[data-item=quiz]');
            var text = Array.prototype.filter.call(quiz.querySelectorAll('.content > *'), function (el) { return el.dataset.f !== 'opts'; })
              .map(function (el) { return el.textContent; }).join(' ');
            var leaked = MODE_WORDS.filter(function (wd) { return text.indexOf(wd) >= 0; });
            if (leaked.length) check(false, '第 ' + (i + 1) + ' 題作答前畫面出現：' + leaked.join('、') + '（' + text + '）');
            var title = pg.querySelector('[data-f=qTitle]').textContent;
            if (title !== '主音：' + w.JM.theory.keyLabel(q.key, w.JM.store.settings.prefs)) check(false, '標題應只寫主音（跟調式無關的拼法）：' + title);
            var kbMarks = pg.querySelectorAll('.kb-mark.on, .kb-mark.char, .kb-mark.tonic, .kb-mark.diff, .kb-mark.note, .kb-mark.lh, .kb-arrow.on').length;
            var kbText = Array.prototype.map.call(pg.querySelectorAll('.kb-label'), function (t) { return t.textContent; }).join('');
            if (kbMarks || kbText) check(false, '第 ' + (i + 1) + ' 題作答前鍵盤圖有標示（' + kbMarks + ' 個記號、文字「' + kbText + '」）');
            var opts = pg.querySelectorAll('[data-opt]');
            var cls = Array.prototype.map.call(opts, function (b) { return b.className; });
            if (cls.some(function (c) { return c !== cls[0]; })) check(false, '作答前選項按鈕的樣子不一樣：' + cls.join(' / '));
            var html = pg.innerHTML;
            if (html.split(q.answer).length - 1 !== 1) check(false, '作答前頁面原始碼裡出現正解的代號 ' + (html.split(q.answer).length - 1) + ' 次（應只有選項按鈕 1 次）');
            if (pg.querySelector('[data-item=stats]').innerHTML !== statsBefore) check(false, '出題後統計卡變了（可能洩漏答案）');
            if (!pg.querySelector('[data-act=next]').disabled) check(false, '作答前「下一題」應該不能按');
            if (pg.querySelector('[data-f=hint]').textContent) check(false, '作答前提示文字應為空白');
            // 2. 作答：連按兩次、再按別的選項，都只算一次
            var before = d.ear.log.length;
            var pickOpt = q.options[i % q.options.length], other = q.options.filter(function (o) { return o !== pickOpt; })[0];
            pg.querySelector('[data-opt=' + pickOpt + ']').click();
            pg.querySelector('[data-opt=' + pickOpt + ']').click();
            pg.querySelector('[data-opt=' + other + ']').click();
            if (d.ear.log.length !== before + 1) check(false, '第 ' + (i + 1) + ' 題按了三次，紀錄增加 ' + (d.ear.log.length - before) + ' 筆（應為 1）');
            if (q.choice !== pickOpt) check(false, '答案被後來的點擊改掉了');
            var last = d.ear.log[d.ear.log.length - 1];
            if (last.mode !== q.answer || last.choice !== pickOpt || last.key !== q.key) check(false, '紀錄內容不對');
            // 3. 作答後顯示正解
            if (!pg.querySelector('[data-opt=' + q.answer + '].correct')) check(false, '作答後沒有標出正解');
            if (pg.querySelector('[data-f=qTitle]').textContent !== w.JM.theory.modeInfo(q.key, q.answer, w.JM.store.settings.prefs).title) check(false, '作答後標題應顯示正解');
            if (!pg.querySelectorAll('.kb-mark.on').length) check(false, '作答後鍵盤應顯示組成音');
            // 鍵盤範圍：這一題的範圍（C 或 F 起、17 個白鍵），作答前後不變，所有選項的音都在範圍內
            var kb = w.JM.earDebug.kb, rg = w.JM.ear.displayRange(q), svgKb = pg.querySelector('.kb');
            if (kb.low !== rg.low || kb.high !== rg.high || svgKb.dataset.low !== String(rg.low)) check(false, '第 ' + (i + 1) + ' 題鍵盤範圍不是這一題的範圍');
            if ([0, 5].indexOf(kb.low % 12) < 0) check(false, '鍵盤範圍應從 C 或 F 開始（實際 ' + kb.low + '）');
            if (pg.querySelectorAll('.kb-white').length !== 17) check(false, '鍵盤應固定 17 個白鍵（實際 ' + pg.querySelectorAll('.kb-white').length + '）');
            var outside = w.JM.ear.allMidis(q).filter(function (m) { return !kb.inRange(m); });
            if (outside.length) check(false, '第 ' + (i + 1) + ' 題有音不在鍵盤範圍：' + outside.join(','));
            // 作答後，旋律音一直標在鍵盤上
            var dots = Array.prototype.map.call(pg.querySelectorAll('.kb-mark.note'), function (m) { return +m.dataset.midi; }).sort(function (a, b) { return a - b; });
            var mel = w.JM.ear.render(q, q.answer).map(function (n) { return n.midi; }).filter(function (m, k, a) { return a.indexOf(m) === k; }).sort(function (a, b) { return a - b; });
            if (dots.join() !== mel.join()) check(false, '作答後鍵盤上的旋律音標示不對（應為 ' + mel.join(',') + '，實際 ' + dots.join(',') + '）');
            if (pg.querySelector('.kb-arrow.on')) check(false, '所有音都在範圍內時不應出現箭頭');
          }
          check(true, '');
          check(d.ear.log.length === 48, '48 題應有 48 筆紀錄（實際 ' + d.ear.log.length + '）');
          var mx = w.JM.ear.matrix(d.ear.log), cells = pg.querySelectorAll('.ear-matrix td.em-diag');
          check(pg.querySelector('[data-f=statTitle]').textContent.indexOf('最近 48 題') >= 0, '統計卡的題數沒有更新');
          check(cells.length === 6 && String(mx.m.ionian.ionian || '') === cells[0].textContent, '統計卡的矩陣跟計算結果不一致');
          return sleep(300).then(function () {
            check(JSON.parse(localStorage.getItem(STORE_KEY)).ear.log.length === 48, '作答紀錄沒有存起來');
          });
        }).then(function () {
          return withApp3(JSON.stringify({ schema: 2, progress: { unlocked: ['C', 'G'], checklist: {} } }), function (w, doc) {
            var pg = doc.getElementById('page-ear'), keys = {};
            doc.querySelector('.tab[data-tab=ear]').click();
            for (var i = 0; i < 40; i++) {
              pg.querySelector(i === 0 ? '[data-act=play]' : '[data-act=next]').click();
              var q = w.JM.earDebug.question; keys[q.key] = 1;
              pg.querySelector('[data-opt=' + q.options[0] + ']').click();
            }
            check(Object.keys(keys).sort().join() === 'C,G', '只解鎖 C、G 時應只出 C、G（實際 ' + Object.keys(keys).join(',') + '）');
          });
        });
      }),
      group('重設統計：先確認；取消不動、確定後清空；紀錄最多 500 題', function (check) {
        var log = []; for (var i = 0; i < 499; i++) log.push(earEntry(i));
        return withApp3(JSON.stringify({ schema: 2, ear: { log: log } }), function (w, doc) {
          var pg = doc.getElementById('page-ear'), d = w.JM.store.data;
          doc.querySelector('.tab[data-tab=ear]').click();
          check(d.ear.log.length === 499, '載入 499 筆後應有 499 筆');
          for (var k = 0; k < 2; k++) {
            pg.querySelector(k === 0 ? '[data-act=play]' : '[data-act=next]').click();
            var q = w.JM.earDebug.question;
            pg.querySelector('[data-opt=' + q.options[0] + ']').click();
          }
          check(d.ear.log.length === 500 && d.ear.log[0].t === 1001, '超過 500 筆應刪掉最舊的（第一筆 t=' + d.ear.log[0].t + '）');
          pg.querySelector('[data-act=reset-stats]').click();
          var cancel = doc.querySelector('.overlay.confirm [data-ok="0"]');
          check(!!cancel, '按「重設統計」沒有跳出確認便利貼');
          check(doc.querySelector('.overlay.confirm').textContent.indexOf('500 題') >= 0, '確認便利貼應寫出會清除幾題');
          if (cancel) cancel.click();
          return sleep(50).then(function () {
            check(d.ear.log.length === 500, '按取消後紀錄被清掉了');
            pg.querySelector('[data-act=reset-stats]').click();
            doc.querySelector('.overlay.confirm [data-ok="1"]').click();
            return sleep(300);
          }).then(function () {
            check(d.ear.log.length === 0, '確定後紀錄沒有清空');
            check(pg.querySelector('[data-f=statTitle]').textContent.indexOf('最近 0 題') >= 0, '統計卡沒有歸零');
            check(JSON.parse(localStorage.getItem(STORE_KEY)).ear.log.length === 0, '清空沒有存起來');
            check(d.progress.unlocked.join() === 'C', '重設統計不應影響進度');
          });
        });
      }),
      group('ii–V–I 畫面：12 個主音都能選（不受解鎖限制）、和弦與調式同步顯示、G♭ 沿用 F♯/G♭ 切換', function (check) {
        return withApp3(JSON.stringify({ schema: 2, progress: { unlocked: ['C'], checklist: {} }, settings: { key: 'C' } }), function (w, doc) {
          var pg = doc.getElementById('page-iivi');
          doc.querySelector('.tab[data-tab=iivi]').click();
          function f(x) { return pg.querySelector('[data-f=' + x + ']').textContent; }
          check(f('chord') === 'Dm7' && f('mode') === 'D Dorian', 'C 大調一開始應顯示 Dm7 → D Dorian（實際 ' + f('chord') + ' → ' + f('mode') + '）');
          check(f('prog').indexOf('Dm7') >= 0 && f('prog').indexOf('G7') >= 0 && f('prog').indexOf('Cmaj7') >= 0 && f('prog').indexOf('G Mixolydian') >= 0 && f('prog').indexOf('C Ionian') >= 0, '和弦進行卡內容不對：' + f('prog'));
          var marks = pg.querySelectorAll('.kb-mark.on'), charMarks = pg.querySelectorAll('.kb-mark.char');
          var charText = Array.prototype.map.call(charMarks, function (m) { return m.querySelector('.kb-label').textContent; });
          check(marks.length === 24, 'D Dorian 在 C2～E5 應標出 24 個組成音（實際 ' + marks.length + '）');
          check(charText.length === 3 && charText.every(function (t) { return t === 'B'; }), 'D Dorian 的特徵音應標在 B（C2～E5 有 3 個；實際：' + charText.join(',') + '）');
          check(f('voice').indexOf('左手 D') === 0, '左手應彈根音 D：' + f('voice'));
          var kbSvg = pg.querySelector('.kb');
          check(kbSvg.dataset.low === '36' && kbSvg.dataset.high === '76', 'ii–V–I 鍵盤應為 C2～E5（實際 ' + kbSvg.dataset.low + '～' + kbSvg.dataset.high + '）');
          var v0 = w.JM.iivi.voicing('C', w.JM.store.settings.prefs)[0];
          var lhKeys = Array.prototype.map.call(pg.querySelectorAll('.kb-mark.lh'), function (m) { return +m.dataset.midi; });
          var dotKeys = Array.prototype.map.call(pg.querySelectorAll('.kb-mark.note'), function (m) { return +m.dataset.midi; }).sort(function (a, b) { return a - b; });
          check(lhKeys.join() === String(v0.lh), '左手根音應用綠筆框在 ' + v0.lh + '（實際 ' + lhKeys.join(',') + '）');
          check(dotKeys.join() === v0.rh.join(), '右手和弦應標在 ' + v0.rh.join(',') + '（實際 ' + dotKeys.join(',') + '）');
          check(!pg.querySelector('.kb-arrow.on'), 'ii–V–I 的音都在範圍內，不應出現箭頭');
          pg.querySelector('.key-chip').click();
          var pop = doc.querySelectorAll('.popover.keys .btn');
          check(pop.length === 12 && Array.prototype.every.call(pop, function (b) { return !b.disabled; }), '主音選單應有 12 個可以按的主音');
          Array.prototype.filter.call(pop, function (b) { return b.textContent.indexOf('G♭') >= 0; })[0].click();
          check(w.JM.store.settings.key === 'Gb', '選 F♯/G♭ 沒有成功（只解鎖 C 也應該能選）');
          var flat = w.JM.store.settings.prefs.gbBase === 'flat';
          check(f('chord') === (flat ? 'A♭m7' : 'G♯m7') && f('mode') === (flat ? 'A♭ Dorian' : 'G♯ Dorian'), 'F♯/G♭ 大調的 ii 和弦不對：' + f('chord') + ' ' + f('mode'));
          var sw = pg.querySelector('[data-spell=base]');
          check(!!sw, 'F♯/G♭ 時應有切換拼法的按鈕');
          if (sw) sw.click();
          var flat2 = w.JM.store.settings.prefs.gbBase === 'flat';
          check(flat2 !== flat, '按了切換拼法沒有改變設定');
          check(f('prog').indexOf(flat2 ? 'A♭m7' : 'G♯m7') >= 0 && f('prog').indexOf(flat2 ? 'D♭7' : 'C♯7') >= 0 && f('prog').indexOf(flat2 ? 'G♭maj7' : 'F♯maj7') >= 0, '切換後和弦拼法不對：' + f('prog'));
          check(doc.querySelector('#page-reference').textContent.indexOf(flat2 ? 'G♭' : 'F♯') >= 0, '其他分頁的 F♯/G♭ 拼法沒有跟著換');
          pg.querySelector('[data-value="224"]').click();
          check(w.JM.store.settings.iiviForm === '224' && f('prog').indexOf('4 小節') >= 0, '切換 2–2–4 小節沒有生效');
        });
      }),
      group('鍵盤音域（聽力）：12 主音 × 4 級 × 2 種形式，每種 200 題，所有選項彈出來的音 100% 在這一題的鍵盤範圍內', function (check) {
        var KB = JM.keyboard, total = 0, bad = 0, badRange = 0, rows = '';
        function whites(lo, hi) { var n = 0; for (var m = lo; m <= hi; m++) if (KB.isWhite(m)) n++; return n; }
        KEYS.forEach(function (k) {
          var d = { progress: { unlocked: [k] }, ear: { log: [] } }, kbad = 0, lows = {};
          [1, 2, 3, 4].forEach(function (lv) {
            ['scale', 'phrase'].forEach(function (fmt) {
              for (var i = 0; i < 200; i++) {
                var q = E.makeQuestion(d, { level: lv, format: fmt, bpm: 80 }), rg = E.displayRange(q);
                total++; lows[rg.low] = 1;
                if ([0, 5].indexOf(rg.low % 12) < 0 || whites(rg.low, rg.high) !== 17 || !KB.isWhite(rg.high)) {
                  badRange++; if (badRange <= 3) check(false, k + ' 範圍不是從 C 或 F 起的 17 個白鍵：' + rg.low + '～' + rg.high);
                }
                var out = E.allMidis(q).filter(function (m) { return m < rg.low || m > rg.high; });
                if (out.length) { bad++; kbad++; if (bad <= 5) check(false, k + ' 第 ' + lv + ' 級' + (fmt === 'phrase' ? '短句' : '音階') + '：' + out.join(',') + ' 不在 ' + rg.low + '～' + rg.high); }
              }
            });
          });
          rows += '<tr><td>' + esc(T.keyLabel(k, { gbBase: 'sharp' })) + '</td><td>1600</td><td>' + (1600 - kbad) + '</td><td>' +
            Object.keys(lows).map(function (l) { return T.midiName ? T.midiName(+l) : l; }).join('、') + '</td></tr>';
        });
        check(bad === 0, total + ' 題中有 ' + bad + ' 題有音超出範圍');
        check(badRange === 0, badRange + ' 題的範圍不合規則');
        check(total === 12 * 4 * 2 * 200, '題數應為 19200（實際 ' + total + '）');
        groups.detail2 = '<table><tr><th>主音</th><th>題數</th><th>全部在範圍內</th><th>用到的起始音（MIDI）</th></tr>' + rows + '</table>';
        // 輔助函式本身
        var r1 = KB.rangeFor([60, 64, 67]);
        check(r1.low === 60 && r1.high === 88, 'C4～G4 應顯示 C4 起的 17 個白鍵（C4～E6）：' + r1.low + '～' + r1.high);
        var r2 = KB.rangeFor([59, 62]);
        check(r2.low === 53, 'B3 起的音應從 F3 開始：' + r2.low);
        var r3 = KB.rangeFor([36, 100]);
        check(r3.low === 36 && r3.high < 100, '包不下時應從最低音附近開始（超出的由箭頭提示）');
      }),
      group('鍵盤音域（ii–V–I）：12 主音 × 2 種和弦長度，左右手所有的音 100% 在 C2～E5 內', function (check) {
        var n = 0, bad = [];
        eachKey(function (k, prefs, label) {
          Object.keys(V.FORMS).forEach(function (form) {
            var voi = V.voicing(k, prefs);
            var bpl = 4 * V.FORMS[form].reduce(function (a, b) { return a + b; }, 0);
            for (var b = 0; b < bpl * 2; b++) {
              var bi = V.beatInfo(form, b);
              if (!bi.barStart) continue;
              var v = voi[bi.chord];
              [v.lh].concat(v.rh).forEach(function (m) {
                n++;
                if (m < V.KB_LOW || m > V.KB_HIGH) bad.push(label + ' ' + form + ' ' + v.chord.symbol + '：' + m);
              });
            }
          });
        });
        check(V.KB_LOW === 36 && V.KB_HIGH === 76, 'ii–V–I 鍵盤應為 C2（36）～E5（76）');
        check(!bad.length, n + ' 個音中有 ' + bad.length + ' 個超出範圍：' + bad.slice(0, 5).join('、'));
        check(n > 0, '');
      }),
      group('鍵盤元件：可指定音域；超出範圍的音在左右邊緣顯示箭頭，不會靜悄悄消失', function (check) {
        var holder = document.createElement('div');
        holder.style.cssText = 'width:600px;position:absolute;left:-9999px;top:0';
        document.body.appendChild(holder);
        try {
          var def = JM.keyboard.create(holder, 3);
          check(def.low === 60 && def.high === 83 && holder.querySelectorAll('.kb-white').length === 14, '不指定音域時應為 C4～B5（14 個白鍵）');
          holder.innerHTML = '';
          var kb = JM.keyboard.create(holder, 3, { low: 36, high: 76 });
          check(holder.querySelectorAll('.kb-white').length === 24 && kb.inRange(36) && kb.inRange(76) && !kb.inRange(35) && !kb.inRange(77), 'C2～E5 應有 24 個白鍵');
          function arrows() { return ['left', 'right'].filter(function (s) { return holder.querySelector('.kb-arrow.' + s).classList.contains('on'); }).join(','); }
          kb.render({ names: {}, scale: [], char: [], tonic: -1, red: [], notes: [40, 60, 70] });
          check(arrows() === '', '音都在範圍內時不應有箭頭');
          check(holder.querySelectorAll('.kb-mark.note').length === 3, '彈到的音應標 3 個墨點');
          kb.render({ names: {}, scale: [], char: [], tonic: -1, red: [], notes: [30, 60] });
          check(arrows() === 'left', '有比範圍低的音時，左邊應出現箭頭（實際：' + arrows() + '）');
          kb.render({ names: {}, scale: [], char: [], tonic: -1, red: [], notes: [60], lh: [90] });
          check(arrows() === 'right', '有比範圍高的音時，右邊應出現箭頭（實際：' + arrows() + '）');
          kb.render({ names: {}, scale: [], char: [], tonic: -1, red: [], notes: [], lh: [38] });
          check(holder.querySelectorAll('.kb-mark.lh').length === 1 && holder.querySelector('.kb-mark.lh').dataset.midi === '38', '左手根音應用綠筆框標在 38');
          kb.render({ names: {}, scale: [], char: [], tonic: -1, red: [] });
          kb.sweep(20, 400);
          check(holder.querySelector('.kb-arrow.left').classList.contains('flash'), '播放超出範圍的音時，左邊箭頭應閃一下');
          kb.sweep(60, 400);
          check(!holder.querySelector('.kb-arrow.right').classList.contains('flash'), '範圍內的音不應讓箭頭閃');
          check(kb.setRange(53, 81) === true && kb.low === 53 && holder.querySelectorAll('.kb-white').length === 17 && holder.querySelectorAll('svg').length === 1, '換範圍後應重畫成 F3～A5 的 17 個白鍵');
          check(kb.setRange(53, 81) === false, '範圍一樣時不應重畫');
        } finally { document.body.removeChild(holder); }
      }),
      group('聽力測驗不會連續出同一題（主音＋正解）；只解鎖一個主音、音階形式也一樣', function (check) {
        function run(keys, fmt, N, usePrev) {
          var d = { progress: { unlocked: keys }, ear: { log: [] } }, prev = null, rep = 0, cnt = {};
          for (var i = 0; i < N; i++) {
            var q = E.makeQuestion(d, { level: 1 + i % 4, format: fmt, bpm: 80, prev: usePrev ? prev : null });
            if (prev && prev.key === q.key && prev.answer === q.answer) rep++;
            cnt[q.answer] = (cnt[q.answer] || 0) + 1;
            prev = { key: q.key, answer: q.answer };
          }
          return { rep: rep, cnt: cnt };
        }
        var before = run(['C'], 'scale', 3000, false);
        check(before.rep > 300, '（對照組）不避開時應該常常重複，實際 ' + before.rep + ' 次');
        var one = run(['C'], 'scale', 3000, true);
        check(one.rep === 0, '只解鎖 C、音階形式 3000 題：和上一題相同 ' + one.rep + ' 次（應為 0）');
        T.CYCLE.forEach(function (m) { check(Math.abs(one.cnt[m] - 500) < 100, m + ' 當正解 ' + one.cnt[m] + ' 次（應接近 500，仍是平均隨機）'); });
        check(run(['C'], 'phrase', 3000, true).rep === 0, '短句形式也不應連續同題');
        check(run(KEYS, 'scale', 3000, true).rep === 0, '解鎖 12 個主音時也不應連續同題');
        return withApp3(JSON.stringify({ schema: 2, progress: { unlocked: ['C'], checklist: {} }, settings: { earFormat: 'scale', earLevel: 2 } }), function (w, doc) {
          var pg = doc.getElementById('page-ear'), prev = null, rep = 0;
          doc.querySelector('.tab[data-tab=ear]').click();
          for (var i = 0; i < 80; i++) {
            pg.querySelector(i === 0 ? '[data-act=play]' : '[data-act=next]').click();
            var q = w.JM.earDebug.question;
            if (prev && prev.key === q.key && prev.answer === q.answer) rep++;
            prev = { key: q.key, answer: q.answer };
            pg.querySelector('[data-opt=' + q.options[0] + ']').click();
          }
          check(rep === 0, '畫面上按「下一題」80 次，有 ' + rep + ' 次和上一題相同');
        });
      }),
      group('版面：1133×744 與 1180×820 下，ii–V–I 鍵盤每個白鍵至少 24px、便利貼不重疊；聽力六選一作答後也不重疊', function (check) {
        return withApp3(JSON.stringify({ schema: 2, settings: { earLevel: 4, earFormat: 'phrase' } }), function (w, doc) {
          var fr = w.frameElement;
          function overlaps(tab) {
            var pg = doc.getElementById('page-' + tab), desk = pg.querySelector('.desk').getBoundingClientRect(), p = [];
            var items = Array.prototype.map.call(pg.querySelectorAll('.desk .item'), function (it) { return [it.dataset.item, it.querySelector('.paper').getBoundingClientRect()]; });
            for (var i = 0; i < items.length; i++) {
              var a = items[i][1];
              if (a.right > desk.right + 2 || a.bottom > desk.bottom + 2 || a.left < desk.left - 2) p.push(items[i][0] + ' 超出桌面');
              for (var j = i + 1; j < items.length; j++) {
                var b = items[j][1];
                if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0) p.push(items[i][0] + ' 和 ' + items[j][0] + ' 重疊');
              }
            }
            return p;
          }
          var sizes = [[1133, 744], [1180, 820]], chain = Promise.resolve();
          sizes.forEach(function (sz) {
            chain = chain.then(function () {
              fr.style.width = sz[0] + 'px'; fr.style.height = sz[1] + 'px';
              doc.querySelector('.tab[data-tab=iivi]').click();
              return sleep(900);
            }).then(function () {
              try { doc.getAnimations().forEach(function (a) { try { a.finish(); } catch (e) {} }); } catch (e) {}
              var pg = doc.getElementById('page-iivi'), svg = pg.querySelector('.kb');
              var ww = svg.getBoundingClientRect().width * 44 / (24 * 44 + 8);
              check(ww >= 24, sz.join('×') + '：ii–V–I 白鍵寬度 ' + ww.toFixed(1) + 'px（應至少 24px）');
              overlaps('iivi').forEach(function (m) { check(false, sz.join('×') + ' ii–V–I：' + m); });
              doc.querySelector('.tab[data-tab=ear]').click();
              var ep = doc.getElementById('page-ear');
              ep.querySelector(ep.querySelector('[data-act=next]').disabled && !w.JM.earDebug.question ? '[data-act=play]' : '[data-act=next]').click();
              var q = w.JM.earDebug.question;
              ep.querySelector('[data-opt=' + q.options.filter(function (o) { return o !== q.answer; })[0] + ']').click();
              return sleep(900);
            }).then(function () {
              try { doc.getAnimations().forEach(function (a) { try { a.finish(); } catch (e) {} }); } catch (e) {}
              check(w.JM.earDebug.question.options.length === 6, '應為六選一');
              overlaps('ear').forEach(function (m) { check(false, sz.join('×') + ' 聽力：' + m); });
            });
          });
          return chain;
        });
      }),
      group('抽籤：「目前主音」改名為「最新主音」，說明為「從最新解鎖的主音抽」，功能不變', function (check) {
        return withApp3(JSON.stringify({ schema: 2, progress: { unlocked: ['C', 'G', 'D'], checklist: {} }, settings: { drawKind: 'current' } }), function (w, doc) {
          var pg = doc.getElementById('page-draw');
          doc.querySelector('.tab[data-tab=draw]').click();
          var seg = pg.querySelector('[data-value=current]');
          check(seg && seg.textContent.trim() === '最新主音', '按鈕應寫「最新主音」（實際 ' + (seg && seg.textContent) + '）');
          check(pg.textContent.indexOf('目前主音') < 0, '抽籤頁不應再出現「目前主音」');
          var pool = pg.querySelector('[data-f=pool]').textContent;
          check(pool.indexOf('從最新解鎖的主音抽') === 0 && pool.indexOf('D') >= 0, '說明應為「從最新解鎖的主音抽」（實際 ' + pool + '）');
          pg.querySelector('[data-act=draw]').click();
          var e = w.JM.store.data.draws.history[w.JM.store.data.draws.history.length - 1];
          check(e.kind === 'current' && e.key === 'D', '功能應不變：從最新解鎖的 D 抽（實際 ' + e.key + '）');
        });
      })
    ];
    return steps.reduce(function (p, s) { return p.then(s); }, Promise.resolve()).then(function () {
      restoreData();
      groups.forEach(function (g, i) { report(div, g[0], g[1], g[2], i === 0 ? groups.detail : g[0].indexOf('鍵盤音域（聽力）') === 0 ? groups.detail2 : ''); });
    }, function (e) { restoreData(); throw e; });
  });

  /* ---------- 13. 播放時序與壞資料播放示範（需要按一下才能出聲） ---------- */
  var audioDiv;
  asyncTests.push(function () {
    audioDiv = section('13. 播放時序（循環開頭不錯拍、ii–V–I 接縫、聽力重播）與壞資料下播放示範');
    audioDiv.innerHTML = '<p>瀏覽器規定要先按一下才能出聲。按下面的按鈕開始（約 3 分鐘，會發出聲音）。</p>' +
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
    });

    /* C. ii–V–I：持續音暫停與恢復、接縫不空拍、換主音下一輪生效且沒有殘留、改速度立即生效 */
    chain = chain.then(function () {
      var fails = [], count = { c: 0 };
      function check(ok, msg) { count.c++; if (!ok) fails.push(msg); }
      status.textContent = 'ii–V–I 伴奏測試（約 25 秒）';
      return openAudioApp('', JSON.stringify({ schema: 2, settings: { key: 'C', bpm: 200, iiviForm: '112', metronome: true } })).then(function (f) {
        var w = f.contentWindow, doc = f.contentDocument, AU = w.JM.audio, rec = [], notes = [], keyChangedAt = null;
        w.JM.app.droneToggle(true);
        return waitFor(function () { return AU.drone.on; }, 3000, '持續音開啟').then(function () {
          doc.querySelector('.tab[data-tab=iivi]').click();
          AU.debug = function (e) { if (e.name === 'iivi') rec.push(e); };
          AU.noteDebug = function (e) { if (e.seq === 'iivi') notes.push(e); };
          doc.querySelector('#page-iivi .play-btn').click();
          check(AU.sequenceName === 'iivi', 'ii–V–I 沒有開始播放');
          check(!AU.drone.on, '播放 ii–V–I 時持續音應該自動暫停');
          return waitFor(function () { return rec.length >= 6; }, 5000, 'ii–V–I 第 6 拍');
        }).then(function () {
          keyChangedAt = rec[rec.length - 1].n;
          w.JM.app.setKey('G');            // 第一輪播到一半換主音
          check(doc.querySelector('#page-iivi [data-f=pending]').textContent.indexOf('下一輪') >= 0, '播放中換主音應提示「從下一輪開始」');
          return waitFor(function () { return rec.length >= 40; }, 20000, 'ii–V–I 播滿 40 拍');
        }).then(function () {
          AU.stopSequence();
          return sleep(400);
        }).then(function () {
          check(AU.drone.on, '停止 ii–V–I 後持續音應該恢復成原本的「開」');
          var beat = 60 / 200, bar = beat * 4, loopLen = 16;
          var r = rec.slice(0, 40);
          for (var k = 0; k < r.length; k++) if (r[k].n !== k) { check(false, '拍子編號不連續：' + r.map(function (x) { return x.n; }).join(',')); break; }
          for (k = 1; k < r.length; k++) {
            var dt = r[k].time - r[k - 1].time;
            if (Math.abs(dt - beat) >= 0.002) check(false, '第 ' + k + ' 拍間隔 ' + (dt * 1000).toFixed(1) + 'ms（應為 ' + (beat * 1000) + 'ms）' + (k % loopLen === 0 ? '：循環接縫有空拍' : ''));
          }
          check(true, '');
          // 每小節第一拍都有左手＋右手（共 10 小節），而且小節之間剛好一小節，接縫處也一樣
          var strikes = []; notes.forEach(function (e) { if (!strikes.length || Math.abs(strikes[strikes.length - 1].time - e.time) > 0.01) strikes.push({ time: e.time, ev: [e] }); else strikes[strikes.length - 1].ev.push(e); });
          strikes = strikes.filter(function (s) { return s.time <= r[39].time + 0.001; });
          check(strikes.length === 10, '40 拍應有 10 次和弦（實際 ' + strikes.length + '）');
          for (k = 1; k < strikes.length; k++) {
            var gap = strikes[k].time - strikes[k - 1].time;
            if (Math.abs(gap - bar) > 0.003) check(false, '第 ' + k + '→' + (k + 1) + ' 個和弦間隔 ' + gap.toFixed(3) + ' 秒（應為一小節 ' + bar + ' 秒）');
          }
          // 換主音：第一輪（第 0～3 小節）仍是 C 大調，第二輪起換 G 大調
          var expectLh = [2, 7, 0, 0, 9, 2, 7, 7, 9, 2];
          var gotLh = strikes.map(function (s) { var lh = s.ev.filter(function (e) { return e.midis.length === 1; })[0]; return lh ? lh.midis[0] % 12 : -1; });
          check(gotLh.join() === expectLh.join(), '左手根音順序應為 D G C C | A D G G | A D（第 ' + keyChangedAt + ' 拍換主音，下一輪才生效）；實際音高類別：' + gotLh.join(','));
          var loop2 = r[16].time;
          var late = notes.filter(function (e) { return e.time < loop2 - 0.001 && e.time + e.dur + AU.COMP_RELEASE > loop2 + 0.001; });
          check(!late.length, '第一輪的音拖到第二輪（殘留）：' + late.length + ' 個');
          // 每個和弦的音都在下一小節前完全停止
          var over = notes.filter(function (e) { return e.dur + AU.COMP_RELEASE > bar + 0.001; });
          check(!over.length, '有 ' + over.length + ' 個伴奏音會拖到下一小節');
          check(r.every(function (x, i) { return i === 0 || x.time > r[i - 1].time; }), '時間沒有一直往前');
          // 改速度：播放中改成 120 → 180，兩拍內就變成新速度
          rec = []; notes = [];
          w.JM.store.settings.bpm = 120; AU.setBpm(120);
          doc.querySelector('#page-iivi .play-btn').click();
          return waitFor(function () { return rec.length >= 4; }, 5000, '120 BPM 第 4 拍');
        }).then(function () {
          var slider = doc.querySelector('#page-iivi input[type=range][max="200"]');
          var changeTime = w.Tone.now();
          slider.value = 180; slider.dispatchEvent(new w.Event('input', { bubbles: true }));
          return waitFor(function () { return rec.length >= 12; }, 8000, '改速度後').then(function () {
            AU.stopSequence();
            var before = rec[2].time - rec[1].time;
            check(Math.abs(before - 0.5) < 0.002, '改速度前每拍應為 0.5 秒（實際 ' + before.toFixed(3) + '）');
            var after = rec.filter(function (x) { return x.time > changeTime + 0.25; });
            var bad = [];
            for (var k = Math.max(1, rec.indexOf(after[0]) + 2); k < rec.length; k++) {
              var dt = rec[k].time - rec[k - 1].time;
              if (Math.abs(dt - 60 / 180) > 0.003) bad.push((dt * 1000).toFixed(0) + 'ms');
            }
            check(after.length >= 4 && !bad.length, '改成 180 BPM 後兩拍內應變成每拍 333ms（實際：' + bad.join(',') + '）');
            AU.debug = null; AU.noteDebug = null;
            closeApp(f);
          });
        }, function (e) { closeApp(f); throw e; });
      }).then(function () {
        report(audioDiv, 'ii–V–I：持續音暫停後恢復、接縫不空拍、換主音下一輪才生效且沒有殘留的音、改速度立即生效', fails, count.c);
      }, function (e) {
        report(audioDiv, 'ii–V–I 聲音測試', ['無法執行：' + e.message], 1);
      });
    });

    /* D. 聽力測驗：重播內容完全一樣、先播持續音、對照播放交替正解與我的答案、播放時暫停持續音 */
    chain = chain.then(function () {
      var fails = [], count = { c: 0 };
      function check(ok, msg) { count.c++; if (!ok) fails.push(msg); }
      status.textContent = '聽力測驗重播與對照播放測試（約 40 秒）';
      var stored = JSON.stringify({ schema: 2, progress: { unlocked: T.KEYS.map(function (k) { return k.id; }), checklist: {} },
        settings: { bpm: 120, earLevel: 4, earFormat: 'phrase' } });
      return openAudioApp('', stored).then(function (f) {
        var w = f.contentWindow, doc = f.contentDocument, AU = w.JM.audio, pg = doc.getElementById('page-ear'), runs = [];
        function record(seqName) {
          var ev = [];
          AU.noteDebug = function (e) { if (e.seq === seqName) ev.push(e); };
          runs.push(ev);
          return ev;
        }
        function waitEnd(what) { return sleep(300).then(function () { return waitFor(function () { return !AU.sequenceName; }, 40000, what); }); }
        function rel(ev) {
          var t0 = ev[0].time;
          return ev.map(function (e) { return e.voice + ':' + e.midis.join('+') + '@' + ((e.time - t0) * 1000).toFixed(0) + '/' + (e.dur * 1000).toFixed(0); });
        }
        w.JM.app.droneToggle(true);
        return waitFor(function () { return AU.drone.on; }, 3000, '持續音開啟').then(function () {
          doc.querySelector('.tab[data-tab=ear]').click();
          record('ear-q');
          pg.querySelector('[data-act=play]').click();       // 出題並播放
          check(!AU.drone.on, '播放題目時全域持續音應暫停');
          return waitEnd('第一次播放結束');
        }).then(function () {
          return sleep(300);
        }).then(function () {
          check(AU.drone.on, '題目播完後持續音應恢復');
          var q = w.JM.earDebug.question, ev = runs[0];
          var melody = ev.filter(function (e) { return e.voice === 'demo'; }), back = ev.filter(function (e) { return e.voice === 'back'; });
          check(back.length > 0 && ev[0].voice === 'back', '每題應先播持續音');
          check(back[0].midis.join() === q.drone.join() && (q.drone[1] - q.drone[0]) === 7, '持續音應為主音＋五度');
          var bar = 4 * 60 / q.bpm;
          check(melody.length === q.melody.length && Math.abs(melody[0].time - back[0].time - bar) < 0.003, '題目應在持續音一小節之後開始（共 ' + melody.length + ' 個音）');
          check(melody.map(function (e) { return e.midis[0]; }).join() === w.JM.ear.render(q, q.answer).map(function (n) { return n.midi; }).join(), '播出來的音跟題目不一樣');
          // 改全域速度後重播：內容與速度都應完全相同
          var slider = doc.querySelector('#page-drone input[type=range][max="200"]');
          slider.value = 66; slider.dispatchEvent(new w.Event('input', { bubbles: true }));
          record('ear-q');
          pg.querySelector('[data-act=play]').click();       // 重播
          return waitEnd('重播結束');
        }).then(function () {
          var a = rel(runs[0]), b = rel(runs[1]);
          var diff = a.filter(function (x, i) { return x !== b[i]; });
          check(a.length === b.length && !diff.length, '重播的內容不一樣：' + (diff.slice(0, 3).join(' ／ ') || ('音數 ' + a.length + ' vs ' + b.length)));
          check(Math.abs(AU.bpmNow - 66) < 0.5, '重播結束後速度應回到全域設定 66（實際 ' + AU.bpmNow + '）');
          // 作答（選錯的），再對照播放
          var q = w.JM.earDebug.question;
          var wrong = q.options.filter(function (o) { return o !== q.answer; })[0];
          pg.querySelector('[data-opt=' + wrong + ']').click();
          var ev = record('ear-cmp');
          pg.querySelector('[data-act=compare]').click();
          return waitFor(function () { return ev.filter(function (e) { return e.voice === 'demo'; }).length >= q.melody.length * 4; }, 40000, '對照播放 4 段')
            .then(function () {
              AU.stopSequence();
              var mel = ev.filter(function (e) { return e.voice === 'demo'; }).map(function (e) { return e.midis[0]; });
              var A1 = w.JM.ear.render(q, q.answer).map(function (n) { return n.midi; }), B1 = w.JM.ear.render(q, wrong).map(function (n) { return n.midi; });
              var expect = A1.concat(B1, A1, B1);
              check(mel.slice(0, expect.length).join() === expect.join(), '對照播放應依序播：正解、我的答案、正解、我的答案（同一個短句）');
              check(A1.join() !== B1.join(), '正解和我的答案彈出來應該不一樣');
              check(w.JM.ear.diffDegrees(q.answer, wrong).every(function (i) { return q.melody.some(function (m) { return ((m.deg % 7) + 7) % 7 === i; }); }), '對照的短句應包含兩者不同的音');
              AU.noteDebug = null;
              closeApp(f);
            });
        }, function (e) { closeApp(f); throw e; });
      }).then(function () {
        report(audioDiv, '聽力測驗：先播持續音、重播內容與速度完全相同、對照播放交替正解與我的答案、播放時暫停持續音', fails, count.c);
      }, function (e) {
        report(audioDiv, '聽力測驗聲音測試', ['無法執行：' + e.message], 1);
      });
    }).then(function () {
      restoreData();
      status.textContent = '聲音測試完成';
      finish();
    });
  }

  function finish() {
    var o = document.getElementById('overall');
    o.className = 'summary ' + (totalFail ? 'fail' : 'pass');
    var waiting = document.getElementById('audio-run') && !document.getElementById('audio-run').disabled;
    o.textContent = totalFail ? '❌ 有 ' + totalFail + ' 組測試失敗'
      : '✅ 全部 ' + totalPass + ' 組測試通過' + (waiting ? '（第 13 項聲音測試要按按鈕才會跑）' : '');
  }
  asyncTests.reduce(function (p, fn) {
    return p.then(fn).catch(function (e) { totalFail++; out.insertAdjacentHTML('beforeend', '<p class="fail">❌ 測試執行錯誤：' + esc(e && e.message || e) + '</p>'); });
  }, document.fonts.ready).then(finish);
})();
