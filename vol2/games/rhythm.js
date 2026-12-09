// 嫦娥奔月 · 月光琴音：月光花落到莲灯上时点那一列，每点中一朵就弹出《茉莉花》的一个音，嫦娥越飞越高
Games.rhythm = (() => {
  const { W, H, rnd, ease } = GK;
  const LANES = [450, 610, 770], HIT_Y = 610, TOP_Y = 110, FALL = 1.7;
  const LANE_COL = ['#e78fa6', '#e9b23a', '#7fb0d8'];
  // 《茉莉花》（江苏民歌，2/4 拍）：[简谱音, 拍数]，每句正好 4 小节；1=C
  const PHRASE = [
    [[3, 1], [3, 0.5], [5, 0.5], [6, 0.5], ['i', 0.5], ['i', 0.5], [6, 0.5], [5, 1], [5, 0.5], [6, 0.5], [5, 2]],
    [[3, 1], [3, 0.5], [5, 0.5], [6, 0.5], ['i', 0.5], ['i', 0.5], [6, 0.5], [5, 1], [5, 0.5], [6, 0.5], [5, 2]],
    [[5, 1], [5, 1], [5, 1], [3, 0.5], [5, 0.5], [6, 1], [6, 1], [5, 2]],
    [[3, 1], [2, 0.5], [3, 0.5], [5, 1], [3, 0.5], [2, 0.5], [1, 1], [1, 0.5], [2, 0.5], [1, 2]],
  ];
  // 每句四个小节的和弦
  const CHORDS = [['C', 'F', 'C', 'G'], ['C', 'F', 'C', 'C'], ['C', 'C', 'F', 'G'], ['C', 'G', 'C', 'C']];
  const HZ = { 1: 523.25, 2: 587.33, 3: 659.25, 5: 783.99, 6: 880, i: 1046.5 };
  const LANE_OF = { 1: 0, 2: 0, 3: 0, 5: 1, 6: 2, i: 2 };
  // 和弦：低音根音 + 中音区三个分解音（只用五声音阶里的音，听起来更“中国”）
  const CH = {
    C: { bass: 130.81, arp: [261.63, 329.63, 392.0] },
    F: { bass: 87.31, arp: [261.63, 349.23, 440.0] },
    G: { bass: 98.0, arp: [196.0, 293.66, 392.0] },
  };
  const TEMPO = [80, 96];
  // 谱面 + 伴奏事件：第一遍慢一点，中间垫一小节，第二遍快一点
  function song() {
    const notes = [], acc = [];
    const b0 = 60 / TEMPO[0];
    for (let i = 0; i < 4; i++) acc.push({ t: i * b0, kind: 'click', strong: i === 0 });  // 预备拍
    let t = 4 * b0;
    TEMPO.forEach((bpm, pass) => {
      const beat = 60 / bpm;
      PHRASE.forEach((ph, pi) => {
        let bt = 0;
        for (const [n, len] of ph) { notes.push({ t: t + bt * beat, hz: HZ[n], lane: LANE_OF[n], beat }); bt += len; }
        CHORDS[pi].forEach((c, bar) => bars(acc, t + bar * 2 * beat, beat, c));
        t += 8 * beat;
      });
      if (pass === 0) { bars(acc, t, beat, 'G'); t += 2 * beat; }
    });
    acc.push({ t, kind: 'bass', hz: 130.81, vol: 0.2, dur: 2.5 });
    [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => acc.push({ t: t + i * 0.07, kind: 'arp', hz, vol: 0.06, dur: 1.6 }));
    return { notes, acc: acc.sort((x, y) => x.t - y.t), end: t + 1.2, start: 4 * b0, b0 };
  }
  // 一小节两拍：根音 - 分解 - 五度 - 分解，外加木鱼
  function bars(acc, t, beat, c) {
    const C = CH[c], e = beat / 2;
    acc.push({ t, kind: 'bass', hz: C.bass, vol: 0.16, dur: beat * 1.8 });
    acc.push({ t: t + beat, kind: 'bass', hz: C.bass * 1.5, vol: 0.1, dur: beat * 0.9 });
    acc.push({ t, kind: 'pad', hz: C.arp, vol: 0.022, dur: beat * 2 });
    [[0, 0.06], [e, 0.05], [2 * e, 0.045], [3 * e, 0.05]].forEach(([dt, vol], i) => acc.push({ t: t + dt, kind: 'arp', hz: C.arp[[0, 1, 2, 1][i]], vol, dur: 0.7 }));
    acc.push({ t, kind: 'click', strong: true });
    acc.push({ t: t + beat, kind: 'click', strong: false });
  }
  const flowers = [];
  function flower(i) {
    if (flowers[i]) return flowers[i];
    Brush.seed(700 + i);
    const c = Brush.canvas(70, 70), fg = c.getContext('2d');
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      Brush.watercolor(fg, Brush.ellipse(35 + Math.cos(a) * 13, 35 + Math.sin(a) * 13, 13, 9, 12, a), LANE_COL[i], { layers: 8, alpha: 0.2, amp: 0.25 });
    }
    Brush.watercolor(fg, Brush.ellipse(35, 35, 7, 7, 10), '#fff3c4', { layers: 6, alpha: 0.4, amp: 0.2 });
    return (flowers[i] = c);
  }

  return {
    create: () => { const s = song(); return { notes: s.notes, acc: s.acc, ai: 0, end: s.end, start: s.start, b0: s.b0, time: 0, t0: null, hit: 0, perfect: 0, miss: 0, combo: 0, best: 0, lamp: [0, 0, 0], rise: 0 }; },
    update(st, dt, inp, g, t) {
      // 有声音时用 WebAudio 的时钟走谱面，伴奏和命中音才能卡在拍子上；没有就按帧累加
      const ac = Sound.ctx();
      if (dt > 0) {
        if (ac && ac.state === 'running') { if (st.t0 === null) st.t0 = ac.currentTime - st.time; st.time = ac.currentTime - st.t0; }
        else st.time += dt;
      }
      GK.bg(g, 'rhythm');
      if (dt > 0 && ac && st.t0 !== null) schedule(st, ac);
      // 轨道
      LANES.forEach((x, i) => {
        g.fillStyle = `rgba(255,250,235,${0.12 + st.lamp[i] * 0.25})`;
        g.beginPath(); g.roundRect(x - 52, TOP_Y - 20, 104, HIT_Y - TOP_Y + 80, 40); g.fill();
      });
      // 输入
      let lane = -1;
      if (inp.pressed && inp.y > 200) LANES.forEach((x, i) => { if (Math.abs(inp.x - x) < 80) lane = i; });
      const K = [['1', 'ArrowLeft', 'a'], ['2', 'ArrowDown', 's'], ['3', 'ArrowRight', 'd']];
      K.forEach((ks, i) => ks.forEach((k) => { if (inp.keys && inp.keys[k]) { inp.keys[k] = false; lane = i; } }));
      if (lane >= 0) {
        st.lamp[lane] = 1;
        const cand = st.notes.filter((n) => !n.done && n.lane === lane && Math.abs(n.t - st.time) < 0.2);
        cand.sort((a, c) => Math.abs(a.t - st.time) - Math.abs(c.t - st.time));
        const n = cand[0];
        if (n) {
          n.done = 'hit';
          const err = Math.abs(n.t - st.time);
          st.hit++; st.combo++; st.best = Math.max(st.best, st.combo);
          if (err < 0.09) st.perfect++;
          // 早按了就等到谱面那一刻再响，晚按了马上响：旋律始终贴着拍子
          playNote(st, ac, n.hz, Math.max(n.t, st.time));
          GK.addDots(st, LANES[lane], HIT_Y, [LANE_COL[lane], '#fff6d0', '#ffffff'], 10, 0.7);
          GK.float(st, err < 0.09 ? '妙！' : '好', LANES[lane], HIT_Y - 70, err < 0.09 ? UI.RED : '#3f7a3a');
        }
      }
      // 漏掉的
      for (const n of st.notes) if (!n.done && st.time - n.t > 0.2) { n.done = 'miss'; st.miss++; st.combo = 0; GK.float(st, '哎呀', LANES[n.lane], HIT_Y - 50, '#8a7a6a'); }
      // 莲灯（判定位置）
      LANES.forEach((x, i) => {
        st.lamp[i] = Math.max(0, st.lamp[i] - dt * 4);
        GK.glow(g, x, HIT_Y, 70 + st.lamp[i] * 40, '255,220,140', 0.25 + st.lamp[i] * 0.5);
        lotus(g, x, HIT_Y, LANE_COL[i], st.lamp[i]);
        UI.text(g, String(i + 1), x, HIT_Y + 62, 20, { color: 'rgba(255,250,235,0.8)' });
      });
      // 落下来的月光花
      for (const n of st.notes) {
        if (n.done === 'hit') continue;
        const k = 1 - (n.t - st.time) / FALL;
        if (k < 0 || k > 1.15) continue;
        const y = TOP_Y + (HIT_Y - TOP_Y) * k;
        g.globalAlpha = n.done === 'miss' ? 0.3 : Math.min(1, k * 4);
        g.save(); g.translate(LANES[n.lane], y); g.rotate(t * 1.5 + n.t); g.drawImage(flower(n.lane), -35, -35); g.restore();
        g.globalAlpha = 1;
      }
      // 嫦娥：命中越多飞得越高
      const total = st.notes.length;
      st.rise += ((st.hit / total) - st.rise) * Math.min(1, dt * 3);
      const cy = 600 - ease(st.rise) * 380, cx = 1040 + Math.sin(t * 0.8) * 12;
      GK.glow(g, cx, cy - 60, 150, '255,235,190', 0.35);
      if (!GK.fit(g, 'rhythm', 1, cx, cy - 70 + Math.sin(t * 1.6) * 8, 230)) GK.stub(g, cx, cy - 70, 90, '#f2c6cf', '嫦');
      GK.dots(g, st, dt, 60);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      // 高度 + 连击
      UI.drawCard(g, W / 2 - 230, 24, 460, 54, '#fbf3df');
      UI.text(g, '飞向月亮', W / 2 - 160, 51, 24, { color: UI.INK });
      GK.bar(g, W / 2 - 95, 42, 300, 18, st.hit / total, '#e9b23a');
      if (st.combo >= 5) UI.text(g, `连击 ${st.combo}`, 180, 140, 34, { color: UI.RED, stroke: 'rgba(255,250,235,0.9)', strokeW: 6 });
      if (st.time < st.start) UI.text(g, ['预备', '三', '二', '一'][Math.min(3, Math.floor(st.time / st.b0))], 610, 360, 64, { color: '#fbf3df', stroke: 'rgba(40,30,60,0.6)', strokeW: 8 });
      if (st.time >= st.end) {
        const acc = st.hit / total;
        if (acc < 0.55) return 'lose';
        st.stars = acc > 0.9 ? 3 : acc > 0.72 ? 2 : 1;
        return 'win';
      }
    },
  };

  // ---- 伴奏合成：提前 0.25 秒把事件排进 WebAudio，静音时总线音量为 0 ----
  function bus(st, ac) {
    if (!st.bus || st.bus.context !== ac) { st.bus = ac.createGain(); st.bus.connect(ac.destination); }
    st.bus.gain.value = Sound.isMuted() ? 0 : 1;
    return st.bus;
  }
  function osc(ac, out, type, hz, at, vol, dur, attack = 0.005) {
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.value = hz;
    gn.gain.setValueAtTime(0.0001, at);
    gn.gain.exponentialRampToValueAtTime(vol, at + attack);
    gn.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(gn).connect(out); o.start(at); o.stop(at + dur + 0.05);
  }
  function schedule(st, ac) {
    const out = bus(st, ac), horizon = st.time + 0.25;
    while (st.ai < st.acc.length && st.acc[st.ai].t <= horizon) {
      const e = st.acc[st.ai++], at = st.t0 + e.t;
      if (at < ac.currentTime - 0.05) continue;
      const when = Math.max(at, ac.currentTime);
      if (e.kind === 'bass') { osc(ac, out, 'sine', e.hz, when, e.vol, e.dur, 0.01); osc(ac, out, 'triangle', e.hz * 2, when, e.vol * 0.25, e.dur * 0.6); }
      else if (e.kind === 'arp') { osc(ac, out, 'triangle', e.hz, when, e.vol, e.dur); osc(ac, out, 'sine', e.hz * 2, when, e.vol * 0.3, e.dur * 0.5); }
      else if (e.kind === 'pad') e.hz.forEach((hz) => osc(ac, out, 'sine', hz, when, e.vol, e.dur, 0.25));
      else osc(ac, out, 'sine', e.strong ? 1320 : 990, when, e.strong ? 0.07 : 0.04, 0.05, 0.002);
    }
  }
  // 命中音：古筝式拨弦（基音 + 二、三次泛音，快起慢收）
  function playNote(st, ac, hz, t) {
    if (!ac || st.t0 === null) { Sound.sfx.pitch(hz); return; }
    const out = bus(st, ac), at = Math.max(ac.currentTime, st.t0 + t);
    osc(ac, out, 'triangle', hz, at, 0.3, 1.3, 0.004);
    osc(ac, out, 'sine', hz * 2, at, 0.1, 0.7, 0.004);
    osc(ac, out, 'sine', hz * 3, at, 0.035, 0.35, 0.004);
  }

  function lotus(g, x, y, col, on) {
    g.save(); g.translate(x, y);
    for (let k = -2; k <= 2; k++) {
      g.save(); g.rotate(k * 0.42);
      g.fillStyle = col; g.globalAlpha = 0.55 + on * 0.4;
      g.beginPath(); g.ellipse(0, -18, 12, 26, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(90,50,40,0.5)'; g.lineWidth = 1.2; g.stroke();
      g.restore();
    }
    g.globalAlpha = 1; g.fillStyle = 'rgba(80,120,70,0.75)';
    g.beginPath(); g.ellipse(0, 8, 40, 9, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
})();
