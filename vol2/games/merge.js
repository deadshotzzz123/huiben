// 八仙过海 · 八宝合一：往宝海里丢法宝，两个一样的碰在一起合成下一件，合出宝葫芦就过关
Games.merge = (() => {
  const { W, H, rnd, ease } = GK;
  const L = 420, R = 860, FLOOR = 660, TOP = 150, LINE = 200, AIM_Y = 112;
  const RAD = [24, 31, 39, 48, 58, 70, 84, 100];
  const NAME = ['玉板', '玉笛', '花篮', '荷花', '渔鼓', '宝剑', '芭蕉扇', '宝葫芦'];
  const WHO = ['曹国舅', '韩湘子', '蓝采和', '何仙姑', '张果老', '吕洞宾', '汉钟离', '铁拐李'];
  const COL = ['#7fb08a', '#5fa39a', '#e2a24a', '#e78fa6', '#b88a5a', '#7d93c8', '#c9a35a', '#c0583e'];
  const orbs = [];
  // 每件法宝外面一圈淡淡的宝光，碰撞按圆算，看起来也是圆的
  function orb(i) {
    if (orbs[i]) return orbs[i];
    Brush.seed(300 + i);
    const r = RAD[i], c = Brush.canvas(r * 2 + 16, r * 2 + 16), cg = c.getContext('2d');
    Brush.watercolor(cg, Brush.ellipse(r + 8, r + 8, r, r, 20), COL[i], { layers: 10, alpha: 0.12, amp: 0.12 });
    Brush.ink(cg, Brush.ellipse(r + 8, r + 8, r - 1, r - 1, 28), { closed: true, width: 1.3, jitter: 0.2, color: '#5a4030', alpha: 0.55 });
    return (orbs[i] = c);
  }
  function drawItem(g, i, x, y, rot, s = 1) {
    const r = RAD[i] * s;
    g.save(); g.translate(x, y); g.scale(s, s);
    g.drawImage(orb(i), -RAD[i] - 8, -RAD[i] - 8);
    g.restore();
    if (!GK.fit(g, 'merge', i, x, y, r * 1.7, { rot })) GK.stub(g, x, y, r * 1.4, COL[i], NAME[i][0]);
  }
  const nextKind = () => { const r = Math.random(); return r < 0.3 ? 0 : r < 0.6 ? 1 : r < 0.85 ? 2 : 3; };
  let tub = null;
  function tubCanvas() {
    if (tub) return tub;
    Brush.seed(501);
    tub = Brush.canvas(W, H);
    const tg = tub.getContext('2d');
    Brush.watercolor(tg, Brush.rect(L, TOP, R - L, FLOOR - TOP, 40), '#6fb3b8', { layers: 14, alpha: 0.07, amp: 0.05 });
    Brush.ink(tg, [[L - 6, TOP - 10], [L - 6, FLOOR + 6], [R + 6, FLOOR + 6], [R + 6, TOP - 10]], { width: 6, jitter: 0.5, color: '#4a3424' });
    return tub;
  }

  return {
    create: () => ({ items: [], cur: nextKind(), next: nextKind(), ax: 640, cool: 0, drops: 0, seen: [true], danger: 0, best: 0, won: 0 }),
    update(st, dt, inp, g, t) {
      GK.bg(g, 'merge');
      g.fillStyle = 'rgba(248,240,220,0.25)'; g.fillRect(0, 0, W, H);
      g.drawImage(tubCanvas(), 0, 0);
      // 瞄准：跟着手指/鼠标，或用左右键
      const rc = RAD[st.cur];
      if (inp.x >= 0 && dt > 0) st.ax += (inp.x - st.ax) * Math.min(1, dt * 14);
      if (inp.keys && inp.keys.ArrowLeft) st.ax -= 420 * dt;
      if (inp.keys && inp.keys.ArrowRight) st.ax += 420 * dt;
      // 手机上是点哪儿落哪儿
      if (inp.pressed && inp.x >= L - 60 && inp.x <= R + 60) st.ax = inp.x;
      st.ax = Math.max(L + rc, Math.min(R - rc, st.ax));
      st.cool -= dt;
      if ((inp.pressed || inp.jump) && st.cool <= 0 && !st.won) {
        st.items.push({ k: st.cur, x: st.ax, y: AIM_Y, vx: 0, vy: 0, rot: 0, age: 0, pop: 0 });
        st.cur = st.next; st.next = nextKind(); st.cool = 0.55; st.drops++;
        Sound.sfx.whoosh();
      }
      // 物理：分几小步，重力 + 圆和圆互相推开 + 碰壁
      const N = 4, h = dt / N;
      for (let s = 0; s < N; s++) {
        for (const a of st.items) {
          a.vy += 1500 * h; a.x += a.vx * h; a.y += a.vy * h; a.age += h;
          const r = RAD[a.k];
          if (a.x - r < L) { a.x = L + r; a.vx *= -0.2; }
          if (a.x + r > R) { a.x = R - r; a.vx *= -0.2; }
          if (a.y + r > FLOOR) { a.y = FLOOR - r; a.vy *= -0.1; a.vx *= 0.96; }
        }
        for (let i = 0; i < st.items.length; i++) for (let j = i + 1; j < st.items.length; j++) {
          const a = st.items[i], b = st.items[j];
          if (a.dead || b.dead) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, min = RAD[a.k] + RAD[b.k];
          if (d >= min) continue;
          if (a.k === b.k && a.k < 7) { merge(st, a, b); continue; }
          const nx = dx / d, ny = dy / d, ma = RAD[a.k] ** 2, mb = RAD[b.k] ** 2, over = min - d;
          a.x -= nx * over * mb / (ma + mb); a.y -= ny * over * mb / (ma + mb);
          b.x += nx * over * ma / (ma + mb); b.y += ny * over * ma / (ma + mb);
          const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rv < 0) {
            const imp = -1.15 * rv / (1 / ma + 1 / mb);
            a.vx -= imp * nx / ma; a.vy -= imp * ny / ma; b.vx += imp * nx / mb; b.vy += imp * ny / mb;
          }
          a.rot += (a.vx * h) / RAD[a.k]; b.rot += (b.vx * h) / RAD[b.k];
        }
        st.items = st.items.filter((a) => !a.dead);
      }
      // 越过红线太久就输
      const over = st.items.some((a) => a.age > 1.6 && a.y - RAD[a.k] < LINE && Math.abs(a.vy) < 80);
      st.danger = over ? st.danger + dt : Math.max(0, st.danger - dt * 2);
      const flash = st.danger > 0 ? 0.5 + 0.5 * Math.sin(t * 14) : 0;
      g.strokeStyle = `rgba(184,57,42,${0.35 + flash * 0.5})`; g.lineWidth = 3; g.setLineDash([14, 10]);
      g.beginPath(); g.moveTo(L, LINE); g.lineTo(R, LINE); g.stroke(); g.setLineDash([]);
      // 瞄准线 + 手上的法宝
      if (!st.won) {
        g.strokeStyle = 'rgba(90,64,48,0.35)'; g.lineWidth = 2; g.setLineDash([6, 10]);
        g.beginPath(); g.moveTo(st.ax, AIM_Y + rc); g.lineTo(st.ax, FLOOR); g.stroke(); g.setLineDash([]);
        drawItem(g, st.cur, st.ax, AIM_Y + Math.sin(t * 3) * 3, 0, st.cool > 0 ? 1 - Math.max(0, st.cool) / 0.55 * 0.6 : 1);
      }
      for (const a of st.items) { a.pop = Math.min(1, a.pop + dt * 5); drawItem(g, a.k, a.x, a.y, a.rot, 0.7 + 0.3 * ease(a.pop) + (a.pop < 1 ? Math.sin(a.pop * Math.PI) * 0.15 : 0)); }
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      panels(g, st, t);
      if (st.won) { st.won -= dt; if (st.won <= 0) { st.stars = st.drops <= 58 ? 3 : st.drops <= 75 ? 2 : 1; return 'win'; } }
      if (st.danger > 2.2) return 'lose';
    },
  };

  function merge(st, a, b) {
    a.dead = b.dead = true;
    const k = a.k + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    st.items.push({ k, x, y, vx: (a.vx + b.vx) / 2, vy: Math.min(a.vy, b.vy) - 120, rot: 0, age: 2, pop: 0 });
    Sound.sfx.note(k); GK.addDots(st, x, y, [COL[k], '#ffffff', '#f1d79a'], 10 + k * 2);
    if (!st.seen[k]) { st.seen[k] = true; GK.float(st, `${WHO[k]}的${NAME[k]}！`, x, y - RAD[k] - 20, UI.RED); Sound.sfx.sparkle(); }
    st.best = Math.max(st.best, k);
    if (k === 7 && !st.won) { st.won = 1.4; Sound.sfx.gong(); }
  }
  // 左边：下一个；右边：八件法宝图谱，合出过的亮起来
  function panels(g, st, t) {
    UI.drawCard(g, 110, 150, 200, 190, '#fbf3df');
    UI.text(g, '下一个', 210, 182, 24, { color: '#8a6a4a' });
    drawItem(g, st.next, 210, 262, 0, 0.9);
    UI.drawCard(g, 950, 110, 250, 560, '#fbf3df');
    UI.text(g, '八仙法宝', 1075, 140, 26, { color: UI.INK });
    for (let i = 0; i < 8; i++) {
      const y = 190 + i * 60, on = st.seen[i];
      g.globalAlpha = on ? 1 : 0.28;
      if (!GK.fit(g, 'merge', i, 1000, y, 46)) GK.stub(g, 1000, y, 36, COL[i], NAME[i][0]);
      UI.text(g, on ? NAME[i] : '？？', 1100, y - 9, 22, { color: on ? UI.INK : '#8a7a6a' });
      UI.text(g, WHO[i], 1100, y + 16, 16, { color: '#8a6a4a' });
      g.globalAlpha = 1;
      if (i < 7) UI.text(g, '↓', 1000, y + 31, 14, { color: '#b8a68c' });
    }
    GK.hud(g, `合出宝葫芦  已投 ${st.drops}`);
  }
})();
