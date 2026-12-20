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

  function finish() {
    var o = document.getElementById('overall');
    o.className = 'summary ' + (totalFail ? 'fail' : 'pass');
    o.textContent = totalFail ? '❌ 有 ' + totalFail + ' 組測試失敗' : '✅ 全部 ' + totalPass + ' 組測試通過';
  }
  asyncTests.reduce(function (p, fn) {
    return p.then(fn).catch(function (e) { totalFail++; out.insertAdjacentHTML('beforeend', '<p class="fail">❌ 測試執行錯誤：' + esc(e && e.message || e) + '</p>'); });
  }, document.fonts.ready).then(finish);
})();
