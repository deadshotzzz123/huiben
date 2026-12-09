// 孟姜女 · 砌长城：城砖落下，左右挪、转方向、按住加速、一键落地（纸钮或键盘）；铺满一行砌好一段。
// 两关：第 1 关砌够 5 段过关；第 2 关无限挑战，起始就落得快、越砌越快，堆到顶结算并记最高纪录。
Games.wall = (() => {
  const { W, H, ease } = GK, K8 = { color: '#8a6a4a' }, INKC = '#3b2a1f';
  const C = 10, R = 16, S = 36, BX = 460, BY = 112, GOAL = 5;
  // 下落间隔（秒/格）：第 1 关 0.85 起、每 3 段 ×0.78；无限挑战 0.6 起、每 3 段 ×0.88，最快 0.1
  const SPEED = { normal: [0.85, 0.78, 0.2], endless: [0.6, 0.88, 0.1] };
  const B = Brush, SX = Sound.sfx, SH = {};
  'I01112131 O00100111 T10011121 S10200111 Z00101121 J00011121 L20011121'.split(' ').forEach((w) => (SH[w[0]] = [0, 1, 2, 3].map((i) => [+w[1 + i * 2], +w[2 + i * 2]])));
  const KS = 'IOTSZJL', COL = { I: '#8d9aa8', O: '#b59c70', T: '#ab8a7a', S: '#8f9c7f', Z: '#a9836a', J: '#8b8b9a', L: '#b3a389' };
  const ROT = {};
  for (const k of KS) {
  const n = k === 'I' ? 4 : k === 'O' ? 2 : 3, rs = [SH[k]];
  for (let i = 1; i < 4; i++) rs.push(rs[i - 1].map(([x, y]) => [n - 1 - y, x]));
  ROT[k] = rs;
  }
  const cells = (p, r = p.r, x = p.x, y = p.y) => ROT[p.k][r].map(([u, v]) => [x + u, y + v]);
  const hit = (st, cs) => cs.some(([x, y]) => x < 0 || x >= C || y >= R || (y >= 0 && st.b[y][x]));
  const can = (st, dx, dy, r) => !hit(st, cells(st.cur, r ?? st.cur.r, st.cur.x + dx, st.cur.y + dy));
  const bag = (st) => { if (!st.bag.length) st.bag = [...KS].sort(() => Math.random() - 0.5); return st.bag.pop(); };

  // 城砖：水彩砖面 + 灰缝 + 墨边；垛口帽单独一张
  const imgs = {};
  function brick(k) {
  if (imgs[k]) return imgs[k];
  B.seed(KS.indexOf(k) * 17 + 5);
  const c = B.canvas(S + 6, S + 6), g = c.getContext('2d');
  B.watercolor(g, B.rect(3, 3, S, S, 12), COL[k], { layers: 9, alpha: 0.2, amp: 0.06, edge: false });
  g.fillStyle = COL[k]; g.globalAlpha = 0.55; g.fillRect(4, 4, S - 2, S - 2); g.globalAlpha = 1;
  const h = S / 2 + 3, m = [[3, h, S + 3, h], [h, 3, h, h], [S / 4 + 3, h, S / 4 + 3, S + 3], [S * 0.75 + 3, h, S * 0.75 + 3, S + 3]];
  for (const [a, b, d, e] of m) B.ink(g, [[a, b], [d, e]], { width: 1.6, jitter: 0.2, color: '#e9e2d2', alpha: 0.85, taper: false });
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(5, 5, S - 4, 4);
  g.fillStyle = 'rgba(40,30,20,0.18)'; g.fillRect(5, S - 1, S - 4, 3);
  B.ink(g, B.rect(3, 3, S, S, 9), { closed: true, width: 1.7, jitter: 0.35, color: INKC, alpha: 0.8 });
  return (imgs[k] = c);
  }
  function cap(k) {
  const key = 'cap' + k;
  if (imgs[key]) return imgs[key];
  B.seed(KS.indexOf(k) * 7 + 90);
  const c = B.canvas(S + 6, 16), g = c.getContext('2d');
  for (const x0 of [4, S / 2 + 6]) {
   const p = B.rect(x0, 5, S / 2 - 7, 11, 6);
   B.watercolor(g, p, COL[k], { layers: 6, alpha: 0.3, amp: 0.05, edge: false });
   B.ink(g, p, { closed: true, width: 1.3, jitter: 0.2, color: INKC, alpha: 0.75 });
   g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(x0 + S / 4 - 3, 5, S / 4 - 2, 3, 0, 0, 7); g.fill();
  }
  return (imgs[key] = c);
  }
  // 底座：两边石墩、雾白的砌筑区
  let base = null;
  function board() {
  if (base) return base;
  B.seed(1616);
  base = B.canvas(W, H);
  const g = base.getContext('2d'), w = C * S, h = R * S;
  B.watercolor(g, B.rect(BX - 4, BY - 4, w + 8, h + 8, 40), '#f6f3ea', { layers: 10, alpha: 0.12, amp: 0.03, edge: false });
  g.fillStyle = 'rgba(246,243,234,0.55)'; g.fillRect(BX, BY, w, h);
  g.fillStyle = 'rgba(90,70,50,0.16)';
  for (let x = 1; x < C; x++) for (let y = 1; y < R; y++) { g.beginPath(); g.arc(BX + x * S, BY + y * S, 1.6, 0, 7); g.fill(); }
  const stone = (x, y, sw, sh, col) => { const p = B.rect(x, y, sw, sh, 8); B.watercolor(g, p, col, { layers: 5, alpha: 0.28, amp: 0.05, edge: false }); B.ink(g, p, { closed: true, width: 1.4, jitter: 0.3, color: INKC, alpha: 0.72 }); };
  for (const x0 of [BX - 26, BX + w + 2]) for (let y = BY - 30; y < BY + h; y += 30) stone(x0, y, 24, 28, '#9b8b78');
  for (let x = BX - 40; x < BX + w + 40; x += 46) stone(x, BY + h + 2, 44, 18, '#7f7466');
  return base;
  }
  function drawPiece(g, k, cs, alpha = 1, ox = 0, oy = 0, sc = 1) {
  g.globalAlpha = alpha;
  for (const [x, y] of cs) if (y >= 0 || oy) {
   const px = ox ? ox + x * S * sc : BX + x * S, py = oy ? oy + y * S * sc : BY + y * S;
   g.drawImage(brick(k), px - 3, py - 3, (S + 6) * sc, (S + 6) * sc);
   if (!cs.some(([u, v]) => u === x && v === y - 1)) g.drawImage(cap(k), px - 3, py - 14 * sc, (S + 6) * sc, 16 * sc);
  }
  g.globalAlpha = 1;
  }
  function flame(g, x, y, s, t) {
  GK.glow(g, x, y - 6 * s, 40 * s, '255,150,60', 0.7);
  for (let i = 0; i < 3; i++) {
   const h = (22 - i * 5) * s * (1 + Math.sin(t * 13 + i * 2) * 0.15), w = (9 - i * 2.5) * s;
   g.fillStyle = ['#e0552e', '#f29a38', '#ffe08a'][i];
   g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w, y - h * 0.6, x + Math.sin(t * 9 + i) * 3 * s, y - h); g.quadraticCurveTo(x + w, y - h * 0.6, x + w, y); g.closePath(); g.fill();
  }
  }
  function spawn(st) {
  st.cur = { k: st.next, r: 0, x: st.next === 'O' ? 4 : 3, y: st.next === 'I' ? -1 : 0 };
  st.next = bag(st); st.pieces++; st.fallT = 0;
  if (hit(st, cells(st.cur))) { st.over = 0.01; SX.bang(); }
  }
  function move(st, dx) {
  if (!st.cur || !can(st, dx, 0)) return false;
  st.cur.x += dx; SX.click(); return true;
  }
  function rotate(st) {
  const p = st.cur; if (!p) return;
  const r = (p.r + 1) % 4;
  for (const dx of [0, -1, 1, -2, 2]) if (!hit(st, cells(p, r, p.x + dx))) { p.r = r; p.x += dx; SX.turn(); return; }
  }
  function drop(st) { if (!st.cur) return; while (can(st, 0, 1)) st.cur.y++; lock(st); SX.thunk(); }
  function lock(st) {
  for (const [x, y] of cells(st.cur)) if (y >= 0) st.b[y][x] = st.cur.k; else st.over = 0.01;
  st.cur = null;
  const full = [];
  st.b.forEach((row, y) => { if (row.every(Boolean)) full.push(y); });
  if (full.length) { st.clr = { rows: full, t: 0 }; SX.good(); } else if (!st.over) spawn(st);
  }
  function clearRows(st) {
  const rows = st.clr.rows; st.clr = null;
  st.b = st.b.filter((_, y) => !rows.includes(y));
  while (st.b.length < R) st.b.unshift(Array(C).fill(0));
  for (const y of rows) {
   st.done++;
   const ti = (st.done - 1) % TOWERS(st);
   if (ti === 0) st.lit = [];
   const [tx, ty] = tower(ti);
   st.lit[ti] = 0.01;
   GK.addDots(st, tx, ty - 30, ['#f29a38', '#e0552e', '#ffe08a'], 14, 0.8);
   GK.addDots(st, BX + C * S / 2, BY + y * S + S / 2, ['#ffffff', '#d9cbb4', '#b59c70'], 16);
  }
  st.jiang = 1.4;
  st.floats = (st.floats || []).filter((f) => f.t > 0.6);
  GK.float(st, rows.length > 1 ? `一下砌好 ${rows.length} 段！` : '砌好一段！', BX + C * S / 2, BY + rows[0] * S, UI.RED);
  const [, mul, min] = SPEED[st.endless ? 'endless' : 'normal'];
  if ((st.endless || st.done < GOAL) && Math.floor((st.done - rows.length) / 3) < Math.floor(st.done / 3)) { st.speed = Math.max(min, st.speed * mul); st.lv++; st.fast = 2.2; SX.whoosh(); }
  SX.sparkle();
  if (st.endless && !st.newBest && st.best0 > 0 && st.done > st.best0) { st.newBest = true; GK.float(st, '新纪录！', BX + C * S / 2, BY + 120, '#b06a10'); }
  if (!st.endless && st.done >= GOAL) { st.win = 0.01; SX.gong(); } else spawn(st);
  }
  const TOWERS = (st) => (st.endless ? 10 : GOAL);
  const tower = (i) => [940 + (i % 2) * 110, 190 + Math.floor(i / 2) * 68];
  // 纸钮：上排 左移 / 旋转 / 右移，下排 加速（按住）/ 落地；[x, y, 半径, 小字, 键位]
  const down = (c) => { c.rotate(Math.PI / 2); UI.arrow(c, 1); };
  const ICON = { L: (c) => UI.arrow(c, -1), Rt: (c) => UI.arrow(c, 1), Soft: down,
  Hard: (c) => { c.save(); c.translate(0, -4); down(c); c.restore(); c.strokeStyle = UI.INK; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-12, 14); c.lineTo(12, 14); c.stroke(); },
  Rot: (c) => { c.strokeStyle = UI.INK; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(0, 2, 13, -2.6, 1.6); c.stroke(); c.beginPath(); c.moveTo(-15, -14); c.lineTo(-11, -4); c.lineTo(-2, -9); c.stroke(); } };
  const BT = { L: [930, 530, 34, '左移', 'A ←'], Rot: [1050, 530, 34, '旋转', 'W ↑'], Rt: [1170, 530, 34, '右移', 'D →'],
  Soft: [985, 630, 34, '加速', 'S ↓'], Hard: [1115, 630, 34, '落地', '空格'] };
  const KEY = { L: ['ArrowLeft', 'a'], Rt: ['ArrowRight', 'd'], Rot: ['ArrowUp', 'w', 'x'], Soft: ['ArrowDown', 's'], Hard: [' '] };

  const game = {
  create(endless = false, best0 = 0) {
   const st = { b: Array.from({ length: R }, () => Array(C).fill(0)), bag: [], done: 0, pieces: 0, speed: SPEED[endless ? 'endless' : 'normal'][0], lv: 1, fallT: 0, lit: [], jiang: 0, over: 0, win: 0, kp: {}, rep: null, time: 0, endless, best0, newBest: false };
   st.next = bag(st); spawn(st);
   return st;
  },
  update(st, dt, inp, g, t) {
   GK.bg(g, 'wall');
   g.fillStyle = 'rgba(248,240,220,0.2)'; g.fillRect(0, 0, W, H);
   g.drawImage(board(), 0, 0);
   const live = !st.over && !st.win;
   if (live) st.time += dt;
   // 操作：纸钮（可按住连发）/ 键盘 / 在砌筑区滑动
   const bx = {}, K = inp.keys || {}, onKey = (k) => KEY[k].some((q) => K[q]);
   let soft = false;
   for (const k in BT) {
    const [x, y, r, label, key] = BT[k], b0 = { x: x - r, y: y - r, w: r * 2, h: r * 2 };
    const on = onKey(k) || (inp.down && UI.hit(b0, inp.x, inp.y));
    bx[k] = UI.roundButton(g, x, y + (on ? 3 : 0), r, ICON[k]);
    UI.text(g, `${label} ${key}`, x, y + r + 14, 16, { color: on ? UI.RED : INKC });
   }
   if (live && st.cur && !st.clr) {
    const act = { L: () => move(st, -1), Rt: () => move(st, 1), Rot: () => rotate(st), Hard: () => drop(st), Soft: () => {} };
    // 按下那一下立刻动；左右按住 0.18 秒后每 0.06 秒连发
    const press = (k) => { act[k](); st.rep = (k === 'L' || k === 'Rt') ? { k, t: -0.18 } : null; };
    const onBtn = Object.keys(bx).find((k) => UI.hit(bx[k], inp.x, inp.y));
    if (inp.pressed && onBtn) press(onBtn);
    else if (inp.pressed && inp.x > BX - 40 && inp.x < BX + C * S + 40 && inp.y > 95) st.gs = { x0: inp.x, y0: inp.y, t0: st.time, col: 0, moved: false };
    for (const k in KEY) if (KEY[k].some((q) => K[q] && !st.kp[q])) press(k);
    const held = (k) => onKey(k) || (inp.down && bx[k] && UI.hit(bx[k], inp.x, inp.y));
    if (st.rep) { if (held(st.rep.k)) { st.rep.t += dt; if (st.rep.t > 0.06) { st.rep.t = 0; act[st.rep.k](); } } else st.rep = null; }
    soft = held('Soft');
    const gs = st.gs, A = Math.abs;
    if (gs && st.cur) {
     const dx = inp.x - gs.x0, dy = inp.y - gs.y0, want = Math.round(dx / 42), sg = () => Math.sign(want - gs.col);
     if (inp.down && A(dx) > A(dy) * 0.8) while (want !== gs.col && move(st, sg())) { gs.col += sg(); gs.moved = true; }
     if (inp.down && dy > 40 && dy > A(dx) * 1.3) soft = true;
     if (inp.released || !inp.down) {
      if (dy > 120 && dy > A(dx) * 1.3 && st.time - gs.t0 < 0.3) drop(st);
      else if (!gs.moved && A(dx) < 18 && A(dy) < 18 && st.time - gs.t0 < 0.45) rotate(st);
      st.gs = null;
     }
    }
    if (st.cur) {
     // 加速下降：每格最多 0.04 秒
     st.fallT += soft ? Math.max(dt, dt * st.speed / 0.04) : dt;
     if (st.fallT >= st.speed) { st.fallT = 0; if (can(st, 0, 1)) st.cur.y++; else lock(st); }
    }
   }
   st.kp = { ...K };
   if (st.clr && (st.clr.t += dt) > 0.4) clearRows(st);
   const shake = st.over ? Math.sin(st.over * 50) * 4 * Math.max(0, 1 - st.over) : 0;
   g.save(); g.translate(shake, 0);
   for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
    const k = st.b[y][x]; if (!k) continue;
    g.drawImage(brick(k), BX + x * S - 3, BY + y * S - 3);
    if (y === 0 || !st.b[y - 1][x]) g.drawImage(cap(k), BX + x * S - 3, BY + y * S - 14);
   }
   if (st.clr) for (const y of st.clr.rows) { g.fillStyle = `rgba(255,236,190,${0.75 * Math.sin(st.clr.t / 0.4 * Math.PI)})`; g.fillRect(BX, BY + y * S, C * S, S); GK.glow(g, BX + C * S / 2, BY + y * S + S / 2, 200, '255,200,120', 0.5); }
   if (st.cur) {
    let gy = 0; while (can(st, 0, gy + 1)) gy++;
    drawPiece(g, st.cur.k, cells(st.cur, st.cur.r, st.cur.x, st.cur.y + gy), 0.22);
    drawPiece(g, st.cur.k, cells(st.cur));
   }
   g.restore();
   UI.drawCard(g, 140, 116, 230, 196, '#fbf3df');
   UI.text(g, '下一块', 255, 146, 24, K8);
   const nc = ROT[st.next][0], nw = Math.max(...nc.map((c) => c[0])) + 1, nh = Math.max(...nc.map((c) => c[1])) + 1;
   drawPiece(g, st.next, nc, 1, 255 - nw * 15, 236 - nh * 15, 30 / S);
   UI.text(g, st.endless ? `风雪第 ${st.lv} 级` : `用了 ${st.pieces} 块`, 255, 290, 20, st.endless ? { color: '#3d5470' } : K8);
   const jb = st.jiang > 0 ? Math.sin((1.4 - st.jiang) * 9) * 8 * st.jiang : 0;
   if (st.jiang > 0) { st.jiang -= dt; GK.glow(g, 260, 520, 120, '255,220,160', 0.4 * st.jiang); }
   GK.fit(g, 'wall', 0, 262, 520 - Math.abs(jb), 300) || GK.stub(g, 262, 520, 120, '#c0583e', '孟');
   UI.drawCard(g, 880, 112, 340, 380, '#f4ecdb');
   UI.text(g, st.endless ? `已砌 ${st.done} 段 · 最高 ${Math.max(st.best0, st.done)}` : `烽火台 ${Math.min(st.done, GOAL)} / ${GOAL}`, 1050, 140, 22,
    { color: st.newBest ? '#b06a10' : K8.color });
   const litN = st.endless ? (st.done ? (st.done - 1) % 10 + 1 : 0) : st.done;
   for (let i = 0; i < TOWERS(st); i++) {
    const [x, y] = tower(i), on = i < litN;
    g.globalAlpha = on ? 1 : 0.38;
    GK.fit(g, 'wall', 1, x, y, 76) || GK.stub(g, x, y, 40, '#9b8b78', '台');
    g.globalAlpha = 1;
    if (on) { const k = st.lit[i] = Math.min(1, (st.lit[i] || 0) + dt * 2); flame(g, x + 4, y - 22, 0.6 + 0.6 * (1 - ease(k)) + 0.3, t + i); }
    UI.text(g, String(i + 1), x - 40, y + 8, 16, { color: on ? UI.RED : '#9a8a78' });
   }
   if (st.fast > 0) { st.fast -= dt; g.globalAlpha = Math.min(1, st.fast); UI.drawCard(g, BX + 30, BY + 150, C * S - 60, 50, '#e6ecf2'); UI.text(g, '风雪更紧了，砖落得更快！', BX + C * S / 2, BY + 175, 24, { color: '#3d5470' }); g.globalAlpha = 1; }
   GK.dots(g, st, dt);
   GK.drawFloats(g, st, dt);
   GK.finish(g);
   if (st.over) {
    st.over += dt;
    UI.text(g, st.endless ? `堆到顶啦！这次砌了 ${st.done} 段` : '城砖堆到顶啦！', 640, 360, 44, { color: UI.RED, stroke: '#fbf3df', strokeW: 8 });
    if (st.over > 1.2) {
     if (st.endless) { st.stars = st.done >= 20 ? 3 : st.done >= 10 ? 2 : 1; return 'win'; }
     st.why = '城砖堆到顶了，再试一次吧'; return 'lose';
    }
   }
   if (st.win) {
    st.win += dt;
    GK.glow(g, 640, 360, 500, '255,200,120', 0.3 * Math.min(1, st.win));
    UI.text(g, '五段长城砌好了！', 640, 360, 48, { color: UI.RED, stroke: '#fbf3df', strokeW: 8 });
    if (st.win > 1.8) { st.stars = st.pieces <= 20 ? 3 : st.pieces <= 26 ? 2 : 1; return 'win'; }
   }
  },
  };
  const bestOf = () => Book.rec[Book.story().id]?.lvStats?.[1]?.best || 0;
  const shell = GL.make({
  id: 'wall', title: '砌长城', pass: 1,
  levels: [{ name: '砌好 5 段长城', star: '20 块砖以内砌好' }, { name: '无限挑战：能砌多少段砌多少段' }],
  start: (_, i) => game.create(i === 1, i === 1 ? bestOf() : 0),
  update: game.update,
  stats: (ls, old, i) => (i === 1 ? { best: Math.max(old?.best || 0, ls.done) } : old),
  summary: (_, lv) => lv[0] || 1,
  result: (ls, i) => (i === 1 ? [`这次砌了 ${ls.done} 段`, ls.done > ls.best0 ? (ls.best0 ? `新纪录！之前最高 ${ls.best0} 段` : '第一次记录，再来刷新它！') : `最高纪录 ${ls.best0} 段`] : null),
  note: (i, open) => (i === 0 ? '砌 5 段' : !open ? '无限挑战 · 过第 1 关开启' : bestOf() ? `无限挑战 · 最高 ${bestOf()} 段` : '无限挑战'),
  });
  return { ...shell, _cells: (k, r, x, y) => cells({ k, r, x, y }) };
})();
