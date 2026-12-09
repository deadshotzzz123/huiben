// 猴子捞月：老猴王倒挂在树枝上，小猴抓着藤条荡来荡去，点一下松手、往下掉，抓住猴链最下面那只的尾巴。
// 松手位置和尾巴的左右偏差累积成“歪”，歪太多猴链会断（3 条命）；对得特别准有金光，猴链回正。挂满 10 只碰到水面就捞月亮。
Games.hang = (() => {
  const { W, H, rnd } = GK;
  const CX = 644, KTOP = 66, KH = 196, KY = 250, MH = 128, LINK = 122, N = 10;
  const HOFF = 33 * MH / 520, TOFF = -100 * MH / 520;      // 精灵里手在中心偏右，尾巴尖在左下
  const WATER = KY + N * LINK - 28, WBOT = WATER + 210, CAMMAX = WBOT - H;
  const SHAFT = [548, 740], EXT = 560;                     // 背景图里井筒的左右壁；从 EXT 往下由自己画
  const GRAB = 56, PERF = 12, LIM = 130, AMP = 135, VINE = 520;
  let ext = null;

  // 背景图下方接着画的井筒剖面：两侧土层 + 中间石砖井壁 + 井底深水，上缘渐隐接到背景上
  function makeExt() {
    Brush.seed(1414);
    const hh = WBOT - EXT + 10, c = Brush.canvas(W, hh), e = c.getContext('2d');
    const side = e.createLinearGradient(0, 0, 0, hh);
    side.addColorStop(0, '#c4935c'); side.addColorStop(0.5, '#a5774c'); side.addColorStop(1, '#6e5038');
    e.fillStyle = side; e.fillRect(0, 0, W, hh);
    for (let y = 0, k = 0; y < hh; y += 70 + k * 7, k++) {   // 横向岩层：一条条深浅不同的水彩带
      const band = Brush.deform(Brush.rect(-20, y + rnd(-8, 8), W + 40, rnd(34, 60), 80), 2, 0.05);
      Brush.watercolor(e, band, GK.pick(['#d2a06a', '#9a6e48', '#b88a5c', '#c7b090', '#8a6a52']), { layers: 5, alpha: 0.12, amp: 0.15, edge: false });
    }
    for (let i = 0; i < 40; i++) {         // 小石子
      const x = rnd(20, W - 20), y = rnd(40, hh - 20), r = rnd(8, 22);
      if (x > SHAFT[0] - 50 && x < SHAFT[1] + 50) continue;
      const poly = Brush.deform(Brush.ellipse(x, y, r, r * 0.65, 10), 2, 0.12);
      Brush.watercolor(e, poly, GK.pick(['#a8a090', '#8c8478', '#c0b4a0']), { layers: 4, alpha: 0.25, amp: 0.1 });
      Brush.ink(e, poly.slice(0, 7), { width: 1.2, jitter: 0.4, color: '#4a3a2a', alpha: 0.45 });
    }
    const [a, b] = SHAFT;
    const sg = e.createLinearGradient(a, 0, b, 0);
    sg.addColorStop(0, '#5c6468'); sg.addColorStop(0.5, '#3a4248'); sg.addColorStop(1, '#565e62');
    e.fillStyle = sg; e.fillRect(a, 0, b - a, hh);
    const dk = e.createLinearGradient(0, 0, 0, hh);
    dk.addColorStop(0, 'rgba(20,26,34,0)'); dk.addColorStop(1, 'rgba(20,26,34,0.55)');
    e.fillStyle = dk; e.fillRect(a, 0, b - a, hh);
    for (let y = 8, r = 0; y < hh; y += 34, r++) {           // 石砖
      Brush.ink(e, [[a + 4, y], [b - 4, y + rnd(-2, 2)]], { width: 1.3, jitter: 0.4, color: '#1e2428', alpha: 0.45 });
      for (let x = a + (r % 2 ? 30 : 6); x < b; x += 48) Brush.ink(e, [[x, y], [x + rnd(-2, 2), y + 34]], { width: 1.1, jitter: 0.3, color: '#1e2428', alpha: 0.35 });
    }
    for (let i = 0; i < 10; i++) { const y = rnd(20, hh - 40), x = rnd(a + 20, b - 60); Brush.ink(e, [[x, y], [x + rnd(12, 30), y + rnd(4, 18)]], { width: 2.2, jitter: 0.5, color: '#5c7a4a', alpha: 0.45 }); }
    for (const x of [a, b]) {                // 井壁两侧的竖条石
      e.fillStyle = 'rgba(150,150,140,0.35)'; e.fillRect(x - 14, 0, 28, hh);
      Brush.ink(e, [[x - 14, 0], [x - 14, hh]], { width: 2, jitter: 0.6, color: '#2a2a26', alpha: 0.6 });
      Brush.ink(e, [[x + 14, 0], [x + 14, hh]], { width: 2, jitter: 0.6, color: '#2a2a26', alpha: 0.6 });
    }
    const wy = WATER - EXT;                  // 井水
    const wg = e.createLinearGradient(0, wy, 0, hh);
    wg.addColorStop(0, '#2c4a66'); wg.addColorStop(1, '#0e1a2a');
    e.fillStyle = wg; e.fillRect(a + 14, wy, b - a - 28, hh - wy);
    Brush.ink(e, [[a + 14, wy], [b - 14, wy]], { width: 2, jitter: 0.5, color: '#9fc0d8', alpha: 0.7 });
    e.globalCompositeOperation = 'destination-out';          // 上缘渐隐
    const fd = e.createLinearGradient(0, 0, 0, 110);
    fd.addColorStop(0, 'rgba(0,0,0,1)'); fd.addColorStop(1, 'rgba(0,0,0,0)');
    e.fillStyle = fd; e.fillRect(0, 0, W, 110);
    e.globalCompositeOperation = 'source-over';
    return c;
  }
  // 每只猴子的手的位置（第 i 只抓着上一只的尾巴尖 + 偏差 dx）
  function layout(st, t) {
    const out = []; let tx = CX;
    const sway = Math.sin(t * 2.2) * Math.min(1, Math.abs(st.tilt) / LIM) * 5;
    st.chain.forEach((m, i) => {
      m.vx += (m.dx - m.vx) * 0.15;
      const x = tx + m.vx + sway * (i + 1) / N, s = i % 2 ? -1 : 1;
      out.push({ x, y: KY + i * LINK, s });
      tx = x + TOFF * s;
    });
    return { pts: out, tx, ty: KY + st.chain.length * LINK };
  }
  function drawMonkey(g, x, y, s, rot, alpha) {
    if (!GK.fit(g, 'hang', 0, x - s * HOFF, y - 4, MH, { ay: 0, flip: s < 0, rot, alpha })) GK.stub(g, x, y + MH / 2, 60, '#a8703a', '猴');
  }
  function spawn(st) { st.cur = { x: CX, y: 0, vy: 0, drop: false, born: 0 }; st.state = 'swing'; }
  function splash(st, x) {
    st.rings.push({ x, t: 0 }); Sound.sfx.splash();
    GK.addDots(st, x, WATER - st.camY, ['#cfe4f2', '#ffffff', '#8fb6d4'], 12, 1.1);
  }

  function grab(st, dx, tx, ty) {
    const perfect = Math.abs(dx) <= PERF;
    if (perfect) { st.chain.forEach((m) => (m.dx *= 0.45)); dx = 0; st.perfects++; }
    st.chain.push({ dx, vx: dx });
    st.tilt = st.chain.reduce((s, m) => s + m.dx, 0);
    if (perfect) {
      Sound.sfx.sparkle(); GK.float(st, '正正好！', tx, ty - 60, '#c08a20');
      GK.addDots(st, tx, ty, ['#f6d77a', '#fff4c8', '#ffffff'], 18, 1.2); st.glowT = 0.8;
    } else { Sound.sfx.pop(); GK.float(st, Math.abs(dx) > 34 ? '有点歪…' : '抓住啦！', tx, ty - 60, Math.abs(dx) > 34 ? '#b06a20' : '#3f6f3a'); }
    if (Math.abs(st.tilt) > LIM) return snap(st);
    st.state = 'hold'; st.wait = 0.35;
  }
  // 歪太多：最下面几只猴子掉下去，命 -1
  function snap(st) {
    const L = layout(st, st.t).pts, k = Math.min(st.chain.length, 3);
    for (let i = 0; i < k; i++) { const p = L[L.length - 1 - i]; st.fallers.push({ x: p.x, y: p.y, vy: -120 - i * 40, rot: 0, vr: rnd(-3, 3), s: p.s }); }
    st.chain.splice(st.chain.length - k, k);
    st.tilt = st.chain.reduce((s, m) => s + m.dx, 0);
    if (Math.abs(st.tilt) > LIM * 0.5) { const f = (LIM * 0.5) / Math.abs(st.tilt); st.chain.forEach((m) => (m.dx *= f)); st.tilt *= f; }
    st.lives--; st.shake = 0.6; Sound.sfx.bang();
    GK.float(st, '太歪了，猴链断啦！', CX, L[Math.max(0, L.length - k - 1)].y + 40, UI.RED);
    st.state = 'hold'; st.wait = 1.1;
  }

  return {
    create() { const st = { chain: [], fallers: [], rings: [], lives: 3, tilt: 0, perfects: 0, camY: 0, t: 0, swing: Math.random() * 6, state: 'swing', wait: 0, shake: 0, glowT: 0, endT: 0, kd: false }; spawn(st); return st; },
    update(st, dt, inp, g, t) {
      ext = ext || makeExt();
      st.t += dt;
      const { pts, tx, ty } = layout(st, st.t);
      const om = 1.9 + st.chain.length * 0.11, A = Math.asin(AMP / VINE);
      // ---- 输入：点一下（或空格）松手 ----
      const jk = !!(inp.keys && (inp.keys[' '] || inp.keys.Enter || inp.keys.ArrowDown));
      const tap = (inp.pressed && !(inp.y < 92 && inp.x > 990)) || (jk && !st.kd);
      st.kd = jk;
      // ---- 推进 ----
      const c = st.cur;
      if (st.state === 'swing' && dt > 0) {
        st.swing += om * dt; c.born += dt;
        const th = A * Math.sin(st.swing), py = ty - 150 - VINE;
        c.x = CX + VINE * Math.sin(th); c.y = py + VINE * Math.cos(th); c.th = th; c.py = py;
        if (tap && c.born > 0.25) { st.state = 'drop'; c.vy = 0; c.th = 0; Sound.sfx.whoosh(); }
      } else if (st.state === 'drop') {
        c.vy += 1900 * dt; c.y += c.vy * dt;
        if (c.y >= ty) {
          const dx = c.x - tx;
          if (Math.abs(dx) <= GRAB) grab(st, dx, tx, ty);
          else {
            st.fallers.push({ x: c.x, y: c.y, vy: c.vy, rot: 0, vr: dx > 0 ? 2 : -2, s: 1 });
            st.lives--; st.shake = 0.3; Sound.sfx.bad(); GK.float(st, '没抓住尾巴！', c.x, ty - 40, UI.RED);
            st.state = 'hold'; st.wait = 0.9;
          }
        }
      } else if (st.state === 'hold') {
        st.wait -= dt;
        if (st.wait <= 0) {
          if (st.chain.length >= N) { st.state = 'moon'; st.endT = 0; splash(st, tx); Sound.sfx.gong(); }
          else if (st.lives <= 0) { st.state = 'lost'; st.endT = 0; }
          else spawn(st);
        }
      }
      for (const f of st.fallers) {
        f.vy += 1500 * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
        if (!f.sp && f.y > WATER - 40) { f.sp = 1; splash(st, f.x); }
      }
      st.fallers = st.fallers.filter((f) => f.y < WBOT + 100);
      for (const r of st.rings) r.t += dt;
      st.rings = st.rings.filter((r) => r.t < 1.6);
      st.shake = Math.max(0, st.shake - dt); st.glowT = Math.max(0, st.glowT - dt);
      const camT = Math.max(0, Math.min(CAMMAX, (st.state === 'moon' ? WATER : ty) - 430));
      st.camY += (camT - st.camY) * Math.min(1, dt * 3);
      // ---- 画 ----
      g.save();
      g.translate(st.shake ? rnd(-6, 6) * st.shake : 0, -Math.round(st.camY));
      GK.bg(g, 'hang');
      g.drawImage(ext, 0, EXT);
      // 井水里的月亮倒影
      const mw = st.state === 'moon' ? Math.min(1, st.endT / 0.8) : 0;
      GK.glow(g, CX, WATER + 60, 110, '255,240,190', 0.45 * (1 - mw * 0.7));
      g.save(); g.globalAlpha = 0.85 * (1 - mw * 0.75);
      g.fillStyle = '#fbf0c8'; g.beginPath(); g.ellipse(CX + Math.sin(st.t * 3) * mw * 14, WATER + 60, 44 * (1 + mw * 0.4), 15 * (1 - mw * 0.5), 0, 0, Math.PI * 2); g.fill(); g.restore();
      for (const r of st.rings) {
        g.strokeStyle = `rgba(220,236,250,${0.8 * (1 - r.t / 1.6)})`; g.lineWidth = 2.5;
        for (let j = 0; j < 2; j++) { const rr = 14 + (r.t * 70) + j * 22; g.beginPath(); g.ellipse(r.x, WATER + 6, rr * 1.4, rr * 0.35, 0, 0, Math.PI * 2); g.stroke(); }
      }
      // 老猴王倒挂在树枝上
      GK.fit(g, 'hang', 1, CX + 10, KTOP, KH, { ay: 0 }) || GK.stub(g, CX, KTOP + 90, 90, '#8a6a4a', '王');
      // 猴链：从上往下画，下面的手盖住上面的尾巴
      pts.forEach((p, i) => drawMonkey(g, p.x, p.y, p.s, Math.sin(st.t * 2 + i) * 0.015));
      // 目标：尾巴尖上的小金圈
      if (st.state === 'swing' || st.state === 'drop') {
        const k = 0.5 + 0.5 * Math.sin(st.t * 6);
        GK.glow(g, tx, ty, 34, '255,215,120', 0.35 + 0.25 * k);
        g.strokeStyle = 'rgba(240,190,80,0.9)'; g.lineWidth = 2.5; g.beginPath(); g.arc(tx, ty, 12 + k * 3, 0, Math.PI * 2); g.stroke();
      }
      if (st.glowT) GK.glow(g, tx, ty - 60, 140, '255,220,140', st.glowT * 0.6);
      // 荡来荡去的小猴
      if (st.state === 'swing' || st.state === 'drop') {
        if (st.state === 'swing') { Brush.ink(g, [[CX, c.py], [(CX + c.x) / 2 + c.th * 8, (c.py + c.y) / 2], [c.x, c.y - 2]], { width: 3, jitter: 0, color: '#4a6a2a', alpha: 0.85 }); }
        drawMonkey(g, c.x, c.y, 1, -(c.th || 0), Math.min(1, c.born * 4 + (st.state === 'drop' ? 1 : 0)));
      }
      for (const f of st.fallers) drawMonkey(g, f.x, f.y, f.s, f.rot, 1);
      GK.dots(g, st, dt, 260);
      GK.drawFloats(g, st, dt);
      g.restore();
      GK.finish(g);
      // ---- HUD ----
      GK.hud(g, `猴子 ${st.chain.length} / ${N} 只`);
      UI.drawCard(g, 40, 24, 170, 54, '#fbf3df'); GK.hearts(g, st.lives, 3, 85, 51);
      UI.drawCard(g, 40, 96, 220, 54, '#fbf3df');
      UI.text(g, '歪', 70, 123, 26, { color: UI.INK });
      const tp = st.tilt / LIM, bw = 140, bx = 96;
      GK.bar(g, bx, 115, bw, 16, 1, Math.abs(tp) > 0.7 ? 'rgba(192,57,43,0.35)' : 'rgba(120,160,90,0.3)');
      g.fillStyle = 'rgba(60,40,30,0.6)'; g.fillRect(bx + bw / 2 - 1, 110, 2, 26);
      g.fillStyle = Math.abs(tp) > 0.7 ? UI.RED : '#3f6f3a';
      g.beginPath(); g.arc(bx + bw / 2 + Math.max(-1, Math.min(1, tp)) * (bw / 2 - 6), 123, 8, 0, Math.PI * 2); g.fill();
      if (st.chain.length === 0 && st.state === 'swing' && st.lives === 3) {
        g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5);
        UI.text(g, '对准尾巴尖的小金圈，点一下小猴就松手！', W / 2, 668, 28, { color: UI.RED, stroke: 'rgba(255,250,235,0.92)', strokeW: 7 });
        g.globalAlpha = 1;
      }
      // ---- 结束 ----
      if (st.state === 'moon') {
        st.endT += dt;
        if (st.endT > 0.3 && st.endT < 0.35 && dt > 0) splash(st, tx + 30);
        g.globalAlpha = Math.min(1, st.endT * 2);
        UI.text(g, '捞到月亮啦……咦，月亮碎了？', W / 2, 200, 40, { color: '#2c4a66', stroke: 'rgba(255,250,235,0.95)', strokeW: 8 });
        if (st.endT > 0.8) UI.text(g, '原来是天上月亮的影子呀！', W / 2, 256, 34, { color: UI.RED, stroke: 'rgba(255,250,235,0.95)', strokeW: 7 });
        g.globalAlpha = 1;
        if (st.endT >= 1.6) { st.stars = st.lives; return 'win'; }
      } else if (st.state === 'lost') { st.endT += dt; if (st.endT > 0.6) return 'lose'; }
    },
  };
})();
