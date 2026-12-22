(() => {
  const MAX_RACERS = 8;
  const MIN_RACERS = 2;
  const AVG = 50;

  const CHARACTERS = [
    { id: "mandu", name: "만두령", color: "#f0c27a", accent: "#fff1d6" },
    { id: "sock", name: "양말괴", color: "#6ea8ff", accent: "#d7e6ff" },
    { id: "ramen", name: "면발신", color: "#ff6a45", accent: "#ffe0a3" },
    { id: "signal", name: "신호콩", color: "#2f3b57", accent: "#5ee0b5" },
    { id: "umbrella", name: "우산귀", color: "#d28bff", accent: "#f7d6ff" },
    { id: "vend", name: "자판요", color: "#ff5d73", accent: "#ffd166" },
    { id: "tissue", name: "휴지돌이", color: "#f6f1e8", accent: "#9eabc8" },
    { id: "remote", name: "리모콩", color: "#3d4d73", accent: "#7bdff2" },
    { id: "egg", name: "계란씨", color: "#fff6d8", accent: "#ffb703" },
    { id: "fan", name: "바람개비", color: "#7bdff2", accent: "#f6f1e8" },
    { id: "parcel", name: "택배상자", color: "#c9844a", accent: "#ffe0a3" },
    { id: "note", name: "포스트잇", color: "#ffe566", accent: "#fff3bf" },
    { id: "clock", name: "알람똑딱", color: "#ff8fab", accent: "#f6f1e8" },
    { id: "slipper", name: "슬리퍼", color: "#5ee0b5", accent: "#d8ffe9" },
    { id: "cone", name: "고깔이", color: "#ff9a3c", accent: "#f6f1e8" },
  ];

  const EVENTS = [
    { id: "banana", text: "바나나를 밟았다!", speed: 0.12, duration: 1.8, mood: "ouch" },
    { id: "boost", text: "부스터 발동!", speed: 2.25, duration: 1.3, mood: "boost" },
    { id: "nap", text: "갑자기 낮잠!", speed: 0.02, duration: 1.9, mood: "sleep" },
    { id: "snack", text: "간식을 먹었다!", speed: 1.85, duration: 1.3, mood: "eat" },
    { id: "wind", text: "돌풍에 휘청!", speed: 0.28, duration: 1.2, mood: "ouch" },
    { id: "cheer", text: "응원을 받았다!", speed: 1.75, duration: 1.2, mood: "boost" },
    { id: "slip", text: "바닥이 미끄럽다!", speed: 0.18, duration: 1.2, mood: "ouch", back: 0.06 },
    { id: "short", text: "지름길 발견!", speed: 1.5, duration: 0.9, mood: "boost", jump: 0.07 },
    { id: "stumble", text: "넘어졌다!", speed: 0.08, duration: 1.4, mood: "ouch", back: 0.08 },
    { id: "surge", text: "막판 스퍼트!", speed: 2.45, duration: 1.15, mood: "boost", jump: 0.05 },
  ];

  const screens = {
    home: document.getElementById("screen-home"),
    setup: document.getElementById("screen-setup"),
    race: document.getElementById("screen-race"),
    result: document.getElementById("screen-result"),
  };

  const charGrid = document.getElementById("charGrid");
  const countLabel = document.getElementById("countLabel");
  const setupMsg = document.getElementById("setupMsg");
  const raceBtn = document.getElementById("raceBtn");
  const canvas = document.getElementById("raceCanvas");
  const ctx = canvas.getContext("2d");
  const countdownEl = document.getElementById("countdown");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const pauseBtn = document.getElementById("pauseBtn");
  const muteBtn = document.getElementById("muteBtn");
  const rankListEl = document.getElementById("rankList");
  const winnerTitle = document.getElementById("winnerTitle");
  const winnerMeta = document.getElementById("winnerMeta");
  const speedButtons = [...document.querySelectorAll(".speed-btn")];
  const STORE_PICKS = "djo-picks";
  const STORE_MUTED = "djo-muted";
  const STORE_SPEED = "djo-speed";
  const homeResume = document.getElementById("homeResume");
  const confettiCanvas = document.getElementById("confettiCanvas");

  const state = {
    picked: [],
    ranking: [],
    racing: false,
    raceStarted: false,
    paused: false,
    raceToken: 0,
    muted: false,
    speed: 1,
    raf: 0,
    beatAudio: null,
    sfxPool: null,
    sfxPlayers: null,
    htmlUnlocked: false,
    audioCtx: null,
    masterGain: null,
    sfxBuffers: null,
    sfxStreamAudio: null,
    raceView: { width: 320, height: 480 },
    beatTimer: 0,
    beatStep: 0,
    nextBeat: 0,
    beatOn: false,
    eventQueue: [],
  };

  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      el.classList.toggle("is-active", key === name);
    });
    if (name === "home") {
      syncHomeResume();
      startParade();
    } else {
      stopParade();
    }
    if (name !== "result") stopConfetti();
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  const SAMPLE_RATE = 16000;
  const wavCache = {};

  function encodeWavUrl(samples) {
    const n = samples.length;
    const buffer = new ArrayBuffer(44 + n * 2);
    const view = new DataView(buffer);
    const writeStr = (offset, text) => {
      for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + n * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, SAMPLE_RATE, true);
    view.setUint32(28, SAMPLE_RATE * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i += 1) {
      const sample = clamp(samples[i], -1, 1);
      view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    }
    return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
  }

  function waveSample(type, freq, time) {
    if (!freq) return 0;
    const phase = (freq * time) % 1;
    if (type === "square") return phase < 0.5 ? 1 : -1;
    if (type === "triangle") return 1 - 4 * Math.abs(phase - 0.5);
    return Math.sin(2 * Math.PI * freq * time);
  }

  function mixTone(target, startSec, freq, duration, type, gain) {
    const start = Math.floor(startSec * SAMPLE_RATE);
    const len = Math.max(1, Math.floor(duration * SAMPLE_RATE));
    const safeGain = Math.max(gain, 0.0001);
    for (let i = 0; i < len; i += 1) {
      const idx = start + i;
      if (idx >= target.length) break;
      const time = i / SAMPLE_RATE;
      const env = safeGain * (0.0001 / safeGain) ** (time / duration);
      target[idx] += waveSample(type, freq, time) * env;
    }
  }

  function mixNoise(target, startSec, duration, gain) {
    const start = Math.floor(startSec * SAMPLE_RATE);
    const len = Math.max(1, Math.floor(duration * SAMPLE_RATE));
    const safeGain = Math.max(gain, 0.0001);
    for (let i = 0; i < len; i += 1) {
      const idx = start + i;
      if (idx >= target.length) break;
      const time = i / SAMPLE_RATE;
      const env = safeGain * (0.0001 / safeGain) ** (time / duration);
      target[idx] += (Math.random() * 2 - 1) * env;
    }
  }

  const toneSampleCache = {};

  function toneKey(freq, duration, type, gain) {
    return `t:${freq}:${duration}:${type}:${gain}`;
  }

  function toneSamples(freq, duration, type, gain) {
    const key = toneKey(freq, duration, type, gain);
    if (!toneSampleCache[key]) {
      const samples = new Float32Array(Math.floor(SAMPLE_RATE * duration) + 8);
      mixTone(samples, 0, freq, duration, type, gain);
      for (let i = 0; i < samples.length; i += 1) samples[i] = clamp(samples[i], -1, 1);
      toneSampleCache[key] = samples;
    }
    return toneSampleCache[key];
  }

  function toneUrl(freq, duration, type, gain) {
    const key = toneKey(freq, duration, type, gain);
    if (!wavCache[key]) wavCache[key] = encodeWavUrl(toneSamples(freq, duration, type, gain));
    return wavCache[key];
  }

  function beatUrl() {
    if (wavCache.beat) return wavCache.beat;
    const bpm = 142;
    const stepDur = 60 / bpm / 4;
    const bars = 8;
    const steps = bars * 16;
    const samples = new Float32Array(Math.ceil(SAMPLE_RATE * stepDur * steps) + 32);
    const leads = [
      [659, 0, 784, 880, 784, 659, 523, 659, 784, 0, 880, 988, 880, 784, 659, 784],
      [523, 587, 659, 0, 587, 659, 784, 659, 587, 523, 494, 523, 587, 659, 784, 659],
      [784, 880, 988, 1046, 988, 880, 784, 880, 0, 784, 880, 988, 880, 784, 659, 784],
      [494, 0, 523, 0, 587, 659, 587, 523, 494, 440, 494, 523, 587, 659, 784, 880],
    ];
    const basses = [
      [110, 0, 110, 0, 110, 0, 146, 0, 110, 0, 98, 0, 110, 0, 130, 0],
      [98, 0, 98, 110, 0, 98, 0, 87, 98, 0, 110, 0, 130, 0, 110, 98],
      [130, 0, 130, 0, 146, 0, 130, 0, 110, 0, 130, 146, 0, 130, 0, 110],
      [87, 0, 98, 0, 110, 0, 130, 0, 146, 0, 130, 0, 110, 0, 98, 87],
    ];

    for (let step = 0; step < steps; step += 1) {
      const bar = Math.floor(step / 16);
      const beat = step % 16;
      const section = Math.floor(bar / 2);
      const time = step * stepDur;
      const busy = section >= 2;
      const fill = bar === 6;
      const drop = bar === 7 && beat < 8;

      if (!drop && (beat % 8 === 0 || (busy && beat % 8 === 4) || (fill && beat % 4 === 0))) {
        mixTone(samples, time, beat % 8 === 0 ? 58 : 74, 0.08, "sine", beat % 8 === 0 ? 0.18 : 0.09);
      }
      if (!drop && (beat === 4 || beat === 12 || (fill && beat >= 8 && beat % 2 === 0))) {
        mixTone(samples, time, 186, 0.05, "triangle", 0.06);
        mixNoise(samples, time, 0.045, 0.055);
      }
      if (!drop && (busy || beat % 2 === 0)) {
        mixNoise(samples, time, beat % 4 === 2 ? 0.04 : 0.018, beat % 4 === 2 ? 0.032 : 0.018);
      }
      if (fill && beat >= 12) mixNoise(samples, time, 0.035, 0.045);

      const bass = basses[section][beat];
      if (!drop && bass) mixTone(samples, time, bass, stepDur * 0.92, "square", 0.05);

      const lead = leads[section][beat];
      if (!drop && lead) {
        mixTone(samples, time, lead, busy ? stepDur * 0.72 : stepDur * 1.25, "square", section === 3 ? 0.032 : 0.046);
      }
      if (!drop && beat % 4 === 0 && section > 0) {
        mixTone(samples, time, lead ? lead / 2 : 262, 0.11, "triangle", 0.028);
      }
      if (drop && beat % 4 === 0) mixTone(samples, time, 52, 0.12, "sine", 0.11);
      if (bar === 7 && beat >= 12) {
        mixTone(samples, time, 494 + (beat - 12) * 36, 0.07, "square", 0.045);
        mixNoise(samples, time, 0.025, 0.028);
      }
    }
    wavCache.beat = encodeWavUrl(samples);
    return wavCache.beat;
  }

  function setPlaybackSession() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
    } catch (err) {
      /* older Safari */
    }
  }

  function makePlayer(loop) {
    const audio = document.createElement("audio");
    audio.setAttribute("playsinline", "");
    audio.setAttribute("webkit-playsinline", "");
    audio.setAttribute("x-webkit-airplay", "deny");
    audio.preload = "auto";
    audio.loop = !!loop;
    audio.style.cssText = "position:absolute;width:0;height:0;opacity:0;pointer-events:none;";
    document.body.appendChild(audio);
    return audio;
  }

  function beatRate() {
    return Math.max(1, state.speed * 0.55 + 0.45);
  }

  function getBeatAudio() {
    if (!state.beatAudio) {
      state.beatAudio = makePlayer(true);
      state.beatAudio.src = beatUrl();
    }
    return state.beatAudio;
  }

  function makeLoadedPlayer(url) {
    const audio = makePlayer(false);
    audio.src = url;
    audio.load();
    return audio;
  }

  function getSfxPlayers(url) {
    if (!state.sfxPlayers) state.sfxPlayers = {};
    if (!state.sfxPlayers[url]) {
      state.sfxPlayers[url] = [makeLoadedPlayer(url), makeLoadedPlayer(url)];
    }
    return state.sfxPlayers[url];
  }

  function getSfxPlayer(url) {
    return getSfxPlayers(url)[0];
  }

  const RACE_TONES = [
    [220, 0.1, "square", 0.1],
    [740, 0.1, "square", 0.1],
    [420, 0.12, "triangle", 0.09],
    [660, 0.12, "triangle", 0.09],
    [520, 0.18, "square", 0.04],
    [780, 0.22, "square", 0.04],
    [740, 0.12, "triangle", 0.14],
  ];

  function isAppleTouch() {
    return /iP(hone|ad|od)/.test(navigator.userAgent)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isStandaloneApp() {
    return window.navigator.standalone === true
      || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  }

  function ensureWebAudio() {
    if (isStandaloneApp()) return null;
    if (state.audioCtx) return state.audioCtx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = state.muted ? 0 : 1;
    state.audioCtx = ctx;
    state.masterGain = master;
    state.sfxBuffers = {};

    if (isAppleTouch() && typeof ctx.createMediaStreamDestination === "function") {
      try {
        const dest = ctx.createMediaStreamDestination();
        master.connect(dest);
        const streamAudio = makePlayer(false);
        streamAudio.srcObject = dest.stream;
        state.sfxStreamAudio = streamAudio;
      } catch (err) {
        master.connect(ctx.destination);
      }
    } else {
      master.connect(ctx.destination);
    }
    return ctx;
  }

  function resumeWebAudio() {
    const ctx = ensureWebAudio();
    if (!ctx) return Promise.resolve();
    const resumePromise = ctx.state !== "running"
      ? Promise.race([
        ctx.resume(),
        new Promise((resolve) => window.setTimeout(resolve, 350)),
      ])
      : Promise.resolve();
    return Promise.resolve(resumePromise).then(() => {
      if (!state.sfxStreamAudio) return;
      state.sfxStreamAudio.muted = state.muted;
      const playPromise = state.sfxStreamAudio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        return playPromise.catch(() => {
          try {
            state.masterGain.connect(ctx.destination);
          } catch (err) {
            /* already connected */
          }
        });
      }
      return undefined;
    }).catch(() => {});
  }

  function toneBuffer(freq, duration, type, gain) {
    const ctx = ensureWebAudio();
    if (!ctx) return null;
    const key = toneKey(freq, duration, type, gain);
    if (!state.sfxBuffers[key]) {
      const samples = toneSamples(freq, duration, type, gain);
      const buffer = ctx.createBuffer(1, samples.length, SAMPLE_RATE);
      buffer.getChannelData(0).set(samples);
      state.sfxBuffers[key] = buffer;
    }
    return state.sfxBuffers[key];
  }

  function playWebTone(freq, duration, type, gain) {
    const ctx = state.audioCtx;
    if (!ctx || !state.masterGain || ctx.state !== "running") return false;
    const buffer = toneBuffer(freq, duration, type, gain);
    if (!buffer) return false;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(state.masterGain);
    src.start();
    return true;
  }

  function preloadRaceSounds() {
    getBeatAudio();
    if (!isStandaloneApp()) ensureWebAudio();
    RACE_TONES.forEach(([freq, duration, type, gain]) => {
      const url = toneUrl(freq, duration, type, gain);
      if (isStandaloneApp()) getSfxPlayers(url);
      else toneBuffer(freq, duration, type, gain);
    });
  }

  function sfxPlayers() {
    return Object.values(state.sfxPlayers || {}).flat();
  }

  function playHtml(url) {
    if (state.muted) return;
    const players = getSfxPlayers(url);
    const audio = players.find((player) => player.paused || player.ended) || players[0];
    if (!audio.paused && !audio.ended) {
      try {
        audio.pause();
      } catch (err) {
        /* ignore */
      }
    }
    audio.muted = false;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
  }

  function unlockPlayer(audio) {
    audio.muted = true;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      return playPromise
        .then(() => {
          if (!(state.beatOn && audio === state.beatAudio) && audio !== state.sfxStreamAudio) audio.pause();
          audio.muted = state.muted;
        })
        .catch(() => {});
    }
    audio.muted = state.muted;
    return Promise.resolve();
  }

  function unlockAudio() {
    setPlaybackSession();
    const beat = getBeatAudio();
    if (!state.sfxPool) state.sfxPool = [];
    if (!state.sfxPool.length) {
      const sfx = makePlayer(false);
      sfx.src = toneUrl(740, 0.1, "triangle", 0.12);
      state.sfxPool.push(sfx);
    }
    preloadRaceSounds();
    const webReady = isStandaloneApp() ? Promise.resolve() : resumeWebAudio();
    if (state.htmlUnlocked) {
      if (state.beatOn && !state.paused && beat.paused) {
        beat.muted = state.muted;
        const playPromise = beat.play();
        if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
      }
      if (state.sfxStreamAudio && state.sfxStreamAudio.paused) {
        const playPromise = state.sfxStreamAudio.play();
        if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
      }
      return webReady;
    }
    const players = [beat, ...state.sfxPool];
    if (state.sfxStreamAudio) players.push(state.sfxStreamAudio);
    return Promise.all([webReady, ...players.map((audio) => unlockPlayer(audio))]).then(() => {
      state.htmlUnlocked = true;
      sfxPlayers().forEach((audio) => {
        unlockPlayer(audio);
      });
      if (state.sfxStreamAudio) {
        state.sfxStreamAudio.muted = state.muted;
        const playPromise = state.sfxStreamAudio.play();
        if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
      }
    });
  }

  function ensureAudio() {
    return unlockAudio();
  }

  function tone(freq, duration, type = "sine", gain = 0.08) {
    if (state.muted) return;
    if (isStandaloneApp()) {
      playHtml(toneUrl(freq, duration, type, gain));
      return;
    }
    if (playWebTone(freq, duration, type, gain)) return;
    resumeWebAudio().then(() => {
      if (!playWebTone(freq, duration, type, gain)) playHtml(toneUrl(freq, duration, type, gain));
    });
  }

  function startBeat() {
    unlockAudio();
    stopBeat();
    state.beatOn = true;
    const beat = getBeatAudio();
    beat.loop = true;
    beat.muted = state.muted;
    beat.playbackRate = beatRate();
    try {
      beat.currentTime = 0;
    } catch (err) {
      /* iOS may reject currentTime before metadata */
    }
    const playPromise = beat.play();
    if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
  }

  function pauseBeat() {
    if (state.beatAudio) state.beatAudio.pause();
  }

  function resumeBeat() {
    if (!state.beatOn || !state.beatAudio || state.paused) return;
    state.beatAudio.muted = state.muted;
    state.beatAudio.playbackRate = beatRate();
    const playPromise = state.beatAudio.play();
    if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
  }

  function stopBeat() {
    state.beatOn = false;
    if (state.beatAudio) {
      state.beatAudio.pause();
      try {
        state.beatAudio.currentTime = 0;
      } catch (err) {
        /* ignore */
      }
    }
  }

  function shade(hex, amount) {
    const num = parseInt(hex.slice(1), 16);
    const r = clamp((num >> 16) + amount, 0, 255);
    const g = clamp(((num >> 8) & 255) + amount, 0, 255);
    const b = clamp((num & 255) + amount, 0, 255);
    return `rgb(${r},${g},${b})`;
  }

  function drawFace(c, size, time, mood, eyeY = -0.04) {
    const blink = Math.sin(time * 2.4) > 0.95 ? 0.2 : 1;
    c.strokeStyle = "#1b2238";
    c.fillStyle = "#1b2238";
    c.lineWidth = Math.max(1.2, size * 0.03);
    if (mood === "sleep") {
      c.beginPath();
      c.moveTo(-size * 0.16, size * eyeY);
      c.quadraticCurveTo(-size * 0.1, size * (eyeY + 0.06), -size * 0.04, size * eyeY);
      c.moveTo(size * 0.04, size * eyeY);
      c.quadraticCurveTo(size * 0.1, size * (eyeY + 0.06), size * 0.16, size * eyeY);
      c.stroke();
      c.beginPath();
      c.arc(0, size * 0.1, size * 0.05, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
      return;
    }
    c.fillStyle = "#fff";
    c.beginPath();
    c.ellipse(-size * 0.11, size * eyeY, size * 0.07, size * 0.09 * blink, 0, 0, Math.PI * 2);
    c.ellipse(size * 0.11, size * eyeY, size * 0.07, size * 0.09 * blink, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#1b2238";
    c.beginPath();
    c.ellipse(-size * 0.1, size * eyeY, size * 0.035, size * 0.05 * blink, 0, 0, Math.PI * 2);
    c.ellipse(size * 0.12, size * eyeY, size * 0.035, size * 0.05 * blink, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,120,140,0.55)";
    c.beginPath();
    c.ellipse(-size * 0.2, size * 0.08, size * 0.06, size * 0.035, 0, 0, Math.PI * 2);
    c.ellipse(size * 0.2, size * 0.08, size * 0.06, size * 0.035, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#1b2238";
    c.fillStyle = "#1b2238";
    c.beginPath();
    if (mood === "ouch") c.arc(0, size * 0.14, size * 0.08, 1.15 * Math.PI, 1.85 * Math.PI);
    else if (mood === "eat") c.ellipse(0, size * 0.12, size * 0.07, size * 0.05, 0, 0, Math.PI * 2);
    else c.arc(0, size * 0.06, size * 0.1, 0.15 * Math.PI, 0.85 * Math.PI);
    if (mood === "eat") c.fill();
    else c.stroke();
  }

  function drawCharacter(target, character, size, time = 0, mood = "run") {
    const c = target;
    const id = character.id;
    c.save();
    c.fillStyle = "rgba(0,0,0,0.22)";
    c.beginPath();
    c.ellipse(0, size * 0.44, size * 0.34, size * 0.1, 0, 0, Math.PI * 2);
    c.fill();

    if (id === "mandu") {
      c.fillStyle = character.color;
      c.beginPath();
      c.ellipse(0, size * 0.06, size * 0.32, size * 0.26, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = shade(character.color, -35);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-size * 0.22, -size * 0.02);
      c.quadraticCurveTo(0, -size * 0.18, size * 0.22, -size * 0.02);
      c.stroke();
      c.fillStyle = "#ffd166";
      c.beginPath();
      c.moveTo(-size * 0.16, -size * 0.18);
      c.lineTo(-size * 0.08, -size * 0.38);
      c.lineTo(0, -size * 0.2);
      c.lineTo(size * 0.08, -size * 0.38);
      c.lineTo(size * 0.16, -size * 0.18);
      c.closePath();
      c.fill();
    } else if (id === "sock") {
      c.fillStyle = character.color;
      c.beginPath();
      c.moveTo(-size * 0.12, -size * 0.34);
      c.lineTo(size * 0.14, -size * 0.34);
      c.lineTo(size * 0.14, size * 0.08);
      c.quadraticCurveTo(size * 0.34, size * 0.1, size * 0.3, size * 0.28);
      c.quadraticCurveTo(size * 0.1, size * 0.4, -size * 0.08, size * 0.28);
      c.lineTo(-size * 0.12, -size * 0.34);
      c.fill();
      c.fillStyle = character.accent;
      c.fillRect(-size * 0.12, -size * 0.34, size * 0.26, size * 0.1);
      c.fillStyle = "#ff8fab";
      c.fillRect(-size * 0.12, -size * 0.18, size * 0.26, size * 0.05);
    } else if (id === "ramen") {
      c.fillStyle = character.color;
      c.beginPath();
      c.moveTo(-size * 0.3, -size * 0.08);
      c.lineTo(size * 0.3, -size * 0.08);
      c.lineTo(size * 0.22, size * 0.3);
      c.lineTo(-size * 0.22, size * 0.3);
      c.closePath();
      c.fill();
      c.fillStyle = character.accent;
      c.beginPath();
      c.ellipse(0, -size * 0.08, size * 0.3, size * 0.1, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#f6e2a8";
      c.lineWidth = 2;
      for (let i = -2; i <= 2; i += 1) {
        c.beginPath();
        c.moveTo(i * size * 0.08, -size * 0.1);
        c.quadraticCurveTo(i * size * 0.08 + size * 0.06, -size * 0.28, i * size * 0.05, -size * 0.4);
        c.stroke();
      }
      c.strokeStyle = "#c9844a";
      c.beginPath();
      c.moveTo(size * 0.18, -size * 0.42);
      c.lineTo(size * 0.34, size * 0.08);
      c.stroke();
    } else if (id === "signal") {
      c.fillStyle = character.color;
      c.fillRect(-size * 0.16, -size * 0.38, size * 0.32, size * 0.7);
      c.fillStyle = "#ff5d73";
      c.beginPath();
      c.arc(0, -size * 0.22, size * 0.08, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffd166";
      c.beginPath();
      c.arc(0, -size * 0.02, size * 0.08, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = character.accent;
      c.beginPath();
      c.arc(0, size * 0.18, size * 0.08, 0, Math.PI * 2);
      c.fill();
    } else if (id === "umbrella") {
      c.fillStyle = character.color;
      c.beginPath();
      c.arc(0, -size * 0.08, size * 0.34, Math.PI, 0);
      c.closePath();
      c.fill();
      c.fillStyle = character.accent;
      c.beginPath();
      c.moveTo(0, -size * 0.08);
      c.arc(0, -size * 0.08, size * 0.34, Math.PI, Math.PI * 1.35);
      c.closePath();
      c.fill();
      c.strokeStyle = "#f6f1e8";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -size * 0.08);
      c.lineTo(0, size * 0.28);
      c.quadraticCurveTo(size * 0.1, size * 0.38, size * 0.16, size * 0.28);
      c.stroke();
    } else if (id === "vend") {
      c.fillStyle = character.color;
      c.fillRect(-size * 0.24, -size * 0.36, size * 0.48, size * 0.7);
      c.fillStyle = "#1b2238";
      c.fillRect(-size * 0.18, -size * 0.28, size * 0.28, size * 0.28);
      c.fillStyle = character.accent;
      c.fillRect(size * 0.12, -size * 0.22, size * 0.08, size * 0.08);
      c.fillRect(size * 0.12, -size * 0.1, size * 0.08, size * 0.08);
      c.fillStyle = "#d9f3ff";
      c.fillRect(-size * 0.16, size * 0.08, size * 0.32, size * 0.16);
    } else if (id === "tissue") {
      c.fillStyle = character.accent;
      c.beginPath();
      c.ellipse(0, size * 0.16, size * 0.26, size * 0.16, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = character.color;
      c.fillRect(-size * 0.22, -size * 0.18, size * 0.44, size * 0.34);
      c.beginPath();
      c.ellipse(0, -size * 0.18, size * 0.22, size * 0.1, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#d7e6ff";
      c.beginPath();
      c.moveTo(-size * 0.06, -size * 0.2);
      c.quadraticCurveTo(0, -size * 0.42, size * 0.1, -size * 0.22);
      c.lineTo(size * 0.02, -size * 0.16);
      c.closePath();
      c.fill();
    } else if (id === "remote") {
      c.fillStyle = character.color;
      c.fillRect(-size * 0.16, -size * 0.38, size * 0.32, size * 0.74);
      c.fillStyle = character.accent;
      c.beginPath();
      c.arc(0, -size * 0.22, size * 0.08, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ff6a45";
      c.beginPath();
      c.arc(-size * 0.06, size * 0.02, size * 0.045, 0, Math.PI * 2);
      c.arc(size * 0.06, size * 0.02, size * 0.045, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffd166";
      c.fillRect(-size * 0.08, size * 0.16, size * 0.16, size * 0.08);
    } else if (id === "egg") {
      c.fillStyle = character.color;
      c.beginPath();
      c.ellipse(0, size * 0.04, size * 0.36, size * 0.26, 0.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = character.accent;
      c.beginPath();
      c.arc(size * 0.02, 0, size * 0.14, 0, Math.PI * 2);
      c.fill();
    } else if (id === "fan") {
      const spin = time * 8;
      c.save();
      c.rotate(spin);
      c.fillStyle = character.color;
      for (let i = 0; i < 3; i += 1) {
        c.rotate((Math.PI * 2) / 3);
        c.beginPath();
        c.ellipse(0, -size * 0.18, size * 0.1, size * 0.2, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      c.fillStyle = character.accent;
      c.beginPath();
      c.arc(0, 0, size * 0.1, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#3d4d73";
      c.fillRect(-size * 0.04, size * 0.1, size * 0.08, size * 0.26);
    } else if (id === "parcel") {
      c.fillStyle = character.color;
      c.fillRect(-size * 0.28, -size * 0.22, size * 0.56, size * 0.5);
      c.fillStyle = character.accent;
      c.fillRect(-size * 0.06, -size * 0.22, size * 0.12, size * 0.5);
      c.fillRect(-size * 0.28, -size * 0.02, size * 0.56, size * 0.1);
      c.strokeStyle = shade(character.color, -40);
      c.strokeRect(-size * 0.28, -size * 0.22, size * 0.56, size * 0.5);
    } else if (id === "note") {
      c.fillStyle = character.color;
      c.beginPath();
      c.moveTo(-size * 0.28, -size * 0.28);
      c.lineTo(size * 0.28, -size * 0.28);
      c.lineTo(size * 0.28, size * 0.16);
      c.lineTo(size * 0.1, size * 0.3);
      c.lineTo(-size * 0.28, size * 0.3);
      c.closePath();
      c.fill();
      c.fillStyle = character.accent;
      c.beginPath();
      c.moveTo(size * 0.1, size * 0.3);
      c.lineTo(size * 0.28, size * 0.16);
      c.lineTo(size * 0.1, size * 0.16);
      c.closePath();
      c.fill();
    } else if (id === "clock") {
      c.fillStyle = character.color;
      c.beginPath();
      c.arc(-size * 0.2, -size * 0.26, size * 0.1, 0, Math.PI * 2);
      c.arc(size * 0.2, -size * 0.26, size * 0.1, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(0, 0, size * 0.32, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = character.accent;
      c.beginPath();
      c.arc(0, 0, size * 0.24, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#1b2238";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -size * 0.14);
      c.moveTo(0, 0);
      c.lineTo(size * 0.12, size * 0.04);
      c.stroke();
    } else if (id === "slipper") {
      c.fillStyle = character.color;
      c.beginPath();
      c.ellipse(0, size * 0.08, size * 0.36, size * 0.18, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = character.accent;
      c.beginPath();
      c.ellipse(-size * 0.04, -size * 0.02, size * 0.2, size * 0.16, 0, Math.PI, 0);
      c.fill();
    } else {
      c.fillStyle = character.color;
      c.beginPath();
      c.moveTo(0, -size * 0.4);
      c.lineTo(size * 0.26, size * 0.28);
      c.lineTo(-size * 0.26, size * 0.28);
      c.closePath();
      c.fill();
      c.fillStyle = character.accent;
      c.fillRect(-size * 0.18, -size * 0.02, size * 0.36, size * 0.08);
      c.fillStyle = shade(character.color, -30);
      c.fillRect(-size * 0.3, size * 0.26, size * 0.6, size * 0.08);
    }

    const faceY = id === "signal" || id === "remote" || id === "vend" ? 0.02 : id === "egg" ? -0.02 : -0.04;
    if (id !== "fan") drawFace(c, size, time, mood, faceY);
    c.restore();
  }

  function drawBanana(c, size) {
    c.save();
    c.translate(-size * 0.02, size * 0.4);
    c.rotate(-0.35);
    c.fillStyle = "#ffe566";
    c.beginPath();
    c.moveTo(-size * 0.34, size * 0.02);
    c.quadraticCurveTo(-size * 0.08, -size * 0.22, size * 0.3, -size * 0.02);
    c.quadraticCurveTo(size * 0.08, size * 0.02, -size * 0.28, size * 0.16);
    c.closePath();
    c.fill();
    c.fillStyle = "#f4d35e";
    c.beginPath();
    c.moveTo(-size * 0.3, size * 0.04);
    c.quadraticCurveTo(-size * 0.04, -size * 0.12, size * 0.24, 0);
    c.quadraticCurveTo(size * 0.04, size * 0.04, -size * 0.24, size * 0.12);
    c.closePath();
    c.fill();
    c.fillStyle = "#8a5a12";
    c.fillRect(size * 0.26, -size * 0.08, size * 0.08, size * 0.05);
    c.restore();
  }

  function drawEventFx(c, racer, size, time) {
    if (!racer.eventId || racer.effectLeft <= 0) return;
    const id = racer.eventId;
    if (id === "banana") {
      drawBanana(c, size);
      c.strokeStyle = "rgba(255,255,255,0.55)";
      c.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        c.beginPath();
        c.moveTo(-size * 0.55 - i * 4, size * 0.18 + i * 3);
        c.lineTo(-size * 0.28 - i * 4, size * 0.18 + i * 3);
        c.stroke();
      }
    } else if (id === "nap") {
      c.fillStyle = "rgba(255,255,255,0.18)";
      c.beginPath();
      c.ellipse(0, size * 0.34, size * 0.38, size * 0.1, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#f6f1e8";
      c.font = `800 ${Math.max(13, size * 0.34)}px sans-serif`;
      const rise = (time * 1.6 + racer.seed) % 1;
      c.globalAlpha = 1 - rise * 0.3;
      c.fillText("Z", size * 0.3, -size * 0.22 - rise * size * 0.2);
      c.font = `800 ${Math.max(10, size * 0.24)}px sans-serif`;
      c.fillText("z", size * 0.5, -size * 0.42 - rise * size * 0.2);
      c.globalAlpha = 1;
    } else if (id === "boost") {
      c.fillStyle = "#ff9a3c";
      c.beginPath();
      c.moveTo(-size * 0.42, -size * 0.08);
      c.lineTo(-size * 0.78 - Math.sin(time * 20) * size * 0.08, 0);
      c.lineTo(-size * 0.42, size * 0.1);
      c.fill();
      c.fillStyle = "#ffe566";
      c.beginPath();
      c.moveTo(-size * 0.4, -size * 0.04);
      c.lineTo(-size * 0.62, 0);
      c.lineTo(-size * 0.4, size * 0.05);
      c.fill();
    } else if (id === "snack") {
      c.fillStyle = "#ff8fab";
      c.beginPath();
      c.arc(size * 0.28, size * 0.12, size * 0.12, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#7a4a24";
      c.fillRect(size * 0.26, -size * 0.02, size * 0.04, size * 0.08);
    } else if (id === "wind") {
      c.strokeStyle = "rgba(180, 220, 255, 0.85)";
      c.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const yy = -size * 0.2 + i * size * 0.16;
        c.beginPath();
        c.arc(-size * 0.1, yy, size * 0.28, Math.PI * 0.15, Math.PI * 0.95);
        c.stroke();
      }
    } else if (id === "cheer") {
      c.fillStyle = "#ff8fab";
      const beat = 1 + Math.sin(time * 10) * 0.12;
      c.save();
      c.translate(size * 0.32, -size * 0.28);
      c.scale(beat, beat);
      c.beginPath();
      c.moveTo(0, size * 0.08);
      c.bezierCurveTo(-size * 0.16, -size * 0.04, -size * 0.08, -size * 0.16, 0, -size * 0.06);
      c.bezierCurveTo(size * 0.08, -size * 0.16, size * 0.16, -size * 0.04, 0, size * 0.08);
      c.fill();
      c.restore();
    } else if (id === "slip") {
      c.fillStyle = "rgba(170, 220, 255, 0.55)";
      c.beginPath();
      c.ellipse(0, size * 0.38, size * 0.42, size * 0.1, 0, 0, Math.PI * 2);
      c.fill();
    } else if (id === "short") {
      c.strokeStyle = "#5ee0b5";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(size * 0.08, size * 0.3, size * 0.22, size * 0.1, 0, 0, Math.PI * 2);
      c.stroke();
    } else if (id === "stumble") {
      drawBanana(c, size);
      c.strokeStyle = "rgba(255,255,255,0.45)";
      c.beginPath();
      c.arc(-size * 0.2, size * 0.1, size * 0.22, 0.2, Math.PI * 0.9);
      c.stroke();
    } else if (id === "surge") {
      c.fillStyle = "#7bdff2";
      c.beginPath();
      c.moveTo(-size * 0.36, -size * 0.12);
      c.lineTo(-size * 0.82 - Math.sin(time * 24) * size * 0.1, 0);
      c.lineTo(-size * 0.36, size * 0.12);
      c.fill();
    }
  }

  function eventPose(racer, time) {
    if (!racer.eventId || racer.effectLeft <= 0) {
      return { rot: 0, y: 0, bob: true };
    }
    if (racer.eventId === "banana") {
      return { rot: 1.35 + Math.sin(time * 18) * 0.22, y: 6, bob: false };
    }
    if (racer.eventId === "nap") {
      return { rot: Math.PI / 2, y: 8, bob: false };
    }
    if (racer.eventId === "wind") {
      return { rot: -0.45 + Math.sin(time * 22) * 0.2, y: 0, bob: false };
    }
    if (racer.eventId === "slip") {
      return { rot: 0.7 + Math.sin(time * 16) * 0.12, y: 3, bob: false };
    }
    if (racer.eventId === "boost" || racer.eventId === "surge") {
      return { rot: racer.eventId === "surge" ? -0.28 : -0.18, y: racer.eventId === "surge" ? -4 : 0, bob: true };
    }
    if (racer.eventId === "stumble") {
      return { rot: 1.15 + Math.sin(time * 16) * 0.18, y: 7, bob: false };
    }
    if (racer.eventId === "short") {
      return { rot: -0.1, y: -8 - Math.abs(Math.sin(time * 14)) * 6, bob: false };
    }
    if (racer.eventId === "snack") {
      return { rot: 0.08, y: 0, bob: true };
    }
    return { rot: 0, y: -Math.abs(Math.sin(time * 12)) * 4, bob: false };
  }

  function paintPreview(canvasEl, character, time = 0.4) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixel = Math.round(64 * dpr);
    if (canvasEl.width !== pixel || canvasEl.height !== pixel) {
      canvasEl.width = pixel;
      canvasEl.height = pixel;
    }
    const c = canvasEl.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, 64, 64);
    const bob = Math.sin(time * 3.2) * 1.6;
    c.translate(32, 34 + bob);
    drawCharacter(c, character, 58, time);
  }

  const captionWidths = {};

  function drawCaption(text, x, y, viewWidth) {
    ctx.font = "800 12px sans-serif";
    if (!captionWidths[text]) captionWidths[text] = ctx.measureText(text).width;
    const width = captionWidths[text];
    let left = x - width / 2;
    left = Math.max(6, Math.min(left, viewWidth - width - 6));
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(8, 12, 24, 0.55)";
    ctx.strokeText(text, left, y + 8);
    ctx.fillStyle = "#ffe08a";
    ctx.fillText(text, left, y + 8);
  }

  function showMsg(text) {
    setupMsg.textContent = text;
    setupMsg.classList.toggle("hidden", !text);
  }

  function playerFromCharacter(character) {
    return {
      id: character.id,
      charName: character.name,
      name: character.name,
      color: character.color,
      accent: character.accent,
      speed: AVG,
      luck: AVG,
      stamina: AVG,
    };
  }

  function syncMuteBtn() {
    muteBtn.textContent = state.muted ? "무음" : "소리 켬";
    muteBtn.setAttribute("aria-label", state.muted ? "소리 켜기" : "소리 끄기");
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORE_PICKS, JSON.stringify(state.picked.map((item) => item.id)));
      localStorage.setItem(STORE_MUTED, state.muted ? "1" : "0");
      localStorage.setItem(STORE_SPEED, String(state.speed));
    } catch (err) {
      /* private mode */
    }
  }

  function loadPrefs() {
    try {
      state.muted = localStorage.getItem(STORE_MUTED) === "1";
      const savedSpeed = Number(localStorage.getItem(STORE_SPEED));
      if (savedSpeed >= 1 && savedSpeed <= 4) state.speed = savedSpeed;
      const ids = JSON.parse(localStorage.getItem(STORE_PICKS) || "[]");
      if (Array.isArray(ids)) {
        state.picked = ids
          .map((id) => CHARACTERS.find((character) => character.id === id))
          .filter(Boolean)
          .slice(0, MAX_RACERS)
          .map(playerFromCharacter);
      }
    } catch (err) {
      state.picked = [];
    }
    syncMuteBtn();
  }

  function syncHomeResume() {
    if (!homeResume) return;
    const count = state.picked.length;
    homeResume.textContent = count >= MIN_RACERS ? `지난 선택 ${count}명이 저장되어 있습니다` : "";
    homeResume.classList.toggle("hidden", count < MIN_RACERS);
  }

  let paradeRaf = 0;
  let paradeCanvases = [];

  function stopParade() {
    if (paradeRaf) cancelAnimationFrame(paradeRaf);
    paradeRaf = 0;
  }

  function paintParade(time) {
    paradeCanvases.forEach((item, index) => {
      paintPreview(item.canvas, item.character, time + index * 0.35);
    });
  }

  function startParade() {
    stopParade();
    if (!paradeCanvases.length || document.hidden) return;
    const tick = (now) => {
      if (!screens.home.classList.contains("is-active") || document.hidden) {
        paradeRaf = 0;
        return;
      }
      paintParade(now / 1000);
      paradeRaf = requestAnimationFrame(tick);
    };
    paradeRaf = requestAnimationFrame(tick);
  }

  function renderHomeParade() {
    const parade = document.getElementById("homeParade");
    if (!parade) return;
    parade.innerHTML = "";
    paradeCanvases = CHARACTERS.map((character) => {
      const canvasEl = document.createElement("canvas");
      parade.appendChild(canvasEl);
      paintPreview(canvasEl, character);
      return { canvas: canvasEl, character };
    });
    syncHomeResume();
  }

  function renderSetup() {
    const full = state.picked.length >= MAX_RACERS;
    countLabel.textContent = `${state.picked.length} / ${MAX_RACERS}`;
    raceBtn.disabled = state.picked.length < MIN_RACERS;
    raceBtn.textContent = state.picked.length < MIN_RACERS ? "2명 이상 선택" : "레이스 시작";
    charGrid.innerHTML = "";
    CHARACTERS.forEach((character) => {
      const pickedIndex = state.picked.findIndex((item) => item.id === character.id);
      const card = document.createElement("button");
      card.type = "button";
      card.className = `char-card${pickedIndex >= 0 ? " is-picked" : ""}${full && pickedIndex < 0 ? " is-locked" : ""}`;
      card.innerHTML = `
        <canvas></canvas>
        <strong>${character.name}</strong>
        ${pickedIndex >= 0 ? `<span class="pick-no">${pickedIndex + 1}</span>` : ""}
      `;
      paintPreview(card.querySelector("canvas"), character);
      card.addEventListener("click", () => togglePick(character));
      charGrid.appendChild(card);
    });
    syncHomeResume();
  }

  function togglePick(character) {
    const index = state.picked.findIndex((item) => item.id === character.id);
    if (index >= 0) {
      state.picked.splice(index, 1);
      showMsg("");
    } else if (state.picked.length >= MAX_RACERS) {
      showMsg("최대 8명까지 고를 수 있습니다.");
      return;
    } else {
      state.picked.push(playerFromCharacter(character));
      showMsg("");
    }
    savePrefs();
    tone(index >= 0 ? 420 : 640, 0.06, "triangle", 0.05);
    renderSetup();
  }

  function randomPick() {
    state.picked = shuffle([...CHARACTERS]).slice(0, MAX_RACERS).map(playerFromCharacter);
    showMsg("");
    savePrefs();
    tone(700, 0.08, "triangle", 0.06);
    renderSetup();
  }

  function clearPick() {
    state.picked = [];
    showMsg("");
    savePrefs();
    renderSetup();
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state.raceView = { width, height };
    state.skyFill = null;
    return state.raceView;
  }

  function warmRaceText(view) {
    const width = view.width || state.raceView.width || 320;
    ctx.save();
    ctx.globalAlpha = 0.02;
    EVENTS.forEach((event, index) => {
      drawCaption(event.text, width / 2, 18 + index * 16, width);
      ctx.save();
      ctx.translate(36, 28 + index * 10);
      drawEventFx(ctx, { eventId: event.id, effectLeft: 1, seed: 1 }, 28, 0.4);
      ctx.restore();
    });
    ctx.font = "800 16px sans-serif";
    ctx.fillText("ZzFINISH", 8, 16);
    ctx.restore();
  }

  function drawTrack(view, racers, time) {
    const { width, height } = view;
    ctx.clearRect(0, 0, width, height);
    if (!state.skyFill) {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#1a2748");
      sky.addColorStop(1, "#0d1528");
      state.skyFill = sky;
    }
    ctx.fillStyle = state.skyFill;
    ctx.fillRect(0, 0, width, height);

    const padX = Math.max(10, width * 0.03);
    const padY = Math.max(48, height * 0.1);
    const laneCount = racers.length;
    const laneH = (height - padY * 2) / laneCount;
    const startX = padX + Math.min(86, width * 0.18);
    const finishX = width - padX - 40;
    const trackW = Math.max(40, finishX - startX);
    const ranked = [...racers].sort((a, b) => {
      if (a.finished && b.finished) return a.place - b.place;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    const livePlace = {};
    ranked.forEach((racer, index) => {
      livePlace[racer.id] = racer.place || index + 1;
    });
    const leaderId = ranked[0] && ranked[0].id;

    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(startX - 2, padY, 3, height - padY * 2);

    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? "#f6f1e8" : "#1b1b1b";
      ctx.fillRect(finishX, padY + ((height - padY * 2) / 12) * i, 10, (height - padY * 2) / 12);
    }
    ctx.fillStyle = "rgba(255, 209, 102, 0.9)";
    ctx.font = "700 12px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("FINISH", finishX - 8, padY - 8);

    racers.forEach((racer, index) => {
      const y = padY + laneH * index;
      const leading = racer.id === leaderId;
      ctx.fillStyle = leading
        ? "rgba(255, 209, 102, 0.1)"
        : index % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(255,255,255,0.015)";
      ctx.fillRect(padX, y, width - padX * 2, laneH - 2);
      ctx.fillStyle = leading ? "#ffd166" : "rgba(255,255,255,0.8)";
      ctx.font = `700 ${Math.max(11, Math.min(15, laneH * 0.32))}px sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const label = racer.name.length > 6 ? `${racer.name.slice(0, 6)}…` : racer.name;
      ctx.fillText(`${livePlace[racer.id]}  ${label}`, padX + 6, y + laneH / 2);

      const size = Math.max(16, Math.min(48, laneH * 0.72));
      const x = startX + racer.progress * trackW;
      const pose = eventPose(racer, time);
      const bob = pose.bob ? Math.sin(time * 10 + racer.seed) * Math.min(4, laneH * 0.08) : 0;
      ctx.save();
      ctx.translate(x, y + laneH / 2);
      drawEventFx(ctx, racer, size, time);
      ctx.translate(0, bob + pose.y);
      ctx.rotate(pose.rot);
      drawCharacter(ctx, racer, size, time, racer.mood);
      ctx.restore();

      if (racer.finished && racer.place) {
        const badge = `${racer.place}등`;
        ctx.font = `900 ${Math.max(12, Math.min(16, laneH * 0.36))}px sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(8, 12, 24, 0.72)";
        ctx.fillStyle = racer.place === 1 ? "#ffd166" : "#f6f1e8";
        const badgeX = finishX + 16;
        const badgeY = y + laneH / 2;
        ctx.strokeText(badge, badgeX, badgeY);
        ctx.fillText(badge, badgeX, badgeY);
      } else if (racer.eventText && racer.effectLeft > 0) {
        drawCaption(racer.eventText, x, Math.max(4, y - 2), width);
      }
    });
  }

  function makeRacers() {
    return state.picked.map((player) => ({
      ...player,
      progress: 0,
      seed: Math.random() * 10,
      effectLeft: 0,
      speedMul: 1,
      finished: false,
      finishTime: 0,
      place: 0,
      mood: "run",
      eventId: "",
      eventText: "",
    }));
  }

  function shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function nextEvent() {
    if (!state.eventQueue.length) state.eventQueue = shuffle(EVENTS);
    return { ...state.eventQueue.pop() };
  }

  function heatEvent(event, heat) {
    if (!heat) return event;
    const scaled = { ...event };
    if (scaled.speed < 1) {
      scaled.speed = Math.max(0.015, scaled.speed * 0.75);
      scaled.duration *= 1.15;
      if (scaled.back) scaled.back *= 1.25;
    } else {
      scaled.speed *= 1.12;
      scaled.duration *= 1.08;
      if (scaled.jump) scaled.jump *= 1.2;
    }
    return scaled;
  }

  function applyEvent(racers) {
    const active = racers.filter((racer) => !racer.finished);
    if (!active.length) return;
    const racer = active[Math.floor(Math.random() * active.length)];
    const lead = Math.max(...racers.map((item) => item.progress));
    const event = heatEvent(nextEvent(), lead > 0.62);
    racer.speedMul = event.speed;
    racer.effectLeft = event.duration;
    racer.eventId = event.id;
    racer.eventText = event.text;
    racer.mood = event.mood;
    if (event.back) racer.progress = clamp(racer.progress - event.back, 0, 0.98);
    if (event.jump) racer.progress = clamp(racer.progress + event.jump, 0, 0.98);
    tone(event.speed < 1 ? 220 : 740, 0.1, "square", 0.1);
  }

  function syncPauseUi() {
    pauseBtn.textContent = state.paused ? "계속" : "멈춤";
    pauseOverlay.classList.toggle("hidden", !state.paused);
  }

  function setPaused(paused) {
    if (!state.racing) return;
    state.paused = paused;
    if (paused) pauseBeat();
    else resumeBeat();
    syncPauseUi();
  }

  function abortRace() {
    state.raceToken += 1;
    state.racing = false;
    state.raceStarted = false;
    state.paused = false;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
    stopBeat();
    countdownEl.classList.add("hidden");
    syncPauseUi();
  }

  function goBackToSetup() {
    abortRace();
    showScreen("setup");
    renderSetup();
  }

  function startRace() {
    if (state.picked.length < MIN_RACERS) {
      showMsg("캐릭터를 2명 이상 골라 주세요.");
      return;
    }
    unlockAudio();
    preloadRaceSounds();
    const racers = makeRacers();
    const token = state.raceToken + 1;
    state.raceToken = token;
    if (state.raf) cancelAnimationFrame(state.raf);
    showScreen("race");
    warmRaceText(resizeCanvas());
    state.racing = true;
    state.raceStarted = false;
    state.paused = false;
    countdownEl.classList.remove("hidden");
    syncPauseUi();

    const idleStart = performance.now();
    const drawIdle = (now) => {
      if (token !== state.raceToken || !state.racing || state.raceStarted) return;
      if (!state.paused) drawTrack(state.raceView, racers, (now - idleStart) / 1000);
      state.raf = requestAnimationFrame(drawIdle);
    };
    state.raf = requestAnimationFrame(drawIdle);

    const countdown = ["3", "2", "1", "출발"];
    let step = 0;
    const tick = () => {
      if (token !== state.raceToken || !state.racing) return;
      if (state.paused) {
        window.setTimeout(tick, 120);
        return;
      }
      countdownEl.textContent = countdown[step];
      tone(step === 3 ? 660 : 420, 0.12, "triangle", 0.09);
      step += 1;
      if (step < countdown.length) window.setTimeout(tick, 700);
      else {
        window.setTimeout(() => {
          if (token !== state.raceToken || !state.racing) return;
          if (state.paused) {
            const waitResume = () => {
              if (token !== state.raceToken || !state.racing) return;
              if (state.paused) {
                window.setTimeout(waitResume, 120);
                return;
              }
              countdownEl.classList.add("hidden");
              state.raceStarted = true;
              if (state.raf) cancelAnimationFrame(state.raf);
              runRace(racers, token);
            };
            waitResume();
            return;
          }
          countdownEl.classList.add("hidden");
          state.raceStarted = true;
          if (state.raf) cancelAnimationFrame(state.raf);
          runRace(racers, token);
        }, 450);
      }
    };
    tick();
  }

  function runRace(racers, token) {
    startBeat();
    state.eventQueue = [];
    let last = performance.now();
    let raceTime = 0;
    let nextEventAt = 0.35 + Math.random() * 0.25;
    const baseSpeed = 0.088;

    const frame = (now) => {
      if (token !== state.raceToken || !state.racing) return;
      if (state.paused) {
        last = now;
        drawTrack(state.raceView, racers, raceTime);
        state.raf = requestAnimationFrame(frame);
        return;
      }
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dt = rawDt * state.speed;
      raceTime += dt;

      if (raceTime >= nextEventAt) {
        applyEvent(racers);
        const lead = Math.max(...racers.map((racer) => racer.progress));
        const wait = lead > 0.62 ? 0.32 + Math.random() * 0.24 : 0.42 + Math.random() * 0.3;
        nextEventAt = raceTime + wait;
      }

      let finishedCount = 0;
      racers.forEach((racer) => {
        if (racer.finished) {
          finishedCount += 1;
          return;
        }
        if (racer.effectLeft > 0) {
          racer.effectLeft -= dt;
          if (racer.effectLeft <= 0) {
            racer.speedMul = 1;
            racer.mood = "run";
            racer.eventId = "";
            racer.eventText = "";
          }
        }
        const wobble = 0.86 + Math.sin(raceTime * 3 + racer.seed) * 0.14;
        const finishing = racers.some((item) => item.finished) ? 1.38 : 1;
        racer.progress += baseSpeed * racer.speedMul * wobble * dt * finishing;
        if (racer.progress >= 1) {
          racer.progress = 1;
          racer.finished = true;
          racer.finishTime = raceTime;
          racer.place = racers.filter((item) => item.finished).length;
          racer.effectLeft = 0;
          racer.eventId = "";
          racer.eventText = "";
          racer.mood = "boost";
          finishedCount += 1;
        }
      });

      drawTrack(state.raceView, racers, raceTime);

      if (finishedCount === racers.length) {
        state.racing = false;
        state.paused = false;
        stopBeat();
        syncPauseUi();
        state.ranking = [...racers].sort((a, b) => a.finishTime - b.finishTime);
        tone(520, 0.18, "square", 0.04);
        window.setTimeout(() => {
          if (token !== state.raceToken) return;
          tone(780, 0.22, "square", 0.04);
        }, 120);
        window.setTimeout(() => {
          if (token !== state.raceToken) return;
          showResult();
        }, 1100);
        return;
      }
      state.raf = requestAnimationFrame(frame);
    };
    state.raf = requestAnimationFrame(frame);
  }

  let confettiRaf = 0;
  let confettiBits = [];

  function stopConfetti() {
    if (confettiRaf) cancelAnimationFrame(confettiRaf);
    confettiRaf = 0;
    confettiBits = [];
    if (!confettiCanvas) return;
    const c = confettiCanvas.getContext("2d");
    c.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  }

  function burstConfetti() {
    if (!confettiCanvas) return;
    const rect = confettiCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    confettiCanvas.width = Math.floor(width * dpr);
    confettiCanvas.height = Math.floor(height * dpr);
    const c = confettiCanvas.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ["#ffd166", "#ff6a45", "#5ee0b5", "#7bdff2", "#ff8fab", "#f6f1e8"];
    confettiBits = Array.from({ length: 48 }, () => ({
      x: Math.random() * width,
      y: -20 + Math.random() * height * 0.28,
      w: 5 + Math.random() * 5,
      h: 8 + Math.random() * 6,
      vy: 110 + Math.random() * 150,
      vx: -50 + Math.random() * 100,
      rot: Math.random() * Math.PI,
      vr: -4 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
    const started = performance.now();
    let last = started;
    const tick = (now) => {
      if (!screens.result.classList.contains("is-active")) {
        stopConfetti();
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      c.clearRect(0, 0, width, height);
      confettiBits.forEach((bit) => {
        bit.x += bit.vx * dt;
        bit.y += bit.vy * dt;
        bit.rot += bit.vr * dt;
        c.save();
        c.translate(bit.x, bit.y);
        c.rotate(bit.rot);
        c.fillStyle = bit.color;
        c.fillRect(-bit.w / 2, -bit.h / 2, bit.w, bit.h);
        c.restore();
      });
      if (now - started < 2200) confettiRaf = requestAnimationFrame(tick);
      else stopConfetti();
    };
    if (confettiRaf) cancelAnimationFrame(confettiRaf);
    confettiRaf = requestAnimationFrame(tick);
  }

  function renderWinnerTitle() {
    const winner = state.ranking[0];
    if (!winner) return;
    winnerTitle.textContent = `${winner.name} 우승 · ${winner.finishTime.toFixed(2)}초`;
  }

  function showResult() {
    const winner = state.ranking[0];
    renderWinnerTitle();
    winnerMeta.textContent = `${winner.finishTime.toFixed(2)}초 만에 결승선 통과`;
    rankListEl.innerHTML = "";
    state.ranking.forEach((player, index) => {
      const item = document.createElement("li");
      if (index === 0) item.classList.add("place-1");
      const gap = index === 0
        ? `${player.finishTime.toFixed(2)}초`
        : `+${(player.finishTime - winner.finishTime).toFixed(2)}초`;
      item.innerHTML = `
        <span class="rank-badge">${index + 1}등</span>
        <canvas></canvas>
        <span class="rank-name">${escapeHtml(player.name)}<span class="rank-gap">${gap}</span></span>
      `;
      paintPreview(item.querySelector("canvas"), player);
      rankListEl.appendChild(item);
    });
    showScreen("result");
    burstConfetti();
  }

  function setSpeed(speed) {
    state.speed = clamp(speed, 1, 4);
    speedButtons.forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.speed) === state.speed);
    });
    if (state.beatAudio) state.beatAudio.playbackRate = beatRate();
    if (state.paused) pauseBeat();
    savePrefs();
  }

  function bind() {
    const unlockOnGesture = () => {
      unlockAudio();
    };
    window.addEventListener("pointerdown", unlockOnGesture, { passive: true });
    window.addEventListener("touchstart", unlockOnGesture, { passive: true });
    window.addEventListener("touchend", unlockOnGesture, { passive: true });
    window.addEventListener("click", unlockOnGesture);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopParade();
        if (state.racing && !state.paused) setPaused(true);
        return;
      }
      if (screens.home.classList.contains("is-active")) startParade();
      if (state.racing) unlockAudio();
    });

    document.getElementById("startBtn").addEventListener("click", () => {
      unlockAudio().then(() => tone(740, 0.12, "triangle", 0.14));
      showScreen("setup");
      renderSetup();
    });
    document.getElementById("backHomeBtn").addEventListener("click", () => showScreen("home"));
    document.getElementById("randomPickBtn").addEventListener("click", randomPick);
    document.getElementById("clearPickBtn").addEventListener("click", clearPick);
    raceBtn.addEventListener("click", startRace);
    document.getElementById("setupAgainBtn").addEventListener("click", () => {
      showScreen("setup");
      renderSetup();
    });
    document.getElementById("rerunBtn").addEventListener("click", startRace);
    muteBtn.addEventListener("click", () => {
      unlockAudio();
      state.muted = !state.muted;
      syncMuteBtn();
      savePrefs();
      if (state.beatAudio) state.beatAudio.muted = state.muted;
      if (state.sfxStreamAudio) state.sfxStreamAudio.muted = state.muted;
      if (state.masterGain) state.masterGain.gain.value = state.muted ? 0 : 1;
      (state.sfxPool || []).forEach((audio) => {
        audio.muted = state.muted;
      });
      sfxPlayers().forEach((audio) => {
        audio.muted = state.muted;
      });
      if (!state.muted && state.beatOn && !state.paused && state.beatAudio) {
        const playPromise = state.beatAudio.play();
        if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
      }
    });
    const onTap = (el, handler) => {
      if (!el) return;
      let lastTap = 0;
      const run = (event) => {
        const now = Date.now();
        if (now - lastTap < 350) return;
        lastTap = now;
        if (event) event.preventDefault();
        handler();
      };
      el.addEventListener("click", run);
      el.addEventListener("touchend", run, { passive: false });
    };
    onTap(document.getElementById("raceBackBtn"), goBackToSetup);
    onTap(document.getElementById("pauseBackBtn"), goBackToSetup);
    onTap(pauseBtn, () => setPaused(!state.paused));
    onTap(document.getElementById("resumeBtn"), () => setPaused(false));
    speedButtons.forEach((btn) => {
      btn.addEventListener("click", () => setSpeed(Number(btn.dataset.speed)));
    });

    const probeCssSize = (value) => {
      const probe = document.createElement("div");
      probe.style.cssText = `position:fixed;left:0;top:0;width:0;height:${value};visibility:hidden;pointer-events:none;`;
      document.documentElement.appendChild(probe);
      const size = probe.offsetHeight;
      probe.remove();
      return size;
    };
    const orientationAngle = () => {
      if (screen.orientation && typeof screen.orientation.angle === "number") return screen.orientation.angle;
      return Number(window.orientation) || 0;
    };
    const isLandscapeView = () => {
      const angle = Math.abs(orientationAngle());
      if (angle === 90 || angle === 270) return true;
      if (window.innerWidth > window.innerHeight) return true;
      return !!(window.matchMedia && window.matchMedia("(orientation: landscape)").matches);
    };
    const screenSides = () => {
      const a = Number(screen.width) || 0;
      const b = Number(screen.height) || 0;
      return { shortSide: Math.min(a, b) || 0, longSide: Math.max(a, b) || 0 };
    };
    const measureViewport = () => {
      const vv = window.visualViewport;
      const innerW = Math.round(window.innerWidth || 0);
      const innerH = Math.round(window.innerHeight || 0);
      const vvW = Math.round((vv && vv.width) || innerW);
      const vvH = Math.round((vv && vv.height) || innerH);
      const landscape = isLandscapeView();
      const sides = screenSides();
      let width = Math.max(innerW, vvW);
      let height = Math.max(innerH, vvH);

      if (isStandaloneApp()) {
        if (landscape) {
          if (innerW > innerH || vvW > vvH) {
            width = Math.max(innerW, vvW);
            height = Math.min(innerH || vvH, vvH || innerH);
          } else {
            width = sides.longSide || Math.max(innerW, innerH, vvW, vvH);
            height = sides.shortSide || Math.min(innerW || vvW, innerH || vvH);
          }
        } else {
          const probed = Math.max(probeCssSize("100vh"), probeCssSize("100lvh"));
          height = Math.max(probed, innerH, vvH);
          width = Math.max(innerW, vvW);
        }
      } else {
        width = vvW || innerW;
        height = vvH || innerH;
      }

      return {
        width: Math.max(1, width),
        height: Math.max(1, height),
        landscape,
      };
    };
    const syncAppHeight = () => {
      const view = measureViewport();
      const compact = view.height <= 430 || (view.landscape && Math.min(view.width, view.height) <= 500);
      document.documentElement.classList.toggle("is-standalone", isStandaloneApp());
      document.documentElement.classList.toggle("is-landscape", view.landscape);
      document.documentElement.classList.toggle("is-compact", compact);
      document.documentElement.style.setProperty("--app-width", `${view.width}px`);
      document.documentElement.style.setProperty("--app-height", `${view.height}px`);
    };
    const onResize = () => {
      syncAppHeight();
      if (screens.race.classList.contains("is-active")) resizeCanvas();
      if (screens.result.classList.contains("is-active")) renderWinnerTitle();
    };
    const onOrientation = () => {
      onResize();
      window.setTimeout(onResize, 80);
      window.setTimeout(onResize, 250);
      window.setTimeout(onResize, 500);
    };
    syncAppHeight();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onOrientation);
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener("change", onOrientation);
    }
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", onResize);
      window.visualViewport.addEventListener("scroll", onResize);
    }
    if (window.matchMedia) {
      const landscapeQuery = window.matchMedia("(orientation: landscape)");
      if (landscapeQuery.addEventListener) landscapeQuery.addEventListener("change", onOrientation);
      else if (landscapeQuery.addListener) landscapeQuery.addListener(onOrientation);
    }
  }

  loadPrefs();
  renderHomeParade();
  bind();
  setSpeed(state.speed);
  startParade();
})();
