/* ============================================================
   模組 7｜ii–V–I 伴奏（只做大調 iim7–V7–Imaj7）
   - 主音＝ I 和弦的根音，可以選全部 12 個（不受解鎖限制）
   - 畫面同步顯示目前和弦與對應調式；鍵盤圖顯示調式組成音並標出特徵音
   - 1–1–2 或 2–2–4 小節，整段循環，接縫處不空拍
   - 播放時暫停持續音，停止後恢復原本的開關狀態
   - 播放中改速度立即生效；換主音從下一個循環開始（每個音都在小節結束前放掉，不會殘留）
   樂理與聲部進行在 js/iivi.js
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory, A = JM.app, ui = JM.ui, V = JM.iivi, AU = JM.audio, store = JM.store, S = store.settings;

  JM.registerModule({
    id: 'iivi', label: 'ii–V–I', color: 'teal', version: 3,
    defaults: {
      prog: { x: 0.5, y: 1 },
      kb: { x: 0.5, y: 40 },
      now: { x: 58.5, y: 0.5 },
      settings: { x: 69, y: 36 }
    },
    build: function (page, desk, row1) {
      desk.innerHTML =
        ui.item('prog', 'card', '<div class="card-title" data-f="key"></div><div class="iivi-prog" data-f="prog"></div>', 'w-prog') +
        ui.item('now', 'sticky yellow', '<div class="label">現在</div><div class="iivi-now"><span class="title" data-f="chord"></span>' +
          '<span class="iivi-arrow">→</span><span class="title-s" data-f="mode"></span></div>' +
          '<div class="line small" data-f="char"></div><div class="line small" data-f="voice"></div>' +
          '<div class="small-note pen-red" data-f="pending"></div>', 'w-iivi-now') +
        ui.item('settings', 'card', '<div class="card-title">伴奏設定</div><div data-f="ctl"></div>' +
          '<div class="small-note">播放時會暫停持續音，停止後恢復原本的開關。</div>', 'w-iivi-set') +
        ui.item('kb', 'card kbcard', '<div class="kb-wrap" data-f="kb"></div>', 'w-iivi-kb');

      function $f(f) { return desk.querySelector('[data-f="' + f + '"]'); }
      var ctl = $f('ctl');
      var formSeg = ui.segmented(ctl, [{ value: '112', label: '1–1–2 小節' }, { value: '224', label: '2–2–4 小節' }],
        function () { return S.iiviForm; }, function (v) { S.iiviForm = v; store.save(); refresh(); });
      ui.standardSliders(ctl, ['bpm', 'demoVol']);

      // C2～E5：左手根音（D2～C♯3）和右手和弦（E3～D5）都看得到
      var kb = JM.keyboard.create($f('kb'), 83, { low: V.KB_LOW, high: V.KB_HIGH });
      ui.bindSpelling(desk);

      ui.keyChip(row1);
      var metro = ui.segmented(row1, [{ value: 'true', label: '節拍器：開' }, { value: 'false', label: '節拍器：關' }],
        function () { return String(S.metronome); }, function (v) { S.metronome = v === 'true'; store.save(); });
      var playBtn = document.createElement('button');
      playBtn.type = 'button'; playBtn.className = 'btn sticker big play-btn';
      row1.appendChild(playBtn);

      var playKey = null, playForm = null, cur = 0;     // 播放中實際在彈的主音、和弦長度、第幾個和弦
      function running() { return AU.sequenceName === 'iivi'; }
      function shownKey() { return running() && playKey ? playKey : S.key; }

      playBtn.addEventListener('click', function () {
        if (!AU.ready) return;
        if (running()) { AU.stopSequence(); return; }
        A.droneHold('iivi');               // 先暫停持續音，再開始
        playKey = S.key; playForm = S.iiviForm; cur = 0;
        var voi = V.voicing(playKey, S.prefs), base = 0;     // base：這一輪從第幾拍開始
        AU.startSequence('iivi', '4n', function (time, n) {
          // n＝第幾拍，由這次回呼的時間換算而來（不是自己數的）
          var b = V.beatInfo(playForm, n - base);
          if (b.loop > 0) {
            // 新的一輪：這時才套用新的主音和小節設定
            base += b.loop * b.beatsPerLoop;
            playKey = S.key; playForm = S.iiviForm;
            b = V.beatInfo(playForm, n - base);
          }
          if (b.loopStart) voi = V.voicing(playKey, S.prefs);
          if (S.metronome) AU.click(time, b.beatInBar === 0);
          if (b.barStart) {
            var v = voi[b.chord], bar = AU.sec('1m'), dur = bar - AU.COMP_RELEASE - 0.02;
            // 每個音（含放開後的淡出）都在這一小節結束前完全停止：換和弦、換主音時不會有殘留的音
            AU.playNotes([v.lh], dur, time, 0.62, 'comp');
            AU.playNotes(v.rh, dur, time, 0.5, 'comp');
            var k = playKey, idx = b.chord, chordStart = b.chordStart;
            AU.atTime(function () {
              cur = idx;
              if (chordStart) { render(k); kb.sweepMany(v.rh.concat([v.lh]), bar * 900); }
            }, time);
          }
          return true;
        }, function () {
          A.droneUnhold('iivi');
          playKey = null; cur = 0;
          render(S.key); label();
        });
        render(playKey);
        label();
      });

      function label() {
        var p = running();
        playBtn.classList.toggle('active', p);
        playBtn.innerHTML = p ? '<span class="ico stop"></span>停止' : '<span class="ico play"></span>播放 ii–V–I';
      }

      function render(key) {
        var voi = V.voicing(key, S.prefs), v = voi[cur], ch = v.chord;
        var tonicName = voi[2].chord.notes[0].name;
        $f('key').textContent = tonicName + ' 大調 ii–V–I（主音＝ I 和弦的根音）';
        $f('prog').innerHTML = voi.map(function (x, i) {
          return '<div class="iivi-step' + (i === cur ? ' on' : '') + '" data-i="' + i + '"><span class="iivi-roman">' + x.chord.roman + '</span>' +
            '<span class="iivi-sym">' + x.chord.symbol + '</span><span class="iivi-mode">' + x.chord.modeTitle + '</span>' +
            '<span class="iivi-bars">' + V.FORMS[running() && playForm ? playForm : S.iiviForm][i] + ' 小節</span></div>';
        }).join('<span class="iivi-sep">→</span>');
        $f('chord').textContent = ch.symbol;
        $f('mode').textContent = ch.modeTitle;
        $f('char').textContent = ch.mode.name + '：' + ch.mode.charNote;
        $f('voice').textContent = '左手 ' + v.lhName + '　右手 ' + v.rhNames.join(' ') + '（三音＋七音' + (v.rhNames.indexOf(ch.notes[1].name) >= 0 ? '＋九音' : '＋五音') + '）';
        var pend = running() && (S.key !== playKey || S.iiviForm !== playForm);
        var gb = T.KEY_BY_ID[S.key].choosable
          ? '<button type="button" class="btn sticker mini" data-spell="base">改用 ' + (S.prefs.gbBase === 'flat' ? 'F♯' : 'G♭') + ' 拼法</button>' : '';
        $f('pending').innerHTML = (pend ? '換成 ' + T.keyLabel(S.key, S.prefs) + ' 大調／新的小節長度：從下一輪開始' : '') + gb;
        // 組成音（藍圈）＋特徵音（黃色）＋實際彈的音：右手墨點、左手根音綠筆框
        kb.render(JM.keyboard.stateFromInfo(ch, { notes: v.rh, lh: [v.lh] }));
        formSeg.refresh(); metro.refresh();
      }
      function refresh() { render(shownKey()); label(); }

      A.on('key', refresh);
      A.on('prefs', refresh);
      this.onEnter = refresh;
      refresh();
    },
    strings: function () {
      return ['現在', '伴奏設定', '1–1–2 小節', '2–2–4 小節', '節拍器：開', '節拍器：關', '播放時會暫停持續音，停止後恢復原本的開關。',
        '停止', '播放 ii–V–I', ' 大調 ii–V–I（主音＝ I 和弦的根音）', ' 小節', '左手 ', '右手 ', '（三音＋七音', '＋九音', '＋五音', '）',
        '換成 ', ' 大調／新的小節長度：從下一輪開始', '改用 ', ' 拼法', '→', '↔'];
    }
  });
})();
