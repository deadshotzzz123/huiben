// 百鸟朝凤 · 分果子：看鸟儿头顶想吃的果子，点下面同样的果子送过去；点错果子扣一颗心
// 挑战模式（通关后解锁）：喂饱 30 只，鸟儿更没耐心、来得更勤
Games.feed = (() => {
  const { W, H, rnd, ease } = GK;
  const PERCH = [[300, 330], [560, 250], [820, 320], [1060, 240]];
  const FRUIT_X = [430, 570, 710, 850], FRUIT_Y = 640;
  let branch = null;
  // 每个落脚点一截墨笔树枝，鸟儿站上去不会悬空
  function branches() {
    if (branch) return branch;
    Brush.seed(41);
    branch = Brush.canvas(W, H);
    const bg = branch.getContext('2d');
    for (const [x, y] of PERCH) {
      const pts = [[x - 110, y + 14], [x - 40, y + 4], [x + 40, y + 6], [x + 100, y - 6]];
      Brush.ink(bg, pts, { width: 11, jitter: 0.6, color: '#5a3d26' });
      Brush.ink(bg, [[x + 40, y + 6], [x + 70, y - 22]], { width: 5, jitter: 0.4, color: '#5a3d26' });
      Brush.watercolor(bg, Brush.ellipse(x + 74, y - 26, 12, 6, 8, -0.6), '#8a9a4a', { layers: 8, alpha: 0.2, amp: 0.3 });
    }
    return branch;
  }

  return {
    challenge: { done: '30 只鸟儿都喂饱啦' },
    create: (o = {}) => {
      const ch = !!o.challenge;
      return { ch, goal: ch ? 30 : 12, spots: PERCH.map(([x, y], i) => ({ x, y, bird: null, cool: 0.4 + i * (ch ? 0.35 : 0.5) })), flying: [], fed: 0, lives: 3, shake: [0, 0, 0, 0], sent: [0, 0, 0, 0] };
    },
    update(st, dt, inp, g, t) {
      GK.bg(g, 'feed');
      g.drawImage(branches(), 0, 0);
      // 生成 / 更新鸟儿
      for (const p of st.spots) {
        if (!p.bird) {
          p.cool -= dt;
          if (p.cool <= 0 && st.fed < st.goal) {
            const max = st.ch ? Math.max(3, 6 - st.fed * 0.1) : Math.max(5, 9 - st.fed * 0.3);
            p.bird = { kind: (Math.random() * 4) | 0, want: (Math.random() * 4) | 0, pat: max, max, phase: 'in', k: 0 };
          }
          continue;
        }
        const b = p.bird;
        b.k += dt;
        if (b.phase === 'in' && b.k > 0.6) { b.phase = 'wait'; b.k = 0; }
        else if (b.phase === 'wait') {
          b.pat -= dt;
          if (b.pat <= 0) { b.phase = 'sad'; b.k = 0; st.lives--; Sound.sfx.bad(); GK.float(st, '饿跑了……', p.x, p.y - 150, UI.RED); }
        } else if ((b.phase === 'happy' || b.phase === 'sad') && b.k > 1) { p.bird = null; p.cool = st.ch ? rnd(0.3, 1) : rnd(0.5, 1.6); }
      }
      // 选果子：送对了飞过去；有鸟在等却点了没鸟要的果子，扣一颗心
      let pick = -1;
      if (inp.pressed) FRUIT_X.forEach((x, i) => { if (Math.abs(inp.x - x) < 62 && Math.abs(inp.y - FRUIT_Y) < 62) pick = i; });
      for (let i = 0; i < 4; i++) if (inp.keys && inp.keys[String(i + 1)]) { inp.keys[String(i + 1)] = false; pick = i; }
      for (let i = 0; i < 4; i++) st.sent[i] = Math.max(0, st.sent[i] - dt);
      if (pick >= 0) {
        const waiting = st.spots.filter((p) => p.bird && (p.bird.phase === 'wait' || p.bird.phase === 'in') && !st.flying.some((f) => f.spot === p));
        const c = waiting.filter((p) => p.bird.want === pick);
        if (c.length) { c.sort((a, b) => a.bird.pat - b.bird.pat); st.flying.push({ i: pick, spot: c[0], k: 0 }); st.sent[pick] = 0.35; Sound.sfx.whoosh(); }
        else if (st.sent[pick] > 0) { /* 手快连点了同一个果子：上一下已经送出去了，不算错 */ }
        else if (waiting.length) {
          st.shake[pick] = 0.4; st.lives--; Sound.sfx.bad();
          GK.float(st, '喂错了', FRUIT_X[pick], FRUIT_Y - 90, UI.RED);
        } else {
          st.shake[pick] = 0.4; Sound.sfx.bad();
          GK.float(st, '喂错了', FRUIT_X[pick], FRUIT_Y - 90, UI.RED);
        }
      }
      // 鸟儿 + 想吃的果子
      for (const p of st.spots) {
        const b = p.bird;
        if (!b) continue;
        let x = p.x, y = p.y, a = 1;
        if (b.phase === 'in') y -= (1 - ease(b.k / 0.6)) * 380;
        if (b.phase === 'wait') y += Math.sin(t * 3 + p.x) * 2;
        if (b.phase === 'happy') { y -= Math.abs(Math.sin(b.k * 9)) * 26 * (1 - b.k) + Math.max(0, b.k - 0.5) * 700; x += Math.max(0, b.k - 0.5) * 500; }
        if (b.phase === 'sad') { y += b.k * 120; x -= b.k * 200; a = 1 - b.k; }
        Assets.draw(g, 'feed', b.kind, x, y + 6, 118, { flip: p.x > 900, alpha: a });
        if (b.phase === 'wait' || b.phase === 'in') {
          const bx = x + 74, by = y - 150;
          UI.drawCard(g, bx - 48, by - 42, 96, 84, '#fbf3df');
          Assets.draw(g, 'feed', 4 + b.want, bx, by + 30, 62);
          if (b.phase === 'wait') {
            const r = b.pat / b.max;
            g.strokeStyle = r < 0.35 ? UI.RED : '#c9a35a'; g.lineWidth = 5; g.lineCap = 'round';
            g.beginPath(); g.arc(bx, by, 56, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r); g.stroke();
          }
        }
      }
      // 飞出去的果子
      for (const f of st.flying) {
        f.k += dt / 0.45;
        const x0 = FRUIT_X[f.i], y0 = FRUIT_Y - 20, x1 = f.spot.x + 20, y1 = f.spot.y - 50, k = Math.min(1, f.k);
        Assets.draw(g, 'feed', 4 + f.i, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 160, 56, { ay: 0.5, rot: k * 6 });
        if (f.k >= 1 && !f.done) {
          f.done = true;
          const b = f.spot.bird;
          if (b && (b.phase === 'wait' || b.phase === 'in')) {
            b.phase = 'happy'; b.k = 0; st.fed++;
            Sound.sfx.pop(); GK.addDots(st, f.spot.x, f.spot.y - 60, ['#d8473a', '#e9a93a', '#f2a6b4'], 14);
            GK.float(st, '吃饱啦', f.spot.x, f.spot.y - 160, '#3f7a3a');
          }
        }
      }
      st.flying = st.flying.filter((f) => !f.done);
      // 果篮按钮
      FRUIT_X.forEach((x, i) => {
        st.shake[i] = Math.max(0, st.shake[i] - dt);
        const dx = Math.sin(st.shake[i] * 40) * st.shake[i] * 20;
        UI.drawCard(g, x - 60 + dx, FRUIT_Y - 58, 120, 112, '#f1e2bf');
        Assets.draw(g, 'feed', 4 + i, x + dx, FRUIT_Y + 40, 86);
        UI.text(g, String(i + 1), x - 44 + dx, FRUIT_Y - 38, 18, { color: '#9a7a5a' });
      });
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `${st.ch ? '挑战 · ' : ''}喂饱 ${st.fed} / ${st.goal}`);
      GK.hearts(g, Math.max(0, st.lives), 3);
      if (st.lives <= 0) return 'lose';
      if (st.fed >= st.goal) {
        // 挑战按剩下几颗心给星；普通模式沿用绘本默认评分（用时 + 心）
        if (st.ch) st.stars = st.lives;
        return 'win';
      }
    },
  };
})();
