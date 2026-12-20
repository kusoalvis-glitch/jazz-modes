/* ============================================================
   模組 6｜聽力測驗
   - 每題：先一小節持續音（主音＋五度），再播題目（音階或短句），持續音一直墊在下面
   - 重播的內容完全一樣（同一個題目物件、同一個速度）
   - 作答前畫面上不洩漏答案：鍵盤圖不標音、不刷螢光筆，標題只寫主音（拼法跟調式無關），選項只寫調式名稱
   - 作答後：顯示正解；「對照播放」用同一個短句交替播放正解和我選的答案
   - 鍵盤圖：每題依「所有選項彈出來的音」決定範圍（C 或 F 起、17 個白鍵），作答後旋律音一直標在鍵盤上
   - 下一題不會和上一題的「主音＋正解」完全相同
   - 播放時暫停全域持續音，播完恢復
   規則都在 js/eartrain.js
   ============================================================ */
(function () {
  'use strict';
  var T = JM.theory, A = JM.app, ui = JM.ui, E = JM.ear, P = JM.practice, AU = JM.audio, store = JM.store, S = store.settings;
  var ABBR = { ionian: 'Ion', mixolydian: 'Mix', dorian: 'Dor', aeolian: 'Aeo', harmonic: 'Har', melodic: 'Mel' };

  JM.registerModule({
    id: 'ear', label: '聽力', color: 'red', version: 3,
    defaults: {
      quiz: { x: 0.5, y: 1 },
      settings: { x: 52, y: 0.5 },
      stats: { x: 52, y: 47 },
      kb: { x: 0.5, y: 69 }
    },
    build: function (page, desk, row1) {
      desk.innerHTML =
        ui.item('quiz', 'sticky yellow', '<div class="label" data-f="qLabel"></div><div class="title-s" data-f="qTitle"></div>' +
          '<div class="line small" data-f="qSub"></div><div class="ear-opts" data-f="opts"></div>' +
          '<div class="line ear-result" data-f="result"></div><div class="small-note" data-f="hint"></div>', 'w-quiz') +
        ui.item('settings', 'card', '<div class="card-title">出題方式</div><div data-f="ctl"></div>' +
          '<div class="small-note" data-f="levelText"></div><div class="small-note pen-red" data-f="setNote"></div>', 'w-ear-set') +
        ui.item('stats', 'card', '<div class="card-title" data-f="statTitle"></div><div data-f="matrix"></div>' +
          '<ol class="ear-top" data-f="top"></ol>', 'w-ear-stats') +
        ui.item('kb', 'card kbcard', '<div class="kb-wrap" data-f="kb"></div>', 'w-ear-kb');

      var d = store.data;
      var q = null, count = 0, target = null, nowPlaying = null;
      var setAtQuestion = null;      // 出這一題時的設定（設定改了要提示「下一題起生效」）
      function $f(f) { return desk.querySelector('[data-f="' + f + '"]'); }

      // 設定：題目形式、難度
      var ctl = $f('ctl');
      var fmtSeg = ui.segmented(ctl, [{ value: 'scale', label: '音階（上行＋下行）' }, { value: 'phrase', label: '短句' }],
        function () { return S.earFormat; }, function (v) { S.earFormat = v; store.save(); refresh(); });
      var lvSeg = ui.segmented(ctl, E.LEVELS.map(function (l) { return { value: String(l.n), label: '第 ' + l.n + ' 級' }; }),
        function () { return String(S.earLevel); }, function (v) { S.earLevel = parseInt(v, 10); store.save(); refresh(); }, 'ear-levels');

      var kb = JM.keyboard.create($f('kb'), 61);

      // 下方按鈕列
      function mk(cls, act) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn sticker ' + cls; b.dataset.act = act; row1.appendChild(b); return b;
      }
      var playBtn = mk('big play-btn', 'play'), nextBtn = mk('', 'next'), cmpBtn = mk('', 'compare'), resetBtn = mk('', 'reset-stats');
      nextBtn.textContent = '下一題';
      resetBtn.innerHTML = '<span class="eraser-ico"></span>重設統計';

      function settingsNow() { return { level: S.earLevel, format: S.earFormat }; }
      function newQuestion() {
        if (AU.ready) AU.stopSequence();
        var prev = q ? { key: q.key, answer: q.answer } : null;      // 不會連續出同一題（主音＋正解）
        q = E.makeQuestion(d, { level: S.earLevel, format: S.earFormat, bpm: S.bpm, droneOctave: S.droneOctave, prev: prev });
        count++; target = null; nowPlaying = null;
        // 鍵盤範圍：這一題所有選項彈出來的音都看得到；同一題內不再改變
        var rg = E.displayRange(q);
        kb.setRange(rg.low, rg.high);
        setAtQuestion = settingsNow();
        refresh();
        playQuestion();
      }

      /* 播放：segs = [{ mode, label }]，每段是用某個調式彈出的同一個旋律。前面先一小節持續音 */
      function play(name, segs) {
        if (!AU.ready || !q) return;
        A.droneHold(name);               // 先暫停持續音，再開始播放
        var intro = 8, melLen = E.melodyLength(q);
        var segLen = Math.ceil((melLen + 2) / 8) * 8;      // 每段佔滿整數小節，持續音才對齊
        var total = intro + segs.length * segLen;
        var rendered = segs.map(function (s) {
          var byStart = {};
          E.render(q, s.mode).forEach(function (ev) { (byStart[ev.start] = byStart[ev.start] || []).push(ev); });
          return byStart;
        });
        var reveal = !!q.choice, question = q;
        AU.startSequence(name, '8n', function (time, n) {
          // n＝第幾個八分音符，由這次回呼的時間換算而來（不是自己數的）
          if (n >= total) return false;
          var e8 = AU.sec('8n');
          if (n % 8 === 0) AU.playNotes(question.drone, e8 * 8 * 0.98, time, 0.42, 'back');
          if (n < intro) return true;
          var s = Math.floor((n - intro) / segLen), pos = n - intro - s * segLen;
          if (pos === 0 && segs.length > 1) AU.atTime(function () { nowPlaying = segs[s]; renderKb(); showPlaying(); }, time);
          (rendered[s][pos] || []).forEach(function (ev) {
            AU.playNotes([ev.midi], e8 * ev.len * 0.95, time, 0.75);
            if (reveal) AU.atTime(function () { kb.sweep(ev.midi, e8 * ev.len * 1000); }, time);
          });
          return true;
        }, function () {
          A.droneUnhold(name);
          nowPlaying = null;
          if (question === q) { renderKb(); showPlaying(); }
          labels();
        }, question.bpm);
        labels();
      }
      function playQuestion() { play('ear-q', [{ mode: q.answer }]); }
      function playCompare() {
        if (!q || !q.choice || !target) return;
        var a = { mode: q.answer, label: '正解' }, b = { mode: target, label: target === q.choice ? '你的答案' : '對照' };
        play('ear-cmp', [a, b, a, b]);
      }

      playBtn.addEventListener('click', function () {
        if (!q) { newQuestion(); return; }
        if (!AU.ready) return;
        if (AU.sequenceName === 'ear-q') { AU.stopSequence(); return; }
        playQuestion();
      });
      nextBtn.addEventListener('click', function () { if (q && q.choice) newQuestion(); });
      cmpBtn.addEventListener('click', function () {
        if (AU.sequenceName === 'ear-cmp') { AU.stopSequence(); return; }
        playCompare();
      });
      resetBtn.addEventListener('click', function () {
        ui.confirm('確定要重設統計嗎？', '會清除全部 ' + d.ear.log.length + ' 題的作答紀錄，答對率和混淆矩陣都會歸零。進度和抽籤紀錄不受影響。', '確定重設')
          .then(function (ok) {
            if (!ok) return;
            E.resetStats(d); store.save(); renderStats();
          });
      });

      // 選項：作答前按＝送出答案（只算一次）；作答後按＝換對照的調式並播放
      $f('opts').addEventListener('click', function (e) {
        var b = e.target.closest('[data-opt]');
        if (!b || !q) return;
        var m = b.dataset.opt;
        if (!q.choice) {
          if (!E.answer(d, q, m)) return;
          store.save();
          target = m !== q.answer ? m : q.options.filter(function (o) { return o !== q.answer; })[0];
          refresh(); renderStats();
          return;
        }
        if (m === q.answer) return;
        target = m; refresh();
        if (AU.ready) playCompare();
      });

      function labels() {
        var pq = AU.sequenceName === 'ear-q', pc = AU.sequenceName === 'ear-cmp';
        playBtn.classList.toggle('active', pq);
        playBtn.innerHTML = !q ? '<span class="ico play"></span>出題' : pq ? '<span class="ico stop"></span>停止' : '<span class="ico play"></span>重播';
        nextBtn.disabled = !q || !q.choice;
        cmpBtn.disabled = !q || !q.choice;
        cmpBtn.classList.toggle('active', pc);
        cmpBtn.innerHTML = pc ? '<span class="ico stop"></span>停止對照' : '對照播放';
      }

      function renderKb() {
        if (!q || !q.choice) {       // 作答前：鍵盤完全不標示
          kb.render({ names: {}, scale: [], char: [], tonic: -1, red: [] });
          return;
        }
        var ch = T.describeChange(q.key, q.answer, target, S.prefs);
        var which = nowPlaying && nowPlaying.mode === target ? 'b' : 'a';
        var info = which === 'a' ? ch.from : ch.to, other = which === 'a' ? ch.to : ch.from;
        var st = JM.keyboard.stateFromInfo(info);
        ch.diffs.forEach(function (x) {
          var on = other.notes[x.index];
          if (st.scale.indexOf(on.pc) < 0) { st.scale.push(on.pc); st.names[on.pc] = on.name; }
          st.red.push(x.pc, x.fromPc);
        });
        // 這一題的旋律音一直標在鍵盤上（墨點），直到下一題；對照播放到另一個調式時換成那個調式彈出來的音
        st.notes = E.render(q, which === 'a' ? q.answer : target).map(function (n) { return n.midi; });
        kb.render(st);
      }
      function showPlaying() {
        if (!q || !q.choice) return;
        var ch = T.describeChange(q.key, q.answer, target, S.prefs);
        var txt = '對照：正解 ' + ch.from.title + ' ↔ ' + ch.to.title;
        if (nowPlaying) txt = '正在播：' + (nowPlaying.mode === q.answer ? '正解 ' + ch.from.title : nowPlaying.label + ' ' + ch.to.title);
        $f('hint').textContent = txt;
      }

      function refresh() {
        var lv = E.LEVELS[S.earLevel - 1];
        fmtSeg.refresh(); lvSeg.refresh();
        $f('levelText').textContent = '第 ' + lv.n + ' 級：' + lv.text + '　主音：已解鎖的 ' + d.progress.unlocked.length + ' 個';
        var changed = q && !q.choice && setAtQuestion && (setAtQuestion.level !== S.earLevel || setAtQuestion.format !== S.earFormat);
        $f('setNote').textContent = changed ? '新的設定從下一題開始' : '';

        var opts = $f('opts');
        if (!q) {
          $f('qLabel').textContent = '聽力測驗';
          $f('qTitle').textContent = '這是哪個調式？';
          $f('qSub').textContent = '按下面的「出題」開始。每題先播持續音，再播題目。';
          opts.innerHTML = ''; $f('result').textContent = ''; $f('hint').textContent = '';
        } else {
          var lvq = E.LEVELS[q.level - 1];
          $f('qLabel').textContent = '第 ' + count + ' 題';
          // 標題只寫主音：用主音本身的拼法（跟調式無關），不會因為同音異名而洩漏答案
          $f('qTitle').textContent = q.choice ? T.modeInfo(q.key, q.answer, S.prefs).title : '主音：' + T.keyLabel(q.key, S.prefs);
          $f('qSub').textContent = (q.format === 'phrase' ? '短句' : '音階（上行＋下行）') + '　第 ' + q.level + ' 級：' + lvq.text;
          opts.className = 'ear-opts n' + q.options.length;
          opts.innerHTML = q.options.map(function (m) {
            var cls = '';
            if (q.choice) cls = m === q.answer ? ' correct' : m === q.choice ? ' wrong' : '';
            if (q.choice && m === target) cls += ' target';
            return '<button type="button" class="btn sticker ear-opt' + cls + '" data-opt="' + m + '">' + T.MODE_BY_ID[m].name + '</button>';
          }).join('');
          var res = $f('result');
          if (!q.choice) {
            res.className = 'line ear-result';
            res.textContent = '聽完選一個答案（可以重播很多次）';
            $f('hint').textContent = '';
          } else if (q.choice === q.answer) {
            res.className = 'line ear-result ok';
            res.textContent = '答對了！';
          } else {
            res.className = 'line ear-result pen-red';
            res.textContent = '答錯了：正解是 ' + T.MODE_BY_ID[q.answer].name + '，你選的是 ' + T.MODE_BY_ID[q.choice].name;
          }
          if (q.choice) showPlaying();
        }
        renderKb();
        labels();
      }

      function pct(r) { return r === null ? '—' : Math.round(r * 100) + '%'; }
      function renderStats() {
        var log = d.ear.log, mx = E.matrix(log);
        $f('statTitle').textContent = '答對率與混淆矩陣（最近 ' + log.length + ' 題，最多保留 ' + E.LOG_MAX + ' 題）';
        var head = '<tr><th class="em-corner">正解＼我答</th>' + E.MODE_IDS.map(function (m) { return '<th>' + ABBR[m] + '</th>'; }).join('') + '<th>答對率</th></tr>';
        var rows = E.MODE_IDS.map(function (a) {
          return '<tr><th class="em-row">' + T.MODE_BY_ID[a].name + '</th>' + E.MODE_IDS.map(function (b) {
            var v = mx.m[a][b], cls = a === b ? 'em-diag' : v ? 'em-miss' : '';
            return '<td class="' + cls + '">' + (v || '') + '</td>';
          }).join('') + '<td class="em-rate">' + (mx.total[a] ? mx.correct[a] + '/' + mx.total[a] + ' ' : '') + pct(mx.rate[a]) + '</td></tr>';
        }).join('');
        $f('matrix').innerHTML = '<table class="ear-matrix">' + head + rows + '</table>';
        var top = E.topConfusions(log, 3);
        $f('top').innerHTML = top.length ? top.map(function (p) {
          var A1 = T.MODE_BY_ID[p.a].name, B1 = T.MODE_BY_ID[p.b].name;
          return '<li><b>' + A1 + ' ↔ ' + B1 + '</b>：' + p.total + ' 次<span class="ear-top-d">（' + ABBR[p.a] + '→' + ABBR[p.b] + ' ' + p.ab +
            '、' + ABBR[p.b] + '→' + ABBR[p.a] + ' ' + p.ba + '）</span></li>';
        }).join('') : '<li class="ear-top-empty">還沒有混淆的紀錄</li>';
      }

      A.on('prefs', refresh);
      A.on('progress', refresh);
      this.onEnter = function () { refresh(); renderStats(); };
      refresh(); renderStats();
      // 給測試頁用：目前的題目
      JM.earDebug = { get question() { return q; }, get kb() { return kb; } };
    },
    strings: function () {
      return ['出題', '停止', '重播', '停止對照', '對照播放', '下一題', '重設統計', '聽力測驗', '這是哪個調式？', '按下面的「出題」開始。每題先播持續音，再播題目。',
        '第 ', ' 題', '主音：', '短句', '音階（上行＋下行）', ' 級（', '聽完選一個答案（可以重播很多次）', '答對了！', '答錯了：正解是 ', '，你選的是 ',
        '對照：正解 ', '正在播：', '正解 ', '你的答案', '對照', '新的設定從下一題開始', '　主音：已解鎖的 ', ' 個',
        '答對率與混淆矩陣（最近 ', ' 題，最多保留 ', ' 題）', '正解＼我答', '答對率', ' 次', '還沒有混淆的紀錄',
        '確定要重設統計嗎？', '會清除全部 0 題的作答紀錄，答對率和混淆矩陣都會歸零。進度和抽籤紀錄不受影響。', '確定重設']
        .concat(E.LEVELS.map(function (l) { return l.text; }));
    }
  });
})();
