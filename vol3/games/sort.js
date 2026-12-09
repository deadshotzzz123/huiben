// 九色归鹿：点一个瓶子再点另一个，把上面的颜色倒过去（只能倒在同色上或空瓶里），每瓶排成一种颜色。
// 机关：问号色（下面几层先看不见，露到最上面才翻开）、冰封瓶（排好指定颜色才化开）、彩虹层（能当任何颜色）、小瓶（只装 2 层）。
// SR 是纯逻辑：按种子生成关卡、倒水规则、DFS 校验有解、随机乱倒的通关率（太容易的关卡筛掉）。后半用 GL.make 包成 10 关。
const SR = (() => {
  const RB = 9; // 彩虹层
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // 关卡规格：n 色、e 个空瓶、small 个小空瓶、hid 问号、frz 冰封、rb 彩虹
  const SPECS = [
    { name: '三种颜色', n: 3, e: 2 },
    { name: '四种颜色', n: 4, e: 2 },
    { name: '问号色：倒出来才看得见', n: 4, e: 1, small: 1, hid: true },
    { name: '五种颜色加问号', n: 5, e: 2, hid: true },
    { name: '冰封瓶', n: 5, e: 2, frz: true },
    { name: '六种颜色加冰封', n: 6, e: 2, frz: true, hid: true },
    { name: '彩虹层', n: 6, e: 2, rb: true },
    { name: '七种颜色加小瓶', n: 7, e: 1, small: 2 },
    { name: '八种颜色，全部机关', n: 8, e: 1, small: 2, hid: true, frz: true, rb: true },
    { name: '九色全亮', n: 9, e: 2, hid: true },
  ];
  function gen(spec, seed) {
    const R = rng(seed), units = [];
    for (let c = 0; c < spec.n; c++) for (let k = 0; k < 4; k++) units.push(c);
    if (spec.rb) units[Math.floor(R() * spec.n) * 4] = RB;
    for (let i = units.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [units[i], units[j]] = [units[j], units[i]]; }
    const tubes = [];
    for (let t = 0; t < spec.n; t++) tubes.push({ cap: 4, u: units.slice(t * 4, t * 4 + 4), h: [], frz: -1 });
    if (spec.hid) tubes.forEach((T, k) => { if (k % 3 !== 2) T.h = T.u.map((_, q) => q < 3); });
    for (const T of tubes) if (!T.h.length) T.h = T.u.map(() => false);
    if (spec.frz) {
      const k = Math.floor(R() * spec.n), T = tubes[k], absent = [];
      for (let c = 0; c < spec.n; c++) if (!T.u.includes(c)) absent.push(c);
      if (!absent.length) return null;
      T.frz = absent[Math.floor(R() * absent.length)]; T.h = T.u.map(() => false);
    }
    for (let k = 0; k < spec.e; k++) tubes.push({ cap: 4, u: [], h: [], frz: -1 });
    for (let k = 0; k < (spec.small || 0); k++) tubes.push({ cap: 2, u: [], h: [], frz: -1, small: true });
    return tubes;
  }
  const clone = (ts) => ts.map((T) => ({ ...T, u: T.u.slice(), h: T.h.slice() }));
  const top = (T) => T.u[T.u.length - 1];
  const match = (a, b) => a === b || a === RB || b === RB;
  function doneColor(T) {
    if (T.small || T.u.length !== T.cap) return -1;
    let c = -1;
    for (const x of T.u) { if (x === RB) continue; if (c < 0) c = x; else if (x !== c) return -1; }
    return c;
  }
  function doneSet(ts) { const s = new Set(); for (const T of ts) { const c = doneColor(T); if (c >= 0) s.add(c); } return s; }
  const isFrozen = (ts, T, ds) => T.frz >= 0 && !(ds || doneSet(ts)).has(T.frz);
  function runLen(T) { const c = top(T); let k = 0; for (let q = T.u.length - 1; q >= 0 && T.u[q] === c; q--) k++; return k; }
  function canPour(ts, i, j, ds) {
    if (i === j) return 0;
    const A = ts[i], B = ts[j];
    ds = ds || doneSet(ts);
    if (!A.u.length || B.u.length >= B.cap || isFrozen(ts, A, ds) || isFrozen(ts, B, ds) || doneColor(A) >= 0) return 0;
    if (B.u.length && !match(top(A), top(B))) return 0;
    return Math.min(runLen(A), B.cap - B.u.length);
  }
  // 倒：返回新的瓶子数组；露到最上面的问号翻开
  function pour(ts0, i, j) {
    const ts = clone(ts0), n = canPour(ts, i, j);
    if (!n) return null;
    for (let k = 0; k < n; k++) { ts[j].u.push(ts[i].u.pop()); ts[j].h.push(false); ts[i].h.pop(); }
    for (const T of ts) if (T.u.length) T.h[T.u.length - 1] = false;
    return ts;
  }
  const won = (ts) => ts.every((T) => !T.u.length || doneColor(T) >= 0);
  // 有用的走法（往空瓶倒一整瓶同色这种原地踏步的不算）
  function moves(ts) {
    const ds = doneSet(ts), out = [];
    let seenEmpty = {};
    for (let i = 0; i < ts.length; i++) for (let j = 0; j < ts.length; j++) {
      const n = canPour(ts, i, j, ds);
      if (!n) continue;
      const A = ts[i], B = ts[j];
      if (!B.u.length) {
        if (runLen(A) === A.u.length && B.cap >= A.u.length) continue;
        const key = i + '_' + B.cap; if (seenEmpty[key]) continue; seenEmpty[key] = 1;
      }
      out.push([i, j, n]);
    }
    return out;
  }
  const keyOf = (ts) => ts.map((T) => T.cap + (T.frz >= 0 ? 'f' + T.frz : '') + ':' + T.u.join('')).sort().join('|');
  function solve(ts0, budget = 300000) {
    const seen = new Set(), path = [];
    let nodes = 0;
    function rec(ts) {
      if (won(ts)) return true;
      if (++nodes > budget) return false;
      const k = keyOf(ts);
      if (seen.has(k)) return false;
      seen.add(k);
      const ms = moves(ts);
      // 先试能凑成整瓶 / 倒到同色上的
      ms.sort((a, b) => (ts[b[1]].u.length ? 1 : 0) - (ts[a[1]].u.length ? 1 : 0));
      for (const [i, j] of ms) {
        path.push([i, j]);
        if (rec(pour(ts, i, j))) return true;
        path.pop();
      }
      return false;
    }
    const ok = rec(ts0);
    return { ok, path: ok ? path.slice() : null, nodes };
  }
  // 随机乱倒能通关的比例：太高说明太简单
  function randomRate(ts0, tries, R) {
    let wins = 0;
    for (let k = 0; k < tries; k++) {
      let ts = ts0;
      for (let s = 0; s < 300; s++) {
        if (won(ts)) { wins++; break; }
        const ms = moves(ts);
        if (!ms.length) break;
        const [i, j] = ms[Math.floor(R() * ms.length)];
        ts = pour(ts, i, j);
      }
    }
    return wins / tries;
  }
  function check(spec, seed) {
    const ts = gen(spec, seed);
    if (!ts) return null;
    if (ts.some((T) => doneColor(T) >= 0 || (T.u.length && runLen(T) >= 3))) return null;
    const r = solve(ts);
    if (!r.ok) return null;
    const rate = randomRate(ts, 30, rng(seed * 7 + 1));
    return { seed, steps: r.path.length, nodes: r.nodes, rate };
  }
  const SEEDS = [1030, 2149, 3194, 4200, 5237, 6002, 7066, 8302, 9002, 10010]; // sr_seeds.cjs 筛出来的
  return { SEEDS, RB, SPECS, gen, clone, top, canPour, pour, won, moves, solve, doneColor, doneSet, isFrozen, check, randomRate, rng };
})();
// ---- 画面 ----
Games.sort = (() => {
  const { W, H, ease } = GK;
  const COL = ['#d9534f', '#ec8c3a', '#f2cf4a', '#6fb35a', '#4fbfbf', '#4a78c8', '#9a6ac0', '#f4f1ea', '#c9a03a'];
  const NAME = ['红', '橙', '黄', '绿', '青', '蓝', '紫', '白', '金'];
  // 九色鹿身上九块颜色的位置（精灵 441×520，朝左；相对坐标）
  const SPOT = [[0.3, 0.32], [0.42, 0.44], [0.55, 0.4], [0.68, 0.42], [0.78, 0.5], [0.62, 0.55], [0.8, 0.62], [0.25, 0.48], [0.45, 0.56]];
  const LH = 36, TW = 58, cache = {};
  const DEER = { x: 1115, y: 330, size: 300 };
  const BTN = { undo: { x: 1045, y: 632 }, add: { x: 1185, y: 632 } };
  function glass(cap) {
    const key = 'g' + cap;
    if (cache[key]) return cache[key];
    Brush.seed(cap * 13 + 5);
    const h = cap * LH + 22, c = Brush.canvas(TW + 24, h + 24), g = c.getContext('2d');
    const pts = [[10, 8], [12, h - 18]];
    for (let a = 0; a <= 8; a++) { const t = Math.PI - (a / 8) * Math.PI; pts.push([12 + TW / 2 + Math.cos(t) * (TW / 2), h - 18 + Math.sin(t) * 16]); }
    pts.push([TW + 12, 8]);
    Brush.ink(g, pts, { width: 3, jitter: 0.4, color: '#3b2a1f', alpha: 0.85, taper: false });
    Brush.ink(g, [[4, 8], [TW + 20, 8]], { width: 4, jitter: 0.3, color: '#3b2a1f', alpha: 0.9 });
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(20, 20); g.lineTo(20, h - 30); g.stroke();
    return (cache[key] = c);
  }
  function layer(c) {
    const key = 'l' + c;
    if (cache[key]) return cache[key];
    Brush.seed(c * 7 + 3);
    const cv = Brush.canvas(TW + 6, LH + 6), g = cv.getContext('2d');
    if (c === SR.RB) {
      const gr = g.createLinearGradient(0, 0, TW + 6, 0);
      COL.slice(0, 7).forEach((col, k) => gr.addColorStop(k / 6, col));
      g.fillStyle = gr; g.globalAlpha = 0.85; g.fillRect(3, 3, TW, LH); g.globalAlpha = 1;
    } else if (c === 'hid') {
      Brush.watercolor(g, Brush.rect(3, 3, TW, LH, 20), '#8c8478', { layers: 8, alpha: 0.16, amp: 0.08, edge: false });
    } else {
      g.fillStyle = COL[c]; g.globalAlpha = 0.92; g.fillRect(3, 3, TW, LH); g.globalAlpha = 1;
      Brush.watercolor(g, Brush.rect(5, 5, TW - 4, LH - 4, 16), c === 7 ? '#d8d0c0' : '#ffffff', { layers: 4, alpha: 0.08, amp: 0.25, edge: false });
      g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(3, LH, TW, 3);
    }
    return (cache[key] = cv);
  }
  function spot(c) {
    const key = 's' + c;
    if (cache[key]) return cache[key];
    Brush.seed(c * 11 + 2);
    const cv = Brush.canvas(68, 52), g = cv.getContext('2d');
    Brush.watercolor(g, Brush.ellipse(34, 26, 28, 18, 14), COL[c], { layers: 14, alpha: 0.12, amp: 0.3 });
    return (cache[key] = cv);
  }
  function shelf(w) {
    const key = 'sh' + Math.round(w);
    if (cache[key]) return cache[key];
    Brush.seed(Math.round(w));
    const c = Brush.canvas(w + 10, 30), g = c.getContext('2d');
    Brush.watercolor(g, Brush.rect(4, 6, w, 14, 40), '#8a5f36', { layers: 8, alpha: 0.2, amp: 0.05 });
    Brush.ink(g, [[2, 6], [w + 6, 6]], { width: 2.5, jitter: 0.4, color: '#3b2a1f' });
    Brush.ink(g, [[6, 20], [w + 2, 20]], { width: 1.5, jitter: 0.4, color: '#3b2a1f', alpha: 0.6 });
    return (cache[key] = c);
  }
  function deerGray() {
    if (cache.deer) return cache.deer;
    const m = SPRITES.sort && SPRITES.sort[0], im = m && Assets.get(m.src);
    if (!im) return null;
    const c = Brush.canvas(m.w, m.h), g = c.getContext('2d');
    g.filter = 'grayscale(1) brightness(1.08)'; g.drawImage(im, 0, 0); g.filter = 'none';
    return (cache.deer = c);
  }
  function layout(ls) {
    const n = ls.ts.length, rows = n > 6 ? 2 : 1, per = Math.ceil(n / rows), sp = Math.min(118, 860 / per);
    return ls.ts.map((T, k) => {
      const r = Math.floor(k / per), q = k % per, inRow = r === rows - 1 ? n - per * (rows - 1) : per;
      const x = 510 + (q - (inRow - 1) / 2) * sp, bottom = rows === 1 ? 470 : 330 + r * 245;
      return { x, bottom, top: bottom - T.cap * LH - 12 };
    });
  }
  function start(lv, i) {
    const ts = SR.gen(SR.SPECS[i], SR.SEEDS[i]);
    return { i, n: SR.SPECS[i].n, ts, hist: [], undoLeft: 3, undos: 0, added: false, sel: -1, anim: null, done: new Set(), lit: new Float32Array(9), t: 0, shake: null, end: 0 };
  }
  function hint(ls) {
    const r = SR.solve(ls.ts, 60000);
    if (!r.ok) return ls.undoLeft ? '这样倒不出来了，撤回几步试试' : (!ls.added ? '加一个空瓶试试' : '再想想别的倒法');
    const [a, b] = r.path[0];
    ls.hintPair = { a, b, t: 3 };
    return `把第 ${a + 1} 个瓶子倒进第 ${b + 1} 个`;
  }

  function drawTube(g, ls, T, k, P, lift, t) {
    const x = P.x, by = P.bottom - lift, frozen = SR.isFrozen(ls.ts, T);
    g.save(); g.beginPath(); g.roundRect(x - TW / 2 + 2, by - T.cap * LH - 10, TW - 4, T.cap * LH + 4, [0, 0, 26, 26]); g.clip();
    g.fillStyle = 'rgba(225,240,244,0.35)'; g.fillRect(x - TW / 2, by - T.cap * LH - 10, TW, T.cap * LH + 10);
    for (let q = 0; q < T.u.length; q++) {
      const hid = T.h[q], c = hid ? 'hid' : T.u[q];
      g.drawImage(layer(c), x - TW / 2 - 3, by - (q + 1) * LH - 3);
      if (hid) UI.text(g, '？', x, by - (q + 0.5) * LH, 24, { color: '#f4efe4' });
    }
    g.restore();
    g.drawImage(glass(T.cap), x - TW / 2 - 12, by - T.cap * LH - 26);
    if (frozen) {
      g.fillStyle = 'rgba(200,232,248,0.55)'; g.fillRect(x - TW / 2, by - T.cap * LH - 4, TW, T.cap * LH + 6);
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2;
      for (let s = 0; s < 3; s++) { g.beginPath(); g.moveTo(x - 20 + s * 14, by - T.cap * LH + 10 + s * 30); g.lineTo(x + 6 + s * 8, by - T.cap * LH + 30 + s * 30); g.stroke(); }
      g.drawImage(layer(T.frz), x - 16, by + 20, 32, 20);
      UI.text(g, '排好' + NAME[T.frz] + '色化开', x, by + 54, 16, { color: '#2f5f80', stroke: 'rgba(251,243,223,0.9)', strokeW: 4 });
    }
    const dc = SR.doneColor(T);
    if (dc >= 0) { GK.glow(g, x, by - T.cap * LH / 2, 70, '255,230,160', 0.25 + 0.1 * Math.sin(t * 3)); UI.seal(g, NAME[dc], x, by - T.cap * LH - 34, 30, { rot: 0.1 }); }
    if (ls.hintPair && ls.hintPair.t > 0 && (ls.hintPair.a === k || ls.hintPair.b === k)) {
      g.strokeStyle = `rgba(255,200,80,${0.5 + 0.4 * Math.sin(t * 8)})`; g.lineWidth = 4; g.strokeRect(x - TW / 2 - 10, by - T.cap * LH - 20, TW + 20, T.cap * LH + 40);
    }
  }
  function drawPour(g, ls, Ps, t) {
    const a = ls.anim, A = Ps[a.from], B = Ps[a.to], p = a.p;
    // 倒出去的一股：从 A 瓶口弯到 B 瓶口
    const sx = A.x + (B.x > A.x ? 20 : -20), sy = A.top - 36, ex = B.x, ey = B.top - 4;
    if (p > 0.25 && p < 0.9) {
      g.strokeStyle = a.c === SR.RB ? '#c9a0d8' : COL[a.c]; g.lineWidth = 9; g.lineCap = 'round'; g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo((sx + ex) / 2, Math.min(sy, ey) - 50, ex, ey + Math.min(1, (p - 0.25) * 3) * 20); g.stroke(); g.globalAlpha = 1;
    }
  }
  function drawDeer(g, ls, t) {
    const m = SPRITES.sort && SPRITES.sort[0], gray = deerGray();
    const h = DEER.size, w = m ? (h * m.w) / m.h : h * 0.85, x0 = DEER.x - w / 2, y0 = DEER.y - h / 2;
    UI.drawCard(g, DEER.x - 150, 118, 300, 448, '#fbf3df');
    if (gray) { g.globalAlpha = 0.85; g.drawImage(gray, x0, y0, w, h); g.globalAlpha = 1; }
    else GK.fit(g, 'sort', 0, DEER.x, DEER.y, h, { alpha: 0.4 });
    // 每排好一种颜色，鹿身上对应那块亮起来（一团水彩 + 光晕）
    for (let c = 0; c < 9; c++) {
      const tgt = ls.done.has(c) ? 1 : 0;
      ls.lit[c] += (tgt - ls.lit[c]) * Math.min(1, 0.05 + (ls.dt || 0) * 3);
      if (ls.lit[c] < 0.02) continue;
      const [rx, ry] = SPOT[c], px = x0 + rx * w, py = y0 + ry * h;
      g.globalAlpha = ls.lit[c] * 0.75;
      g.drawImage(spot(c), px - 34, py - 26);
      g.globalAlpha = 1;
      GK.glow(g, px, py, 40, '255,240,200', 0.3 * ls.lit[c]);
    }
    for (let c = 0; c < ls.n; c++) {
      const x = DEER.x - ((ls.n - 1) * 28) / 2 + c * 28, y = 528, on = ls.done.has(c);
      g.globalAlpha = on ? 1 : 0.35; g.drawImage(layer(c), x - 11, y - 11, 22, 22); g.globalAlpha = 1;
      if (on) UI.text(g, '✓', x, y, 14, { color: '#3b2a1f' });
    }
    UI.text(g, `九色鹿 ${ls.done.size} / ${ls.n} 色`, DEER.x, 150, 22, { color: UI.INK });
  }

  function afterChange(ls) {
    const now = SR.doneSet(ls.ts);
    for (const c of now) if (!ls.done.has(c)) {
      Sound.sfx.sparkle();
      GK.float(ls, NAME[c] + '色回到九色鹿身上啦', DEER.x, 200 + (c % 3) * 30, '#c0583e');
      const [rx, ry] = SPOT[c]; GK.addDots(ls, DEER.x - 150 + rx * 300, DEER.y - 150 + ry * 300, [COL[c], '#ffffff', '#f1d79a'], 16);
      ls.ts.forEach((T) => { if (T.frz === c) { GK.float(ls, '冰化开了！', 510, 200, '#2f5f80'); Sound.sfx.splash(); } });
    }
    ls.done = now;
  }
  function anyPour(ts) { for (let i = 0; i < ts.length; i++) for (let j = 0; j < ts.length; j++) if (SR.canPour(ts, i, j)) return true; return false; }
  function update(ls, dt, inp, g, t) {
    ls.t += dt; ls.dt = dt;
    GK.bg(g, 'sort');
    g.fillStyle = 'rgba(248,240,220,0.32)'; g.fillRect(0, 0, W, H);
    const Ps = layout(ls);
    // 托着瓶子的木架
    const rowsY = [...new Set(Ps.map((P) => P.bottom))];
    for (const y of rowsY) { const xs = Ps.filter((P) => P.bottom === y).map((P) => P.x); g.drawImage(shelf(Math.max(...xs) - Math.min(...xs) + 130), Math.min(...xs) - 65, y - 2); }
    if (ls.anim) { ls.anim.p += dt / 0.6; if (ls.anim.p >= 1) ls.anim = null; }
    ls.ts.forEach((T, k) => {
      let lift = k === ls.sel ? 22 : 0;
      if (ls.anim && ls.anim.from === k) lift = 30 * Math.sin(Math.min(1, ls.anim.p) * Math.PI);
      if (ls.shake && ls.shake.k === k) lift += Math.sin(ls.shake.t * 60) * 4;
      drawTube(g, ls, T, k, { ...Ps[k], bottom: Ps[k].bottom }, lift, t);
    });
    if (ls.anim) drawPour(g, ls, Ps, t);
    if (ls.shake) { ls.shake.t -= dt; if (ls.shake.t <= 0) ls.shake = null; }
    if (ls.hintPair) { ls.hintPair.t -= dt; if (ls.hintPair.t <= 0) ls.hintPair = null; }
    GK.dots(g, ls, dt);
    GK.finish(g);
    drawDeer(g, ls, t);
    const ub = UI.button(g, `撤回 ${ls.undoLeft}`, BTN.undo.x, BTN.undo.y, 124, 50, { size: 22, color: ls.undoLeft && ls.hist.length ? '#e6dccb' : '#d9cfbf', textColor: ls.undoLeft ? UI.INK : '#9a8a78' });
    const ab = UI.button(g, ls.added ? '已加空瓶' : '加空瓶', BTN.add.x, BTN.add.y, 124, 50, { size: 22, color: ls.added ? '#d9cfbf' : '#e8c07a', textColor: ls.added ? '#9a8a78' : UI.INK });
    if (ls.end > 0) {
      ls.end -= dt;
      UI.seal(g, '归鹿', 510, 300, 120 * ease((2.2 - ls.end) / 0.3), { rot: -0.1 });
      GK.drawFloats(g, ls, dt);
      if (ls.end <= 0) { ls.stars = !ls.added && !ls.undos ? 3 : ls.added && ls.undos ? 1 : 2; return 'win'; }
      return;
    }
    // 没路可走：还能撤回/加瓶就提醒，都用完了才算这一关没过
    const stuck = !ls.anim && !SR.won(ls.ts) && !anyPour(ls.ts);
    if (stuck) {
      UI.drawCard(g, 330, 560, 360, 50, '#f1e2bf');
      UI.text(g, ls.undoLeft || !ls.added ? '倒不动了，撤回或加个空瓶吧' : '倒不动了……', 510, 585, 22, { color: UI.RED });
      if (!ls.undoLeft && ls.added) { ls.why = '瓶子都倒不动了，再试一次吧'; return 'lose'; }
    }
    if (inp.pressed && !ls.anim) {
      if (UI.hit(ub, inp.x, inp.y)) {
        if (ls.undoLeft && ls.hist.length) { ls.ts = ls.hist.pop(); ls.undoLeft--; ls.undos++; ls.sel = -1; afterChange(ls); Sound.sfx.page(); } else Sound.sfx.bad();
        return;
      }
      if (UI.hit(ab, inp.x, inp.y)) {
        if (!ls.added) { ls.hist.push(SR.clone(ls.ts)); ls.ts = ls.ts.concat([{ cap: 4, u: [], h: [], frz: -1 }]); ls.added = true; Sound.sfx.pop(); } else Sound.sfx.bad();
        return;
      }
      const k = Ps.findIndex((P, q) => inp.x > P.x - TW / 2 - 14 && inp.x < P.x + TW / 2 + 14 && inp.y > P.top - 40 && inp.y < P.bottom + 16);
      if (k < 0) { ls.sel = -1; return; }
      if (ls.sel < 0) {
        const T = ls.ts[k];
        if (!T.u.length || SR.isFrozen(ls.ts, T) || SR.doneColor(T) >= 0) { ls.shake = { k, t: 0.3 }; Sound.sfx.bad(); return; }
        ls.sel = k; Sound.sfx.click();
      } else if (ls.sel === k) ls.sel = -1;
      else {
        const a = ls.sel, n = SR.canPour(ls.ts, a, k);
        if (!n) { ls.shake = { k, t: 0.3 }; Sound.sfx.bad(); const T = ls.ts[k]; if (T.u.length && T.u.length < T.cap && !SR.isFrozen(ls.ts, T)) GK.float(ls, '颜色不一样', Ps[k].x, Ps[k].top - 50, UI.RED); ls.sel = -1; return; }
        const c = SR.top(ls.ts[a]);
        ls.hist.push(SR.clone(ls.ts)); if (ls.hist.length > 40) ls.hist.shift();
        ls.ts = SR.pour(ls.ts, a, k);
        ls.anim = { from: a, to: k, n, c, p: 0 }; ls.sel = -1;
        Sound.sfx.splash();
        afterChange(ls);
        if (SR.won(ls.ts)) { ls.end = 2.2; Sound.sfx.gong(); GK.addDots(ls, DEER.x, DEER.y, COL, 50); }
      }
    }
    GK.drawFloats(g, ls, dt);
  }
  const levels = SR.SPECS.map((s) => ({ name: s.name, star: '不加空瓶、不撤回就排好' }));
  return GL.make({ id: 'sort', title: '九色归鹿', pass: 6, levels, start, update, hint });
})();
