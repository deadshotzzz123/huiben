// 女娲造人 · 捏泥人：按住沿虚线描出泥人的轮廓，描完泥人就活过来
Games.trace = (() => {
  const { W, H, ease } = GK;
  const CX = 560, TOP = 150, FH = 430, TOL = 46, AHEAD = 7;

  function points(i) {
    const m = SPRITES.trace[i], w = FH * (m.w / m.h);
    return m.outline.map(([u, v]) => [CX - w / 2 + u * w, TOP + v * FH]);
  }

  return {
    create: () => ({ fig: 0, pts: points(0), idx: 0, done: 0, alive: [], elapsed: 0 }),
    update(st, dt, inp, g, t) {
      GK.bg(g, 'trace');
      const P = st.pts, n = P.length;
      // 描线：手指离下一个点够近就往前走，允许跳过几个点
      // elapsed：只算描线的时间（成就“巧夺天工 / 慢工出细活”看它）
      if (!st.done) st.elapsed += dt;
      if (!st.done && inp.down) {
        for (let j = Math.min(n, st.idx + AHEAD); j > st.idx; j--) {
          const q = P[j % n];
          if (Math.hypot(inp.x - q[0], inp.y - q[1]) < TOL) {
            if (Math.floor(j / 8) > Math.floor(st.idx / 8)) Sound.sfx.note(Math.floor(j / 8) % 6);
            st.idx = j; break;
          }
        }
        if (st.idx >= n) { st.done = 0.001; Sound.sfx.sparkle(); GK.addDots(st, CX, TOP + FH / 2, ['#c9a35a', '#e9d8a0', '#ffffff', '#f2a6b4'], 30, 1.2); GK.float(st, '活过来啦！', CX, TOP - 10, '#3f7a3a'); }
      }
      // 泥人轮廓：虚点 + 已描的墨线
      if (!st.done) {
        g.fillStyle = 'rgba(110,80,50,0.5)';
        for (let i = 0; i < n; i++) { g.beginPath(); g.arc(P[i][0], P[i][1], 3.2, 0, Math.PI * 2); g.fill(); }
        if (st.idx > 0) {
          g.strokeStyle = '#4a3020'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round';
          g.beginPath(); g.moveTo(P[0][0], P[0][1]);
          for (let i = 1; i <= st.idx; i++) g.lineTo(P[i % n][0], P[i % n][1]);
          g.stroke();
          g.strokeStyle = 'rgba(160,110,60,0.5)'; g.lineWidth = 3; g.stroke();
        }
        const q = P[Math.min(st.idx, n - 1) % n], nq = P[Math.min(st.idx + 4, n) % n];
        const pr = 1 + 0.2 * Math.sin(t * 6);
        GK.glow(g, q[0], q[1], 40, '255,120,80', 0.5);
        g.strokeStyle = UI.RED; g.lineWidth = 3; g.beginPath(); g.arc(q[0], q[1], 16 * pr, 0, Math.PI * 2); g.stroke();
        // 方向小箭头
        const a = Math.atan2(nq[1] - q[1], nq[0] - q[0]);
        g.save(); g.translate(q[0] + Math.cos(a) * 30, q[1] + Math.sin(a) * 30); g.rotate(a);
        g.fillStyle = UI.RED; g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -7); g.lineTo(-6, 7); g.closePath(); g.fill(); g.restore();
        if (st.idx === 0) UI.text(g, '从这里开始描', q[0], q[1] - 40, 24, { color: UI.RED, stroke: 'rgba(255,250,235,0.9)', strokeW: 6 });
      } else if (st.fig < 3) {
        // 泥人活过来：淡入、弹一下
        st.done += dt;
        const k = ease(st.done / 0.7), hop = st.done > 0.7 ? Math.abs(Math.sin((st.done - 0.7) * 7)) * 20 : 0;
        Assets.draw(g, 'trace', st.fig, CX, TOP + FH - hop, FH * (0.9 + 0.1 * k), { alpha: k });
        if (st.done > 1.8) {
          st.alive.push(st.fig);
          st.fig++;
          if (st.fig < 3) { st.pts = points(st.fig); st.idx = 0; st.done = 0; }
        }
      }
      // 已经活过来的小泥人在左下角蹦蹦跳跳
      st.alive.forEach((f, i) => Assets.draw(g, 'trace', f, 110 + i * 110, 700 - Math.abs(Math.sin(t * 5 + i)) * 14, 140));
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `捏好泥人 ${st.alive.length} / 3`);
      if (!st.done) GK.bar(g, CX - 150, TOP + FH + 40, 300, 14, st.idx / n, '#c9a35a');
      if (st.alive.length >= 3) return 'win';
    },
  };
})();
