/* ============================================================
   模組 5｜抽籤
   - 最新主音：從最新解鎖的主音抽一個調式
   - 累積複習：從所有已解鎖的主音抽（最近抽過的比較少出現）
   抽到的組合會同時設定全域主音與調式，其他分頁跟著換。
   規則都在 js/practice.js
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory, A = JM.app, ui = JM.ui, P = JM.practice, store = JM.store, S = store.settings;

  JM.registerModule({
    id: 'draw', label: '抽籤', color: 'orange', version: 2,
    defaults: {
      result: { x: 0.5, y: 1 },
      settings: { x: 51.5, y: 1 },
      history: { x: 51.5, y: 45 }
    },
    build: function (page, desk, row1) {
      desk.innerHTML =
        ui.item('result', 'sticky yellow', '<div class="label">抽到</div><div class="title" data-f="title"></div>' +
          '<div class="line"><b class="big-s" data-f="chord"></b>　<span class="small" data-f="char"></span></div>' +
          '<div data-f="grid"></div><div data-f="spell" class="spell"></div>' +
          '<div class="draw-go" data-f="go"><button type="button" class="btn sticker" data-go="reference">看參考卡</button>' +
          '<button type="button" class="btn sticker" data-go="cycle">去循環練習</button></div>', 'w-result') +
        ui.item('settings', 'card', '<div class="card-title">抽籤方式</div><div data-f="ctl"></div>' +
          '<div class="line small" data-f="pool"></div><div class="small-note" data-f="poolNote"></div>' +
          '<div class="small-note pen-red" data-f="few"></div>', 'w-draw-set') +
        ui.item('history', 'card', '<div class="card-title">最近抽到</div><ol class="draw-history" data-f="hist"></ol>' +
          '<div class="small-note" data-f="histCount"></div>', 'w-history');

      var d = store.data;
      var result = desk.querySelector('[data-item="result"] .paper');
      ui.bindSpelling(desk);

      var kindSeg = ui.segmented(desk.querySelector('[data-f="ctl"]'),
        [{ value: 'current', label: '最新主音' }, { value: 'review', label: '累積複習' }],
        function () { return S.drawKind; }, function (v) { S.drawKind = v; store.save(); refreshPool(); });

      desk.querySelector('[data-f="go"]').addEventListener('click', function (e) {
        var b = e.target.closest('[data-go]'); if (b) A.show(b.dataset.go);
      });

      var drawBtn = document.createElement('button');
      drawBtn.type = 'button'; drawBtn.className = 'btn sticker big draw-btn'; drawBtn.dataset.act = 'draw';
      drawBtn.innerHTML = '抽一個！';
      row1.appendChild(drawBtn);
      ui.droneButton(row1);

      var shuffleTimer = null;
      drawBtn.addEventListener('click', function () {
        var e = P.draw(d, S.drawKind);
        store.save();
        A.setMode(e.mode);        // 先設調式，再設主音（設主音時各分頁會重畫）
        A.setKey(e.key);
        A.fire('mode');
        showDrawn(e);
      });

      function label(e) { return T.modeInfo(e.key, e.mode, S.prefs).title; }
      function last() { return d.draws.history[d.draws.history.length - 1] || null; }

      /* 抽到之後：先快速閃過幾個組合（約 0.45 秒），再貼上結果 */
      function showDrawn(e) {
        clearInterval(shuffleTimer);
        var pairs = P.pool(d, e.kind).pairs;
        if (JM.motion.reduced() || pairs.length < 2) { renderResult(); slap(); return; }
        var n = 0;
        result.classList.add('shuffling');
        shuffleTimer = setInterval(function () {
          var p = pairs[Math.floor(Math.random() * pairs.length)];
          desk.querySelector('[data-f="title"]').textContent = label(p);
          if (++n >= 7) { clearInterval(shuffleTimer); result.classList.remove('shuffling'); renderResult(); slap(); }
        }, 65);
      }
      function slap() {
        result.classList.remove('slap'); void result.offsetWidth; result.classList.add('slap');
      }

      function renderResult() {
        var e = last(), q = function (f) { return desk.querySelector('[data-f="' + f + '"]'); };
        if (!e) {
          q('title').textContent = '？';
          q('chord').textContent = '';
          q('char').textContent = '按下面的「抽一個！」開始';
          q('grid').innerHTML = ''; q('spell').innerHTML = '';
          q('go').classList.add('hidden');
          return;
        }
        var info = T.modeInfo(e.key, e.mode, S.prefs);
        q('title').textContent = info.title;
        q('chord').textContent = info.chordSymbol;
        q('char').textContent = info.mode.charNote;
        q('grid').innerHTML = ui.noteGrid(info, { compact: true });
        // 拼法切換只在「抽到的主音」仍是全域主音時顯示（按鈕會改全域主音的拼法）
        q('spell').innerHTML = e.key === S.key ? ui.spellingNote(info) : '';
        q('go').classList.remove('hidden');
      }

      function refreshPool() {
        var p = P.pool(d, S.drawKind);
        kindSeg.refresh();
        desk.querySelector('[data-f="pool"]').textContent = S.drawKind === 'current'
          ? '從最新解鎖的主音抽（' + T.keyLabel(p.keys[0], S.prefs) + ' 的 6 個調式）'
          : '範圍：已解鎖的 ' + p.keys.length + ' 個主音 × 6 個調式，共 ' + p.pairs.length + ' 種';
        desk.querySelector('[data-f="poolNote"]').textContent = S.drawKind === 'review' ? '最近抽過的組合比較少出現' : '不會連續抽到同一個調式';
        desk.querySelector('[data-f="few"]').textContent = p.fewKeys ? '解鎖更多主音後才會進入累積複習模式' : '';
      }

      function fmtTime(t) {
        var dt = new Date(t), now = new Date();
        function two(x) { return (x < 10 ? '0' : '') + x; }
        var hm = two(dt.getHours()) + ':' + two(dt.getMinutes());
        return dt.toDateString() === now.toDateString() ? '今天 ' + hm : (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' + hm;
      }
      function refreshHistory() {
        var h = d.draws.history, items = h.slice(-5).reverse();
        desk.querySelector('[data-f="hist"]').innerHTML = items.length
          ? items.map(function (e) {
            return '<li><span class="dh-time">' + fmtTime(e.t) + '</span><span class="dh-name">' + A.esc(label(e)) + '</span>' +
              '<span class="dh-kind">' + (e.kind === 'review' ? '複習' : '最新') + '</span></li>';
          }).join('')
          : '<li class="dh-empty">還沒有抽過</li>';
        desk.querySelector('[data-f="histCount"]').textContent = '共 ' + h.length + ' 筆（最多保留 ' + P.HISTORY_MAX + ' 筆）';
      }

      function refreshAll() { if (!result.classList.contains('shuffling')) renderResult(); refreshPool(); refreshHistory(); }
      A.on('key', refreshAll);
      A.on('mode', refreshAll);
      A.on('prefs', refreshAll);
      A.on('progress', refreshAll);
      this.onEnter = refreshAll;
      refreshAll();
    },
    strings: function () {
      return ['按下面的「抽一個！」開始', '最新主音', '從最新解鎖的主音抽（', ' 的 6 個調式）', '範圍：已解鎖的 ', ' 個主音 × 6 個調式，共 ', ' 種', '最近抽過的組合比較少出現', '不會連續抽到同一個調式',
        '解鎖更多主音後才會進入累積複習模式', '今天 ', '複習', '最新', '還沒有抽過', '共 ', ' 筆（最多保留 ', ' 筆）'];
    }
  });
})();
