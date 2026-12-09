// 精卫填海 · 衔石填海：飞回西山衔石子，飞到海上发光处点击放下，躲开浪花
Games.stone = (() => {
  const { W, H, rnd, ease } = GK;
  const SEA = 470, CLIFF = 250, GOAL = 8, TIME = 100;
  const newTarget = () => ({ x: rnd(520, 1150), vx: rnd(-30, 30) });

  return {
    create: () => ({ bx: 640, by: 260, vx: 0, carry: false, hold: 0, stun: 0, drop: null, target: newTarget(), waves: [], waveT: 2, score: 0, time: TIME, pile: [] }),
    update(st, dt, inp, g, t) {
      GK.bg(g, 'stone');
      st.time -= dt;
      // 鸟跟着鼠标飞
      if (inp.x >= 0 && st.stun <= 0) {
        const tx = Math.max(60, Math.min(W - 60, inp.x)), ty = Math.max(110, Math.min(SEA - 40, inp.y));
        const nx = st.bx + (tx - st.bx) * Math.min(1, dt * 5);
        st.vx = dt ? (nx - st.bx) / dt : 0; st.bx = nx;
        st.by += (ty - st.by) * Math.min(1, dt * 5);
      }
      st.stun = Math.max(0, st.stun - dt);
      // 在西山上空停一下就衔起石子
      const overCliff = st.bx < CLIFF;
      if (!st.carry && overCliff) { st.hold += dt; if (st.hold > 0.25) { st.carry = true; st.hold = 0; Sound.sfx.click(); GK.addDots(st, st.bx, st.by, ['#ffe9a0', '#ffffff'], 10, 0.6); } }
      if (!st.carry && !overCliff) { st.hold = 0; GK.glow(g, 140, 300, 120, '255,230,150', 0.25 + 0.15 * Math.sin(t * 4)); UI.text(g, '回西山衔石子', 140, 220, 24, { color: '#3f6a3a', stroke: 'rgba(255,250,235,0.9)', strokeW: 6 }); }
      if (inp.pressed && st.carry && !overCliff && !st.drop) { st.carry = false; st.drop = { x: st.bx + 18, y: st.by + 26, vx: st.vx * 0.3, vy: 0 }; Sound.sfx.whoosh(); }
      // 目标光圈
      const tg = st.target;
      tg.x += tg.vx * dt; if (tg.x < 480 || tg.x > 1180) tg.vx *= -1;
      const pr = 1 + 0.08 * Math.sin(t * 5);
      GK.glow(g, tg.x, SEA + 10, 90, '255,215,120', 0.5);
      g.strokeStyle = 'rgba(255,230,150,0.95)'; g.lineWidth = 4;
      g.beginPath(); g.ellipse(tg.x, SEA + 10, 62 * pr, 18 * pr, 0, 0, Math.PI * 2); g.stroke();
      // 填起来的小岛
      for (const p of st.pile) Assets.draw(g, 'stone', 1, p.x, p.y, 34, { ay: 0.5, rot: p.r });
      // 下落的石子
      if (st.drop) {
        const d = st.drop;
        d.vy += 1100 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
        Assets.draw(g, 'stone', 1, d.x, d.y, 30, { ay: 0.5 });
        if (d.y >= SEA + 8) {
          Sound.sfx.splash();
          GK.addDots(st, d.x, SEA, ['#4b8ec0', '#9ad0f0', '#ffffff'], 16, 0.9);
          if (Math.abs(d.x - tg.x) < 72) {
            st.score++;
            st.pile.push({ x: 820 + rnd(-90, 90) * (1 - st.pile.length / 12), y: SEA + 60 - st.pile.length * 5 + rnd(-6, 6), r: rnd(0, 6) });
            GK.float(st, '扑通！填进去了', tg.x, SEA - 60, '#2f5f88');
            st.target = newTarget();
          } else GK.float(st, '没投中', d.x, SEA - 50, UI.RED);
          st.drop = null;
        }
      }
      // 浪花：从海里卷起来，碰到精卫会把石子打掉
      st.waveT -= dt;
      if (st.waveT <= 0) { st.waves.push({ x: rnd(420, 1180), k: 0 }); st.waveT = rnd(1.6, 3.2) - st.score * 0.1; }
      for (const w of st.waves) {
        w.k += dt / 2.2;
        const h = Math.sin(Math.min(1, w.k) * Math.PI) * 250;
        if (h > 10) Assets.draw(g, 'stone', 2, w.x, SEA + 50, h + 40, { sy: 1 });
        if (st.stun <= 0 && Math.abs(st.bx - w.x) < 80 && st.by > SEA + 50 - h * 0.9) {
          st.stun = 1; st.carry = false; Sound.sfx.splash(); GK.float(st, '被浪打到了！', st.bx, st.by - 60, UI.RED);
        }
      }
      st.waves = st.waves.filter((w) => w.k < 1);
      // 精卫
      const flap = Math.sin(t * 14) * 0.08;
      Assets.draw(g, 'stone', 0, st.bx, st.by, 96, { ay: 0.5, flip: st.vx < -20, rot: st.stun > 0 ? st.stun * 8 : flap });
      if (st.carry) Assets.draw(g, 'stone', 1, st.bx + (st.vx < -20 ? -30 : 30), st.by + 18, 26, { ay: 0.5 });
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `填海 ${st.score} / ${GOAL}`);
      UI.drawCard(g, 40, 30, 150, 46, '#fbf3df');
      UI.text(g, `时间 ${Math.max(0, Math.ceil(st.time))}`, 115, 53, 24, { color: st.time < 15 ? UI.RED : UI.INK });
      if (st.score >= GOAL) return 'win';
      if (st.time <= 0) return 'lose';
    },
  };
})();
