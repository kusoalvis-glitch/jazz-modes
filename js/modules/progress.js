/* ============================================================
   模組 5（續）｜進度追蹤
   - 12 個主音總表（依解鎖順序）：已解鎖、練習中、未解鎖
   - 練習清單：每個主音 6 個調式，練過就打勾
   - 最新解鎖的主音全部勾完 → 出現「解鎖下一個主音」按鈕（按了才解鎖）
   規則都在 js/practice.js
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory, A = JM.app, ui = JM.ui, P = JM.practice, store = JM.store, S = store.settings;

  JM.registerModule({
    id: 'progress', label: '進度', color: 'purple', version: 2,
    defaults: {
      map: { x: 0.5, y: 1 },
      check: { x: 55.5, y: 1 },
      rules: { x: 0.5, y: 55 }
    },
    build: function (page, desk, row1) {
      desk.innerHTML =
        ui.item('map', 'card', '<div class="card-title">12 個主音（依解鎖順序）</div>' +
          '<div class="line small" data-f="summary"></div><div class="key-map" data-f="map"></div>', 'w-map') +
        ui.item('check', 'sticky yellow', '<div class="label" data-f="checkLabel"></div><div class="title-s" data-f="checkTitle"></div>' +
          '<div class="check-grid" data-f="checks"></div><div class="line small" data-f="checkStatus"></div>' +
          '<div class="unlock-area" data-f="unlock"></div>', 'w-check') +
        ui.item('rules', 'sticky blue', '<div class="label">怎麼解鎖</div><ul class="rules">' +
          '<li>把最新解鎖主音的 6 個調式都練過、全部勾完</li>' +
          '<li>按「解鎖下一個主音」才會解鎖，不會自動解鎖</li>' +
          '<li>解鎖後取消勾選，不會重新上鎖</li>' +
          '<li>未解鎖的主音只是不會被抽到，其他分頁都可以選</li></ul>', 'w-rules');

      var d = store.data;
      var view = P.latestKey(d);      // 練習清單目前顯示哪個主音
      var justUnlocked = null;

      // 主音總表
      var map = desk.querySelector('[data-f="map"]');
      P.ORDER.forEach(function (k) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn sticker map-key'; b.dataset.key = k;
        b.innerHTML = '<span class="mk-name">' + T.keyChooserLabel(k).replace('/', '<br>') + '</span><span class="mk-state"></span>';
        b.addEventListener('click', function () {
          if (!P.isUnlocked(d, k)) return;
          view = k; justUnlocked = null; refresh();
        });
        map.appendChild(b);
      });

      // 練習清單：6 個調式（2 欄 × 3 列）
      var checks = desk.querySelector('[data-f="checks"]');
      T.MODES.forEach(function (m) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn sticker check-btn'; b.dataset.mode = m.id;
        b.innerHTML = '<span class="check-box" aria-hidden="true"></span><span class="check-txt"><span class="check-name">' + m.name +
          '</span><small class="check-chord"></small></span>';
        b.addEventListener('click', function () {
          P.toggle(d, view, m.id); store.save();
          justUnlocked = null;
          A.fire('progress');
        });
        checks.appendChild(b);
      });

      // 解鎖按鈕（只在最新主音全部勾完時出現）
      var unlockArea = desk.querySelector('[data-f="unlock"]');
      unlockArea.addEventListener('click', function (e) {
        if (!e.target.closest('[data-act="unlock"]')) return;
        var k = P.unlockNext(d);
        if (!k) return;
        store.save();
        view = k; justUnlocked = k;
        A.fire('progress');
      });

      // 下方按鈕列
      var toDraw = document.createElement('button');
      toDraw.type = 'button'; toDraw.className = 'btn sticker'; toDraw.textContent = '去抽籤';
      toDraw.addEventListener('click', function () { A.show('draw'); });
      row1.appendChild(toDraw);
      var reset = document.createElement('button');
      reset.type = 'button'; reset.className = 'btn sticker'; reset.dataset.act = 'reset-progress';
      reset.innerHTML = '<span class="eraser-ico"></span>重設進度';
      reset.addEventListener('click', function () {
        ui.confirm('確定要重設進度嗎？', '會回到只解鎖 C，所有勾選都會清除。抽籤紀錄會保留。', '確定重設').then(function (ok) {
          if (!ok) return;
          P.resetProgress(d); store.save();
          view = P.latestKey(d); justUnlocked = null;
          A.fire('progress');
        });
      });
      row1.appendChild(reset);
      ui.droneButton(row1);

      function keyName(k) { return T.keyLabel(k, S.prefs); }

      function refresh() {
        if (!P.isUnlocked(d, view)) view = P.latestKey(d);
        var latest = P.latestKey(d), next = P.nextKey(d), n = d.progress.unlocked.length;
        desk.querySelector('[data-f="summary"]').textContent = '已解鎖 ' + n + '／12' +
          (next ? '　下一個要解鎖：' + keyName(next) : '　全部解鎖了！');

        map.querySelectorAll('.map-key').forEach(function (b) {
          var k = b.dataset.key, un = P.isUnlocked(d, k), cnt = P.checked(d, k).length;
          b.classList.toggle('locked', !un);
          b.classList.toggle('latest', k === latest);
          b.classList.toggle('active', k === view);
          b.classList.toggle('done', un && cnt === 6);
          b.disabled = !un;
          b.setAttribute('aria-pressed', k === view);
          b.querySelector('.mk-state').textContent = !un ? '未解鎖' : (k === latest ? '練習中 ' : '') + cnt + '／6';
        });

        desk.querySelector('[data-f="checkLabel"]').textContent = view === latest ? '練習清單（練習中）' : '練習清單（已解鎖）';
        desk.querySelector('[data-f="checkTitle"]').textContent = keyName(view) + ' 的六個調式';
        checks.querySelectorAll('.check-btn').forEach(function (b) {
          var on = P.isChecked(d, view, b.dataset.mode);
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', on);
          b.querySelector('.check-chord').textContent = T.modeInfo(view, b.dataset.mode, S.prefs).chordSymbol;
        });
        var cnt = P.checked(d, view).length;
        desk.querySelector('[data-f="checkStatus"]').textContent = '已勾 ' + cnt + '／6' +
          (view !== latest ? '　（已解鎖的主音，取消勾選也不會上鎖）' : '');

        var html = '';
        if (justUnlocked) html = '<div class="unlocked-msg pen-red">解鎖了：' + keyName(justUnlocked) + '！</div>';
        else if (view === latest && P.canUnlock(d)) html = '<button type="button" class="btn sticker big unlock-btn" data-act="unlock">解鎖下一個主音（' + keyName(next) + '）</button>';
        else if (view === latest && !next && P.isComplete(d, latest)) html = '<div class="unlocked-msg pen-red">12 個主音全部完成！</div>';
        else if (view === latest) html = '<div class="small-note">6 個都勾完後，這裡會出現「解鎖下一個主音」</div>';
        unlockArea.innerHTML = html;
      }

      A.on('progress', refresh);
      A.on('prefs', refresh);
      this.onEnter = function () { justUnlocked = null; refresh(); };
      refresh();
    },
    strings: function () {
      return ['練習清單（練習中）', '練習清單（已解鎖）', ' 的六個調式', '已勾 ', '（已解鎖的主音，取消勾選也不會上鎖）', '解鎖了：',
        '解鎖下一個主音（', '12 個主音全部完成！', '已解鎖 ', '下一個要解鎖：', '全部解鎖了！', '未解鎖', '練習中 '];
    }
  });
})();
