// 暖暖凉席：拖着黄香一格一格滚过凉席，走过的格子由冷蓝变暖橙；每格只能滚一次，全暖就成功。
// 地图字符：. 凉席  S 起点  P 枕头(挡路；正对窗缝时能推上去堵风)  B 木箱(挡路)  I 冰格(要滚两遍)
//           a/b/c 被角(同字母成对传送)  W 漏风窗缝(每 4 步吹凉旁边一格，枕头堵上就停)  H 汤婆子(踩上去连周围 4 格一起暖)
// WM 是纯逻辑 + 关卡表 + DFS（测试和“提示”都用它），后半用 GL.make 包成 10 关。
const WM = (() => {
  const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  function load(L) {
    const rows = L.map.length, cols = L.map[0].length, n = rows * cols;
    const s = { rows, cols, need: new Int8Array(n), kind: [], pillow: new Uint8Array(n), crack: -1, covered: false, pos: 0, steps: 0, tele: {}, used: new Uint8Array(n) };
    const pairs = {};
    L.map.forEach((row, y) => [...row].forEach((ch, x) => {
      const i = y * cols + x;
      let k = 'mat', need = 1;
      if (ch === 'S') { s.pos = i; need = 0; }
      else if (ch === 'B') { k = 'box'; need = -1; }
      else if (ch === 'P') { s.pillow[i] = 1; }
      else if (ch === 'I') { k = 'ice'; need = 2; }
      else if (ch === 'W') { k = 'crack'; need = -1; s.crack = i; }
      else if (ch === 'H') { k = 'bottle'; }
      else if (/[a-c]/.test(ch)) { k = 'quilt'; (pairs[ch] = pairs[ch] || []).push(i); }
      s.kind[i] = k; s.need[i] = need;
    }));
    for (const p of Object.values(pairs)) { s.tele[p[0]] = p[1]; s.tele[p[1]] = p[0]; }
    // 只是挡路的枕头（不在窗缝的推动线上）当作障碍：need = -1
    for (let i = 0; i < n; i++) if (s.pillow[i] && !canEverPush(s, i)) { s.need[i] = -1; s.kind[i] = 'pillowWall'; }
    return s;
  }
  function canEverPush(s, i) {
    if (s.crack < 0) return false;
    const x = i % s.cols, y = (i / s.cols) | 0, cx = s.crack % s.cols, cy = (s.crack / s.cols) | 0;
    return Math.abs(x - cx) + Math.abs(y - cy) === 1;
  }
  const clone = (s) => ({ ...s, need: s.need.slice(), pillow: s.pillow.slice(), used: s.used.slice() });
  const xy = (s, i) => [i % s.cols, (i / s.cols) | 0];
  function nb(s, i, d) {
    const [x, y] = xy(s, i), X = x + D[d][0], Y = y + D[d][1];
    return X < 0 || Y < 0 || X >= s.cols || Y >= s.rows ? -1 : Y * s.cols + X;
  }
  // 朝方向 d 走一步，能走返回新状态（附带 ev 事件给画面用），不能走返回 null
  function move(s0, d) {
    const t = nb(s0, s0.pos, d);
    if (t < 0) return null;
    const s = clone(s0), ev = { from: s0.pos, d, push: false, tele: -1, bottle: false, chill: -1 };
    if (s.pillow[t]) {
      const beyond = nb(s, t, d);
      if (beyond !== s.crack || s.covered || s.need[t] <= 0) return null;
      s.pillow[t] = 0; s.pillow[beyond] = 1; s.covered = true; ev.push = beyond;
    }
    if (s.need[t] <= 0) return null;
    s.need[t]--; s.pos = t;
    if (s.kind[t] === 'quilt' && s.need[t] === 0) {
      const o = s.tele[t];
      if (s.need[o] <= 0) return null;
      s.need[o]--; s.pos = o; ev.tele = o;
    }
    if (s.kind[t] === 'bottle' && !s.used[t]) {
      s.used[t] = 1; ev.bottle = true;
      for (let k = 0; k < 4; k++) { const q = nb(s, t, k); if (q >= 0 && s.need[q] > 0 && !s.pillow[q]) s.need[q] = 0; }
    }
    s.steps++;
    if (!won(s) && s.crack >= 0 && !s.covered && s.steps % 4 === 0) {
      for (let k = 0; k < 4; k++) {
        const q = nb(s, s.crack, k);
        if (q >= 0 && q !== s.pos && s.need[q] === 0 && s.kind[q] !== 'box' && s.kind[q] !== 'pillowWall' && !s.pillow[q] && s.kind[q] !== 'quilt') { s.need[q] = 1; ev.chill = q; break; }
      }
    }
    s.ev = ev;
    return s;
  }
  function won(s) { for (let i = 0; i < s.need.length; i++) if (s.need[i] > 0 && !s.pillow[i]) return false; return true; }
  // 剪枝：没有窗缝在吹时，剩下的冷格必须和黄香连成一片
  function connected(s) {
    if (s.crack >= 0 && !s.covered) return true;
    const n = s.need.length, seen = new Uint8Array(n), st = [s.pos]; seen[s.pos] = 1;
    let cnt = 0, total = 0;
    for (let i = 0; i < n; i++) if (s.need[i] > 0 && i !== s.pos) total++;
    while (st.length) {
      const i = st.pop();
      const go = (q) => { if (q >= 0 && !seen[q] && (s.need[q] > 0 || s.pillow[q])) { seen[q] = 1; if (s.need[q] > 0) cnt++; st.push(q); } };
      for (let k = 0; k < 4; k++) go(nb(s, i, k));
      if (s.tele[i] !== undefined) go(s.tele[i]);
    }
    return cnt >= total;
  }
  const key = (s) => s.pos + '|' + s.need.join('') + '|' + s.covered + '|' + (s.steps & 3);
  // DFS：返回 { sols（最多数到 cap）, path（第一条解的方向序列）, nodes }
  function solve(s0, cap = 50, budget = 3e6) {
    let sols = 0, path = null, nodes = 0;
    const dead = new Set(), cur = [];
    function rec(s) {
      if (won(s)) { sols++; if (!path) path = cur.slice(); return true; }
      if (++nodes > budget || sols >= cap) return false;
      const k = key(s);
      if (dead.has(k) || !connected(s)) return false;
      let any = false;
      for (let d = 0; d < 4; d++) {
        const t = move(s, d);
        if (!t) continue;
        cur.push(d);
        if (rec(t)) any = true;
        cur.pop();
        if (sols >= cap) return true;
      }
      if (!any) dead.add(k);
      return any;
    }
    rec(s0);
    return { sols, path, nodes };
  }
  // 关卡由 wm_gen.cjs 随机生成 + DFS 筛选（解越少越好、机关必须在解里用上），wm_solve.cjs 复核
  const LEVELS = [
    { name: '小席子', map: ['S..', '...', '...'] },
    { name: '枕头挡路', map: ['....', '..S.', '..P.', '..P.'] },
    { name: '起点在中间', map: ['.....', '.....', '..S..', '.B...', '.....'] },
    { name: '冰格要滚两遍', map: ['.I..', '....', '.S..', '..B.'] },
    { name: '两个冰格和木箱', map: ['.....', '.BI..', '.....', '..B..', 'S.I..'] },
    { name: '被角传送', map: ['.....', '...a.', 'SBa..', '.B..B', '.....'] },
    { name: '被角加冰格', map: ['..B..', '..SB.', 'I.a..', '...a.', '.....'] },
    { name: '先推枕头堵风', map: ['..S..', 'WP...', '.....', '.....', 'B....'] },
    { name: '汤婆子暖一片', map: ['..B...', '......', '....H.', '.B..S.', '......'] },
    { name: '爸爸的大床', map: ['...SaB', 'H.....', '.I..Ba', '......', 'P.....', 'W.....'] },
  ];
  return { D, load, clone, move, won, solve, nb, xy, LEVELS };
})();
// ---- 画面 ----
Games.warm = (() => {
  const { W, H, ease } = GK;
  const COLD = '#7fa9cf', WARM = '#f0a055', ICE = '#bfe0f2';
  const cache = {};
  function blob(cs, color, k) {
    const key = `${color}${cs}_${k}`;
    if (cache[key]) return cache[key];
    Brush.seed(cs * 3 + k * 17 + color.length);
    const c = Brush.canvas(cs + 8, cs + 8), g = c.getContext('2d');
    Brush.watercolor(g, Brush.rect(7, 7, cs - 6, cs - 6, cs / 3), color, { layers: 12, alpha: 0.1, amp: 0.22 });
    return (cache[key] = c);
  }
  // 竹凉席：一格一块，竹篾横纹 + 墨线压边
  function matCanvas(s, cs, key) {
    if (cache[key]) return cache[key];
    Brush.seed(s.rows * 31 + s.cols);
    const w = s.cols * cs, h = s.rows * cs, c = Brush.canvas(w + 40, h + 40), g = c.getContext('2d');
    Brush.watercolor(g, Brush.rect(8, 10, w + 24, h + 24, 40), '#6b4a2a', { layers: 8, alpha: 0.16, amp: 0.05 });
    Brush.watercolor(g, Brush.rect(14, 14, w + 12, h + 12, 40), '#d9c08a', { layers: 10, alpha: 0.2, amp: 0.04 });
    for (let y = 0; y < s.rows; y++) for (let x = 0; x < s.cols; x++) {
      const X = 20 + x * cs, Y = 20 + y * cs, i = y * s.cols + x, vert = (x + y) % 2;
      if (s.kind[i] === 'box' || s.kind[i] === 'crack') continue;
      Brush.watercolor(g, Brush.rect(X + 2, Y + 2, cs - 4, cs - 4, cs / 2), vert ? '#e2cf98' : '#d8c288', { layers: 5, alpha: 0.2, amp: 0.05, edge: false });
      g.strokeStyle = 'rgba(120,90,40,0.28)'; g.lineWidth = 1;
      for (let k = 1; k < 7; k++) {
        g.beginPath();
        if (vert) { g.moveTo(X + (k * cs) / 7, Y + 4); g.lineTo(X + (k * cs) / 7 + Brush.rand(-1, 1), Y + cs - 4); }
        else { g.moveTo(X + 4, Y + (k * cs) / 7); g.lineTo(X + cs - 4, Y + (k * cs) / 7 + Brush.rand(-1, 1)); }
        g.stroke();
      }
    }
    for (let y = 0; y <= s.rows; y++) Brush.ink(g, [[18, 20 + y * cs], [22 + w, 20 + y * cs]], { width: y % s.rows ? 1.4 : 3, jitter: 0.4, color: '#5a3c22', alpha: y % s.rows ? 0.45 : 0.9, taper: !(y % s.rows) ? false : true });
    for (let x = 0; x <= s.cols; x++) Brush.ink(g, [[20 + x * cs, 18], [20 + x * cs, 22 + h]], { width: x % s.cols ? 1.4 : 3, jitter: 0.4, color: '#5a3c22', alpha: x % s.cols ? 0.45 : 0.9, taper: !(x % s.cols) ? false : true });
    // 漏风窗缝：深色木框 + 一道裂口
    if (s.crack >= 0) {
      const [cx, cy] = WM.xy(s, s.crack), X = 20 + cx * cs, Y = 20 + cy * cs;
      Brush.watercolor(g, Brush.rect(X + 3, Y + 3, cs - 6, cs - 6, cs / 2), '#4f6a80', { layers: 10, alpha: 0.18, amp: 0.1 });
      Brush.ink(g, [[X + cs * 0.3, Y + cs * 0.15], [X + cs * 0.45, Y + cs * 0.4], [X + cs * 0.38, Y + cs * 0.6], [X + cs * 0.6, Y + cs * 0.85]], { width: 4, jitter: 0.8, color: '#1f2a33' });
    }
    return (cache[key] = c);
  }
  const LAY = (s) => { const cs = Math.floor(Math.min(84, 470 / s.rows, 560 / s.cols)); return { cs, x0: 640 - (s.cols * cs) / 2, y0: 140 + (480 - s.rows * cs) / 2 }; };
  const center = (ls, i) => { const [x, y] = WM.xy(ls.s, i); return [ls.L.x0 + (x + 0.5) * ls.L.cs, ls.L.y0 + (y + 0.5) * ls.L.cs]; };
  function start(lv) {
    const s = WM.load(lv), L = LAY(s), n = s.need.length, warm = new Float32Array(n);
    for (let i = 0; i < n; i++) warm[i] = s.need[i] === 0 ? 1 : 0;
    const [hx, hy] = [L.x0 + ((s.pos % s.cols) + 0.5) * L.cs, L.y0 + (((s.pos / s.cols) | 0) + 0.5) * L.cs];
    return { lv, s, L, warm, stack: [], trail: [[s.pos]], undos: 0, hx, hy, face: 0, done: 0, stuck: false, flash: [], t: 0, blow: 0, has: { ice: /I/.test(lv.map.join('')), quilt: /[abc]/.test(lv.map.join('')), crack: s.crack >= 0, bottle: /H/.test(lv.map.join('')) } };
  }
  function step(ls, d) {
    const t = WM.move(ls.s, d);
    if (!t) return false;
    ls.stack.push({ s: ls.s, trail: ls.trail.map((p) => p.slice()) });
    ls.s = t; const e = t.ev;
    const tr = ls.trail[ls.trail.length - 1];
    if (e.tele >= 0) { tr.push(WM.nb(ls.s, e.from, d)); ls.trail.push([t.pos]); } else tr.push(t.pos);
    ls.face = d;
    Sound.sfx.pitch(320 + (t.steps % 8) * 40);
    if (e.push !== false) { Sound.sfx.thunk(); GK.float(ls, '堵住风口啦！', ...center(ls, e.push), '#3f7a3a'); }
    if (e.tele >= 0) { Sound.sfx.whoosh(); const [x, y] = center(ls, e.tele); GK.addDots(ls, x, y, ['#e78fa6', '#fff', '#f1d79a'], 12); }
    if (e.bottle) { Sound.sfx.sparkle(); const [x, y] = center(ls, WM.nb(ls.s, e.from, d)); GK.addDots(ls, x, y, ['#f0a055', '#ffd38a', '#b8392a'], 22); GK.float(ls, '暖烘烘！', x, y - 30, '#c0583e'); }
    if (e.chill >= 0) { Sound.sfx.zap(); ls.blow = 1; ls.flash.push({ i: e.chill, t: 1 }); GK.float(ls, '呼——风吹凉了', ...center(ls, e.chill), '#4f6a80'); }
    const [x, y] = center(ls, t.pos);
    GK.addDots(ls, x, y, ['#f0a055', '#ffd38a'], 5, 0.6);
    return true;
  }
  function undo(ls) {
    const p = ls.stack.pop();
    if (!p) return;
    ls.s = p.s; ls.trail = p.trail; ls.undos++; ls.stuck = false;
    Sound.sfx.page();
  }
  const anyMove = (s) => [0, 1, 2, 3].some((d) => WM.move(s, d));
  function hint(ls) {
    const r = WM.solve(ls.s, 1, 6e5);
    if (!r.path) return ls.stack.length ? { text: '这样走不通了，点“撤回”退几步再试', free: true } : null;
    const d = r.path[0], tgt = WM.nb(ls.s, ls.s.pos, d);
    ls.hintCell = { i: tgt, t: 3 };
    return '往' + ['上', '右', '下', '左'][d] + '滚一格试试';
  }

  const QCOL = { a: '#e78fa6', b: '#7fb08a', c: '#c9a35a' };
  function drawBoard(g, ls, t, dt) {
    const s = ls.s, { cs, x0, y0 } = ls.L;
    g.drawImage(matCanvas(s, cs, 'mat' + ls.lv.name), x0 - 20, y0 - 20);
    for (let i = 0; i < s.need.length; i++) {
      const [x, y] = WM.xy(s, i), X = x0 + x * cs, Y = y0 + y * cs, k = s.kind[i];
      if (k === 'box' || k === 'crack' || k === 'pillowWall') continue;
      const tgt = s.need[i] === 0 ? 1 : k === 'ice' && s.need[i] === 1 ? 0.45 : 0;
      ls.warm[i] += (tgt - ls.warm[i]) * Math.min(1, dt * 5);
      const w = ls.warm[i];
      g.globalAlpha = 1 - w; g.drawImage(blob(cs, k === 'ice' && s.need[i] === 2 ? '#8fc6e6' : COLD, i % 3), X - 4, Y - 4);
      g.globalAlpha = w; g.drawImage(blob(cs, WARM, i % 3), X - 4, Y - 4);
      g.globalAlpha = 1;
      if (k === 'ice' && s.need[i] > 0) { // 冰格：白色冰花，滚过一次变淡
        g.strokeStyle = `rgba(255,255,255,${s.need[i] === 2 ? 0.9 : 0.45})`; g.lineWidth = 2;
        const cx = X + cs / 2, cy = Y + cs / 2, r = cs * 0.22;
        for (let a = 0; a < 3; a++) { g.beginPath(); g.moveTo(cx - Math.cos(a * 1.047) * r, cy - Math.sin(a * 1.047) * r); g.lineTo(cx + Math.cos(a * 1.047) * r, cy + Math.sin(a * 1.047) * r); g.stroke(); }
        if (s.need[i] === 2) UI.text(g, '×2', X + cs - 16, Y + 14, 15, { color: '#2f5f80' });
      }
      if (s.need[i] > 0 && k !== 'ice' && k !== 'quilt' && k !== 'bottle' && !s.pillow[i]) {
        g.fillStyle = 'rgba(255,255,255,0.5)'; // 冷格上的小霜点
        for (let q = 0; q < 3; q++) { g.beginPath(); g.arc(X + cs * (0.25 + q * 0.25), Y + cs * (0.3 + ((q * 37 + i) % 5) * 0.1), 2, 0, 7); g.fill(); }
      }
      if (k === 'quilt') {
        const ch = ls.lv.map[y][x];
        g.strokeStyle = QCOL[ch]; g.lineWidth = 3; g.setLineDash([5, 4]);
        g.beginPath(); g.arc(X + cs / 2, Y + cs / 2, cs * 0.42, 0, 7); g.stroke(); g.setLineDash([]);
        GK.fit(g, 'warm', 4, X + cs / 2, Y + cs / 2, cs * 0.72, { alpha: s.need[i] > 0 ? 1 : 0.55, rot: Math.sin(t * 2 + i) * 0.06 });
      }
      if (k === 'bottle') {
        if (!s.used[i]) GK.glow(g, X + cs / 2, Y + cs / 2, cs * 0.6, '255,170,90', 0.35 + 0.15 * Math.sin(t * 4));
        GK.fit(g, 'warm', 3, X + cs / 2, Y + cs / 2, cs * 0.7, { alpha: s.used[i] ? 0.5 : 1 });
      }
    }
    for (let i = 0; i < s.need.length; i++) {
      const [x, y] = WM.xy(s, i), cx = x0 + (x + 0.5) * cs, cy = y0 + (y + 0.5) * cs;
      if (s.kind[i] === 'box') GK.fit(g, 'warm', 2, cx, cy, cs * 0.86);
      if (s.kind[i] === 'pillowWall' || s.pillow[i]) GK.fit(g, 'warm', 1, cx, cy, cs * 0.84, { rot: s.kind[i] === 'crack' ? 0.1 : 0 });
    }
    // 风：窗缝没堵上时，一缕缕冷风往外吹；快到第 4 步时吹得更急
    if (s.crack >= 0 && !s.covered) {
      const [x, y] = WM.xy(s, s.crack), cx = x0 + (x + 0.5) * cs, cy = y0 + (y + 0.5) * cs, left = 4 - (s.steps % 4);
      g.strokeStyle = `rgba(230,244,255,${left === 1 ? 0.95 : 0.6})`; g.lineWidth = 2.5;
      for (let k = 0; k < 4; k++) {
        const a = k * 1.5708 + Math.sin(t * 2 + k) * 0.3, ph = (t * (left === 1 ? 1.6 : 0.8) + k * 0.25) % 1;
        g.globalAlpha = 1 - ph; g.beginPath();
        for (let q = 0; q <= 8; q++) { const r = cs * (0.25 + ph * 0.9) + q * 3; const px = cx + Math.cos(a) * r - Math.sin(a) * Math.sin(q + t * 6) * 4, py = cy + Math.sin(a) * r + Math.cos(a) * Math.sin(q + t * 6) * 4; q ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    ls.flash = ls.flash.filter((f) => (f.t -= dt) > 0);
    for (const f of ls.flash) { const [x, y] = WM.xy(s, f.i); g.fillStyle = `rgba(170,210,240,${f.t * 0.6})`; g.fillRect(x0 + x * cs + 4, y0 + y * cs + 4, cs - 8, cs - 8); }
    // 走过的路：一道暖暖的墨线 + 小脚印
    for (const seg of ls.trail) {
      if (seg.length < 2) continue;
      const pts = seg.map((i) => { const [x, y] = WM.xy(s, i); return [x0 + (x + 0.5) * cs, y0 + (y + 0.5) * cs]; });
      g.strokeStyle = 'rgba(176,82,40,0.55)'; g.lineWidth = Math.max(5, cs * 0.1); g.lineCap = g.lineJoin = 'round';
      g.beginPath(); pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke();
      g.fillStyle = 'rgba(150,60,30,0.6)';
      for (let k = 1; k < pts.length; k++) { const mx = (pts[k][0] + pts[k - 1][0]) / 2, my = (pts[k][1] + pts[k - 1][1]) / 2; g.beginPath(); g.ellipse(mx, my, 4, 3, 0, 0, 7); g.fill(); }
    }
    if (ls.hintCell && ls.hintCell.t > 0) {
      ls.hintCell.t -= dt; const [x, y] = WM.xy(s, ls.hintCell.i);
      g.strokeStyle = `rgba(255,210,90,${0.5 + 0.4 * Math.sin(t * 8)})`; g.lineWidth = 5; g.strokeRect(x0 + x * cs + 5, y0 + y * cs + 5, cs - 10, cs - 10);
    }
    // 黄香
    const [tx, ty] = center(ls, s.pos);
    ls.hx += (tx - ls.hx) * Math.min(1, dt * 14); ls.hy += (ty - ls.hy) * Math.min(1, dt * 14);
    const glow = ls.done > 0 ? 1 : 0.4;
    GK.glow(g, ls.hx, ls.hy, cs * 0.8, '255,190,110', glow * 0.5);
    GK.fit(g, 'warm', 0, ls.hx, ls.hy, cs * 0.95, { rot: [0, 1.5708, 3.1416, -1.5708][ls.face] * 0.15 + Math.sin(t * 3) * 0.05 });
  }
  function legend(g, ls) {
    const rows = [['warm', 1, '枕头、木箱挡路'], ['ice', 0, '冰格要滚两遍'], ['quilt', 4, '被角：一对一对传送'], ['crack', 1, '窗缝：每 4 步吹凉一格，推枕头堵上'], ['bottle', 3, '汤婆子：一下暖周围 4 格']];
    const list = rows.filter(([k]) => k === 'warm' || ls.has[k]);
    const h = 70 + list.length * 58;
    UI.drawCard(g, 36, 130, 300, h, '#fbf3df');
    UI.text(g, '一笔滚完，每格一次', 186, 160, 22, { color: UI.INK });
    list.forEach(([k, sp, txt], j) => {
      const y = 205 + j * 58;
      if (k === 'ice') { g.drawImage(blob(40, '#8fc6e6', 0), 50, y - 24, 48, 48); UI.text(g, '×2', 74, y, 16, { color: '#2f5f80' }); }
      else if (k === 'crack') { g.fillStyle = '#4f6a80'; g.fillRect(56, y - 18, 36, 36); Brush.ink(g, [[66, y - 14], [74, y - 2], [70, y + 4], [80, y + 14]], { width: 3, color: '#1f2a33' }); }
      else GK.fit(g, 'warm', sp, 74, y, 44);
      const lines = UI.wrap(g, txt, 18, 210);
      lines.forEach((ln, q) => UI.text(g, ln, 110, y - (lines.length - 1) * 11 + q * 22, 18, { color: '#5a4030', align: 'left' }));
    });
    if (ls.has.crack) UI.text(g, ls.s.covered ? '风口堵住啦' : `再走 ${4 - (ls.s.steps % 4)} 步风就吹`, 186, 130 + h + 22, 20, { color: ls.s.covered ? '#3f7a3a' : '#4f6a80', stroke: 'rgba(251,243,223,0.9)', strokeW: 5 });
  }

  const UNDO = { x: 1080, y: 560, w: 150, h: 56 };
  function cellAt(ls, px, py) {
    const { cs, x0, y0 } = ls.L, x = Math.floor((px - x0) / cs), y = Math.floor((py - y0) / cs);
    return x < 0 || y < 0 || x >= ls.s.cols || y >= ls.s.rows ? -1 : y * ls.s.cols + x;
  }
  function dirTo(ls, i) {
    for (let d = 0; d < 4; d++) if (WM.nb(ls.s, ls.s.pos, d) === i) return d;
    return -1;
  }
  // 指到相邻格就滚过去；指回上一步来的格子就撤回
  function tryEnter(ls, i) {
    if (i < 0 || i === ls.s.pos) return;
    const prev = ls.stack.length ? ls.stack[ls.stack.length - 1].s.pos : -1;
    const d = dirTo(ls, i);
    if (d >= 0 && step(ls, d)) return;
    // 走不过去、又正好是刚来的那一格：当作撤回（冰格这种还能再走的格子优先往前走）
    if (i === prev && !(ls.s.ev && ls.s.ev.tele >= 0)) { undo(ls); return; }
    if (d >= 0 && (!ls.bump || ls.bump.i !== i)) { Sound.sfx.bad(); ls.bump = { i, t: 0.4 }; }
  }
  function update(ls, dt, inp, g, t) {
    ls.t += dt;
    GK.bg(g, 'warm');
    g.fillStyle = 'rgba(248,240,220,0.3)'; g.fillRect(0, 0, W, H);
    drawBoard(g, ls, t, dt);
    GK.dots(g, ls, dt);
    GK.finish(g);
    legend(g, ls);
    // 右侧：暖了几格 + 撤回
    const s = ls.s; let cold = 0, tot = 0;
    for (let i = 0; i < s.need.length; i++) if (s.kind[i] !== 'box' && s.kind[i] !== 'crack' && s.kind[i] !== 'pillowWall') { tot++; if (s.need[i] > 0 && !s.pillow[i]) cold++; }
    UI.drawCard(g, 1000, 140, 236, 150, '#fbf3df');
    UI.text(g, '席子暖了', 1118, 172, 22, { color: '#8a6a4a' });
    UI.text(g, `${tot - cold} / ${tot}`, 1118, 214, 40, { color: cold ? '#c0583e' : '#3f7a3a' });
    GK.bar(g, 1024, 248, 188, 16, (tot - cold) / tot, '#f0a055');
    UI.text(g, `撤回 ${ls.undos} 次`, 1118, 320, 20, { color: ls.undos > 3 ? UI.RED : '#6a4a30', stroke: 'rgba(251,243,223,0.9)', strokeW: 5 });
    const ub = UI.button(g, '↶ 撤回', UNDO.x + UNDO.w / 2, UNDO.y + UNDO.h / 2, UNDO.w, UNDO.h, { size: 24, color: ls.stack.length ? '#e6dccb' : '#d9cfbf', textColor: ls.stack.length ? UI.INK : '#9a8a78' });
    if (ls.bump) { ls.bump.t -= dt; if (ls.bump.t <= 0) ls.bump = null; }
    if (ls.done > 0) {
      ls.done -= dt;
      UI.seal(g, '暖', 640, 380, 110 * ease((2 - ls.done) / 0.3), { rot: 0.1 });
      if (ls.done <= 0) { ls.stars = ls.undos === 0 ? 3 : ls.undos <= 3 ? 2 : 1; return 'win'; }
      GK.drawFloats(g, ls, dt);
      return;
    }
    // 卡住了：提示撤回
    ls.stuck = !WM.won(s) && !anyMove(s);
    if (ls.stuck) {
      UI.drawCard(g, 440, 640, 400, 54, '#f1e2bf');
      UI.text(g, '卡住了，撤回一步？', 640, 667, 24, { color: UI.RED });
    }
    // 输入：按住黄香（或任何格子）拖动；点相邻格也行；键盘方向键
    if (inp.pressed && UI.hit(ub, inp.x, inp.y)) { undo(ls); inp.pressed = false; }
    if (inp.pressed && ls.stuck && inp.x > 440 && inp.x < 840 && inp.y > 640) { undo(ls); inp.pressed = false; }
    if (inp.pressed) { const i = cellAt(ls, inp.x, inp.y); ls.dragging = i >= 0; if (i >= 0) tryEnter(ls, i); }
    if (inp.down && ls.dragging) tryEnter(ls, cellAt(ls, inp.x, inp.y));
    if (!inp.down) ls.dragging = false;
    const keys = inp.keys || {}, kd = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].findIndex((k) => keys[k]);
    if (kd >= 0 && !ls.keyHeld) { if (!step(ls, kd)) Sound.sfx.bad(); }
    ls.keyHeld = kd >= 0;
    if (WM.won(ls.s) && !ls.won) { ls.won = true; ls.done = 2; Sound.sfx.gong(); GK.addDots(ls, 640, 380, ['#f0a055', '#ffd38a', '#b8392a', '#fff'], 40); GK.float(ls, '整张席子都暖啦！', 640, 300, '#c0583e'); }
    GK.drawFloats(g, ls, dt);
  }
  const levels = WM.LEVELS.map((L) => ({ ...L, star: '一次都不撤回就把席子捂暖' }));
  return GL.make({ id: 'warm', title: '暖暖凉席', pass: 6, levels, start, update, hint, hintCost: true });
})();
