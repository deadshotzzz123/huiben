// 叶公好龙 · 真龙来了：叶公家大堂里的网格贪吃蛇。滑动/点龙头两侧/方向键转弯，吃龙珠变长，
// 屏风和龙画是障碍，每 5 颗快一档；叶公偶尔跑出来，抓到多长两节；长到 10 节过关，撞墙/撞障碍/咬尾巴就输。
// 挑战：无限模式，没有 10 节的终点，撞上就结束，记最长的龙身
Games.dragon = (() => {
  const { W, H, rnd } = GK;
  const C = 48, COLS = 22, ROWS = 10, OX = 112, OY = 124, WIN = 10;
  const D = { R: [1, 0], L: [-1, 0], U: [0, -1], D: [0, 1] }, ANG = { R: 0, D: Math.PI / 2, L: 0, U: -Math.PI / 2 };
  const OBS = [{ k: 3, c: 6, r: 1, w: 3, h: 2 }, { k: 3, c: 13, r: 7, w: 3, h: 2 }, { k: 4, c: 18, r: 2, w: 1, h: 2 }, { k: 4, c: 3, r: 7, w: 1, h: 2 }, { k: 4, c: 10, r: 3, w: 1, h: 2 }];
  const KEYS = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', a: 'L', d: 'R', w: 'U', s: 'D' };
  const cx = (c) => OX + c * C + C / 2, cy = (r) => OY + r * C + C / 2;
  const isObs = (c, r) => OBS.some((o) => c >= o.c && c < o.c + o.w && r >= o.r && r < o.r + o.h);
  let field = null, segs = null, tuft = null;

  // 场地：米色水彩底 + 隔格淡淡的席子块 + 障碍落脚的影子 + 毛笔边框，画一次缓存
  function makeField() {
    const c = Brush.canvas(W, H), f = c.getContext('2d');
    Brush.seed(2201);
    f.fillStyle = 'rgba(250,242,222,0.34)';
    Brush.fillPoly(f, Brush.deform(Brush.rect(OX - 12, OY - 12, COLS * C + 24, ROWS * C + 24, 60), 2, 0.012));
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
      f.fillStyle = (r + q) % 2 ? 'rgba(140,90,40,0.09)' : 'rgba(255,248,226,0.10)';
      Brush.fillPoly(f, Brush.deform(Brush.rect(OX + q * C + 3, OY + r * C + 3, C - 6, C - 6, 12), 2, 0.06));
    }
    for (const o of OBS) Brush.watercolor(f, Brush.ellipse(OX + (o.c + o.w / 2) * C, OY + (o.r + o.h) * C - 10, o.w * C * 0.55, 16, 14), '#4a2a14', { layers: 6, alpha: 0.12, amp: 0.2, edge: false });
    Brush.ink(f, Brush.rect(OX - 8, OY - 8, COLS * C + 16, ROWS * C + 16, 60), { closed: true, width: 2.4, jitter: 0.5, gaps: true, color: '#5a3420', alpha: 0.75 });
    return c;
  }
  // 龙身一节：青绿水彩 + 浅色肚皮 + 鳞片弧线 + 金色背鳍，两种颜色交替
  function makeSegs() {
    return ['#3e8c84', '#3a7ea0'].map((col, k) => {
      Brush.seed(77 + k * 13);
      const c = Brush.canvas(64, 64), s = c.getContext('2d');
      Brush.watercolor(s, Brush.ellipse(32, 32, 25, 23, 16), col, { layers: 9, alpha: 0.2, amp: 0.12 });
      Brush.watercolor(s, Brush.ellipse(32, 36, 15, 10, 12), '#bfe3c8', { layers: 5, alpha: 0.22, amp: 0.15, edge: false });
      s.strokeStyle = 'rgba(20,60,60,0.55)'; s.lineWidth = 1.6;
      for (const [x, y] of [[22, 22], [32, 20], [42, 22], [17, 32], [27, 31], [37, 31], [47, 32], [22, 41], [32, 42], [42, 41]]) { s.beginPath(); s.arc(x, y, 5, 0.2, Math.PI - 0.2); s.stroke(); }
      Brush.ink(s, Brush.ellipse(32, 32, 25, 23, 18), { closed: true, width: 1.8, jitter: 0.3, color: '#1f3f3c', alpha: 0.7 });
      s.fillStyle = '#e8b64a'; s.beginPath(); s.moveTo(32, 3); s.lineTo(39, 13); s.lineTo(25, 13); s.closePath(); s.fill();
      return c;
    });
  }
  // 尾巴尖：一簇金色火焰毛
  function makeTuft() {
    Brush.seed(515);
    const c = Brush.canvas(90, 70), s = c.getContext('2d');
    for (let i = 0; i < 4; i++) {
      const a = -0.6 + i * 0.4;
      Brush.watercolor(s, [[70, 35], [70 - Math.cos(a) * 30, 35 + Math.sin(a) * 30 - 8], [70 - Math.cos(a) * 62, 35 + Math.sin(a) * 50], [70 - Math.cos(a) * 30, 35 + Math.sin(a) * 30 + 8]], i % 2 ? '#e9a93a' : '#f3cf6a', { layers: 6, alpha: 0.25, amp: 0.15 });
    }
    return c;
  }
  const free = (st, c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS && !isObs(c, r) && !st.body.some((b) => b[0] === c && b[1] === r) && !(st.ye && st.ye.c === c && st.ye.r === r);
  function spot(st, far) {
    const h = st.body[0];
    for (let k = 0; k < 400; k++) {
      const c = (Math.random() * COLS) | 0, r = (Math.random() * ROWS) | 0;
      if (free(st, c, r) && Math.abs(c - h[0]) + Math.abs(r - h[1]) >= far && !(st.pearl && st.pearl.c === c && st.pearl.r === r)) return { c, r };
    }
    return null;
  }
  function want(st, d) {
    st.started = true;
    const last = st.q.length ? st.q[st.q.length - 1] : st.dir;
    if (d === last || (D[d][0] === -D[last][0] && D[d][1] === -D[last][1])) return;
    if (st.q.length < 2) { st.q.push(d); Sound.sfx.turn && Sound.sfx.turn(); }
  }

  function step(st) {
    if (st.q.length) st.dir = st.q.shift();
    const h = st.body[0], nc = h[0] + D[st.dir][0], nr = h[1] + D[st.dir][1];
    const tailFree = st.grow === 0 && st.body.length > 1;
    const hitBody = st.body.some((b, i) => b[0] === nc && b[1] === nr && !(tailFree && i === st.body.length - 1));
    if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || isObs(nc, nr) || hitBody) {
      st.over = 'lose'; st.endT = 0; st.shake = 0.5; Sound.sfx.bang();
      GK.float(st, nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS ? '撞到墙啦！' : hitBody ? '咬到尾巴啦！' : '撞上去啦！', cx(h[0]), cy(h[1]) - 40, UI.RED);
      return;
    }
    st.prev = st.body.map((b) => b.slice());
    st.body.unshift([nc, nr]);
    if (st.grow > 0) st.grow--; else st.body.pop();
    if (st.pearl && st.pearl.c === nc && st.pearl.r === nr) {
      st.eaten++; st.grow++; Sound.sfx.good();
      GK.addDots(st, cx(nc), cy(nr), ['#f6d77a', '#fff4c8', '#9fd6c8'], 12);
      GK.float(st, '+1', cx(nc), cy(nr) - 30, '#2f6f68');
      if (st.eaten % 5 === 0) { st.lv++; GK.float(st, '龙飞得更快啦！', W / 2, OY + 40, UI.RED); Sound.sfx.whoosh(); }
      st.pearl = spot(st, 3);
    }
    if (st.ye && st.ye.c === nc && st.ye.r === nr) catchYe(st);
    if (!st.ch && st.body.length + st.grow >= WIN) { st.over = 'win'; st.endT = 0; Sound.sfx.sparkle(); }
    if (st.ch) st.best = Math.max(st.best, st.body.length + st.grow);
  }
  function catchYe(st) {
    const y = st.ye; st.ye = null; st.grow += 2; st.caught++; st.yeT = rnd(10, 15);
    Sound.sfx.gong(); GK.addDots(st, cx(y.c), cy(y.r), ['#c0392b', '#f1d79a', '#ffffff'], 18, 1.3);
    GK.float(st, '抓到叶公啦！+2', cx(y.c), cy(y.r) - 40, UI.RED);
  }
  function moveYe(st) {
    const y = st.ye, h = st.body[0];
    const opts = Object.values(D).map(([dc, dr]) => [y.c + dc, y.r + dr]).filter(([c, r]) => free(st, c, r) && !(st.pearl && st.pearl.c === c && st.pearl.r === r));
    y.mt = 0;
    if (!opts.length) return;
    opts.sort((a, b) => Math.abs(b[0] - h[0]) + Math.abs(b[1] - h[1]) - Math.abs(a[0] - h[0]) - Math.abs(a[1] - h[1]));
    const [c, r] = Math.random() < 0.3 ? GK.pick(opts) : opts[0];
    if (c !== y.c) y.face = c > y.c ? 1 : -1;
    y.pc = y.c; y.pr = y.r; y.c = c; y.r = r;
  }

  return {
    challenge: { endless: true, goal: WIN, score: (st) => st.best, fmt: (n) => `龙身长到 ${n} 节` },
    create: (o = {}) => ({ ch: !!o.challenge, best: 3, body: [[4, 5], [3, 5], [2, 5]], prev: null, dir: 'R', q: [], grow: 0, eaten: 0, lv: 0, acc: 0, started: false, time: 0, yeT: rnd(7, 10), ye: null, caught: 0, pearl: { c: 10, r: 6 }, kd: {}, shake: 0 }),
    update(st, dt, inp, g, t) {
      field = field || makeField(); segs = segs || makeSegs(); tuft = tuft || makeTuft();
      const iv = Math.max(0.1, 0.24 - st.lv * 0.03);
      // ---- 输入 ----
      if (!st.over) {
        for (const k in KEYS) { const on = !!(inp.keys && inp.keys[k]); if (on && !st.kd[k]) want(st, KEYS[k]); st.kd[k] = on; }
        if (inp.pressed) st.sw = { x: inp.x, y: inp.y, moved: false };
        if (inp.down && st.sw) {
          const dx = inp.x - st.sw.x, dy = inp.y - st.sw.y;
          if (Math.hypot(dx, dy) > 34) { want(st, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U')); st.sw = { x: inp.x, y: inp.y, moved: true }; }
        }
        if (inp.released && st.sw) {
          if (!st.sw.moved) {   // 点一下：点在龙头哪一侧就往哪边拐
            const h = st.body[0], dx = st.sw.x - cx(h[0]), dy = st.sw.y - cy(h[1]), cur = st.q.length ? st.q[st.q.length - 1] : st.dir;
            if (D[cur][0]) want(st, dy < 0 ? 'U' : 'D'); else want(st, dx < 0 ? 'L' : 'R');
          }
          st.sw = null;
        }
      }
      // ---- 推进 ----
      if (st.started && !st.over) {
        st.time += dt; st.acc += dt;
        while (st.acc >= iv && !st.over) { st.acc -= iv; step(st); }
        st.yeT -= dt;
        if (!st.ye && st.yeT <= 0) { const p = spot(st, 7); if (p) { st.ye = { ...p, pc: p.c, pr: p.r, mt: 0, life: 8, face: 1 }; GK.float(st, '叶公跑出来了！', cx(p.c), cy(p.r) - 50, '#8a3a20'); Sound.sfx.pop(); } st.yeT = rnd(10, 15); }
        if (st.ye) {
          st.ye.life -= dt; st.ye.mt += dt;
          if (st.ye.mt > 0.45) { moveYe(st); const h = st.body[0]; if (st.ye && st.ye.c === h[0] && st.ye.r === h[1]) catchYe(st); }
          if (st.ye && st.ye.life <= 0) { st.ye = null; st.yeT = rnd(9, 13); }
        }
      }
      // ---- 画 ----
      GK.bg(g, 'dragon');
      st.shake = Math.max(0, st.shake - dt);
      g.save(); if (st.shake) g.translate(rnd(-8, 8) * st.shake, rnd(-5, 5) * st.shake);
      g.drawImage(field, 0, 0);
      const f = st.started && !st.over ? Math.min(1, st.acc / iv) : 1;
      const pts = st.body.map((b, i) => { const p = (st.prev && (st.prev[i] || st.prev[st.prev.length - 1])) || b; return [cx(p[0] + (b[0] - p[0]) * f), cy(p[1] + (b[1] - p[1]) * f)]; });
      // 龙珠
      if (st.pearl) { const px = cx(st.pearl.c), py = cy(st.pearl.r), b = Math.sin(t * 4); GK.glow(g, px, py, 46 + b * 6, '255,220,120', 0.55); GK.fit(g, 'dragon', 1, px, py - 2 + b * 2, 46) || GK.stub(g, px, py, 34, '#f3d070', '珠'); }
      // 龙身：先一笔粗墨脊梁连起来，再从尾到头一节节盖上鳞片
      g.save(); g.lineCap = g.lineJoin = 'round';
      g.strokeStyle = 'rgba(34,84,80,0.55)'; g.lineWidth = 34; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      g.restore();
      const n = pts.length;
      if (n > 1) { const [x0, y0] = pts[n - 1], [x1, y1] = pts[n - 2]; g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0)); g.drawImage(tuft, -78, -35); g.restore(); }
      for (let i = n - 1; i >= 1; i--) {
        const [x, y] = pts[i], [x1, y1] = pts[i - 1], s = 0.62 + 0.38 * (1 - i / Math.max(n, 6)) + Math.sin(t * 6 - i * 0.7) * 0.03;
        g.save(); g.translate(x, y); g.rotate(Math.atan2(y1 - y, x1 - x) + Math.PI / 2); g.scale(s, s); g.drawImage(segs[i % 2], -32, -32); g.restore();
      }
      // 障碍：屏风、龙画卷轴立在格子上
      for (const o of OBS) {
        const ox = OX + (o.c + o.w / 2) * C, oy = OY + (o.r + o.h) * C;
        if (o.k === 3) GK.fit(g, 'dragon', 3, ox, oy - 2, o.w * C + 12, { ay: 1 }) || GK.stub(g, ox, oy - 48, 80, '#c98a5a', '屏');
        else GK.fit(g, 'dragon', 4, ox, oy - 2, o.h * C + 10, { ay: 1 }) || GK.stub(g, ox, oy - 48, 60, '#d8c8a0', '画');
      }
      // 叶公
      if (st.ye) {
        const y = st.ye, k = Math.min(1, y.mt / 0.45), x = cx(y.pc + (y.c - y.pc) * k), yy = cy(y.pr + (y.r - y.pr) * k);
        g.globalAlpha = Math.max(0, Math.min(1, y.life * 2, (8 - y.life) * 4));
        GK.glow(g, x, yy, 50, '255,120,90', 0.25);
        GK.fit(g, 'dragon', 2, x, yy - 8 - Math.abs(Math.sin(t * 14)) * 5, 72, { flip: y.face < 0 }) || GK.stub(g, x, yy, 40, '#c0392b', '叶');
        g.globalAlpha = 1;
      }
      // 龙头
      const [hx, hy] = pts[0], dir = st.dir;
      const fx = hx + D[dir][0] * 12, fy = hy + D[dir][1] * 12;
      if (st.over === 'win') GK.glow(g, hx, hy, 120, '255,210,120', 0.5);
      GK.fit(g, 'dragon', 0, fx, fy, 104, { rot: ANG[dir] + Math.sin(t * 5) * 0.04, flip: dir === 'L' }) || GK.stub(g, hx, hy, 50, '#3e8c84', '龙');
      g.restore();
      GK.dots(g, st, dt, 120);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, st.ch ? `挑战 · 龙身 ${st.body.length + st.grow} 节` : `龙身 ${Math.min(WIN, st.body.length + st.grow)} / ${WIN} 节`);
      UI.drawCard(g, 40, 24, 190, 54, '#fbf3df');
      UI.text(g, `速度 ${st.lv + 1} 档`, 112, 51, 24, { color: UI.INK });
      GK.fit(g, 'dragon', 1, 196, 51, 34);
      if (!st.started) {
        g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5);
        UI.text(g, '滑一滑、点龙头两边或按方向键，小龙就出发！', W / 2, 668, 28, { color: UI.RED, stroke: 'rgba(255,250,235,0.92)', strokeW: 7 });
        g.globalAlpha = 1;
      }
      // ---- 结束 ----
      if (st.over) {
        st.endT += dt;
        if (st.over === 'win' && Math.random() < 0.3) GK.addDots(st, rnd(200, 1080), rnd(150, 550), ['#f6d77a', '#9fd6c8', '#ffffff'], 4);
        if (st.over === 'win' && st.endT > 1) { st.stars = st.time <= 40 ? 3 : st.time <= 65 ? 2 : 1; return 'win'; }
        if (st.over === 'lose' && st.endT > 1) return 'lose';
      }
    },
  };
})();
