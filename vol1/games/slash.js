// 盘古开天辟地 · 劈开混沌：划过一团团混沌把它劈开，轻的上升成天，重的下沉成地
Games.slash = (() => {
  const { W, H, rnd, ease } = GK;
  const GOAL = 15, TIME = 50;

  // 线段到圆心的距离
  function segDist(ax, ay, bx, by, cx, cy) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const k = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / l2));
    return Math.hypot(ax + dx * k - cx, ay + dy * k - cy);
  }
  // 沿劈开方向，画精灵的一半
  function half(g, b, side, a) {
    const m = SPRITES.slash[1], im = Assets.get(m.src);
    if (!im) return;
    g.save(); g.translate(b.x, b.y); g.rotate(b.ang);
    g.beginPath(); g.rect(-b.r * 1.3, side < 0 ? -b.r * 1.3 : 0, b.r * 2.6, b.r * 1.3); g.clip();
    g.rotate(-b.ang + b.rot); g.globalAlpha *= a;
    const h = b.r * 2.2, w = h * (m.w / m.h);
    g.drawImage(im, -w / 2, -h / 2, w, h);
    g.restore();
  }

  return {
    create: () => ({ balls: [], halves: [], spawn: 0.4, score: 0, time: TIME, trail: [], last: null }),
    update(st, dt, inp, g, t) {
      GK.bg(g, 'slash');
      const p = Math.min(1, st.score / GOAL);
      // 天越来越亮，地越来越厚
      const sky = g.createLinearGradient(0, 0, 0, 320);
      sky.addColorStop(0, `rgba(215,232,250,${0.75 * p})`); sky.addColorStop(1, 'rgba(215,232,250,0)');
      g.fillStyle = sky; g.fillRect(0, 0, W, 320);
      const eh = 40 + 140 * p, earth = g.createLinearGradient(0, H - eh, 0, H);
      earth.addColorStop(0, 'rgba(150,110,60,0)'); earth.addColorStop(0.35, `rgba(150,110,60,${0.3 + 0.5 * p})`); earth.addColorStop(1, `rgba(110,80,45,${0.4 + 0.5 * p})`);
      g.fillStyle = earth; g.fillRect(0, H - eh, W, eh);
      Assets.draw(g, 'slash', 0, 1120, 712, 300, { alpha: 0.95 });
      st.time -= dt;
      // 混沌团从下面抛上来
      st.spawn -= dt;
      if (st.spawn <= 0 && st.balls.length < 6) {
        const x = rnd(220, 1000);
        st.balls.push({ x, y: H + 80, vx: (640 - x) * rnd(0.15, 0.45), vy: -rnd(620, 800), r: rnd(62, 84), rot: rnd(0, 6), vr: rnd(-1.5, 1.5) });
        st.spawn = rnd(0.6, 1.1);
      }
      for (const b of st.balls) {
        b.vy += 520 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
        GK.glow(g, b.x, b.y, b.r * 1.4, '120,90,170', 0.25);
        Assets.draw(g, 'slash', 1, b.x, b.y, b.r * 2.2, { ay: 0.5, rot: b.rot });
      }
      // 划痕：按住拖，或者鼠标快速划过
      const cur = inp.x >= 0 ? [inp.x, inp.y] : null;
      if (cur && st.last && dt > 0) {
        const sp = Math.hypot(cur[0] - st.last[0], cur[1] - st.last[1]) / dt;
        if (inp.down || sp > 1600) {
          st.trail.push({ x: cur[0], y: cur[1], k: 0 });
          for (const b of st.balls) {
            if (b.cut || segDist(st.last[0], st.last[1], cur[0], cur[1], b.x, b.y) > b.r * 0.85) continue;
            b.cut = true; st.score++;
            // 连劈：上一刀不到 0.4 秒又劈中，算一串
            st.chain = st.cutAt !== undefined && st.cutAt - st.time < 0.4 ? st.chain + 1 : 1;
            st.cutAt = st.time; st.maxChain = Math.max(st.maxChain || 0, st.chain);
            const ang = Math.atan2(cur[1] - st.last[1], cur[0] - st.last[0]);
            st.halves.push({ ...b, ang, side: -1, k: 0 }, { ...b, ang, side: 1, k: 0 });
            Sound.sfx.slash();
            GK.addDots(st, b.x, b.y, ['#ffe9a0', '#ffffff', '#a080c0'], 18, 1.2);
            GK.float(st, st.score % 2 ? '轻的上升' : '重的下沉', b.x, b.y - b.r - 20, '#f7e7b0');
          }
        }
      }
      st.last = cur;
      st.balls = st.balls.filter((b) => !b.cut && b.y < H + 140);
      // 劈开的两半：轻的发亮往上飘，重的变暗往下沉
      for (const h of st.halves) {
        h.k += dt;
        const light = h.side < 0;
        h.x += -Math.sin(h.ang) * h.side * 60 * dt;
        h.y += (light ? -1 : 1) * (100 + h.k * 200) * dt;
        if (light) GK.glow(g, h.x, h.y, h.r * 1.5, '255,245,210', 0.6 * (1 - h.k / 1.2));
        half(g, h, h.side, Math.max(0, 1 - h.k / 1.2) * (light ? 0.6 : 1));
      }
      st.halves = st.halves.filter((h) => h.k < 1.2);
      // 刀光
      for (const q of st.trail) q.k += dt;
      st.trail = st.trail.filter((q) => q.k < 0.18);
      if (st.trail.length > 1) {
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
        for (let i = 1; i < st.trail.length; i++) {
          const a = st.trail[i - 1], b = st.trail[i];
          g.strokeStyle = `rgba(255,236,170,${0.9 * (1 - b.k / 0.18)})`; g.lineWidth = 2 + 12 * (i / st.trail.length);
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
        g.restore();
      }
      GK.dots(g, st, dt, 120);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `劈开混沌 ${st.score} / ${GOAL}`);
      UI.drawCard(g, 40, 30, 150, 46, '#fbf3df');
      UI.text(g, `时间 ${Math.max(0, Math.ceil(st.time))}`, 115, 53, 24, { color: st.time < 10 ? UI.RED : UI.INK });
      if (st.score >= GOAL) return 'win';
      if (st.time <= 0) return 'lose';
    },
  };
})();
