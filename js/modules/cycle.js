/* ============================================================
   模組 4｜循環導航
   依照循環順序自動前進，每個調式停留 N 小節；換調式前一小節預告下一個。
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory, A = JM.app, ui = JM.ui, S = JM.store.settings, AU = JM.audio;

  JM.registerModule({
    id: 'cycle', label: '循環', color: 'blue', version: 1,
    defaults: {
      now: { x: 0.5, y: 1 },
      counter: { x: 45, y: 1 },
      settings: { x: 65.5, y: 1 },
      kb: { x: 0.5, y: 57 }
    },
    build: function (page, desk, row1, row2) {
      desk.innerHTML =
        ui.item('now', 'sticky yellow', '<div class="label">現在</div><div class="title" data-f="title"></div>' +
          '<div class="line"><b class="big-s" data-f="chord"></b>　<span class="small" data-f="char"></span></div>' +
          '<div class="line small" data-f="pos"></div><div data-f="spell" class="spell"></div>', 'w-now') +
        ui.item('counter', 'sticky mint', '<div class="label">小節</div><div class="big" data-f="bar"></div>' +
          '<div class="beats" data-f="beats"><i></i><i></i><i></i><i></i></div>', 'w-counter') +
        ui.item('settings', 'card', '<div class="card-title">循環設定</div><div data-f="ctl"></div>', 'w-settings') +
        ui.item('kb', 'card kbcard', '<div class="kb-wrap" data-f="kb"></div>', 'w-kb') +
        '<div class="preview hidden" aria-live="polite"><div class="paper sticky yellow preview-note"><div class="glue-fake"></div>' +
        '<div class="content pen-red" data-f="next"></div></div></div>';

      var ctl = desk.querySelector('[data-f="ctl"]');
      var bars = document.createElement('div');
      bars.className = 'stepper';
      bars.innerHTML = '<span class="ctl-label">每調式</span><button type="button" class="btn sticker" data-d="-1" aria-label="減少小節">－</button>' +
        '<span class="stepper-val"></span><button type="button" class="btn sticker" data-d="1" aria-label="增加小節">＋</button><span class="ctl-label">小節</span>';
      ctl.appendChild(bars);
      bars.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        S.barsPerMode = Math.max(1, Math.min(16, S.barsPerMode + parseInt(b.dataset.d, 10)));
        JM.store.save(); refreshStatic();
      });
      ui.segmented(ctl, [{ value: 'true', label: '節拍器：開' }, { value: 'false', label: '節拍器：關' }],
        function () { return String(S.metronome); }, function (v) { S.metronome = v === 'true'; JM.store.save(); });
      ui.standardSliders(ctl, ['bpm', 'demoVol', 'droneVol']);

      var kb = JM.keyboard.create(desk.querySelector('[data-f="kb"]'), 53);
      ui.bindSpelling(desk);
      var preview = desk.querySelector('.preview');

      ui.keyChip(row1);
      ui.segmented(row1, [{ value: '1', label: '<span class="ico fwd"></span>正向' }, { value: '-1', label: '<span class="ico back"></span>反向' }],
        function () { return String(S.direction); }, function (v) { S.direction = parseInt(v, 10); JM.store.save(); refreshStatic(); });
      var startChip = ui.modeChip(row1, '從', function () { return S.mode; }, function (v) {
        S.mode = v; JM.store.save(); if (!running()) { cur = v; refreshStatic(); }
      });

      var playBtn = document.createElement('button');
      playBtn.type = 'button'; playBtn.className = 'btn sticker big play-btn';
      row2.appendChild(playBtn);
      ui.droneButton(row2);

      var cur = S.mode, barInMode = 0, beat = -1;
      function running() { return AU.sequenceName === 'cycle'; }

      function refreshStatic() {
        var info = T.modeInfo(S.key, cur, S.prefs);
        desk.querySelector('[data-f="title"]').textContent = info.title;
        desk.querySelector('[data-f="chord"]').textContent = info.chordSymbol;
        desk.querySelector('[data-f="char"]').textContent = info.mode.charNote;
        desk.querySelector('[data-f="pos"]').textContent = '循環 ' + (T.CYCLE.indexOf(cur) + 1) + '／6　' + (S.direction > 0 ? '正向' : '反向') +
          '　下一個：' + T.MODE_BY_ID[T.cycleNeighbor(cur, S.direction)].name;
        desk.querySelector('[data-f="spell"]').innerHTML = ui.spellingNote(info);
        desk.querySelector('[data-f="bar"]').textContent = (running() ? barInMode + 1 : 1) + '／' + S.barsPerMode;
        bars.querySelector('.stepper-val').textContent = S.barsPerMode;
        kb.render(JM.keyboard.stateFromInfo(info));
        startChip.refresh();
        return info;
      }
      function showBeat(b) {
        desk.querySelectorAll('[data-f="beats"] i').forEach(function (d, i) { d.classList.toggle('on', i <= b); d.classList.toggle('down', i === 0 && b === 0); });
      }
      function showPreview(nextId) {
        desk.querySelector('[data-f="next"]').textContent = '下一個：' + T.MODE_BY_ID[nextId].name;
        preview.classList.remove('hidden', 'slap');
        void preview.offsetWidth;
        preview.classList.add('slap');
      }
      function hidePreview() { preview.classList.add('hidden'); preview.classList.remove('slap'); }
      function playLabel() {
        var p = running();
        playBtn.classList.toggle('active', p);
        playBtn.innerHTML = p ? '<span class="ico stop"></span>停止循環' : '<span class="ico play"></span>開始循環';
      }

      playBtn.addEventListener('click', function () {
        if (!AU.ready) return;
        if (running()) { AU.stopSequence(); return; }
        cur = S.mode; barInMode = 0;
        var lastBar = -1;
        AU.startSequence('cycle', '4n', function (time, n) {
          // n 是由這一拍的時間換算出來的「第幾拍」（從 0 開始），不是自己數的
          var bar = Math.floor(n / 4), b = n % 4;
          if (bar > lastBar) {
            if (lastBar >= 0) {
              for (var k = lastBar; k < bar; k++) {
                barInMode++;
                if (barInMode >= S.barsPerMode) { barInMode = 0; cur = T.cycleNeighbor(cur, S.direction); }
              }
            }
            lastBar = bar;
          }
          if (S.metronome) AU.click(time, b === 0);
          if (b === 0 && barInMode === 0) {
            var info = T.modeInfo(S.key, cur, S.prefs);
            var oct = T.scaleMidi(info, 4);
            var upper = info.chordIdx.map(function (i) { return oct[i]; });
            AU.playNotes([oct[0] - 12].concat(upper), AU.sec('1m') * 0.9, time, 0.55);
          }
          var isLastBar = barInMode === S.barsPerMode - 1;
          var snapCur = cur, snapBar = barInMode;
          AU.atTime(function () {
            if (b === 0) {
              if (snapBar === 0) { hidePreview(); refreshStatic(); }
              desk.querySelector('[data-f="bar"]').textContent = (snapBar + 1) + '／' + S.barsPerMode;
              if (isLastBar) showPreview(T.cycleNeighbor(snapCur, S.direction));
            }
            showBeat(b);
          }, time);
          return true;
        }, function () { hidePreview(); showBeat(-1); cur = S.mode; refreshStatic(); playLabel(); });
        if (!AU.drone.on) A.droneToggle(true);      // 循環練習時自動打開持續音（從第一拍對齊）
        playLabel();
      });

      A.on('key', refreshStatic);
      A.on('prefs', refreshStatic);
      this.onEnter = function () { if (!running()) cur = S.mode; refreshStatic(); playLabel(); };
      refreshStatic(); playLabel();
    },
    strings: function () { return ['停止循環', '開始循環', '下一個：', '循環 ', '正向', '反向']; }
  });
})();
