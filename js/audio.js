// 配乐（两路交叉淡入淡出）、配音、合成音效；静音状态记在 localStorage
const Sound = (() => {
  let ctx = null, musicKey = null, ducked = false, paused = false;
  let muted = localStorage.getItem('huiben_muted') === '1' || new URLSearchParams(location.search).has('mute');
  const music = [new Audio(), new Audio()];
  music.forEach((a) => { a.loop = true; a.volume = 0; a.preload = 'auto'; });
  let cur = 0;
  const voice = new Audio();
  const BASE = 0.34, DUCK = 0.13;

  function unlock() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended' && !paused) ctx.resume();
    const a = music[cur];
    if (!paused && musicKey && a.paused) a.play().catch(() => {});
  }

  function fade(a, to, ms) {
    const from = a.volume, t0 = performance.now();
    clearInterval(a._fade);
    a._fade = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * p));
      if (p >= 1) { clearInterval(a._fade); if (to === 0) a.pause(); }
    }, 40);
  }
  const target = () => (muted ? 0 : (ducked ? DUCK : BASE) * Settings.vol('musicVol'));
  // 设置页改了音量：音乐渐变到新音量，配音立刻生效
  function refresh() {
    voice.volume = Settings.vol('voiceVol');
    const a = music[cur];
    if (!paused && musicKey && a.paused && target() > 0) a.play().catch(() => {});
    fade(a, target(), 200);
  }

  // 'home' 是绘本总览的配乐（还没打开任何一辑时也能放）；其余 key 查当前这一辑的 SCRIPT.music
  function track(key) {
    if (key === 'home') return HOME_MUSIC;
    if (!key || !SCRIPT) return null;
    return SCRIPT.music[key] || SCRIPT.music.calm || null;  // 某首还没下好时用舒缓的那首顶上
  }
  function playMusic(key) {
    const tr = track(key), src = tr ? tr.src : null;
    if (src === musicKey) return;  // 同一首（比如总览和第一辑目录都用 Shenyang）不重新起播
    musicKey = src;
    const old = music[cur];
    cur = 1 - cur;
    const a = music[cur];
    fade(old, 0, 800);
    if (!src) return;
    a.src = src;
    a.currentTime = 0;
    a.volume = 0;
    // 浏览器不允许没点过页面就出声；被拦下时等第一次点击，由 unlock() 补上
    if (!paused) a.play().catch(() => {});
    fade(a, target(), 1000);
  }
  function duck(on) { ducked = on; fade(music[cur], target(), 350); }

  // 播放一句配音；音频不可用时按时长等待
  let sayStart = 0, sayDur = 1, sayTimer = null, sayRemaining = 0;
  function say(line) {
    stopVoice();
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; clearTimeout(sayTimer); sayTimer = null; voice._finish = null; resolve(); } };
      const duration = (line.dur + 0.8) * 1000;
      sayStart = performance.now(); sayDur = line.dur;
      voice.onended = finish;
      voice.src = line.audio;
      voice.muted = muted;
      voice.volume = Settings.vol('voiceVol');
      if (!paused) {
        voice.play().catch(() => {});
        sayRemaining = duration;
        sayTimer = setTimeout(finish, duration);
      } else sayRemaining = duration;
      voice._finish = finish;
    });
  }
  function stopVoice() { voice.pause(); clearTimeout(sayTimer); sayTimer = null; if (voice._finish) voice._finish(); }
  // 当前这句读到哪了（0~1），给字幕逐字显现用
  function progress() {
    const t = voice.currentTime > 0 ? voice.currentTime : (paused ? 0 : (performance.now() - sayStart) / 1000);
    return Math.min(1, t / Math.max(0.3, sayDur));
  }

  function toggleMute() {
    muted = !muted;
    localStorage.setItem('huiben_muted', muted ? '1' : '0');
    voice.muted = muted;
    unlock();
    fade(music[cur], target(), 250);
    return muted;
  }

  function pauseAll() {
    if (paused) return;
    paused = true;
    // 音游的伴奏是排在 WebAudio 时钟上的，暂停时连时钟一起停
    if (ctx && ctx.state === 'running') ctx.suspend();
    music.forEach((a) => { clearInterval(a._fade); a.pause(); });
    voice.pause();
    if (sayTimer) {
      sayRemaining = Math.max(0, sayRemaining - (performance.now() - sayStart));
      clearTimeout(sayTimer);
      sayTimer = null;
    }
  }

  function resumeAll() {
    if (!paused) return;
    paused = false;
    if (ctx && ctx.state === 'suspended') ctx.resume();
    // 暂停可能打断了淡入，恢复时把音量补回目标值
    if (musicKey && !muted) { music[cur].play().catch(() => {}); fade(music[cur], target(), 300); }
    // 只续播暂停时正在读的那一句；已经读完或被打断的句子不再重播
    if (voice._finish) voice.play().catch(() => {});
    if (voice._finish && sayRemaining > 0) {
      sayStart = performance.now();
      sayTimer = setTimeout(voice._finish, sayRemaining);
    }
  }

  // ---- 合成音效 ----
  // 音效默认跟“音效”音量走；翻页声单独一路（设置里的“翻页声”）
  let chan = 'sfxVol';
  const onChan = (key, fn) => { const old = chan; chan = key; try { fn(); } finally { chan = old; } };
  function tone(freq, dur, type = 'sine', vol = 0.25, slide = 0, delay = 0) {
    vol *= Settings.vol(chan);
    if (!ctx || muted || vol <= 0) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, freq = 1200, vol = 0.3, q = 1, type = 'bandpass', delay = 0) {
    vol *= Settings.vol(chan);
    if (!ctx || muted || vol <= 0) return;
    const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
    s.connect(f).connect(g).connect(ctx.destination);
    s.start(ctx.currentTime + delay);
  }
  // 五声音阶：宫商角徵羽
  const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  const pluck = (f, vol = 0.22, delay = 0) => { tone(f, 0.9, 'triangle', vol, 0.998, delay); tone(f * 2, 0.35, 'sine', vol * 0.3, 1, delay); };
  const sfx = {
    pop: () => { pluck(PENTA[2]); pluck(PENTA[4], 0.14, 0.07); },
    good: () => { pluck(PENTA[0], 0.18); pluck(PENTA[2], 0.18, 0.08); pluck(PENTA[4], 0.18, 0.16); },
    bad: () => { tone(196, 0.3, 'square', 0.08, 0.6); tone(150, 0.3, 'triangle', 0.12, 0.6); },
    whoosh: () => noise(0.3, 1600, 0.25, 0.7),
    arrow: () => { noise(0.25, 2600, 0.22, 1.2); tone(900, 0.18, 'triangle', 0.08, 0.4); },
    thunk: () => { tone(140, 0.25, 'sine', 0.35, 0.5); noise(0.12, 500, 0.3); },
    bang: () => { noise(0.35, 900, 0.7, 0.5, 'lowpass'); noise(0.08, 3000, 0.35, 1); for (let i = 1; i < 4; i++) noise(0.12, 1500 + i * 500, 0.3, 1, 'bandpass', i * 0.09); },
    splash: () => { noise(0.5, 900, 0.35, 0.6, 'lowpass'); noise(0.3, 2500, 0.12, 1, 'bandpass', 0.05); },
    slash: () => { noise(0.18, 3800, 0.3, 2); tone(1400, 0.15, 'sawtooth', 0.04, 0.3); },
    jump: () => tone(330, 0.2, 'triangle', 0.18, 1.8),
    drink: () => { tone(700, 0.08, 'sine', 0.2, 1.5); tone(900, 0.08, 'sine', 0.16, 1.4, 0.08); },
    click: () => tone(880, 0.06, 'triangle', 0.14),
    turn: () => { tone(420, 0.07, 'triangle', 0.14, 1.3); noise(0.06, 2000, 0.1, 2); },
    page: () => onChan('pageVol', () => { noise(0.45, 1700, 0.16, 0.5); noise(0.2, 3500, 0.05, 0.8, 'bandpass', 0.2); }),
    sparkle: () => [5, 4, 3, 5].forEach((k, i) => tone(PENTA[k] * 2, 0.4, 'sine', 0.06, 1, i * 0.06)),
    note: (i) => pluck(PENTA[i % PENTA.length], 0.25),
    beat: (strong) => { tone(strong ? 98 : 131, 0.12, 'sine', strong ? 0.22 : 0.12, 0.7); noise(0.04, 2500, strong ? 0.06 : 0.03, 2); },
    zap: () => { noise(0.25, 4000, 0.3, 0.8); tone(1800, 0.2, 'sawtooth', 0.05, 0.2); },
    pitch: (f, vol = 0.24) => pluck(f, vol),
    win: () => [0, 1, 2, 4, 5].forEach((k, i) => pluck(PENTA[k], 0.2, i * 0.12)),
    fail: () => [4, 2, 1, 0].forEach((k, i) => pluck(PENTA[k] / 2, 0.2, i * 0.16)),
    gong: () => { tone(110, 2.2, 'sine', 0.3, 0.98); tone(220, 1.6, 'triangle', 0.08, 0.99); noise(0.4, 300, 0.2, 0.5, 'lowpass'); },
  };

  return { unlock, refresh, playMusic, duck, say, stopVoice, progress, toggleMute, pauseAll, resumeAll, isPaused: () => paused, sfx, isMuted: () => muted, ctx: () => ctx };
})();
