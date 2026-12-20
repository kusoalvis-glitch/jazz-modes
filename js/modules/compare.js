/* ============================================================
   模組 3｜對比模式
   兩個調式交替播放；鍵盤上只讓不同的音用紅筆圈起來閃爍。
   說明文字由 theory.describeChange 依照「從 A 到 B」自動產生。
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory, A = JM.app, ui = JM.ui, S = JM.store.settings, AU = JM.audio;

  JM.registerModule({
    id: 'compare', label: '對比', color: 'mint', version: 1,
    defaults: {
      a: { x: 0.5, y: 1 },
      b: { x: 0.5, y: 37 },
      explain: { x: 35, y: 1 },
      settings: { x: 70.5, y: 1 },
      kb: { x: 36, y: 57 }
    },
    build: function (page, desk, row1, row2) {
      desk.innerHTML =
        ui.item('a', 'sticky yellow', '<div class="label">A</div><div class="title-s" data-f="ta"></div><div data-f="ga"></div>', 'w-cmp') +
        ui.item('b', 'sticky pink', '<div class="label">B</div><div class="title-s" data-f="tb"></div><div data-f="gb"></div>', 'w-cmp') +
        ui.item('explain', 'sticky blue', '<div class="label">差在哪個音</div><div class="explain pen-red" data-f="ex"></div>' +
          '<div data-f="spell" class="spell"></div>', 'w-explain') +
        ui.item('settings', 'card', '<div class="card-title">對比設定</div><div data-f="ctl"></div>', 'w-settings-s') +
        ui.item('kb', 'card kbcard', '<div class="kb-wrap" data-f="kb"></div>', 'w-kb');

      ui.standardSliders(desk.querySelector('[data-f="ctl"]'), ['bpm', 'demoVol', 'droneVol']);
      var kb = JM.keyboard.create(desk.querySelector('[data-f="kb"]'), 37);
      ui.bindSpelling(desk);

      ui.keyChip(row1);
      var chipA = ui.modeChip(row1, 'A', function () { return S.compareA; }, function (v) {
        S.compareA = v; S.compareB = T.cycleNeighbor(v, 1);    // 預設：循環中相鄰的下一個
        JM.store.save(); chipB.refresh(); refresh();
      });
      var swap = document.createElement('button');
      swap.type = 'button'; swap.className = 'btn sticker swap'; swap.setAttribute('aria-label', '交換 A 與 B');
      swap.innerHTML = '<span class="ico swap"></span>交換';
      swap.addEventListener('click', function () {
        var t = S.compareA; S.compareA = S.compareB; S.compareB = t; JM.store.save();
        chipA.refresh(); chipB.refresh(); refresh();
      });
      row1.appendChild(swap);
      var chipB = ui.modeChip(row1, 'B', function () { return S.compareB; }, function (v) {
        S.compareB = v; JM.store.save(); refresh();
      });

      ui.segmented(row2, [{ value: 'chord', label: '只播和弦' }, { value: 'both', label: '和弦＋音階' }],
        function () { return S.compareWhat; }, function (v) { S.compareWhat = v; JM.store.save(); });
      var playBtn = document.createElement('button');
      playBtn.type = 'button'; playBtn.className = 'btn sticker big play-btn';
      row2.appendChild(playBtn);
      ui.droneButton(row2);

      var ch, showing = 'a';
      function render(which) {
        showing = which;
        var info = which === 'a' ? ch.from : ch.to;
        var other = which === 'a' ? ch.to : ch.from;
        var st = JM.keyboard.stateFromInfo(info);
        // 不同的音：兩個版本都標出來（紅圈閃爍）
        ch.diffs.forEach(function (d) {
          var otherNote = other.notes[d.index];
          if (st.scale.indexOf(otherNote.pc) < 0) { st.scale.push(otherNote.pc); st.names[otherNote.pc] = otherNote.name; }
          st.red.push(d.pc, d.fromPc);
        });
        kb.render(st);
        desk.querySelector('[data-item="a"]').classList.toggle('playing', AU.sequenceName === 'compare' && which === 'a');
        desk.querySelector('[data-item="b"]').classList.toggle('playing', AU.sequenceName === 'compare' && which === 'b');
      }
      function refresh() {
        ch = T.describeChange(S.key, S.compareA, S.compareB, S.prefs);
        var idx = ch.diffs.map(function (d) { return d.index; });
        desk.querySelector('[data-f="ta"]').textContent = ch.from.title;
        desk.querySelector('[data-f="tb"]').textContent = ch.to.title;
        desk.querySelector('[data-f="ga"]').innerHTML = ui.noteGrid(ch.from, { red: idx, compact: true });
        desk.querySelector('[data-f="gb"]').innerHTML = ui.noteGrid(ch.to, { red: idx, compact: true });
        var ex = desk.querySelector('[data-f="ex"]');
        if (!ch.diffs.length) ex.innerHTML = '<div class="ex-head">' + ch.head + '</div><div>兩個調式相同，請選不同的調式。</div>';
        else ex.innerHTML = '<div class="ex-head">' + ch.head + '</div>' +
          (ch.diffs.length > 1 ? '<div class="ex-count">差 ' + ch.diffs.length + ' 個音</div>' : '') +
          ch.diffs.map(function (d, i) {
            return '<div class="ex-line"><span class="ex-big">' + d.fromNote + ' → ' + d.toNote + '</span>' +
              '<span class="ex-small">' + ch.lines[i].split('：')[0] + '（' + d.fromDeg + ' → ' + d.toDeg + '）</span></div>';
          }).join('');
        var sp = ch.from.spelling.auto ? ch.from : ch.to.spelling.auto ? ch.to : ch.from;
        desk.querySelector('[data-f="spell"]').innerHTML = ui.spellingNote(sp);
        chipA.refresh(); chipB.refresh();
        render(showing);
        playLabel();
      }
      function playLabel() {
        var playing = AU.sequenceName === 'compare';
        playBtn.classList.toggle('active', playing);
        playBtn.innerHTML = playing ? '<span class="ico stop"></span>停止' : '<span class="ico play"></span>交替播放';
      }

      playBtn.addEventListener('click', function () {
        if (!AU.ready) return;
        if (AU.sequenceName === 'compare') { AU.stopSequence(); return; }
        var segLen = 0, seg = -1, startN = 0;
        AU.startSequence('compare', '8n', function (time, n) {
          // n 由時間換算而來（第幾個八分音符），重複或亂序的回呼已在 startSequence 濾掉
          // 每段開頭才決定這段的長度，中途改「只播和弦／和弦＋音階」會在下一段生效
          if (n >= segLen) { seg++; startN = n; segLen = n + (S.compareWhat === 'both' ? 16 : 8); }
          var pos = n - startN;
          var which = seg % 2 === 0 ? 'a' : 'b';
          var info = which === 'a' ? ch.from : ch.to;
          var oct = T.scaleMidi(info, 4);
          var e8 = AU.sec('8n');
          if (pos === 0) {
            var upper = info.chordIdx.map(function (i) { return oct[i]; });
            AU.playNotes([oct[0] - 12].concat(upper), e8 * (S.compareWhat === 'both' ? 15 : 7.6), time, 0.55);
            AU.atTime(function () { render(which); kb.sweepMany(upper, e8 * 2000); }, time);
          }
          if (S.compareWhat === 'both' && segLen - startN === 16 && pos < 15) {
            var line = oct.concat(oct.slice(0, 7).reverse());
            var m = line[pos];
            AU.playNotes([m], e8 * 0.95, time, 0.62);
            if (pos > 0) AU.atTime(function () { kb.sweep(m, e8 * 1000); }, time);
          }
          return true;
        }, function () { render('a'); playLabel(); });
        playLabel();
      });

      A.on('key', refresh);
      A.on('prefs', refresh);
      this.onEnter = refresh;
      refresh();
    },
    strings: function () { return ['停止', '交替播放', '兩個調式相同，請選不同的調式。']; }
  });
})();
