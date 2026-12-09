// 牛郎织女 · 连星搭鹊桥：按住拖过相邻同色星星，连到三颗以上松手，星星变成喜鹊飞去搭桥
Games.bridge = (() => {
  const { W, H, rnd, ease } = GK;
  const COLS = 8, ROWS = 5, CELL = 78, OX = (W - COLS * CELL) / 2 + CELL / 2, OY = 318;
  const COL = ['#f2c14e', '#e78fa6', '#7fb0d8', '#8fc79a', '#c7a2e0'];
  const GOAL = 80, MOVES = 20, BX0 = 230, BX1 = 1050, BY = 190;
  const stars = [];
  function starImg(c) {
    if (stars[c]) return stars[c];
    Brush.seed(1400 + c);
    const s = Brush.canvas(70, 70), sg = s.getContext('2d'), p = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 13 : 28; p.push([35 + Math.cos(a) * r, 35 + Math.sin(a) * r]); }
    Brush.watercolor(sg, p, COL[c], { layers: 12, alpha: 0.2, amp: 0.15 });
    Brush.ink(sg, p, { closed: true, width: 1.4, jitter: 0.25, color: '#4a3a5a', alpha: 0.7 });
    return (stars[c] = s);
  }
  const pos = (c, r) => [OX + c * CELL, OY + r * CELL];
  const rndColor = () => (Math.random() * COL.length) | 0;
  const arcY = (k) => BY - Math.sin(k * Math.PI) * 70;

  return {
    create() {
      const grid = [];
      for (let c = 0; c < COLS; c++) { grid[c] = []; for (let r = 0; r < ROWS; r++) grid[c][r] = { c: rndColor(), y: pos(c, r)[1], pop: 0 }; }
      return { grid, chain: [], moves: MOVES, birds: 0, flying: [], best: 0, done: 0 };
    },
    update(st, dt, inp, g, t) {
      GK.bg(g, 'bridge');
      // 鹊桥：已到的喜鹊排成一道拱
      const k = Math.min(1, st.birds / GOAL);
      drawBridge(g, st, k, t);
      // 牛郎、织女在两岸，桥越搭越近
      const meet = st.done ? ease(Math.min(1, st.done / 1.6)) : 0;
      GK.fit(g, 'bridge', 1, 150 + meet * 400, BY + 20, 150) || GK.stub(g, 150, BY, 70, '#7fa0b8', '牛');
      GK.fit(g, 'bridge', 2, 1130 - meet * 400, BY + 20, 150) || GK.stub(g, 1130, BY, 70, '#e78fa6', '织');
      // 星盘
      UI.drawCard(g, OX - CELL / 2 - 14, OY - CELL / 2 - 14, COLS * CELL + 28, ROWS * CELL + 28, '#2c3a5c', { edge: true });
      g.fillStyle = 'rgba(30,40,70,0.55)'; g.fillRect(OX - CELL / 2 - 6, OY - CELL / 2 - 6, COLS * CELL + 12, ROWS * CELL + 12);
      // 输入：按住拖动连线
      if (!st.done) {
        const cell = hitCell(inp.x, inp.y);
        if (inp.pressed && cell) st.chain = [cell];
        else if (inp.down && st.chain.length && cell) {
          const last = st.chain[st.chain.length - 1], prev = st.chain[st.chain.length - 2];
          const col = st.grid[st.chain[0][0]][st.chain[0][1]].c;
          if (prev && prev[0] === cell[0] && prev[1] === cell[1]) { st.chain.pop(); Sound.sfx.click(); }
          else if (!st.chain.some(([a, b]) => a === cell[0] && b === cell[1]) && Math.abs(cell[0] - last[0]) <= 1 && Math.abs(cell[1] - last[1]) <= 1 && st.grid[cell[0]][cell[1]].c === col) {
            st.chain.push(cell); Sound.sfx.note(st.chain.length - 1);
          }
        }
        if ((inp.released || !inp.down) && st.chain.length) { release(st); st.chain = []; }
      }
      // 星星下落补位
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
        const s = st.grid[c][r], ty = pos(c, r)[1];
        s.y += (ty - s.y) * Math.min(1, dt * 12); s.pop = Math.max(0, s.pop - dt * 3);
      }
      const inChain = new Set(st.chain.map(([a, b]) => a + ',' + b));
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
        const s = st.grid[c][r], [x] = pos(c, r), on = inChain.has(c + ',' + r);
        if (on) GK.glow(g, x, s.y, 46, '255,240,200', 0.6);
        const sc = 1 + (on ? 0.12 : 0) + Math.sin(t * 2 + c + r * 2) * 0.03 + s.pop * 0.3;
        g.save(); g.translate(x, s.y); g.rotate(Math.sin(t + c * r) * 0.08); g.scale(sc, sc); g.drawImage(starImg(s.c), -35, -35); g.restore();
      }
      // 连线：一道银光
      if (st.chain.length > 1) {
        g.strokeStyle = 'rgba(255,250,230,0.9)'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round';
        g.beginPath(); st.chain.forEach(([c, r], i) => { const [x, y] = pos(c, r); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
        const [lx, ly] = pos(...st.chain[st.chain.length - 1]);
        UI.text(g, String(st.chain.length), lx + 30, ly - 34, 26, { color: st.chain.length >= 3 ? UI.RED : '#8a7a6a', stroke: 'rgba(255,250,235,0.95)', strokeW: 6 });
      }
      // 飞去搭桥的喜鹊
      for (const f of st.flying) {
        f.k += dt / f.dur;
        const e = ease(f.k), x = f.x0 + (f.x1 - f.x0) * e, y = f.y0 + (f.y1 - f.y0) * e - Math.sin(e * Math.PI) * 120;
        if (f.k < 1) GK.fit(g, 'bridge', 0, x, y, 54, { flip: f.x1 < f.x0, rot: Math.sin(t * 20 + f.x0) * 0.15 }) || GK.stub(g, x, y, 30, '#333', '');
        else if (!f.arrived) { f.arrived = true; st.birds++; if (st.birds === GOAL) { st.done = 0.01; Sound.sfx.win(); } }
      }
      st.flying = st.flying.filter((f) => f.k < 1);
      if (st.done) st.done += dt;
      GK.dots(g, st, dt, 80);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      UI.drawCard(g, W / 2 - 230, 24, 460, 54, '#fbf3df');
      UI.text(g, '鹊桥', W / 2 - 180, 51, 24, { color: UI.INK });
      GK.bar(g, W / 2 - 140, 42, 260, 18, k, '#5a6a9a');
      UI.text(g, `步数 ${st.moves}`, W / 2 + 175, 51, 24, { color: st.moves <= 3 ? UI.RED : UI.INK });
      if (st.done > 2.2) { st.stars = st.moves >= 6 ? 3 : st.moves >= 2 ? 2 : 1; return 'win'; }
      if (!st.done && st.moves <= 0 && !st.flying.length) return 'lose';
    },
  };

  function hitCell(x, y) {
    const c = Math.round((x - OX) / CELL), r = Math.round((y - OY) / CELL);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
    const [cx, cy] = pos(c, r);
    return Math.hypot(x - cx, y - cy) < CELL * 0.42 ? [c, r] : null;
  }
  // 松手：三颗以上才算；越长飞去的喜鹊越多（6 颗起翻倍）
  function release(st) {
    const n = st.chain.length;
    if (n < 3) { if (n > 1) { Sound.sfx.bad(); GK.float(st, '要连三颗以上哦', 640, OY - 60, '#8a6a4a'); } return; }
    st.moves--; st.best = Math.max(st.best, n);
    const bonus = n >= 6 ? 2 : 1, birds = Math.min(n * bonus, GOAL - st.birds - st.flying.length + 4);
    st.chain.forEach(([c, r], i) => {
      const [x, y] = pos(c, r);
      GK.addDots(st, x, y, [COL[st.grid[c][r].c], '#ffffff'], 6);
      st.grid[c][r].dead = true;
    });
    for (let i = 0; i < birds; i++) {
      const [x, y] = pos(...st.chain[i % n]), slot = (st.birds + st.flying.length) / GOAL;
      st.flying.push({ x0: x, y0: y, x1: BX0 + (BX1 - BX0) * Math.min(1, slot), y1: arcY(Math.min(1, slot)), k: -i * 0.06, dur: 0.9 + Math.random() * 0.3 });
    }
    if (n >= 6) { GK.float(st, `${n} 连！喜鹊成群飞来`, 640, OY - 60, UI.RED); Sound.sfx.sparkle(); }
    else Sound.sfx.good();
    // 每一列把空位挤掉，上面补新星
    for (let c = 0; c < COLS; c++) {
      const keep = st.grid[c].filter((s) => !s.dead), add = ROWS - keep.length;
      const fresh = Array.from({ length: add }, (_, i) => ({ c: rndColor(), y: OY - CELL * (add - i) - 20, pop: 0 }));
      st.grid[c] = [...fresh, ...keep];
    }
  }
  function drawBridge(g, st, k, t) {
    const n = Math.min(GOAL, st.birds);
    for (let i = 0; i < n; i++) {
      const kk = i / GOAL, x = BX0 + (BX1 - BX0) * kk, y = arcY(kk) + Math.sin(t * 3 + i) * 2;
      GK.fit(g, 'bridge', 0, x, y, 46, { flip: i % 2 === 1 }) || GK.stub(g, x, y, 24, '#333', '');
    }
    if (st.done) GK.glow(g, 640, BY - 70, 300, '255,230,180', 0.4 * Math.min(1, st.done));
  }
})();
