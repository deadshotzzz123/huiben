// 曹冲称大象：把形状不同的石头拖进船舱，点一下转方向，重量正好等于大象就“称！”
// SC 是纯逻辑（形状、摆放、搜索最少块数），测试脚本和“提示”都直接用它；后半用 GL.make 包成 8 关。
const SC = (() => {
  const SH = { o: [[0, 0]], i2: [[0, 0], [1, 0]], i3: [[0, 0], [1, 0], [2, 0]], l3: [[0, 0], [0, 1], [1, 1]],
    l4: [[0, 0], [0, 1], [0, 2], [1, 2]], t4: [[0, 0], [1, 0], [2, 0], [1, 1]], sq: [[0, 0], [1, 0], [0, 1], [1, 1]] };
  const CC = {};
  function cells(sh, r) {
    const k = sh + (r & 3);
    if (CC[k]) return CC[k];
    let cs = SH[sh];
    for (let i = 0; i < (r & 3); i++) cs = cs.map(([x, y]) => [-y, x]);
    const mx = Math.min(...cs.map((c) => c[0])), my = Math.min(...cs.map((c) => c[1]));
    return (CC[k] = cs.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]));
  }
  function orients(sh) {
    const out = [], seen = new Set();
    for (let r = 0; r < 4; r++) { const k = JSON.stringify(cells(sh, r)); if (!seen.has(k)) { seen.add(k); out.push(r); } }
    return out;
  }
  // 船舱：{ rows, cols, t（这条船要的重量）, hole, mid }；放平关 mid = 中线（列数一半），石头不能跨中线
  function board(B, bal) {
    const hole = new Uint8Array(B.r * B.c);
    (B.holes || []).forEach(([x, y]) => { hole[y * B.c + x] = 1; });
    return { rows: B.r, cols: B.c, t: B.t, hole, mid: bal ? B.c / 2 : 0 };
  }
  // 放平关：这块石头有没有一部分在中线左边、一部分在右边
  const crosses = (b, cs, x) => !!b.mid && cs.some(([dx]) => x + dx < b.mid) && cs.some(([dx]) => x + dx >= b.mid);
  function fits(b, occ, cs, x, y) {
    for (const [dx, dy] of cs) {
      const cx = x + dx, cy = y + dy;
      if (cx < 0 || cy < 0 || cx >= b.cols || cy >= b.rows) return false;
      const k = cy * b.cols + cx;
      if (b.hole[k] || occ[k]) return false;
    }
    return !crosses(b, cs, x);
  }
  // 石头算在哪一边：看它各格的平均位置（放平关不许跨中线，所以总在某一边）
  function side(b, cs, x) {
    const cx = cs.reduce((a, c) => a + c[0] + x + 0.5, 0) / cs.length, mid = b.cols / 2;
    return cx < mid - 1e-6 ? -1 : cx > mid + 1e-6 ? 1 : 0;
  }
  // 把一组石头全部放进船舱；bal 时左右差不能超过 2。返回每块的 {r,x,y} 或 null
  function pack(b, list, bal) {
    const occ = new Uint8Array(b.rows * b.cols), res = [];
    const order = list.map((_, i) => i).sort((p, q) => SH[list[q].sh].length - SH[list[p].sh].length || list[q].w - list[p].w);
    let free = 0; for (let i = 0; i < b.hole.length; i++) if (!b.hole[i]) free++;
    if (list.reduce((a, s) => a + SH[s.sh].length, 0) > free) return null;
    const rest = new Array(order.length + 1).fill(0);
    for (let k = order.length - 1; k >= 0; k--) rest[k] = rest[k + 1] + list[order[k]].w;
    let nodes = 0;
    function rec(k, diff) {
      if (++nodes > 300000) return false;
      if (bal && Math.abs(diff) - rest[k] > 2) return false;
      if (k === order.length) return !bal || Math.abs(diff) <= 2;
      const s = list[order[k]];
      for (const r of s.only || orients(s.sh)) {
        const cs = cells(s.sh, r);
        for (let y = 0; y < b.rows; y++) for (let x = 0; x < b.cols; x++) {
          if (!fits(b, occ, cs, x, y)) continue;
          for (const [dx, dy] of cs) occ[(y + dy) * b.cols + x + dx] = 1;
          res[order[k]] = { r, x, y };
          if (rec(k + 1, diff + side(b, cs, x) * s.w)) return true;
          for (const [dx, dy] of cs) occ[(y + dy) * b.cols + x + dx] = 0;
        }
      }
      return false;
    }
    return rec(0, 0) ? res : null;
  }
  // 搜索：每块石头 不用 / 放甲船 / 放乙船；按块数从少到多试摆放
  function solve(L, all, fixed) {
    const bs = L.boats.map((B) => board(B, L.bal)), st = L.stones.map(([sh, w], k) => ({ sh, w, only: fixed ? [fixed[k]] : null })), n = st.length, nb = bs.length;
    const cands = [], asg = new Array(n).fill(-1);
    (function rec(i) {
      if (i === n) {
        const sums = bs.map(() => 0), cnt = asg.filter((a) => a >= 0).length;
        asg.forEach((a, j) => { if (a >= 0) sums[a] += st[j].w; });
        if (sums.every((s, k) => s === bs[k].t) && (!L.max || cnt <= L.max)) cands.push({ a: asg.slice(), cnt });
        return;
      }
      for (let a = -1; a < nb; a++) { asg[i] = a; rec(i + 1); }
    })(0);
    cands.sort((p, q) => p.cnt - q.cnt);
    let fit = 0, best = null, bad = 0;
    for (const c of cands) {
      if (!all && best) break;
      const sol = [];
      let ok = true;
      for (let k = 0; k < nb && ok; k++) {
        const idx = c.a.map((a, j) => (a === k ? j : -1)).filter((j) => j >= 0);
        const p = pack(bs[k], idx.map((j) => st[j]), L.bal);
        if (!p) ok = false; else idx.forEach((j, m) => sol.push({ i: j, b: k, ...p[m] }));
      }
      if (ok) { fit++; if (!best) best = { n: c.cnt, sol }; } else bad++;
    }
    return { min: best ? best.n : 0, sol: best ? best.sol : null, combos: cands.length, fit, bad };
  }
  const B = (r, c, t, holes) => ({ r, c, t, holes });
  // 按难度一关比一关难排：挑石头 → 石头多了挑几块 → 限块数 → 放平（分左右两舱）→ 转方向塞满 → 两条船（第一次见破洞）→ 破洞多 → 放平加破洞
  // 第 2~8 关用 tmp/huiben-tmp/zyf1207/scale/gen2.cjs 按每关的难度窗口生成，report.cjs 的难度指数逐关递增（约 7 → 13 → 14 → 19 → 21 → 23 → 25 → 29）
  // rot：石头一开始的朝向（第 5、7、8 关故意摆得和答案不一样，要点一下转过来）
  const LEVELS = [
    { name: '挑石头凑 13 斤', boats: [B(3, 4, 13)], stones: [['i2', 6], ['o', 1], ['i2', 5], ['o', 3], ['i2', 4]] },
    { name: '石头多了，挑对的几块', boats: [B(3, 4, 18)], stones: [['i3', 1], ['i3', 8], ['i3', 3], ['l3', 6], ['l3', 1], ['o', 7]] },
    { name: '最多放 4 块石头', max: 4, boats: [B(3, 5, 14)], stones: [['l3', 4], ['sq', 4], ['sq', 2], ['sq', 4], ['l3', 2], ['l4', 5], ['o', 2]] },
    { name: '放平：分左右两舱，差不能超过 2', bal: true, boats: [B(4, 6, 15)], stones: [['t4', 7], ['l4', 4], ['l4', 1], ['o', 3], ['l3', 3], ['l3', 6], ['l3', 6], ['sq', 3]] },
    { name: '转一转，正好塞满船舱', boats: [B(4, 4, 25)], stones: [['sq', 2], ['l3', 9], ['l3', 9], ['t4', 9], ['sq', 9], ['sq', 2], ['i2', 3]], rot: [0, 3, 0, 0, 0, 0, 0] },
    { name: '两只象两条船，乙船有破洞', boats: [B(3, 4, 12), B(3, 4, 18, [[3, 0], [0, 2]])], stones: [['sq', 7], ['t4', 3], ['i2', 8], ['t4', 2], ['l4', 5], ['l4', 1], ['l3', 8], ['i3', 5]] },
    { name: '破洞更多，还要转一转', boats: [B(4, 5, 25, [[1, 1], [3, 1], [2, 3], [0, 3]])], stones: [['l4', 3], ['i2', 6], ['sq', 5], ['t4', 2], ['i2', 3], ['t4', 8], ['l4', 1], ['i3', 7]], rot: [0, 1, 0, 3, 0, 3, 2, 1] },
    { name: '放平又有破洞，最难的一关', bal: true, boats: [B(5, 6, 34, [[0, 0], [5, 0], [2, 2], [3, 2], [0, 4], [5, 4]])], stones: [['sq', 6], ['l4', 1], ['sq', 7], ['sq', 9], ['o', 7], ['l4', 7], ['t4', 8], ['sq', 2], ['l4', 2]], rot: [0, 2, 0, 0, 0, 1, 2, 0, 1] },
  ];
  return { SH, cells, orients, board, fits, crosses, side, pack, solve, LEVELS };
})();
// ---- 画面 ----
Games.scale = (() => {
  const { W, H, ease } = GK;
  const MIN = [3, 3, 4, 4, 5, 5, 5, 6];           // 每关最少块数（zyf1207/scale/mins.cjs 搜索得出）
  const STONE_COL = ['#9aa4a6', '#a89a86', '#8e9c90', '#a39fb0', '#b0a28e', '#8f9aa8', '#a6a08a', '#9c948c', '#94a29a', '#ab9c98'];
  const TRAY = { x0: 452, x1: 1240, y0: 512, y1: 650 };
  const WATER_K = 38;                              // 正好等于大象时船下沉多少像素
  let lastStart = { i: -1, won: true };
  const cache = {};

  function stoneCanvas(sh, r, cs, ci) {
    const key = `${sh}${r}_${cs}_${ci}`;
    if (cache[key]) return cache[key];
    const cs0 = SC.cells(sh, r), w = Math.max(...cs0.map((c) => c[0])) + 1, h = Math.max(...cs0.map((c) => c[1])) + 1;
    Brush.seed(cs * 7 + ci * 31 + r);
    const c = Brush.canvas(w * cs + 10, h * cs + 10), g = c.getContext('2d'), has = (x, y) => cs0.some((q) => q[0] === x && q[1] === y);
    g.fillStyle = STONE_COL[ci % STONE_COL.length]; g.globalAlpha = 0.9;
    for (const [x, y] of cs0) {
      const l = has(x - 1, y) ? 0 : 3, t = has(x, y - 1) ? 0 : 3, rr = has(x + 1, y) ? 0 : 3, b = has(x, y + 1) ? 0 : 3;
      g.fillRect(5 + x * cs + l, 5 + y * cs + t, cs - l - rr, cs - t - b);
    }
    g.globalAlpha = 1;
    for (const [x, y] of cs0) Brush.watercolor(g, Brush.rect(5 + x * cs + 4, 5 + y * cs + 4, cs - 8, cs - 8, cs / 2), '#5f6a6c', { layers: 4, alpha: 0.08, amp: 0.3, edge: false });
    for (let k = 0; k < cs0.length * 3; k++) { g.fillStyle = 'rgba(60,60,60,0.18)'; const [x, y] = cs0[k % cs0.length]; g.beginPath(); g.arc(5 + x * cs + Brush.rand(5, cs - 5), 5 + y * cs + Brush.rand(5, cs - 5), Brush.rand(0.8, 2), 0, 7); g.fill(); }
    const ink = (a, b) => Brush.ink(g, [a, b], { width: Math.max(1.6, cs / 22), jitter: 0.3, color: '#3b2f28', alpha: 0.85, taper: false });
    for (const [x, y] of cs0) {
      const X = 5 + x * cs, Y = 5 + y * cs;
      if (!has(x, y - 1)) ink([X + 2, Y + 2], [X + cs - 2, Y + 2]);
      if (!has(x, y + 1)) ink([X + 2, Y + cs - 2], [X + cs - 2, Y + cs - 2]);
      if (!has(x - 1, y)) ink([X + 2, Y + 2], [X + 2, Y + cs - 2]);
      if (!has(x + 1, y)) ink([X + cs - 2, Y + 2], [X + cs - 2, Y + cs - 2]);
    }
    return (cache[key] = c);
  }
  function deckCanvas(B, cs, key) {
    if (cache[key]) return cache[key];
    Brush.seed(key.length * 17 + B.rows * 5 + B.cols);
    const w = B.cols * cs, h = B.rows * cs, c = Brush.canvas(w + 24, h + 24), g = c.getContext('2d');
    Brush.watercolor(g, Brush.rect(8, 8, w + 8, h + 8, 30), '#7a5532', { layers: 8, alpha: 0.2, amp: 0.05 });
    for (let y = 0; y < B.rows; y++) {
      Brush.watercolor(g, Brush.rect(12, 12 + y * cs + 2, w, cs - 4, 40), y % 2 ? '#c99a62' : '#d2a66c', { layers: 7, alpha: 0.16, amp: 0.04, edge: false });
      for (let k = 0; k < 3; k++) Brush.ink(g, [[14 + Brush.rand(0, w * 0.3), 12 + y * cs + Brush.rand(8, cs - 8)], [14 + Brush.rand(w * 0.5, w - 4), 12 + y * cs + Brush.rand(8, cs - 8)]], { width: 0.8, jitter: 0.6, color: '#8a5f36', alpha: 0.35 });
    }
    for (let y = 1; y < B.rows; y++) Brush.ink(g, [[12, 12 + y * cs], [12 + w, 12 + y * cs]], { width: 2, jitter: 0.4, color: '#5a3c22', alpha: 0.7 });
    for (let x = 1; x < B.cols; x++) Brush.ink(g, [[12 + x * cs, 12], [12 + x * cs, 12 + h]], { width: 1.2, jitter: 0.4, color: '#5a3c22', alpha: 0.4, gaps: true });
    for (let y = 0; y < B.rows; y++) for (let x = 0; x < B.cols; x++) if (B.hole[y * B.cols + x]) {
      const cx = 12 + x * cs + cs / 2, cy = 12 + y * cs + cs / 2;
      Brush.watercolor(g, Brush.ellipse(cx, cy, cs * 0.4, cs * 0.36, 12), '#2f5560', { layers: 10, alpha: 0.2, amp: 0.35 });
      Brush.ink(g, Brush.deform(Brush.ellipse(cx, cy, cs * 0.42, cs * 0.38, 10), 2, 0.25), { closed: true, width: 2.2, jitter: 0.6, color: '#2a1e16' });
    }
    Brush.ink(g, [[10, 10], [14 + w, 10], [14 + w, 14 + h], [10, 14 + h]], { closed: true, width: 4, jitter: 0.5, color: '#3b2a1f' });
    return (cache[key] = c);
  }
  const bbox = (sh, r) => { const cs = SC.cells(sh, r); return [Math.max(...cs.map((c) => c[0])) + 1, Math.max(...cs.map((c) => c[1])) + 1]; };

  function start(L, i) {
    const retried = lastStart.i === i && !lastStart.won;
    lastStart = { i, won: false };
    const boats = L.boats.map((B) => SC.board(B, L.bal)), nb = boats.length;
    const cs = nb > 1 ? 50 : Math.floor(Math.min(56, 230 / boats[0].rows, 330 / boats[0].cols));
    const G = boats.map((B, b) => {
      const w = B.cols * cs, h = B.rows * cs, cx = nb > 1 ? 570 + b * 330 : 720, gy = 126 + (5 - B.rows) * cs * 0.35;
      const boatW = nb > 1 ? w * 1.35 + 50 : w * 1.5 + 70, boatH = boatW * 127 / 520, top = gy + h - boatH * 0.3;
      return { B, cs, w, h, cx, gx: cx - w / 2, gy, boatW, boatH, top, wl: top + boatH * 0.62, k: Math.min(WATER_K, boatH * 0.4), s: 0, a: 0 };
    });
    const stones = L.stones.map(([sh, w], k) => ({ sh, w, r: L.rot ? L.rot[k] : 0, b: -1, x: 0, y: 0, ci: k, pop: 0 }));
    return { L, i, G, stones, drag: null, retried, wrong: 0, done: 0, shake: 0, ghost: null, t: 0 };
  }
  function occ(ls, b, except) {
    const B = ls.G[b].B, o = new Uint8Array(B.rows * B.cols);
    ls.stones.forEach((s, k) => { if (k !== except && s.b === b) for (const [dx, dy] of SC.cells(s.sh, s.r)) o[(s.y + dy) * B.cols + s.x + dx] = 1; });
    return o;
  }
  function sums(ls, b) {
    let t = 0, l = 0, r = 0;
    ls.stones.forEach((s, k) => {
      if (s.b !== b || (ls.drag && ls.drag.moved && ls.drag.i === k)) return;
      t += s.w; const sd = SC.side(ls.G[b].B, SC.cells(s.sh, s.r), s.x); if (sd < 0) l += s.w; else if (sd > 0) r += s.w;
    });
    return { t, l, r };
  }
  // 屏幕坐标 → 某条船的格子坐标（船会下沉、倾斜）
  function toCell(G, px, py) {
    const pvx = G.cx, pvy = G.gy + G.h + G.s, c = Math.cos(-G.a), s = Math.sin(-G.a);
    const dx = px - pvx, dy = py - pvy, x = pvx + dx * c - dy * s, y = pvy + dx * s + dy * c;
    return [(x - G.gx) / G.cs, (y - G.gy - G.s) / G.cs];
  }
  function trayLayout(ls) {
    const n = ls.stones.length, rows = n > 6 ? 2 : 1, per = Math.ceil(n / rows);
    const sw = (TRAY.x1 - TRAY.x0) / per, sh = (TRAY.y1 - TRAY.y0) / rows;
    return ls.stones.map((s, k) => {
      const [bw, bh] = bbox(s.sh, s.r), ts = Math.floor(Math.min(40, (sw * 0.82) / bw, (sh * 0.8) / bh));
      const cx = TRAY.x0 + sw * ((k % per) + 0.5), cy = TRAY.y0 + sh * (Math.floor(k / per) + 0.5) + 4;
      return { ts, x: cx - (bw * ts) / 2, y: cy - (bh * ts) / 2, cx, cy };
    });
  }
  function stoneAt(ls, px, py) {
    for (let k = ls.stones.length - 1; k >= 0; k--) {
      const s = ls.stones[k];
      if (s.b < 0) continue;
      const [cx, cy] = toCell(ls.G[s.b], px, py), X = Math.floor(cx), Y = Math.floor(cy);
      if (SC.cells(s.sh, s.r).some(([dx, dy]) => s.x + dx === X && s.y + dy === Y)) return { k, gx: cx - s.x, gy: cy - s.y, from: 'boat' };
    }
    const tl = trayLayout(ls);
    for (let k = 0; k < ls.stones.length; k++) {
      const s = ls.stones[k], T = tl[k];
      if (s.b >= 0) continue;
      const cx = (px - T.x) / T.ts, cy = (py - T.y) / T.ts, X = Math.floor(cx), Y = Math.floor(cy);
      if (SC.cells(s.sh, s.r).some(([dx, dy]) => dx === X && dy === Y) || Math.hypot(px - T.cx, py - T.cy) < 26) return { k, gx: Math.max(0, cx), gy: Math.max(0, cy), from: 'tray' };
    }
    return null;
  }
  // 拖着的石头会落到哪里
  function snapOf(ls, px, py) {
    const d = ls.drag, s = ls.stones[d.i], cs = SC.cells(s.sh, s.r);
    let best = null;
    ls.G.forEach((G, b) => {
      const [cx, cy] = toCell(G, px, py);
      if (cx < -1 || cy < -1 || cx > G.B.cols + 1 || cy > G.B.rows + 1) return;
      const x = Math.round(cx - d.gx), y = Math.round(cy - d.gy);
      const ok = SC.fits(G.B, occ(ls, b, d.i), cs, x, y);
      if (!best || ok) best = { b, x, y, ok };
    });
    return best;
  }

  function waterCanvas(G, key) {
    if (cache[key]) return cache[key];
    Brush.seed(key.length * 3 + 11);
    const w = G.boatW + 160, c = Brush.canvas(w, 90), g = c.getContext('2d');
    Brush.watercolor(g, Brush.rect(4, 8, w - 8, 78, 40), '#6fa9b4', { layers: 12, alpha: 0.08, amp: 0.08, edge: false });
    for (let k = 0; k < 5; k++) {
      const y = 12 + k * 14, pts = [];
      for (let x = 10 + (k % 2) * 30; x < w - 20; x += 22) pts.push([x, y + Math.sin(x * 0.08 + k) * 3]);
      Brush.ink(g, pts, { width: 1.4, jitter: 0.3, color: '#f4f8f4', alpha: 0.5 - k * 0.08, gaps: true });
    }
    // 两头和下边淡出，免得像一块方方的玻璃
    g.globalCompositeOperation = 'destination-in';
    const gx = g.createLinearGradient(0, 0, w, 0);
    gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(0.2, 'rgba(0,0,0,1)'); gx.addColorStop(0.8, 'rgba(0,0,0,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gx; g.fillRect(0, 0, w, 90);
    const gy = g.createLinearGradient(0, 0, 0, 90);
    gy.addColorStop(0, 'rgba(0,0,0,1)'); gy.addColorStop(0.55, 'rgba(0,0,0,0.85)'); gy.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gy; g.fillRect(0, 0, w, 90);
    g.globalCompositeOperation = 'source-over';
    return (cache[key] = c);
  }
  function drawStone(g, s, x, y, cs, alpha) {
    const c = stoneCanvas(s.sh, s.r, cs, s.ci), cells = SC.cells(s.sh, s.r);
    g.globalAlpha = alpha ?? 1;
    g.drawImage(c, x - 5, y - 5);
    const mx = cells.reduce((a, q) => a + q[0], 0) / cells.length, my = cells.reduce((a, q) => a + q[1], 0) / cells.length;
    const lab = cells.reduce((b, q) => (Math.hypot(q[0] - mx, q[1] - my) < Math.hypot(b[0] - mx, b[1] - my) ? q : b));
    UI.text(g, String(s.w), x + (lab[0] + 0.5) * cs, y + (lab[1] + 0.5) * cs, cs * 0.56, { color: '#2a1e16', stroke: 'rgba(240,236,226,0.75)', strokeW: 4, bold: true });
    g.globalAlpha = 1;
  }
  function drawBoat(g, ls, G, b, t) {
    const bob = Math.sin(t * 1.6 + b) * 2, S = G.s + bob, pvx = G.cx, pvy = G.gy + G.h + S;
    g.save(); g.translate(pvx, pvy); g.rotate(G.a); g.translate(-pvx, -pvy);
    if (!GK.fit(g, 'scale', 1, G.cx, G.top + G.boatH / 2 + S, G.boatW)) GK.stub(g, G.cx, G.top + G.boatH / 2 + S, G.boatH, '#a0784a', '船');
    // 刻在船身上的“大象线”
    const ly = G.wl - G.k + S, lx0 = G.cx - G.boatW * 0.36, lx1 = G.cx + G.boatW * 0.36;
    g.strokeStyle = 'rgba(184,57,42,0.9)'; g.lineWidth = 3; g.setLineDash([10, 6]);
    g.beginPath(); g.moveTo(lx0, ly); g.lineTo(lx1, ly); g.stroke(); g.setLineDash([]);
    UI.text(g, '象', lx1 + 14, ly, 18, { color: UI.RED, stroke: 'rgba(255,248,230,0.8)', strokeW: 4 });
    g.drawImage(deckCanvas(G.B, G.cs, `deck${ls.i}_${b}`), G.gx - 12, G.gy - 12 + S);
    // 放平关：船舱正中一道隔板，石头只能放在左舱或右舱，不能压在隔板上
    if (ls.L.bal) {
      g.strokeStyle = '#5a3c22'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(G.cx, G.gy - 10 + S); g.lineTo(G.cx, G.gy + G.h + 10 + S); g.stroke();
      g.strokeStyle = 'rgba(184,57,42,0.8)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(G.cx, G.gy - 10 + S); g.lineTo(G.cx, G.gy + G.h + 10 + S); g.stroke(); g.lineCap = 'butt';
    }
    ls.stones.forEach((s, k) => {
      if (s.b !== b || (ls.drag && ls.drag.moved && ls.drag.i === k)) return;
      drawStone(g, s, G.gx + s.x * G.cs, G.gy + s.y * G.cs + S, G.cs);
    });
    if (ls.ghost && ls.ghost.b === b) {
      const s = ls.stones[ls.drag.i];
      g.fillStyle = ls.ghost.ok ? 'rgba(120,190,110,0.35)' : 'rgba(200,70,50,0.35)';
      for (const [dx, dy] of SC.cells(s.sh, s.r)) {
        const X = ls.ghost.x + dx, Y = ls.ghost.y + dy;
        if (X >= 0 && Y >= 0 && X < G.B.cols && Y < G.B.rows) g.fillRect(G.gx + X * G.cs + 3, G.gy + Y * G.cs + 3 + S, G.cs - 6, G.cs - 6);
      }
    }
    g.restore();
    // 水面压在船身下半截：船越重沉得越深，大象线也跟着往下走
    g.globalAlpha = 0.82;
    g.drawImage(waterCanvas(G, `water${ls.i}_${b}`), G.cx - G.boatW / 2 - 80, G.wl - 6 + Math.sin(t * 2 + b) * 1.5);
    g.globalAlpha = 1;
    if (ls.G.length > 1) UI.seal(g, b ? '乙' : '甲', G.gx - 26, G.gy + 6 + S, 30, { rot: -0.1 });
  }
  function readout(g, ls) {
    const lines = [], nb = ls.G.length, used = ls.stones.filter((s) => s.b >= 0).length;
    ls.G.forEach((G, b) => { const m = sums(ls, b); lines.push([(nb > 1 ? (b ? '乙船' : '甲船') + ' ' : '现在 ') + m.t + ' 斤', m.t === G.B.t ? '#3f7a3a' : m.t > G.B.t ? UI.RED : UI.INK, (nb > 1 ? (b ? '乙象' : '甲象') : '大象') + ' ' + G.B.t + ' 斤']); });
    const extra = [];
    if (ls.L.bal) { const m = sums(ls, 0), d = Math.abs(m.l - m.r); extra.push([`左 ${m.l} 斤 · 右 ${m.r} 斤`, d > 2 ? UI.RED : '#3f7a3a']); }
    if (ls.L.max) extra.push([`石头 ${used} / 最多 ${ls.L.max} 块`, used > ls.L.max ? UI.RED : '#6a4a30']);
    const h = 26 + lines.length * 62 + extra.length * 32;
    UI.drawCard(g, 34, 118, 330, h, '#fbf3df');
    lines.forEach(([a, col, b2], k) => {
      UI.text(g, a, 52, 152 + k * 62, 34, { color: col, align: 'left' });
      UI.text(g, '/ ' + b2, 350, 158 + k * 62, 24, { color: '#8a6a4a', align: 'right' });
    });
    extra.forEach(([a, col], k) => UI.text(g, a, 199, 150 + lines.length * 62 + k * 32, 22, { color: col }));
    return 118 + h;
  }
  function checkWin(ls) {
    for (let b = 0; b < ls.G.length; b++) {
      const m = sums(ls, b), t = ls.G[b].B.t, nm = ls.G.length > 1 ? (b ? '乙船' : '甲船') : '';
      if (m.t < t) return `${nm}还差 ${t - m.t} 斤`;
      if (m.t > t) return `${nm}多了 ${m.t - t} 斤`;
      if (ls.L.bal && Math.abs(m.l - m.r) > 2) return `船歪了：左右差 ${Math.abs(m.l - m.r)} 斤`;
    }
    const used = ls.stones.filter((s) => s.b >= 0).length;
    if (ls.L.max && used > ls.L.max) return `石头太多了，最多 ${ls.L.max} 块`;
    return null;
  }

  const SEAL = { x: 1150, y: 300, r: 62 };
  function tryRotate(ls, k) {
    const s = ls.stones[k], r2 = (s.r + 1) & 3;
    if (s.b < 0) { s.r = r2; return true; }
    const G = ls.G[s.b], o = occ(ls, s.b, k), cs = SC.cells(s.sh, r2), opts = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) opts.push([dx, dy]);
    opts.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));
    for (const [dx, dy] of opts) if (SC.fits(G.B, o, cs, s.x + dx, s.y + dy)) { s.r = r2; s.x += dx; s.y += dy; return true; }
    return false;
  }
  function hint(ls) {
    if (!ls.sol) ls.sol = SC.solve(ls.L).sol;
    if (!ls.sol) return null;
    // 形状和重量都一样的石头可以互换：解里的位置由哪一块占都算对
    const S = ls.stones, same = (a, b) => a.sh === b.sh && a.w === b.w;
    const key = (sh, r, x, y) => SC.cells(sh, r).map(([dx, dy]) => `${x + dx},${y + dy}`).join(' ');
    const at = (s, q) => s.b === q.b && key(s.sh, s.r, s.x, s.y) === key(s.sh, q.r, q.x, q.y);
    const used = new Set(), open = [];
    for (const q of ls.sol) {
      const k = S.findIndex((s, j) => !used.has(j) && same(s, S[q.i]) && at(s, q));
      if (k >= 0) used.add(k); else open.push(q);
    }
    // 船上没对上解的石头：同款石头还有空位要去，就让它挪过去；否则搬回岸上
    const pick = (q) => {
      const cand = S.map((s, j) => j).filter((j) => !used.has(j) && same(S[j], S[q.i]));
      return cand.find((j) => S[j].b >= 0) ?? cand.find((j) => S[j].b < 0);
    };
    const extra = S.findIndex((s, j) => s.b >= 0 && !used.has(j) && !open.some((q) => same(s, S[q.i])));
    if (extra >= 0) return `先把 ${S[extra].w} 斤的石头搬回岸上`;
    for (const q of open) {
      const j = pick(q);
      if (j === undefined) continue;
      const s = S[j];
      ls.hintCells = { b: q.b, cells: SC.cells(s.sh, q.r).map(([dx, dy]) => [q.x + dx, q.y + dy]), t: 3.5 };
      const turn = key(s.sh, s.r, 0, 0) !== key(s.sh, q.r, 0, 0);
      return `把${s.b >= 0 ? '船上' : ''} ${s.w} 斤的石头放到发光的格子里` + (turn ? '（要转一转）' : '');
    }
    return { text: '都摆好了，点“称！”', free: true };
  }
  function update(ls, dt, inp, g, t) {
    ls.t += dt;
    GK.bg(g, 'scale');
    g.fillStyle = 'rgba(248,240,220,0.22)'; g.fillRect(0, 0, W, H);
    const two = ls.G.length > 1;
    // 岸上：大象和曹冲
    if (two) {
      GK.fit(g, 'scale', 0, 120, 420, 170); GK.fit(g, 'scale', 0, 250, 450, 150, { flip: true });
    } else GK.fit(g, 'scale', 0, 170, 420, 250);
    const jump = ls.done > 0 ? Math.abs(Math.sin(ls.t * 9)) * 10 : 0;
    GK.fit(g, 'scale', 2, 352, 452 - jump, 160);
    // 船：重量越接近大象，船沉得越深；放平关里左右不一样重船会歪
    ls.G.forEach((G, b) => {
      const m = sums(ls, b), f = Math.min(1.35, m.t / G.B.t);
      G.s += (G.k * f - G.s) * Math.min(1, dt * 4);
      const at = ls.L.bal ? Math.max(-0.13, Math.min(0.13, ((m.r - m.l) / G.B.t) * 0.3)) : 0;
      G.a += (at - G.a) * Math.min(1, dt * 3);
      drawBoat(g, ls, G, b, t);
      if (ls.hintCells && ls.hintCells.b === b && ls.hintCells.t > 0) {
        ls.hintCells.t -= dt;
        g.fillStyle = `rgba(255,220,120,${0.35 + 0.25 * Math.sin(t * 8)})`;
        for (const [x, y] of ls.hintCells.cells) g.fillRect(G.gx + x * G.cs + 4, G.gy + y * G.cs + 4 + G.s, G.cs - 8, G.cs - 8);
      }
    });
    GK.dots(g, st0(ls), dt);
    GK.finish(g);
    // 岸边石头堆
    UI.drawCard(g, TRAY.x0 - 14, TRAY.y0 - 32, TRAY.x1 - TRAY.x0 + 28, TRAY.y1 - TRAY.y0 + 40, '#efe2c4');
    UI.text(g, '岸边的石头：拖进船舱，点一下转方向', (TRAY.x0 + TRAY.x1) / 2, TRAY.y0 - 14, 18, { color: '#8a6a4a' });
    const tl = trayLayout(ls);
    ls.stones.forEach((s, k) => {
      if (s.b >= 0 || (ls.drag && ls.drag.moved && ls.drag.i === k)) return;
      s.pop = Math.min(1, s.pop + dt * 4);
      drawStone(g, s, tl[k].x, tl[k].y, tl[k].ts);
    });
    readout(g, ls);
    // “称！”大印
    const allOk = !checkWin(ls), pulse = allOk ? 1 + Math.sin(t * 6) * 0.06 : 1;
    if (allOk) GK.glow(g, SEAL.x, SEAL.y, 110, '255,200,120', 0.5);
    UI.seal(g, '称', SEAL.x, SEAL.y, SEAL.r * 2 * pulse, { rot: -0.08, alpha: allOk ? 0.95 : 0.75 });
    UI.text(g, '点印章称一称', SEAL.x, SEAL.y + 84, 18, { color: '#6a4a30', stroke: 'rgba(251,243,223,0.85)', strokeW: 5 });
    // 输入
    if (ls.done > 0) {
      ls.done -= dt;
      UI.seal(g, '正好', 720, 260, 120 * ease((1.6 - ls.done) / 0.3), { rot: 0.12 });
      if (ls.done <= 0) {
        const used = ls.stones.filter((s) => s.b >= 0).length;
        ls.stars = 1 + (ls.retried ? 0 : 1) + (used <= MIN[ls.i] ? 1 : 0);
        lastStart.won = true;
        return 'win';
      }
    } else handle(ls, inp, dt);
    if (ls.drag && ls.drag.moved) {
      const s = ls.stones[ls.drag.i], cs = ls.G[0].cs;
      drawStone(g, s, inp.x - ls.drag.gx * cs, inp.y - ls.drag.gy * cs, cs, 0.92);
    }
    GK.drawFloats(g, ls, dt);
  }
  const st0 = (ls) => ls;
  function handle(ls, inp, dt) {
    if (inp.pressed) {
      if (Math.hypot(inp.x - SEAL.x, inp.y - SEAL.y) < SEAL.r + 10) {
        const why = checkWin(ls);
        if (!why) {
          ls.done = 1.6; Sound.sfx.gong();
          ls.G.forEach((G) => GK.addDots(ls, G.cx, G.wl, ['#f1d79a', '#ffffff', '#b8392a'], 26));
        } else { ls.wrong++; Sound.sfx.bad(); GK.float(ls, why, 720, 470, UI.RED); }
        return;
      }
      const h = stoneAt(ls, inp.x, inp.y);
      if (h) { ls.drag = { i: h.k, gx: h.gx, gy: h.gy, from: h.from, sx: inp.x, sy: inp.y, moved: false }; Sound.sfx.click(); }
    }
    const d = ls.drag;
    if (!d) return;
    if (inp.down && !d.moved && Math.hypot(inp.x - d.sx, inp.y - d.sy) > 10) d.moved = true;
    ls.ghost = d.moved ? snapOf(ls, inp.x, inp.y) : null;
    if (inp.released || !inp.down) {
      const s = ls.stones[d.i];
      if (!d.moved) {
        if (tryRotate(ls, d.i)) Sound.sfx.turn(); else { Sound.sfx.bad(); GK.float(ls, '这里转不开', inp.x, inp.y - 30, UI.RED); }
      } else {
        const sn = ls.ghost;
        if (sn && sn.ok) {
          s.b = sn.b; s.x = sn.x; s.y = sn.y; Sound.sfx.thunk();
          const G = ls.G[sn.b];
          GK.addDots(ls, G.gx + (sn.x + 0.5) * G.cs, G.gy + (sn.y + 0.5) * G.cs + G.s, ['#c99a62', '#9aa4a6', '#fff'], 8);
        } else if (inp.y > TRAY.y0 - 40 || !sn) { if (s.b >= 0) Sound.sfx.pop(); s.b = -1; s.pop = 0; }
        else { Sound.sfx.bad(); GK.float(ls, sn && SC.crosses(ls.G[sn.b].B, SC.cells(s.sh, s.r), sn.x) ? '不能压在中间隔板上' : '放不下', inp.x, inp.y - 30, UI.RED); }
      }
      ls.drag = null; ls.ghost = null;
    }
  }
  const levels = SC.LEVELS.map((L, i) => ({ ...L, star: `只用 ${MIN[i]} 块石头称出来，不点“重来”` }));
  const game = GL.make({ id: 'scale', title: '曹冲称大象', pass: 3, levels, start, update: (ls, dt, inp, g, t) => update(ls, dt, inp, g, t), hint, hintCost: true, hintAt: [846, 448] });
  game.MIN = MIN;
  return game;
})();
