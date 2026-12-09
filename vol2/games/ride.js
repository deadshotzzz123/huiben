// 木兰从军 · 策马边关：三条路换道躲拒马、石头和飞箭，捡军旗攒冲锋，冲到大营就赢
Games.ride = (() => {
  const { W, H, rnd } = GK;
  const LANES = [470, 565, 660], MX = 250, SPEED = 460, LEN = 50;
  let wide = null;
  function strip() {
    if (wide) return wide;
    const im = Assets.get(Assets.gameBg('ride'));
    if (!im) return null;
    wide = Brush.canvas(W * 2, H);
    const wg = wide.getContext('2d');
    wg.drawImage(im, 0, 0, W, H);
    wg.save(); wg.translate(W * 2, 0); wg.scale(-1, 1); wg.drawImage(im, 0, 0, W, H); wg.restore();
    // 三条土路
    Brush.seed(1201);
    LANES.forEach((y) => {
      wg.fillStyle = 'rgba(170,130,80,0.18)'; wg.fillRect(0, y - 22, W * 2, 44);
      Brush.ink(wg, [[0, y + 24], [W * 2, y + 24]], { width: 1.4, jitter: 0.8, gaps: true, taper: false, color: '#6a4a30', alpha: 0.35 });
    });
    return wide;
  }
  function flag(g, x, y, t, s = 1) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = '#5a3d26'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -90); g.stroke();
    g.fillStyle = '#c0392b';
    g.beginPath(); g.moveTo(0, -88);
    for (let i = 0; i <= 6; i++) g.lineTo(i * 9, -88 + Math.sin(t * 8 + i) * 4);
    for (let i = 6; i >= 0; i--) g.lineTo(i * 9, -52 + Math.sin(t * 8 + i) * 4);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(60,30,20,0.6)'; g.lineWidth = 1.5; g.stroke();
    UI.text(g, '花', 26, -70 + Math.sin(t * 8 + 3) * 4, 22, { color: '#f8e8c0' });
    g.restore();
  }
  function arrow(g, x, y) {
    g.save(); g.translate(x, y);
    g.strokeStyle = '#4a3424'; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, 0); g.lineTo(40, 0); g.stroke();
    g.fillStyle = '#4a4a4a'; g.beginPath(); g.moveTo(-52, 0); g.lineTo(-38, -7); g.lineTo(-38, 7); g.closePath(); g.fill();
    g.fillStyle = '#d8d0c0'; g.beginPath(); g.moveTo(32, 0); g.lineTo(46, -8); g.lineTo(42, 0); g.lineTo(46, 8); g.closePath(); g.fill();
    g.restore();
  }

  const fmt = (s) => `坚持了 ${s} 秒`;
  return {
    // 挑战 = 无限模式：没有大营，一直跑，越跑越快、障碍越密；三颗心掉光或点“结束”就记下坚持了多少秒
    challenge: { endless: true, goal: LEN, score: (st) => Math.floor(st.time), fmt },  // goal：故事关按原速跑完要 LEN 秒
    create: (o = {}) => ({ ch: !!o.challenge, time: 0, lane: 1, y: LANES[1], dist: 0, lives: 3, hurt: 0, items: [], nextT: 1.2, flags: 0, rush: 0, rushes: 0, warn: [] }),
    update(st, dt, inp, g, t) {
      st.time += dt;
      // 无限模式的难度跟着时间涨：0~1.4，同时马越跑越快（最多快六成）
      const hard = st.ch ? Math.min(1.4, st.time / 60) : 0;
      const bgc = strip(), sp = SPEED * (st.rush > 0 ? 1.6 : 1) * (st.ch ? 1 + Math.min(0.6, st.time / 150) : 1);
      st.dist += (dt * sp) / SPEED / LEN;
      const off = (st.dist * LEN * SPEED * 0.6) % (W * 2);
      if (bgc) { g.drawImage(bgc, -off, 0); g.drawImage(bgc, W * 2 - off, 0); }
      const p = st.ch ? hard : Math.min(1, st.dist);
      // 换道：点上半/下半，或上下键
      let mv = 0;
      if (inp.pressed) mv = inp.y < st.y - 20 ? -1 : inp.y > st.y + 20 ? 1 : 0;
      if (inp.keys && inp.keys.ArrowUp) { inp.keys.ArrowUp = false; mv = -1; }
      if (inp.jump) mv = -1;
      if (inp.keys && inp.keys.ArrowDown) { inp.keys.ArrowDown = false; mv = 1; }
      if (mv) { const nl = Math.max(0, Math.min(2, st.lane + mv)); if (nl !== st.lane) { st.lane = nl; Sound.sfx.whoosh(); } }
      st.y += (LANES[st.lane] - st.y) * Math.min(1, dt * 14);
      // 生成：拒马/石头占一条路，偶尔两条；飞箭先提示再飞
      st.nextT -= dt;
      if (st.nextT <= 0 && (st.ch || p < 0.94)) {
        const r = Math.random(), lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
        if (r < 0.5) { const n = p > 0.4 && Math.random() < 0.45 ? 2 : 1; for (let i = 0; i < n; i++) st.items.push({ kind: Math.random() < 0.5 ? 'fence' : 'rock', lane: lanes[i], x: W + 80 }); if (n === 2) st.items.push({ kind: 'flag', lane: lanes[2], x: W + 80 }); }
        else if (r < 0.75) { st.items.push({ kind: 'flag', lane: lanes[0], x: W + 80 }); st.items.push({ kind: 'flag', lane: lanes[0], x: W + 180 }); }
        else st.warn.push({ lane: lanes[0], t: 1.1 });
        st.nextT = rnd(0.75, 1.3) * (1.1 - p * 0.35);
      }
      for (const w of st.warn) { w.t -= dt; if (w.t <= 0) { st.items.push({ kind: 'arrow', lane: w.lane, x: W + 60, fast: true }); Sound.sfx.arrow(); } }
      st.warn = st.warn.filter((w) => w.t > 0);
      // 远处的敌营越来越近
      if (!st.ch && p > 0.8) {
        const cx = W + 200 - (p - 0.8) / 0.2 * 420;
        for (let i = 0; i < 3; i++) drawTent(g, cx + i * 120, 440 - i * 10);
      }
      const draws = [];
      for (const it of st.items) {
        it.x -= sp * (it.fast ? 1.9 : 1) * dt;
        const y = LANES[it.lane];
        const near = Math.abs(it.x - MX - 40) < 60 && st.lane === it.lane;
        if (near && !it.done) {
          it.done = true;
          if (it.kind === 'flag') {
            st.flags++; Sound.sfx.good(); GK.addDots(st, it.x, y - 60, ['#c0392b', '#f1d79a'], 10);
            if (st.flags % 5 === 0) { st.rush = 3; st.rushes++; GK.float(st, '冲锋！', MX + 60, y - 160, UI.RED); Sound.sfx.gong(); }
          } else if (st.rush > 0) { GK.addDots(st, it.x, y - 40, ['#8a6a4a', '#d8c8a8'], 14, 1.4); Sound.sfx.bang(); }
          else if (st.hurt <= 0) { st.lives--; st.hurt = 1.4; Sound.sfx.bad(); GK.float(st, it.kind === 'arrow' ? '中箭了！' : '撞上了！', MX, y - 170, UI.RED); }
        }
        if (it.kind === 'flag' && it.done) continue;
        if (it.done && it.kind !== 'flag' && st.rush > 0) continue;
        draws.push({ y, fn: () => {
          if (it.kind === 'fence') GK.fit(g, 'ride', 1, it.x, y - 30, 110) || GK.stub(g, it.x, y - 30, 70, '#8a6a4a', '拒');
          else if (it.kind === 'rock') GK.fit(g, 'ride', 2, it.x, y - 28, 92) || GK.stub(g, it.x, y - 28, 70, '#9a9a9a', '石');
          else if (it.kind === 'flag') flag(g, it.x, y + 10, t);
          else arrow(g, it.x, y - 50);
        } });
      }
      st.items = st.items.filter((it) => it.x > -150);
      for (const w of st.warn) draws.push({ y: 0, fn: () => { g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 20); UI.text(g, '！箭', W - 90, LANES[w.lane] - 40, 34, { color: UI.RED, stroke: 'rgba(255,250,235,0.9)', strokeW: 6 }); g.globalAlpha = 1; } });
      st.rush = Math.max(0, st.rush - dt); st.hurt = Math.max(0, st.hurt - dt);
      draws.push({ y: st.y + 1, fn: () => {
        if (st.rush > 0) GK.glow(g, MX, st.y - 60, 140, '255,200,90', 0.5);
        if (!(st.hurt > 0 && Math.floor(t * 12) % 2)) {
          const bob = Math.abs(Math.sin(t * 14)) * 7;
          if (!GK.fit(g, 'ride', 0, MX, st.y - 70 - bob, 230, { rot: Math.sin(t * 14) * 0.03 })) GK.stub(g, MX, st.y - 60, 90, '#e9e0d0', '兰');
        }
      } });
      draws.sort((a, b) => a.y - b.y).forEach((d) => d.fn());
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      if (st.ch) {
        const best = Book.rec[Book.story().id]?.chBest || 0;
        GK.hud(g, `无限模式 · 坚持 ${Math.floor(st.time)} 秒`);
        if (best) GK.starTip(g, `最好纪录 ${best} 秒`);
      } else {
        UI.drawCard(g, W / 2 - 230, 24, 460, 54, '#fbf3df');
        UI.text(g, '奔赴大营', W / 2 - 160, 51, 24, { color: UI.INK });
        GK.bar(g, W / 2 - 95, 42, 300, 18, p, '#c0583e');
      }
      GK.hearts(g, st.lives, 3);
      UI.drawCard(g, 1010, 100, 200, 50, '#fbf3df');
      flag(g, 1040, 150, t, 0.5);
      UI.text(g, `军旗 ${st.flags % 5} / 5`, 1125, 125, 22, { color: UI.INK });
      if (!st.ch && p >= 1) { st.stars = st.lives >= 3 ? 3 : st.lives === 2 ? 2 : 1; return 'win'; }
      if (st.lives <= 0) return 'lose';
    },
  };

  function drawTent(g, x, y) {
    g.fillStyle = 'rgba(150,120,90,0.85)';
    g.beginPath(); g.moveTo(x - 60, y); g.lineTo(x, y - 70); g.lineTo(x + 60, y); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(70,48,32,0.7)'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = '#5a3d26'; g.beginPath(); g.moveTo(x, y - 70); g.lineTo(x, y - 110); g.stroke();
    g.fillStyle = '#3f5a7a'; g.fillRect(x, y - 110, 30, 18);
  }
})();
