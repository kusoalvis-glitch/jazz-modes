/* ============================================================
   模組 2｜調式參考卡
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory, A = JM.app, ui = JM.ui, S = JM.store.settings, AU = JM.audio;

  JM.registerModule({
    id: 'reference', label: '參考卡', color: 'pink', version: 1,
    defaults: {
      info: { x: 0.5, y: 1 },
      chord: { x: 39.5, y: 1 },
      char: { x: 61, y: 53 },
      settings: { x: 71, y: 1 },
      kb: { x: 0.5, y: 57 }
    },
    build: function (page, desk, row1, row2) {
      desk.innerHTML =
        ui.item('info', 'sticky yellow', '<div class="title" data-f="title"></div><div class="sub" data-f="zh"></div>' +
          '<div data-f="grid"></div><div data-f="spell" class="spell"></div>', 'w-ref-info') +
        ui.item('chord', 'sticky pink', '<div class="label">搭配和弦</div><div class="big" data-f="chord"></div>' +
          '<div class="line small" data-f="tones"></div><div data-f="choice"></div>', 'w-ref-chord') +
        ui.item('char', 'sticky mint', '<div class="label">特徵音</div><div class="line" data-f="charnote"></div>' +
          '<div class="line small pen-red" data-f="from"></div>', 'w-ref-char') +
        ui.item('settings', 'card', '<div class="card-title">示範設定</div><div data-f="ctl"></div>', 'w-settings-s') +
        ui.item('kb', 'card kbcard', '<div class="kb-wrap" data-f="kb"></div>', 'w-kb');

      ui.standardSliders(desk.querySelector('[data-f="ctl"]'), ['bpm', 'demoVol', 'droneVol']);
      var kb = JM.keyboard.create(desk.querySelector('[data-f="kb"]'), 23);
      ui.bindSpelling(desk);

      // 和弦選擇（Dorian：m7／m6；旋律小音階：m6／m(maj7)）
      desk.querySelector('[data-f="choice"]').addEventListener('click', function (e) {
        var b = e.target.closest('[data-chord]'); if (!b) return;
        A.setPrefs(function (p) { p.chords[S.mode] = b.dataset.chord; });
      });

      ui.keyChip(row1);
      var modeBtns = document.createElement('div');
      modeBtns.className = 'mode-row';
      T.MODES.forEach(function (m) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn sticker mode'; b.dataset.mode = m.id;
        b.textContent = m.zh && m.id !== 'ionian' && m.id !== 'aeolian' ? m.zh : m.name;
        b.addEventListener('click', function () { stopDemo(); S.mode = m.id; JM.store.save(); refresh(); });
        modeBtns.appendChild(b);
      });
      row1.appendChild(modeBtns);

      var playBtn = document.createElement('button');
      playBtn.type = 'button'; playBtn.className = 'btn sticker big play-btn';
      row2.appendChild(playBtn);
      var chordBtn = document.createElement('button');
      chordBtn.type = 'button'; chordBtn.className = 'btn sticker big';
      chordBtn.innerHTML = '<span class="ico chord"></span>播放和弦';
      row2.appendChild(chordBtn);
      ui.droneButton(row2);

      var info;
      function refresh() {
        info = T.modeInfo(S.key, S.mode, S.prefs);
        desk.querySelector('[data-f="title"]').textContent = info.title;
        desk.querySelector('[data-f="zh"]').textContent = info.mode.zh;
        desk.querySelector('[data-f="grid"]').innerHTML = ui.noteGrid(info);
        desk.querySelector('[data-f="spell"]').innerHTML = ui.spellingNote(info);
        desk.querySelector('[data-f="chord"]').textContent = info.chordSymbol;
        desk.querySelector('[data-f="tones"]').textContent = info.chordNames.join(' · ');
        desk.querySelector('[data-f="choice"]').innerHTML = info.mode.chords.length > 1
          ? '<div class="seg mini-seg">' + info.mode.chords.map(function (c) {
            return '<button type="button" class="btn sticker mini' + (c === info.chordId ? ' active' : '') + '" data-chord="' + c + '">' + c + '</button>';
          }).join('') + '</div>' : '';
        var charNames = info.charIdx.map(function (i) { return info.degrees[i] + '（' + info.notes[i].name + '）'; }).join('、');
        desk.querySelector('[data-f="charnote"]').innerHTML = info.charIdx.length
          ? '<span class="char-big">' + charNames + '</span>' + (info.mode.charExtra ? '<br><span class="small">' + info.mode.charExtra + '</span>' : '')
          : info.mode.charNote;
        var prev = T.cycleNeighbor(S.mode, -1);
        var ch = T.describeChange(S.key, prev, S.mode, S.prefs);
        desk.querySelector('[data-f="from"]').textContent = '從上一個 ' + ch.head.split(' → ')[0] + ' 來：' + ch.lines.join('；');
        kb.render(JM.keyboard.stateFromInfo(info));
        modeBtns.querySelectorAll('.mode').forEach(function (b) {
          var a = b.dataset.mode === S.mode; b.classList.toggle('active', a); b.setAttribute('aria-pressed', a);
        });
        playLabel();
      }
      function playLabel() {
        var playing = AU.sequenceName === 'demo';
        playBtn.classList.toggle('active', playing);
        playBtn.innerHTML = playing ? '<span class="ico stop"></span>停止示範' : '<span class="ico play"></span>播放示範';
      }
      function stopDemo() { if (AU.sequenceName === 'demo') AU.stopSequence(); }

      playBtn.addEventListener('click', function () {
        if (!AU.ready) return;
        if (AU.sequenceName === 'demo') { AU.stopSequence(); return; }
        var midis = T.scaleMidi(info, 4);
        var notes = midis.concat(midis.slice(0, 7).reverse());    // 上行 8 個音＋下行 7 個音
        AU.startSequence('demo', '8n', function (time, n) {
          // n 由時間換算而來（第幾個八分音符），重複或亂序的回呼已在 startSequence 濾掉
          if (n >= notes.length) return false;
          var m = notes[n];
          var dur = AU.sec('8n');
          AU.playNotes([m], dur * 0.95, time, n === 0 || n === 7 ? 0.8 : 0.68);
          AU.atTime(function () { kb.sweep(m, dur * 1000); }, time);
          return n < notes.length - 1;
        }, playLabel);
        playLabel();
      });
      chordBtn.addEventListener('click', function () {
        if (!AU.ready) return;
        var octave = T.scaleMidi(info, 4);
        var upper = info.chordIdx.map(function (i) { return octave[i]; });
        var t = AU.chordNow([octave[0] - 12].concat(upper));
        AU.atTime(function () { kb.sweepMany(upper, 1500); }, t);
      });

      A.on('key', function () { stopDemo(); refresh(); });
      A.on('prefs', refresh);
      this.onEnter = refresh;
      refresh();
    },
    strings: function () { return ['停止示範', '播放示範', '從上一個 ', ' 來：']; }
  });
})();
