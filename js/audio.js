/* ============================================================
   audio.js — 聲音引擎（全部使用取樣音色）
   - 鋼琴：Salamander Grand Piano
   - 柔和墊底：簧風琴（harmonium）或管風琴（organ），需要時才載入
   - 持續音是全域的：切換分頁不會停
   - 示範／對比／循環共用一個「播放序列」，同時只會有一個在播
   所有時間都交給音訊時鐘排程，畫面只透過 Tone.Draw 跟著聲音走。
   ============================================================ */
(function () {
  'use strict';

  var PIANO_FILES = ['A0'].concat([1, 2, 3, 4, 5, 6, 7].reduce(function (a, o) {
    return a.concat(['C' + o, 'Ds' + o, 'Fs' + o, 'A' + o]);
  }, []), ['C8']);
  var PAD_FILES = {
    harmonium: ['C2', 'Fs2', 'C3', 'Fs3', 'C4', 'Ds4', 'A4', 'D5'],
    organ: ['C2', 'Fs2', 'C3', 'Fs3', 'C4', 'Fs4', 'C5', 'Fs5']
  };

  var ready = false, pianoBuffers = {};
  var COMP_RELEASE = 0.1;     // ii–V–I 伴奏放開琴鍵後的淡出時間（秒）
  var droneBus, demoBus, clickBus, pianoDrone, pianoDemo, pianoClick, pianoBack, pianoComp;
  var transport, draw;
  var listeners = [];
  var api;      // 對外的物件（測試頁會掛 debug 函式上來）

  function noteKey(file) { return file.replace('s', '#'); }
  function nm(midi) { return Tone.Frequency(midi, 'midi').toNote(); }

  /* 測試用：網址加 ?failonce=piano/C4 會讓這個檔案第一次下載失敗 */
  var failOnce = {};
  (location.search.match(/[?&]failonce=([^&]+)/) || [, ''])[1].split(',').forEach(function (s) {
    if (s) failOnce[decodeURIComponent(s)] = true;
  });

  /* 下載取樣。map 裡已經有的檔案不會重下載，所以失敗後重試只會補下載缺的。
     只要有一個檔案失敗，就停止回報進度（不讓「29／30」蓋掉失敗訊息），並回傳失敗。 */
  function loadBuffers(dir, files, map, onProgress) {
    var todo = files.filter(function (f) { return !map[noteKey(f)]; });
    var done = files.length - todo.length, failed = false;
    if (onProgress) onProgress(done, files.length);
    return Promise.all(todo.map(function (f) {
      return new Promise(function (resolve, reject) {
        var tag = dir + '/' + f, url = 'samples/' + dir + '/' + f + '.mp3';
        if (failOnce[tag]) { delete failOnce[tag]; url = 'samples/' + dir + '/__test_missing__' + f + '.mp3'; }
        var b = new Tone.ToneAudioBuffer(url, function () {
          map[noteKey(f)] = b;
          if (!failed) { done++; if (onProgress) onProgress(done, files.length); }
          resolve();
        }, function (e) {
          failed = true;
          reject(e || new Error('無法下載 ' + url));
        });
      });
    })).then(function () { return map; });
  }

  /* ---------- 初始化：只載入鋼琴（約 2 MB） ---------- */
  function init(onProgress) {
    return loadBuffers('piano', PIANO_FILES, pianoBuffers, onProgress).then(function () { return true; });
  }

  /* 使用者點「開始」時呼叫（iOS 規定要在點擊當下啟動聲音） */
  function start() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    return Tone.start().then(function () {
      if (ready) return;
      transport = Tone.getTransport();
      draw = Tone.getDraw();
      draw.expiration = 2;       // 畫面忙碌時，延遲的畫面更新也要照樣執行，不要丟掉
      transport.bpm.value = JM.store.settings.bpm;
      droneBus = new Tone.Gain(curve(JM.store.settings.droneVol)).toDestination();
      demoBus = new Tone.Gain(curve(JM.store.settings.demoVol)).toDestination();
      clickBus = new Tone.Gain(curve(JM.store.settings.demoVol) * 0.8).toDestination();
      pianoDrone = new Tone.Sampler({ urls: pianoBuffers, release: 1.2 }).connect(droneBus);
      pianoDemo = new Tone.Sampler({ urls: pianoBuffers, release: 0.9 }).connect(demoBus);
      pianoClick = new Tone.Sampler({ urls: pianoBuffers, release: 0.12 }).connect(clickBus);
      // 第 3 版：聽力測驗題目裡的持續音（跟著持續音音量）、ii–V–I 伴奏（釋放很短，換和弦時不拖尾）
      pianoBack = new Tone.Sampler({ urls: pianoBuffers, release: 1.2 }).connect(droneBus);
      pianoComp = new Tone.Sampler({ urls: pianoBuffers, release: COMP_RELEASE }).connect(demoBus);
      transport.start('+0.05');
      ready = true;
      // iPad 從背景回來時，聲音可能被暫停，點一下畫面就恢復
      document.addEventListener('pointerdown', function () {
        if (Tone.getContext().state !== 'running') Tone.getContext().resume();
      }, true);
    });
  }

  function curve(v) { return v * v; }
  function setDroneVolume(v) { if (droneBus) droneBus.gain.rampTo(curve(v), 0.1); }
  function setDemoVolume(v) {
    if (demoBus) demoBus.gain.rampTo(curve(v), 0.1);
    if (clickBus) clickBus.gain.rampTo(curve(v) * 0.8, 0.1);
  }
  /* 聽力測驗播放題目時，速度固定在出題當下的速度（重播才會完全一樣），這段期間改速度要等播完才套用 */
  var bpmOverride = false;
  function setBpm(bpm) { if (transport && !bpmOverride) transport.bpm.rampTo(bpm, 0.05); }

  /* ============================================================
     墊底音色
     做法：主音和五度各自是一條獨立的「聲部」，每條聲部由一層一層的取樣接起來：
     - 每層從取樣的持續段開始播（跳過開頭約 1 秒的起音）
     - 依照取樣本身的音量變化算出補償曲線，讓每層從頭到尾音量一樣
     - 每層的長度依「移調後實際能用的取樣長度」決定，交叉淡入時兩層都還有聲音
     - 層與層用很短的交叉（0.12 秒）接起來：下一層的起點會對齊上一層在交叉點的波形相位
       （找相關度最高的位置），再依兩段的相關度 ρ 算出淡入淡出曲線，讓交叉期間的總音量維持不變
       （ρ = 0 時就是等功率曲線）
     ============================================================ */
  var PAD = {
    offset: 1.0,       // 跳過取樣開頭的起音（秒）
    xfade: 1.6,        // 開始、停止、換主音時的淡入淡出時間
    join: 0.12,        // 層與層接起來的交叉時間（短，而且對齊相位，波形才不會互相抵消）
    maxPeriod: 8,      // 每層最長多久換下一層
    minPeriod: 2.5,
    target: 0.09,      // 每個音的目標音量（RMS）
    step: 0.01,        // 補償曲線的時間間隔
    lookahead: 2       // 提前幾秒排好下一層
  };
  var padMaps = { harmonium: {}, organ: {} };    // 已下載的取樣
  var padInfo = {};                               // type -> [{ midi, an }]（分析結果）
  var padLoading = {};
  var planCache = {};

  /* 分析一個取樣：每 20ms 的音量（平滑過）、持續段結束的位置、單聲道波形 */
  function analyze(toneBuffer, midi) {
    var buf = toneBuffer.get();
    var sr = buf.sampleRate, len = buf.length, ch = buf.numberOfChannels;
    var mono = new Float32Array(len);
    for (var c = 0; c < ch; c++) {
      var d = buf.getChannelData(c);
      for (var j = 0; j < len; j++) mono[j] += d[j] / ch;
    }
    var hop = Math.round(sr * 0.02), nBlocks = Math.floor(len / hop);
    var raw = new Float32Array(nBlocks);
    for (var b = 0; b < nBlocks; b++) {
      var sum = 0;
      for (var i = b * hop; i < (b + 1) * hop; i++) sum += mono[i] * mono[i];
      raw[b] = Math.sqrt(sum / hop);
    }
    var env = new Float32Array(nBlocks), W = 10;       // 200ms 移動平均
    for (b = 0; b < nBlocks; b++) {
      var s = 0, n = 0;
      for (var k = Math.max(0, b - W / 2); k < Math.min(nBlocks, b + W / 2); k++) { s += raw[k]; n++; }
      env[b] = s / n;
    }
    var from = Math.min(nBlocks - 1, Math.round(PAD.offset / 0.02));
    var sorted = Array.prototype.slice.call(env, from).sort(function (a, c2) { return a - c2; });
    var median = sorted[Math.floor(sorted.length / 2)] || 0.01;
    var last = nBlocks - 1;
    while (last > from && env[last] < median * 0.5) last--;
    var end = Math.max(PAD.offset + 1, last * 0.02 - 0.3);
    return { buffer: buf, mono: mono, sr: sr, midi: midi, env: env, hop: 0.02, offset: PAD.offset,
      end: Math.min(end, buf.duration - 0.05), cents: tuningError(mono, sr, midi) };
  }
  /* 量取樣實際的音高偏差（音分，正數＝偏高）。
     在取樣的三個位置，各自找「8 個週期」附近自相關最高的位置（先粗找、再細找＋內插），取中位數。
     三個位置的結果差太多、或找到搜尋範圍邊緣，就當作量不準、不修正。 */
  function tuningError(x, sr, midi) {
    var P = sr / (440 * Math.pow(2, (midi - 69) / 12)), M = 8;
    var lo = Math.floor(M * P * 0.96), hi = Math.ceil(M * P * 1.04), L = Math.round(sr * 0.3);
    var est = [];
    [1.5, 3, 5].forEach(function (pos) {
      var s = Math.round(pos * sr);
      if (s + L + hi + 2 >= x.length) return;
      function ac(lag, stride) { var v = 0; for (var i = 0; i < L; i += stride) v += x[s + i] * x[s + i + lag]; return v; }
      var best = lo, bv = -Infinity, lag, v;
      for (lag = lo; lag <= hi; lag++) { v = ac(lag, 4); if (v > bv) { bv = v; best = lag; } }
      var fb = best; bv = -Infinity;
      for (lag = best - 3; lag <= best + 3; lag++) { v = ac(lag, 1); if (v > bv) { bv = v; fb = lag; } }
      if (fb <= lo + 1 || fb >= hi - 1) return;
      var a = ac(fb - 1, 1), b = ac(fb, 1), c = ac(fb + 1, 1), frac = 0;
      if (a - 2 * b + c !== 0) frac = 0.5 * (a - c) / (a - 2 * b + c);
      est.push(1200 * Math.log(P / ((fb + frac) / M)) / Math.LN2);
    });
    if (est.length < 2) return 0;
    est.sort(function (p, q) { return p - q; });
    if (est[est.length - 1] - est[0] > 5) return 0;
    var med = est[Math.floor(est.length / 2)];
    return Math.abs(med) < 40 ? med : 0;
  }
  function envAt(an, t) {
    var i = Math.max(0, Math.min(an.env.length - 1, Math.round(t / an.hop)));
    return Math.max(an.env[i], 1e-4);
  }
  /* 找最接近的取樣（一樣近時選比較高的，往下移調取樣會變長） */
  function pick(type, midi) {
    var best = null;
    padInfo[type].forEach(function (s) {
      var d = Math.abs(s.midi - midi);
      if (!best || d < best.d || (d === best.d && s.midi > best.s.midi)) best = { s: s, d: d };
    });
    return { an: best.s.an, rate: Math.pow(2, (midi - best.s.midi) / 12) };
  }
  /* 一條聲部的計畫：用哪個取樣、移調倍率、每層多長、交叉點的相關度 */
  /* cents：額外的音高微調（持續音的五度用純五度，比平均律高約 1.96 音分，兩個音才不會互相拍打） */
  function voicePlan(type, midi, cents) {
    cents = cents || 0;
    var key = type + midi + '/' + cents.toFixed(2);
    if (planCache[key]) return planCache[key];
    var p = pick(type, midi), an = p.an, sr = an.sr, x = an.mono;
    var rate = p.rate * Math.pow(2, (cents - an.cents) / 1200);   // 同時修正取樣本身的音準
    var usable = (an.end - an.offset) / rate;
    var nominal = Math.max(PAD.minPeriod, Math.min(PAD.maxPeriod, usable - PAD.join - 0.1));
    // 新的一層從 s 開始；舊的一層在交叉點位於 e。在 e 附近往前找一個基本週期，選波形最像的位置
    // （比對的長度＝交叉的長度）
    var s = Math.round(an.offset * sr), eNom = s + Math.round(nominal * rate * sr);
    var L = Math.max(1024, Math.round(PAD.join * sr * rate)), f0 = 440 * Math.pow(2, (an.midi - 69) / 12), maxLag = Math.ceil(sr / f0) + 2;
    var ss = 0; for (var i = 0; i < L; i++) ss += x[s + i] * x[s + i];
    var bestE = eNom, bestR = -2;
    for (var lag = 0; lag <= maxLag; lag++) {
      var e = eNom - lag, xy = 0, ee = 0;
      for (i = 0; i < L; i++) { var v = x[e + i]; xy += x[s + i] * v; ee += v * v; }
      var r = xy / Math.sqrt(ss * ee + 1e-12);
      if (r > bestR) { bestR = r; bestE = e; }
    }
    planCache[key] = { an: an, rate: rate, period: (bestE - s) / sr / rate, rho: Math.max(0, Math.min(1, bestR)) };
    return planCache[key];
  }
  /* 交叉曲線：淡入用 x（0→1），淡出依相關度 ρ 算，讓 gIn² + gOut² + 2ρ·gIn·gOut = 1 */
  function gOut(xv, rho) { return -rho * xv + Math.sqrt(Math.max(0, rho * rho * xv * xv - xv * xv + 1)); }

  /* 排一層：ctx 是 AudioContext（或離線的），dest 是要接到的節點。
     first：聲部的第一層（前面沒有可對齊的層），用等功率淡入 */
  function padLayer(ctx, dest, plan, time, first) {
    var an = plan.an, period = plan.period, total = period + PAD.join;
    var out = ctx.createGain();
    out.connect(dest);
    var N = Math.ceil(total / PAD.step) + 1;
    var c = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      var t = Math.min(total, i * PAD.step);
      var norm = Math.max(0.2, Math.min(5, PAD.target / envAt(an, an.offset + t * plan.rate)));
      var fade = 1;
      if (first && t < PAD.xfade) fade = Math.sin(t / PAD.xfade * Math.PI / 2);
      else if (!first && t < PAD.join) fade = t / PAD.join;
      else if (t > period) fade = gOut(Math.min(1, (t - period) / PAD.join), plan.rho);
      c[i] = norm * fade;
    }
    c[0] = 0; c[N - 1] = 0;
    var src = ctx.createBufferSource();
    src.buffer = an.buffer;
    src.playbackRate.value = plan.rate;
    var env = ctx.createGain();
    env.gain.value = 0;
    env.gain.setValueCurveAtTime(c, time, total);
    src.connect(env); env.connect(out);
    src.start(time, an.offset);
    return { out: out, srcs: [src], start: time, end: time + total, stopping: false };
  }
  /* 提早結束一層（換主音、關掉持續音）：等功率淡出 */
  function padLayerStop(ctx, layer, time) {
    if (layer.stopping) return;
    layer.stopping = true;
    if (time < layer.end) {
      var N = 64, c = new Float32Array(N);
      for (var i = 0; i < N; i++) c[i] = Math.cos(i / (N - 1) * Math.PI / 2);
      layer.out.gain.setValueCurveAtTime(c, time, PAD.xfade);
      layer.end = Math.min(layer.end, time + PAD.xfade);
    }
    layer.srcs.forEach(function (s) { try { s.stop(Math.max(time, layer.start) + PAD.xfade + 0.05); } catch (e) {} });
  }
  /* 每層多長（顯示用：取各聲部中最短的） */
  function padPeriod(type, midis) {
    return Math.min.apply(null, midis.map(function (m, i) { return voicePlan(type, m, noteCents(midis, i)).period; }));
  }
  /* 主音上方的五度改成純五度（3:2） */
  var PURE_FIFTH = 1200 * Math.log(1.5) / Math.LN2 - 700;
  function noteCents(midis, i) { return i > 0 && midis[i] - midis[0] === 7 ? PURE_FIFTH : 0; }

  /* 實際播放時的排程：每 250ms 檢查一次，提前排好每條聲部的下一層 */
  var pad = { voices: [], timer: null };
  function rawCtx() { return Tone.getContext().rawContext; }
  function newVoices(at) {
    return drone.notes.map(function (m, i) {
      return { plan: voicePlan(drone.padType, m, noteCents(drone.notes, i)), next: at, first: true, layers: [] };
    });
  }
  function padTick() {
    var ctx = rawCtx();
    if (!drone.on || drone.timbre !== 'pad' || !padInfo[drone.padType]) return;
    pad.voices.forEach(function (v) {
      while (v.next - ctx.currentTime < PAD.lookahead) {
        v.layers.push(padLayer(ctx, droneBus.input, v.plan, v.next, v.first));
        v.first = false;
        v.next += v.plan.period;
      }
      v.layers = v.layers.filter(function (l) {      // 清掉已經結束的層
        if (l.end + 0.5 < ctx.currentTime) { try { l.out.disconnect(); } catch (e) {} return false; }
        return true;
      });
    });
  }
  function fadeOutVoices(voices, at) {
    var all = [];
    voices.forEach(function (v) { all = all.concat(v.layers); });
    all.forEach(function (l) { padLayerStop(rawCtx(), l, at); });
    if (all.length) setTimeout(function () {
      all.forEach(function (l) { try { l.out.disconnect(); } catch (e) {} });
    }, (PAD.xfade + 0.6) * 1000);
  }
  function startPad() {
    stopPad();
    if (!padInfo[drone.padType]) return;
    pad.voices = newVoices(rawCtx().currentTime + 0.03);
    padTick();
    pad.timer = setInterval(padTick, 250);
  }
  function stopPad() {
    if (pad.timer) { clearInterval(pad.timer); pad.timer = null; }
    fadeOutVoices(pad.voices, rawCtx().currentTime + 0.02);
    pad.voices = [];
  }
  /* 換主音：新的聲部立刻淡入，舊的同時淡出 */
  function padChangeNotes() {
    var now = rawCtx().currentTime + 0.03;
    fadeOutVoices(pad.voices, now);
    pad.voices = newVoices(now);
    padTick();
  }

  /* 離線算出一段墊底聲音（測試頁用來檢查音量起伏） */
  function padRender(type, midis, seconds, onlyIndex) {
    var plans = midis.map(function (m, i) { return voicePlan(type, m, noteCents(midis, i)); });
    if (onlyIndex !== undefined) plans = [plans[onlyIndex]];     // 只算其中一個聲部
    return Tone.Offline(function (c) {
      var ctx = c.rawContext;
      plans.forEach(function (plan) {
        for (var t = 0.05, first = true; t < seconds; t += plan.period, first = false) padLayer(ctx, ctx.destination, plan, t, first);
      });
    }, seconds, 1);
  }

  /* 墊底音色：需要時才下載。失敗會清掉記錄，下次呼叫會真的重新下載缺的檔案 */
  function loadPad(type, onProgress) {
    if (padInfo[type]) return Promise.resolve();
    if (!padLoading[type]) {
      padLoading[type] = loadBuffers(type, PAD_FILES[type], padMaps[type], onProgress).then(function (map) {
        padInfo[type] = Object.keys(map).map(function (k) {
          var midi = Tone.Frequency(k).toMidi();
          return { midi: midi, an: analyze(map[k], midi) };
        });
        delete padLoading[type];
      }, function (e) {
        delete padLoading[type];
        throw e;
      });
    }
    return padLoading[type];
  }

  /* ---------- 活動狀態（給螢幕常亮使用） ---------- */
  function emit() {
    var active = drone.on || !!seq;
    listeners.forEach(function (fn) { fn(active); });
  }
  function onActivity(fn) { listeners.push(fn); }

  /* ---------- 持續音（全域） ---------- */
  var drone = { on: false, notes: [], timbre: 'piano', padType: 'harmonium', loop: null };

  function droneStrike(time, vel) {
    if (!drone.notes.length) return;
    var bar = Tone.Time('1m').toSeconds();
    pianoDrone.triggerAttackRelease(drone.notes.map(nm), bar * 0.97, time, vel || 0.5);
  }
  function scheduleDroneLoop(fromBarZero) {
    if (drone.loop) { drone.loop.dispose(); drone.loop = null; }
    if (!drone.on || drone.timbre !== 'piano') return;
    var ticksPerBar = transport.PPQ * 4;
    var startBar;
    if (fromBarZero) startBar = 0;
    else {
      var now = transport.ticks;
      startBar = Math.ceil(now / ticksPerBar);
      // 距離下一小節還很遠，就先立刻彈一次
      if (startBar * ticksPerBar - now > ticksPerBar * 0.25) droneStrike(Tone.now() + 0.02);
    }
    var lastBar = -1;
    drone.loop = new Tone.Loop(function (time) {
      // 用時間換算是第幾小節；同一小節重複觸發就忽略
      var bar = Math.round(transport.getTicksAtTime(time) / ticksPerBar);
      if (bar <= lastBar) return;
      lastBar = bar;
      droneStrike(time);
    }, '1m').start(startBar + 'm');
  }

  function droneStart(notes, timbre, padType) {
    drone.notes = notes; drone.timbre = timbre; drone.padType = padType;
    drone.on = true;
    if (timbre === 'pad') startPad();
    else scheduleDroneLoop(false);
    emit();
  }
  function droneStop() {
    drone.on = false;
    if (drone.loop) { drone.loop.dispose(); drone.loop = null; }
    stopPad();
    pianoDrone.releaseAll(Tone.now() + 0.05);
    emit();
  }
  /* 換主音／八度：平順地換過去，不中斷 */
  function droneSetNotes(notes) {
    var changed = notes.join() !== drone.notes.join();
    drone.notes = notes;
    if (!drone.on || !changed) return;
    if (drone.timbre === 'pad') padChangeNotes();
    else {
      pianoDrone.releaseAll(Tone.now() + 0.02);
      droneStrike(Tone.now() + 0.04, 0.42);  // 舊音自然淡出，新音輕輕接上
    }
  }
  function droneSetTimbre(timbre, padType) {
    var was = drone.on;
    if (was) {
      if (drone.loop) { drone.loop.dispose(); drone.loop = null; }
      stopPad();
      pianoDrone.releaseAll(Tone.now() + 0.3);
    }
    drone.timbre = timbre; drone.padType = padType;
    if (was) {
      if (timbre === 'pad') startPad(); else scheduleDroneLoop(false);
    }
  }

  /* ---------- 播放序列（示範、對比、循環共用，同時只有一個） ----------
     cb(time, n)：每個 subdiv 呼叫一次。n 是「第幾個 subdiv」，
     由這次回呼的時間換算成 Transport 的 tick 再除以 subdiv 的長度，不是用計數器數的。
     所以就算主執行緒忙碌、回呼重複或亂序，n 也不會錯：重複的、比上一次舊的都會被忽略。
     回傳 false 代表結束。 */
  var seq = null, seqName = null, seqStopHandlers = [], seqGen = 0;
  /* fixedBpm（可省略）：這段播放固定用這個速度，停止後回到全域速度 */
  function startSequence(name, subdiv, cb, onStop, fixedBpm) {
    stopSequence();
    var gen = ++seqGen;
    // 先完整停下來、歸零，再用明確的時間點重新開始（不在運轉中立刻 stop/start）
    transport.stop();
    transport.position = 0;
    if (fixedBpm) {
      bpmOverride = true;
      transport.bpm.cancelScheduledValues(0);
      transport.bpm.value = fixedBpm;
    }
    var t0 = Tone.now() + 0.1;
    var subTicks = Tone.Time(subdiv).toTicks();
    var last = -1, finished = false;
    seqName = name;
    var me = new Tone.Loop(function (time) {
      if (finished || gen !== seqGen) return;
      if (time < t0 - 0.002) return;                       // 重新開始之前留下的舊回呼
      var ticks = transport.getTicksAtTime(time);
      var n = Math.round(ticks / subTicks);
      if (Math.abs(ticks - n * subTicks) > 1 || n <= last) return;   // 不在格子上，或重複／亂序
      last = n;
      if (api.debug) api.debug({ name: name, time: time, ticks: Math.round(ticks), n: n });
      var r = cb(time, n);
      if (r === false) {
        finished = true;
        draw.schedule(function () { if (seq === me) stopSequence(); }, time + Tone.Time(subdiv).toSeconds());
      }
    }, subdiv).start(0);
    seq = me;
    seqStopHandlers = onStop ? [onStop] : [];
    transport.start(t0);
    if (drone.on && drone.timbre === 'piano') scheduleDroneLoop(true);
    emit();
  }
  function stopSequence() {
    if (!seq) return;
    seqGen++;
    seq.dispose(); seq = null;
    var name = seqName; seqName = null;
    var now = Tone.now() + 0.05;
    pianoDemo.releaseAll(now);
    pianoBack.releaseAll(now);
    pianoComp.releaseAll(now);
    if (bpmOverride) {
      bpmOverride = false;
      transport.bpm.cancelScheduledValues(0);
      transport.bpm.value = JM.store.settings.bpm;
    }
    draw.cancel(0);
    var hs = seqStopHandlers; seqStopHandlers = [];
    hs.forEach(function (fn) { fn(name); });
    emit();
  }

  /* voice：'demo'（預設，示範音量）、'back'（題目裡的持續音，持續音音量）、'comp'（ii–V–I 伴奏，示範音量、釋放短） */
  function playNotes(midis, durSec, time, vel, voice) {
    var s = voice === 'back' ? pianoBack : voice === 'comp' ? pianoComp : pianoDemo;
    s.triggerAttackRelease(midis.map(nm), durSec, time, vel || 0.7);
    if (api.noteDebug) api.noteDebug({ seq: seqName, voice: voice || 'demo', midis: midis.slice(), time: time, dur: durSec });
  }
  function chordNow(midis) {
    var t = Tone.now() + 0.03;
    playNotes(midis, 2.2, t, 0.6);
    return t;
  }
  function click(time, downbeat) {
    if (downbeat) pianoClick.triggerAttackRelease('C7', 0.07, time, 0.95);
    else pianoClick.triggerAttackRelease('G6', 0.05, time, 0.4);
  }
  function atTime(fn, time) { draw.schedule(fn, time); }
  function sec(t) { return Tone.Time(t).toSeconds(); }

  window.JM = window.JM || {};
  api = window.JM.audio = {
    init: init, start: start, get ready() { return ready; },
    setDroneVolume: setDroneVolume, setDemoVolume: setDemoVolume, setBpm: setBpm,
    loadPad: loadPad, padLoaded: function (t) { return !!padInfo[t]; },
    drone: drone, droneStart: droneStart, droneStop: droneStop, droneSetNotes: droneSetNotes, droneSetTimbre: droneSetTimbre,
    startSequence: startSequence, stopSequence: stopSequence,
    get sequenceName() { return seqName; },
    playNotes: playNotes, chordNow: chordNow, click: click, atTime: atTime, sec: sec,
    onActivity: onActivity, PAD_FILES: PAD_FILES,
    padRender: padRender, padPeriod: padPeriod, PAD: PAD, voicePlan: voicePlan,
    get pianoLoaded() { return Object.keys(pianoBuffers).length + '/' + PIANO_FILES.length; },
    get bpmNow() { return transport ? transport.bpm.value : 0; },
    COMP_RELEASE: COMP_RELEASE,
    debug: null, noteDebug: null
  };
})();
