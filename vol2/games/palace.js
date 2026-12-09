// 大闹天宫 · 金棒闹天宫：左右移动筋斗云，接住弹跳的仙丹，把天宫砖瓦全打下来；蟠桃砖掉蟠桃，接住云变长
Games.palace = (() => {
  const { W, H, rnd, ease } = GK;
  const PY = 640, COLS = 10, ROWS = 5, BW = 92, BH = 40, BX = (W - COLS * BW) / 2, BY = 150;
  const TILE = ['#c0583e', '#d98a3a', '#e9b23a', '#7aa36a', '#5f8fb8'];
  let bricks = null;
  // 一块块琉璃瓦：每行一种颜色，带一条瓦当弧线
  function brickImg(i, peach) {
    const key = i + (peach ? 'p' : '');
    bricks = bricks || {};
    if (bricks[key]) return bricks[key];
    Brush.seed(900 + i * 7 + (peach ? 3 : 0));
    const c = Brush.canvas(BW + 8, BH + 8), bg = c.getContext('2d');
    Brush.watercolor(bg, Brush.rect(6, 6, BW - 4, BH - 4, 20), peach ? '#f2a6b4' : TILE[i], { layers: 10, alpha: 0.18, amp: 0.08 });
    Brush.ink(bg, Brush.rect(6, 6, BW - 4, BH - 4, 20), { closed: true, width: 1.3, jitter: 0.25, color: '#4a3424', alpha: 0.7 });
    bg.strokeStyle = 'rgba(74,52,36,0.45)'; bg.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { bg.beginPath(); bg.arc(20 + k * 28, BH + 4, 12, Math.PI, 0); bg.stroke(); }
    return (bricks[key] = c);
  }
  function peachIcon(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = '#f39aa8'; g.beginPath(); g.moveTo(0, 16); g.bezierCurveTo(-22, 10, -20, -16, 0, -12); g.bezierCurveTo(20, -16, 22, 10, 0, 16); g.fill();
    g.fillStyle = 'rgba(255,240,220,0.6)'; g.beginPath(); g.ellipse(-6, -2, 5, 8, -0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6a9a4a'; g.beginPath(); g.ellipse(8, -14, 8, 4, -0.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#7a3a2a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 16); g.bezierCurveTo(-22, 10, -20, -16, 0, -12); g.bezierCurveTo(20, -16, 22, 10, 0, 16); g.stroke();
    g.restore();
  }
  function level() {
    const b = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if ((r === 0 && (c < 2 || c > 7)) || (r === 1 && (c === 0 || c === 9))) continue;  // 屋顶的轮廓
      b.push({ r, c, x: BX + c * BW, y: BY + r * BH, hp: r === 0 ? 2 : 1, peach: Math.random() < 0.14 });
    }
    return b;
  }
  const newBall = (st) => ({ x: st.px, y: PY - 40, vx: 0, vy: 0, stuck: true });

  return {
    create() { const st = { px: 640, pw: 150, wide: 0, lives: 3, bricks: level(), drops: [], combo: 0, shake: 0, hits: 0 }; st.balls = [newBall(st)]; st.total = st.bricks.length; return st; },
    update(st, dt, inp, g, t) {
      GK.bg(g, 'palace');
      g.fillStyle = 'rgba(248,240,220,0.18)'; g.fillRect(0, 0, W, H);
      // 玉帝在上面急得直跺脚
      const left = st.bricks.length / st.total;
      GK.fit(g, 'palace', 0, 1190, 200 + Math.sin(t * (left < 0.5 ? 12 : 3)) * (left < 0.5 ? 4 : 2), 130);
      // 云的位置：跟手指/鼠标，或左右键
      if (inp.x >= 0 && dt > 0 && (inp.down || inp.x !== st.lastX)) st.px += (inp.x - st.px) * Math.min(1, dt * 18);
      st.lastX = inp.x;
      if (inp.keys && inp.keys.ArrowLeft) st.px -= 620 * dt;
      if (inp.keys && inp.keys.ArrowRight) st.px += 620 * dt;
      st.wide = Math.max(0, st.wide - dt);
      const pw = st.wide > 0 ? 230 : 150;
      st.pw += (pw - st.pw) * Math.min(1, dt * 6);
      st.px = Math.max(40 + st.pw / 2, Math.min(W - 40 - st.pw / 2, st.px));
      // 发球
      if ((inp.pressed || inp.jump) && st.balls.some((b) => b.stuck)) st.balls.forEach((b) => { if (b.stuck) { b.stuck = false; b.vx = rnd(-200, 200); b.vy = -520; Sound.sfx.jump(); } });
      // 球
      for (const b of st.balls) {
        if (b.stuck) { b.x = st.px; b.y = PY - 38; continue; }
        const steps = 3;
        for (let s = 0; s < steps; s++) {
          b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
          if (b.x < 40) { b.x = 40; b.vx = Math.abs(b.vx); }
          if (b.x > W - 40) { b.x = W - 40; b.vx = -Math.abs(b.vx); }
          if (b.y < 100) { b.y = 100; b.vy = Math.abs(b.vy); }
          // 云：按落点决定反弹角度
          if (b.vy > 0 && b.y > PY - 30 && b.y < PY + 10 && Math.abs(b.x - st.px) < st.pw / 2 + 12) {
            const k = (b.x - st.px) / (st.pw / 2), sp = Math.min(760, Math.hypot(b.vx, b.vy) * 1.015);
            b.vx = sp * Math.sin(k * 1.05); b.vy = -sp * Math.cos(k * 1.05); b.y = PY - 30; st.combo = 0;
            Sound.sfx.thunk();
          }
          for (const br of st.bricks) {
            if (br.dead || b.x < br.x - 14 || b.x > br.x + BW + 14 || b.y < br.y - 14 || b.y > br.y + BH + 14) continue;
            const ox = Math.min(b.x - br.x + 14, br.x + BW + 14 - b.x), oy = Math.min(b.y - br.y + 14, br.y + BH + 14 - b.y);
            if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
            hit(st, br);
            break;
          }
        }
        if (b.y > H + 30) b.dead = true;
      }
      st.bricks = st.bricks.filter((b) => !b.dead);
      st.balls = st.balls.filter((b) => !b.dead);
      st.maxBalls = Math.max(st.maxBalls || 0, st.balls.length);
      if (!st.balls.length) {
        st.lives--; Sound.sfx.bad(); st.shake = 0.3;
        if (st.lives > 0) { GK.float(st, '仙丹掉啦', st.px, PY - 80, UI.RED); st.balls = [newBall(st)]; }
      }
      // 掉落：蟠桃（云变长）、金丹（多一颗）
      for (const d of st.drops) {
        d.vy += 500 * dt; d.y += d.vy * dt; d.rot += dt * 2;
        if (d.y > PY - 30 && d.y < PY + 20 && Math.abs(d.x - st.px) < st.pw / 2 + 20) {
          d.dead = true;
          if (d.kind === 'peach') { st.wide = 12; GK.float(st, '吃蟠桃，云变长！', d.x, PY - 90, '#3f7a3a'); Sound.sfx.drink(); }
          else { const b0 = st.balls[0]; if (b0) st.balls.push({ x: b0.x, y: b0.y, vx: -b0.vx || 220, vy: b0.vy || -480, stuck: b0.stuck }); GK.float(st, '分身术！', d.x, PY - 90, UI.RED); Sound.sfx.sparkle(); }
        }
        if (d.y > H + 40) d.dead = true;
      }
      st.drops = st.drops.filter((d) => !d.dead);
      // 画
      st.shake = Math.max(0, st.shake - dt);
      g.save(); if (st.shake) g.translate(rnd(-6, 6) * st.shake * 3, 0);
      for (const br of st.bricks) {
        g.globalAlpha = br.hp > 1 ? 1 : 0.92;
        g.drawImage(brickImg(br.r, br.peach), br.x - 4, br.y - 4);
        if (br.peach) peachIcon(g, br.x + BW / 2, br.y + BH / 2, 0.75);
        if (br.hp > 1) GK.glow(g, br.x + BW / 2, br.y + BH / 2, 30, '255,220,120', 0.25);
        g.globalAlpha = 1;
      }
      g.restore();
      for (const d of st.drops) d.kind === 'peach' ? peachIcon(g, d.x, d.y, 1.3) : pill(g, d.x, d.y, 14, t);
      // 筋斗云 + 悟空
      cloud(g, st.px, PY, st.pw, t);
      if (!GK.fit(g, 'palace', 1, st.px, PY - 62, 120)) GK.stub(g, st.px, PY - 50, 60, '#e9b23a', '猴');
      for (const b of st.balls) pill(g, b.x, b.y, 13, t);
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `打下砖瓦 ${st.total - st.bricks.length} / ${st.total}`);
      GK.hearts(g, st.lives, 3);
      if (st.balls.some((b) => b.stuck)) UI.text(g, '点一下，发射仙丹！', 640, 560, 28, { color: UI.RED, stroke: 'rgba(255,250,235,0.9)', strokeW: 6 });
      if (!st.bricks.length) { st.stars = st.lives >= 3 ? 3 : st.lives === 2 ? 2 : 1; return 'win'; }
      if (st.lives <= 0) return 'lose';
    },
  };

  function hit(st, br) {
    br.hp--; st.combo++; st.hits++;
    Sound.sfx.note(Math.min(5, st.combo));
    GK.addDots(st, br.x + BW / 2, br.y + BH / 2, [TILE[br.r], '#f1d79a', '#ffffff'], 8);
    if (br.hp > 0) return;
    br.dead = true;
    if (br.peach) st.drops.push({ kind: 'peach', x: br.x + BW / 2, y: br.y + BH / 2, vy: 0, rot: 0 });
    else if (Math.random() < 0.07) st.drops.push({ kind: 'pill', x: br.x + BW / 2, y: br.y + BH / 2, vy: 0, rot: 0 });
    if (st.combo >= 4) GK.float(st, `连打 ${st.combo}！`, br.x + BW / 2, br.y + 60, UI.RED);
  }
  function pill(g, x, y, r, t) {
    GK.glow(g, x, y, r * 2.6, '255,200,90', 0.5);
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.6, '#f0b63a'); gr.addColorStop(1, '#b8741e');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  function cloud(g, x, y, w, t) {
    g.save();
    for (let i = 0; i < 6; i++) {
      const k = i / 5 - 0.5, cx = x + k * w * 0.85, cy = y - 6 + Math.sin(t * 3 + i) * 2;
      g.fillStyle = i % 2 ? 'rgba(255,236,170,0.9)' : 'rgba(255,248,220,0.95)';
      g.beginPath(); g.ellipse(cx, cy, w * 0.16, 16, 0, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(200,150,60,0.7)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y, w / 2, 14, 0, 0, Math.PI); g.stroke();
    g.restore();
  }
})();
