/* ============================================================
   模組 1｜持續音
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory, A = JM.app, ui = JM.ui, S = JM.store.settings;

  JM.registerModule({
    id: 'drone', label: '持續音', color: 'yellow', version: 1,
    defaults: {
      info: { x: 0.5, y: 1 },
      settings: { x: 65.5, y: 1 },
      kb: { x: 0.5, y: 57 }
    },
    build: function (page, desk, row1, row2) {
      desk.innerHTML =
        ui.item('info', 'sticky yellow', '<div class="label">目前主音</div><div class="huge" data-f="tonic"></div>' +
          '<div class="line">主音＋五度：<b data-f="pair"></b></div><div class="line small" data-f="timbre"></div>', 'w-info') +
        ui.item('settings', 'card', '<div class="card-title">持續音設定</div><div data-f="ctl"></div>', 'w-settings') +
        ui.item('kb', 'card kbcard', '<div class="kb-wrap" data-f="kb"></div>', 'w-kb');

      var ctl = desk.querySelector('[data-f="ctl"]');
      var timbreSeg = ui.segmented(ctl, [{ value: 'piano', label: '鋼琴' }, { value: 'pad', label: '柔和墊底' }],
        function () { return S.droneTimbre; }, function (v) { A.droneSetTimbre(v, S.padType); });
      var padSeg = ui.segmented(ctl, [{ value: 'harmonium', label: '簧風琴' }, { value: 'organ', label: '管風琴' }],
        function () { return S.padType; }, function (v) { A.droneSetTimbre(S.droneTimbre, v); }, 'pad-seg');
      var status = document.createElement('div'); status.className = 'pad-status'; ctl.appendChild(status);

      var oct = document.createElement('div');
      oct.className = 'stepper';
      oct.innerHTML = '<span class="ctl-label">八度</span><button type="button" class="btn sticker" data-d="-1" aria-label="低八度">－</button>' +
        '<span class="stepper-val"></span><button type="button" class="btn sticker" data-d="1" aria-label="高八度">＋</button>';
      ctl.appendChild(oct);
      oct.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        S.droneOctave = Math.max(2, Math.min(4, S.droneOctave + parseInt(b.dataset.d, 10)));
        JM.store.save(); A.droneRefreshNotes(); refresh();
      });
      ui.standardSliders(ctl, ['droneVol', 'bpm']);

      var kb = JM.keyboard.create(desk.querySelector('[data-f="kb"]'), 11);

      // 12 個主音（依解鎖順序）
      var keys = document.createElement('div');
      keys.className = 'key-row';
      T.KEYS.forEach(function (k) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn sticker key'; b.dataset.key = k.id;
        b.innerHTML = T.keyChooserLabel(k.id).replace('/', '<br>');
        b.addEventListener('click', function () { A.setKey(k.id); });
        keys.appendChild(b);
      });
      row1.appendChild(keys);
      ui.droneButton(row2, true);

      function refresh() {
        var info = T.modeInfo(S.key, 'ionian', S.prefs);
        var tonic = info.notes[0], fifth = info.notes[4];
        desk.querySelector('[data-f="tonic"]').textContent = tonic.name;
        desk.querySelector('[data-f="pair"]').textContent = tonic.name + ' · ' + fifth.name;
        desk.querySelector('[data-f="timbre"]').textContent = S.droneTimbre === 'piano'
          ? '音色：鋼琴（每小節重新彈奏）'
          : '音色：柔和墊底（' + (S.padType === 'organ' ? '管風琴' : '簧風琴') + '）';
        oct.querySelector('.stepper-val').textContent = S.droneOctave;
        oct.querySelector('[data-d="-1"]').disabled = S.droneOctave <= 2;
        oct.querySelector('[data-d="1"]').disabled = S.droneOctave >= 4;
        var names = {}; names[tonic.pc] = tonic.name; names[fifth.pc] = fifth.name;
        kb.render({ names: names, scale: [tonic.pc, fifth.pc], char: [], tonic: tonic.pc, red: [] });
        keys.querySelectorAll('.key').forEach(function (b) {
          var a = b.dataset.key === S.key;
          b.classList.toggle('active', a); b.setAttribute('aria-pressed', a);
        });
        timbreSeg.refresh(); padSeg.refresh();
        padSeg.el.classList.toggle('disabled', S.droneTimbre !== 'pad');
        status.textContent = ui.padStatus;
      }
      A.on('key', refresh); A.on('drone', refresh);
      refresh();
    },
    strings: function () { return ['音色：鋼琴（每小節重新彈奏）', '音色：柔和墊底（管風琴）', '音色：柔和墊底（簧風琴）']; }
  });
})();
