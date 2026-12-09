// 老鼠嫁女 · 花轿出门：华容道式挪物件，把红花轿推出右边的老鼠洞。竹筐 +1、锅碗 +2 动静，推木箱 −1；满 6 大猫打哈欠，满 8 猫醒（失败）
// 关卡字符串：S花轿 X木箱 L长板凳 B竹筐 P锅碗（xy + h/v + 长度）；J米缸 xy+方向(只能顺箭头推)；M大猫 xy,xy..(翻身位置轮换)；D嫁妆所在列（花轿那一行）
Games.sedan = (() => {
  const { W, H, ease } = GK;
  const NZ = { B: 1, P: 2, X: -1 }, NAME = { S: '花轿', X: '木箱', L: '长板凳', B: '竹筐', P: '锅碗', J: '米缸' };
  const DW = ['红布', '铜镜', '花糕'];
  // [关名, 边长, 布局, BFS 最少步数(捡全嫁妆)] —— 全部用 BFS 验证过有解
  const LV = [
    ['三个箱子挡路', 6, 'S02 X31v2 X21v2 X52v2 D4', 4],
    ['长板凳：只能顺着长边滑', 6, 'S02 X43v2 X31v2 X24h2 L13h3 L20v3 D5', 6],
    ['竹筐出声：动静条登场', 6, 'S02 X24v2 X40v2 L34h3 B32v2 B20h2 B10v2 D4', 7],
    ['锅碗瓢盆：响声更大', 6, 'S02 X20v2 X23v2 L41v3 B44h2 P03v2 P30v2 P34v2 D3', 10],
    ['嫁妆在弯路上', 6, 'S22 X50v2 X00v2 X12v2 L40v3 L24h3 B35h2 P14v2 D0 D5', 8],
    ['大猫会翻身', 6, 'S02 X30h2 X31h2 X10h2 L42v3 L25h3 B14v2 P50v2 M22,20 D5', 11],
    ['米缸只能推', 6, 'S02 X24h2 X22v2 X54v2 L25h3 L31h3 B20v2 J32u J52d D4', 14],
    ['七格大屋子', 7, 'S03 X42v2 X05v2 X55v2 X44v2 X30v2 L33v3 L00v3 L12h3 B50h2 P53v2 J51l D6', 11],
    ['嫁妆和猫都在路上', 6, 'S22 X45h2 X00h2 X04v2 L14h3 B11h2 P12v2 M31,33 D0 D5', 14],
    ['新娘出嫁：全部机关', 7, 'S03 X53v2 X61v2 X45h2 X56h2 L21v3 L20h3 B64v2 P42h2 P43v2 J60r M24,42 D1 D5', 16],
  ];
  const slack = (o) => (o <= 6 ? 2 : 3), PATHS = [];
  const OX = 350, OY = 130, BW = 504, CS = (n) => BW / n;

  function parse([name, n, str, opt]) {
    const L = { name, n, b: [], dw: [], opt, cat: [], T: opt + slack(opt) };
    for (const t of str.split(' ')) {
      const k = t[0], x = +t[1], y = +t[2];
      if (k === 'D') { L.dw.push(x); continue; }
      if (k === 'M') { L.ci = L.b.length; L.cat = t.slice(1).split(',').map((q) => [+q[0], +q[1]]); L.b.push({ k, w: 2, h: 2 }); continue; }
      if (k === 'J') { L.b.push({ k, x, y, w: 1, h: 1, ax: 'lr'.includes(t[3]) ? 'x' : 'y', d: 'rd'.includes(t[3]) ? 1 : -1 }); continue; }
      const len = k === 'S' ? 2 : +t[4], hz = k === 'S' || t[3] === 'h';
      if (k === 'S') L.si = L.b.length;
      L.b.push({ k, x, y, w: hz ? len : 1, h: hz ? 1 : len, ax: hz ? 'x' : 'y', d: 0 });
    }
    L.row = L.b[L.si].y;
    return L;
  }
  const init = (L) => ({ p: L.b.map((b) => (b.k === 'M' ? 0 : b.ax === 'x' ? b.x : b.y)), c: 0, z: 0, m: 0, d: 0 });
  const pos = (L, s, i) => { const b = L.b[i]; return b.k === 'M' ? L.cat[s.c] : b.ax === 'x' ? [s.p[i], b.y] : [b.x, s.p[i]]; };
  function grid(L, s) {
    const g = new Int8Array(L.n * L.n).fill(-1);
    L.b.forEach((b, i) => { const [x, y] = pos(L, s, i); for (let u = 0; u < b.w; u++) for (let v = 0; v < b.h; v++) g[(y + v) * L.n + x + u] = i; });
    return g;
  }
  // 这一块能滑到的范围 [lo, hi]（米缸只能顺箭头）
  function span(L, s, i, g) {
    const b = L.b[i], n = L.n;
    if (b.k === 'M') return null;
    const [x, y] = pos(L, s, i), hx = b.ax === 'x', p = s.p[i], len = hx ? b.w : b.h;
    const free = (q) => { const c = g[hx ? y * n + q : q * n + x]; return c === -1 || c === i; };
    let lo = p, hi = p;
    while (lo > 0 && free(lo - 1)) lo--;
    while (hi + len < n && free(hi + len)) hi++;
    if (b.d > 0) lo = p; if (b.d < 0) hi = p;
    return [lo, hi];
  }
  // 推一下：动静、嫁妆、大猫翻身都在这里结算
  function step(L, s, i, np) {
    const b = L.b[i], t = { p: s.p.slice(), c: s.c, z: Math.max(0, s.z + (NZ[b.k] || 0)), m: s.m + 1, d: s.d, rolled: 0 };
    t.p[i] = np;
    if (b.k === 'S') {
      const a = Math.min(s.p[i], np), e = Math.max(s.p[i], np) + 1;
      L.dw.forEach((x, j) => { if (x >= a && x <= e) t.d |= 1 << j; });
      t.win = np === L.n - 2;
    }
    if (L.cat.length > 1 && t.m % 10 === 0 && !t.win) {
      const nc = (t.c + 1) % L.cat.length, g = grid(L, t), [cx, cy] = L.cat[nc];
      const ok = [0, 1].every((u) => [0, 1].every((v) => { const q = g[(cy + v) * L.n + cx + u]; return q === -1 || q === L.ci; }));
      if (ok) t.c = nc;
      t.rolled = ok ? 1 : -1;
    }
    return t;
  }
  // 宽度优先：最少几步出门（all 时还要捡全嫁妆）；返回走法 [[块, 位置], ...]
  function solve(L, s0, all, cap = 6e5) {
    const full = (1 << L.dw.length) - 1, roll = L.cat.length > 1;
    const key = (s) => s.p.join() + '|' + s.c + ',' + s.z + (roll ? ',' + (s.m % 10) : '') + (all ? '|' + s.d : '');
    const seen = new Set([key(s0)]);
    let q = [{ ...s0, prev: null, mv: null }];
    while (q.length && seen.size < cap) {
      const nq = [];
      for (const s of q) {
        const g = grid(L, s);
        for (let i = 0; i < L.b.length; i++) {
          const r = span(L, s, i, g);
          if (r) for (let np = r[0]; np <= r[1]; np++) {
            if (np === s.p[i]) continue;
            const t = step(L, s, i, np);
            if (t.z >= 8) continue;
            t.prev = s; t.mv = [i, np];
            if (t.win) { if (!all || t.d === full) { const path = []; for (let u = t; u.mv; u = u.prev) path.unshift(u.mv); return path; } continue; }
            const k = key(t);
            if (!seen.has(k)) { seen.add(k); nq.push(t); }
          }
        }
      }
      q = nq;
    }
    return null;
  }

  const TIPS = [
    '按住木箱上下拖，给花轿让出路，再把花轿拖进右边的老鼠洞。',
    '长板凳有三格长，也只能顺着长的那边滑。',
    '推一次竹筐，动静 +1；推木箱能让屋里安静一点（−1）。',
    '锅碗一推就 +2！满 6 大猫打哈欠，满 8 大猫就醒了。',
    '嫁妆在弯路上：花轿要经过那一格才算捡到。',
    '大猫每 10 步翻一次身，翻进虚线框里睡；框里有东西挡着，它就翻不过去。',
    '米缸只能顺着红箭头推，推过去就拉不回来。',
    '屋子变大了，先想好哪几样要挪开。',
    '大猫挡在花轿前面：先把虚线框腾空，等它翻过去再走。',
    '所有机关一起来！先腾出虚线框，小心动静，也别忘了嫁妆。',
  ];
  const cellAt = (L, x, y) => { const cs = CS(L.n), u = Math.floor((x - OX) / cs), v = Math.floor((y - OY) / cs); return u >= 0 && v >= 0 && u < L.n && v < L.n ? [u, v] : null; };
  const catXY = (ls) => { const L = ls.L, cs = CS(L.n); if (!L.cat.length) return [185, 238]; const [x, y] = L.cat[ls.s.c]; return [OX + (x + 1) * cs, OY + (y + 1) * cs]; };

  function commit(ls, i, np) {
    const L = ls.L, s = ls.s, b = L.b[i], t = step(L, s, i, np), cs = CS(L.n);
    const [x, y] = pos(L, t, i), cx = OX + (x + b.w / 2) * cs, cy = OY + (y + b.h / 2) * cs;
    ls.s = t; ls.hintI = -1; ls.moved = 0.25; ls.hist.push([i, np]);
    Sound.sfx[{ B: 'pop', P: 'bang', X: 'thunk' }[b.k] || 'click']();
    const dz = t.z - s.z;
    if (dz > 0) { GK.float(ls, `动静 +${dz}`, cx, cy - 20, UI.RED); GK.addDots(ls, cx, cy, ['#e0a24a', '#d0533a'], 6 * dz, 0.6); }
    else if (b.k === 'X' && s.z > 0) GK.float(ls, '嘘——安静了', cx, cy - 20, '#3d6470');
    L.dw.forEach((c, j) => {
      if (!((t.d >> j) & 1) || (s.d >> j) & 1) return;
      const px = OX + (c + 0.5) * cs, py = OY + (L.row + 0.5) * cs;
      GK.float(ls, `捡到${DW[j % 3]}！`, px, py - 34, UI.RED); GK.addDots(ls, px, py, ['#e0553a', '#f2c14e', '#fff0c0'], 18); Sound.sfx.sparkle();
    });
    if (t.rolled) { const [mx, my] = catXY(ls); GK.float(ls, t.rolled > 0 ? '大猫翻了个身' : '大猫想翻身，被挡住了', mx, my - 60, '#6a4a30'); Sound.sfx.whoosh(); }
    if (t.z >= 8) { ls.wake = 0.001; ls.why = '动静太大，大猫醒啦！'; Sound.sfx.bad(); }
    else if (t.z >= 6 && s.z < 6) { ls.yawn = 1.6; const [mx, my] = catXY(ls); GK.float(ls, '大猫打了个哈欠……', mx, my - 70, '#8a4a30'); }
    if (t.win) { ls.exit = 0.001; Sound.sfx.whoosh(); }
  }
  function input(ls, inp) {
    const L = ls.L, s = ls.s, n = L.n, cs = CS(n);
    if (inp.pressed) {
      const c = cellAt(L, inp.x, inp.y), gr = c && grid(L, s), i = c ? gr[c[1] * n + c[0]] : -1;
      if (i >= 0) {
        const r = span(L, s, i, gr), b = L.b[i];
        if (!r) { ls.shake = { i, t: 0.35 }; GK.float(ls, '嘘，大猫在睡觉', inp.x, inp.y - 30, '#6a4a30'); }
        else if (r[0] === r[1]) { ls.shake = { i, t: 0.35 }; Sound.sfx.click(); if (b.k === 'J') GK.float(ls, '米缸只能顺箭头推', inp.x, inp.y - 30, '#6a4a30'); }
        else { ls.drag = { i, r, p0: s.p[i], a0: b.ax === 'x' ? inp.x : inp.y, f: s.p[i] }; Sound.sfx.click(); }
      }
    }
    const d = ls.drag;
    if (!d) return;
    const b = L.b[d.i];
    if (inp.down) d.f = Math.max(d.r[0], Math.min(d.r[1], d.p0 + ((b.ax === 'x' ? inp.x : inp.y) - d.a0) / cs));
    if (inp.released || !inp.down) { const np = Math.round(d.f); ls.drag = null; if (np !== d.p0) commit(ls, d.i, np); }
  }

  // 画面在 sedan_draw.js（如果 script.json 没列出，就在这里自己加载）
  // 大猫下一次翻到哪、还差几步、哪些格子挡着它
  function catNext(L, s) {
    const at = L.cat[(s.c + 1) % L.cat.length], g = grid(L, s), blocked = [];
    for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { const q = g[(at[1] + v) * L.n + at[0] + u]; if (q !== -1 && q !== L.ci) blocked.push([at[0] + u, at[1] + v]); }
    return { at, left: 10 - (s.m % 10), blocked };
  }
  const SD = (window.SEDAN = window.SEDAN || {});
  SD.core = { OX, OY, BW, CS, pos, NAME, DW, catNext };
  const me = typeof document !== 'undefined' && document.currentScript && document.currentScript.src;
  if (me) setTimeout(() => {
    if (SD.drawBoard || document.querySelector('script[src*="sedan_draw"]')) return;
    const el = document.createElement('script'); el.src = me.replace(/sedan\.js(\?.*)?$/, 'sedan_draw.js'); document.head.appendChild(el);
  }, 60);

  const G = GL.make({
    id: 'sedan', title: '花轿出门', pass: 6,
    levels: LV.map((v) => ({ name: v[0], star: `${v[3] + slack(v[3])} 步内出门，嫁妆全捡到`, data: v })),
    start(lv, i) { const L = parse(lv.data); return { L, s: init(L), i, drag: null, hintI: -1, exit: 0, wake: 0, yawn: 0, tip: 5, hist: [] }; },
    update(ls, dt, inp, g, t) {
      GK.bg(g, 'sedan');
      g.fillStyle = 'rgba(248,240,220,0.3)'; g.fillRect(0, 0, W, H);
      if (!SD.drawBoard) { GK.finish(g); UI.text(g, '正在铺地板……', W / 2, H / 2, 30); return; }
      if (!ls.exit && !ls.wake) input(ls, inp);
      if (ls.shake && (ls.shake.t -= dt) <= 0) ls.shake = null;
      if (ls.yawn > 0) ls.yawn -= dt;
      if (ls.tip > 0) ls.tip -= dt;
      SD.drawBoard(g, ls, t);
      SD.drawPanels(g, ls, t);
      GK.dots(g, ls, dt);
      GK.drawFloats(g, ls, dt);
      if (ls.tip > 0 && ls.s.m === 0) {
        g.globalAlpha = Math.min(1, ls.tip);
        UI.drawCard(g, 440, 652, 780, 44, '#fbf3df');
        UI.text(g, TIPS[ls.i], 830, 674, 20, { color: UI.INK });
        g.globalAlpha = 1;
      }
      GK.finish(g);
      if (ls.wake) {
        ls.wake += dt;
        UI.text(g, '喵呜——大猫醒啦！', W / 2, 360, 50, { color: UI.RED, stroke: '#fbf3df', strokeW: 9 });
        if (ls.wake > 1.6) return 'lose';
      }
      if (ls.exit) {
        ls.exit += dt;
        if (ls.exit > 0.6) UI.text(g, '花轿出门啦！', W / 2, 360, 52, { color: UI.RED, stroke: '#fbf3df', strokeW: 9 });
        if (ls.exit > 1.7) {
          const L = ls.L, all = ls.s.d === (1 << L.dw.length) - 1;
          ls.stars = 1 + (ls.s.m <= L.T ? 1 : 0) + (all ? 1 : 0);
          return 'win';
        }
      }
    },
    hintCost: true,
    hint(ls) {
      if (ls.exit || ls.wake) return null;
      // 还在开局最优解的路上就直接给下一步（最优解每关只算一次）；走岔了再从当前局面搜
      const best = (PATHS[ls.i] = PATHS[ls.i] || solve(ls.L, init(ls.L), true, 3e6) || []);
      const onPath = ls.hist.length < best.length && ls.hist.every((m, k) => m[0] === best[k][0] && m[1] === best[k][1]);
      const p = onPath ? best.slice(ls.hist.length) : solve(ls.L, ls.s, true, 4e5) || solve(ls.L, ls.s, false, 4e5);
      if (!p) return { text: '这样走不出去了，点“重来”试试吧', free: true };
      const [i, np] = p[0], b = ls.L.b[i], cur = ls.s.p[i];
      ls.hintI = i;
      const dir = b.ax === 'x' ? (np > cur ? '右' : '左') : np > cur ? '下' : '上';
      return `先把发亮的${NAME[b.k]}往${dir}推 ${Math.abs(np - cur)} 格（还要 ${p.length} 步）`;
    },
  });
  return Object.assign(G, { _parse: parse, _init: init, _solve: solve, _step: step, _span: span, _grid: grid, _pos: pos, _LV: LV });
})();
