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
  var PAD_RETRIGGER = 8;     // 墊底音色每 8 秒交叉淡入重彈一次，聽起來不會斷
  var PAD_XFADE = 1.6;

  var ready = false, pianoBuffers = {}, padBuffers = {};
  var droneBus, demoBus, clickBus, pianoDrone, pianoDemo, pianoClick;
  var padSamplers = {};      // type -> [A, B]
  var transport, draw;
  var listeners = [];

  function noteKey(file) { return file.replace('s', '#'); }
  function nm(midi) { return Tone.Frequency(midi, 'midi').toNote(); }

  function loadBuffers(dir, files, onProgress) {
    var done = 0, map = {};
    return Promise.all(files.map(function (f) {
      return new Promise(function (resolve, reject) {
        var b = new Tone.ToneAudioBuffer('samples/' + dir + '/' + f + '.mp3', function () {
          done++; if (onProgress) onProgress(done, files.length);
          map[noteKey(f)] = b; resolve();
        }, function (e) { reject(e); });
      });
    })).then(function () { return map; });
  }

  /* ---------- 初始化：只載入鋼琴（約 2 MB） ---------- */
  function init(onProgress) {
    return loadBuffers('piano', PIANO_FILES, onProgress).then(function (map) {
      pianoBuffers = map;
      return true;
    });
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
  function setBpm(bpm) { if (transport) transport.bpm.rampTo(bpm, 0.05); }

  /* ---------- 墊底音色：需要時才載入 ---------- */
  var padLoading = {};
  function loadPad(type, onProgress) {
    if (padSamplers[type]) return Promise.resolve();
    if (!padLoading[type]) {
      padLoading[type] = loadBuffers(type, PAD_FILES[type], onProgress).then(function (map) {
        padBuffers[type] = map;
        padSamplers[type] = [0, 1].map(function () {
          return new Tone.Sampler({ urls: map, attack: PAD_XFADE, release: PAD_XFADE + 0.4 }).connect(droneBus);
        });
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
  var drone = {
    on: false, notes: [], timbre: 'piano', padType: 'harmonium',
    loop: null, padClock: null, padSide: 0, padNow: null
  };

  function droneStrike(time, vel) {
    if (!drone.notes.length) return;
    var bar = Tone.Time('1m').toSeconds();
    pianoDrone.triggerAttackRelease(drone.notes.map(nm), bar * 0.97, time, vel || 0.5);
  }
  function scheduleDroneLoop(fromBarZero) {
    if (drone.loop) { drone.loop.dispose(); drone.loop = null; }
    if (!drone.on || drone.timbre !== 'piano') return;
    var startBar;
    if (fromBarZero) startBar = 0;
    else {
      var ticksPerBar = transport.PPQ * 4;
      var now = transport.ticks;
      startBar = Math.ceil(now / ticksPerBar);
      // 距離下一小節還很遠，就先立刻彈一次
      if (startBar * ticksPerBar - now > ticksPerBar * 0.25) droneStrike(Tone.now() + 0.02);
    }
    drone.loop = new Tone.Loop(function (time) { droneStrike(time); }, '1m').start(startBar + 'm');
  }

  function padPlay(time) {
    var pair = padSamplers[drone.padType];
    if (!pair) return;
    var next = pair[drone.padSide];
    var prev = pair[1 - drone.padSide];
    prev.releaseAll(time);
    next.triggerAttack(drone.notes.map(nm), time, 0.6);
    drone.padSide = 1 - drone.padSide;
  }
  function startPad() {
    stopPad();
    padPlay(Tone.now() + 0.02);
    drone.padClock = new Tone.Clock(function (time) { padPlay(time); }, 1 / PAD_RETRIGGER);
    drone.padClock.start('+' + PAD_RETRIGGER);
  }
  function stopPad(time) {
    if (drone.padClock) { drone.padClock.dispose(); drone.padClock = null; }
    Object.keys(padSamplers).forEach(function (k) { padSamplers[k].forEach(function (s) { s.releaseAll(time); }); });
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
    if (drone.timbre === 'pad') {
      padPlay(Tone.now() + 0.02);            // 交叉淡入
    } else {
      pianoDrone.releaseAll(Tone.now() + 0.02);
      droneStrike(Tone.now() + 0.04, 0.42);  // 舊音自然淡出，新音輕輕接上
    }
  }
  function droneSetTimbre(timbre, padType) {
    var was = drone.on;
    if (was) {
      if (drone.loop) { drone.loop.dispose(); drone.loop = null; }
      stopPad(Tone.now() + 0.02);
      pianoDrone.releaseAll(Tone.now() + 0.3);
    }
    drone.timbre = timbre; drone.padType = padType;
    if (was) {
      if (timbre === 'pad') startPad(); else scheduleDroneLoop(false);
    }
  }

  /* ---------- 播放序列（示範、對比、循環共用，同時只有一個） ----------
     cb(time, n)：每個 subdiv 呼叫一次，n 從 0 開始數。回傳 false 代表結束。 */
  var seq = null, seqName = null, seqStopHandlers = [];
  function startSequence(name, subdiv, cb, onStop) {
    stopSequence();
    // 從頭開始計小節，讓節拍、和弦與持續音對齊
    transport.stop();
    transport.position = 0;
    var n = 0, finished = false;
    seqName = name;
    seq = new Tone.Loop(function (time) {
      if (finished) return;
      var r = cb(time, n++);
      if (r === false) {
        finished = true;
        var me = seq;
        draw.schedule(function () { if (seq === me) stopSequence(); }, time + Tone.Time(subdiv).toSeconds());
      }
    }, subdiv).start(0);
    seqStopHandlers = onStop ? [onStop] : [];
    transport.start('+0.06');
    if (drone.on && drone.timbre === 'piano') scheduleDroneLoop(true);
    emit();
  }
  function stopSequence() {
    if (!seq) return;
    seq.dispose(); seq = null;
    var name = seqName; seqName = null;
    pianoDemo.releaseAll(Tone.now() + 0.05);
    draw.cancel(0);
    var hs = seqStopHandlers; seqStopHandlers = [];
    hs.forEach(function (fn) { fn(name); });
    emit();
  }

  function playNotes(midis, durSec, time, vel) {
    pianoDemo.triggerAttackRelease(midis.map(nm), durSec, time, vel || 0.7);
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
  window.JM.audio = {
    init: init, start: start, get ready() { return ready; },
    setDroneVolume: setDroneVolume, setDemoVolume: setDemoVolume, setBpm: setBpm,
    loadPad: loadPad, padLoaded: function (t) { return !!padSamplers[t]; },
    drone: drone, droneStart: droneStart, droneStop: droneStop, droneSetNotes: droneSetNotes, droneSetTimbre: droneSetTimbre,
    startSequence: startSequence, stopSequence: stopSequence,
    get sequenceName() { return seqName; },
    playNotes: playNotes, chordNow: chordNow, click: click, atTime: atTime, sec: sec,
    onActivity: onActivity, PAD_FILES: PAD_FILES
  };
})();
