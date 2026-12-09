// 围住大灰狼：六边形草地，你放一样东西、狼走一步。书箱挡 1 格、长凳挡 2 格、捕兽夹夹住狼 2 回合、肉骨头把狼引过去。
// 狼沿最短路往林子边上逃（一样短时挑出路多的），脚印就是它下一步要去的格子。
// 第 4 关起狼被围住时会跳过身边的一个障碍（先冒“！”预告一回合），第 7 关起狼挨着小羊会先抓羊（抓完歇一回合）。
// WL 是纯逻辑 + 关卡表 + 搜索（测试脚本、“提示”都直接用它），文件后半用 GL.make 包成 9 关。
const WL = (() => {
  const INF = 9999;
  // 奇数行右移的六边形：方向 东、东北、西北、西、西南、东南（d 与 d+3 相反）
  const DE = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]], DO = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
  const NB = {}, EDGES = {};
  function nbt(N) {
    if (NB[N]) return NB[N];
    const t = new Int16Array(N * N * 6).fill(-1);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (let d = 0; d < 6; d++) {
      const [dc, dr] = (r & 1 ? DO : DE)[d], c2 = c + dc, r2 = r + dr;
      if (c2 >= 0 && c2 < N && r2 >= 0 && r2 < N) t[(r * N + c) * 6 + d] = r2 * N + c2;
    }
    return (NB[N] = t);
  }
  const nb = (s, i, d) => (i < 0 ? -1 : nbt(s.N)[i * 6 + d]);
  const isEdge = (s, i) => { const N = s.N, r = (i / N) | 0, c = i % N; return r === 0 || c === 0 || r === N - 1 || c === N - 1; };
  function edgeList(N) {
    if (!EDGES[N]) { EDGES[N] = []; for (let i = 0; i < N * N; i++) if (isEdge({ N }, i)) EDGES[N].push(i); }
    return EDGES[N];
  }
  const free = (s, i) => s.b[i] === 0;   // 骨头、夹子、小羊所在的格子都不挡狼（挨着小羊时狼会先抓羊）

  function load(L) {
    const N = L.map.length, n2 = N * N;
    const s = { N, b: new Uint8Array(n2), trap: new Uint8Array(n2), sheep: new Uint8Array(n2), bone: -1, w: 0, stuck: 0, pause: 0,
      jumps: L.jumps || 0, round: 0, warnAt: -1, slow: L.slow ? 1 : 0, rest: 0, turn: 0, eaten: 0, benches: [],
      inv: { book: L.book || 0, bench: L.bench || 0, trap: L.trap || 0, bone: L.bone || 0 } };
    L.map.forEach((row, r) => [...row].forEach((ch, c) => {
      const i = r * N + c;
      if (ch === 'T') s.b[i] = 1; else if (ch === 'R') s.b[i] = 2; else if (ch === 'W') s.w = i; else if (ch === 'S') s.sheep[i] = 1;
    }));
    s.sheep0 = s.sheep.reduce((a, b) => a + b, 0);
    return s;
  }
  const clone = (s) => ({ ...s, b: s.b.slice(), trap: s.trap.slice(), sheep: s.sheep.slice(), inv: { ...s.inv }, benches: s.benches.slice() });

  function bfs(s, srcs) {
    const n2 = s.N * s.N, d = new Int16Array(n2).fill(INF), q = new Int16Array(n2);
    let h = 0, t = 0;
    for (const i of srcs) if (free(s, i) && d[i] === INF) { d[i] = 0; q[t++] = i; }
    while (h < t) {
      const i = q[h++];
      for (let k = 0; k < 6; k++) { const n = nb(s, i, k); if (n >= 0 && free(s, n) && d[n] === INF) { d[n] = d[i] + 1; q[t++] = n; } }
    }
    return d;
  }
  const distEdge = (s) => bfs(s, edgeList(s.N));
  function nFree(s, i) { let k = 0; for (let d = 0; d < 6; d++) { const n = nb(s, i, d); if (n >= 0 && free(s, n)) k++; } return k; }
  // 被围住时找跳出去的落点：越过身边的一个障碍，落在能通到边上的空格
  function jumpsOf(s, de, from) {
    const out = [];
    for (let d = 0; d < 6; d++) {
      const n1 = nb(s, from, d);
      if (n1 < 0 || free(s, n1)) continue;
      const n2 = nb(s, n1, d);
      if (n2 >= 0 && free(s, n2) && de[n2] < INF && !s.sheep[n2]) out.push(n2);
    }
    return out.sort((a, b) => de[a] - de[b] || a - b);
  }
  // 被圈住时，圈里离狼最近、能跳出去的那一格（没有就 -1）
  function jumpSpot(s, de) {
    const dw = bfs(s, [s.w]), n2 = s.N * s.N;
    let best = -1;
    for (let i = 0; i < n2; i++) if (dw[i] < INF && (best < 0 || dw[i] < dw[best]) && jumpsOf(s, de, i).length) best = i;
    return best;
  }
  // 狼这一回合要做什么（不改状态）：被夹 / 歇着 / 抓羊 / 追骨头 / 预告跳 / 跳 / 走 / 原地
  function plan(s) {
    if (s.stuck > 0) return { t: 'stuck' };
    if (s.pause > 0) return { t: 'pause' };
    if (s.rest) return { t: 'rest' };
    const w = s.w;
    for (let d = 0; d < 6; d++) { const n = nb(s, w, d); if (n >= 0 && s.sheep[n]) return { t: 'eat', to: n }; }
    if (s.bone >= 0) {
      const db = bfs(s, [s.bone]);
      if (db[w] < INF) for (let d = 0; d < 6; d++) { const n = nb(s, w, d); if (n >= 0 && free(s, n) && db[n] === db[w] - 1) return { t: 'bone', to: n }; }
    }
    const de = distEdge(s);
    if (de[w] >= INF) {
      if (!(s.jumps > 0)) return { t: 'stay' };
      const j = jumpsOf(s, de, w);
      if (j.length) return { t: s.warnAt === j[0] ? 'jump' : 'warn', to: j[0] };
      // 圈里别处能跳：先走过去
      const tg = jumpSpot(s, de);
      if (tg < 0) return { t: 'stay' };
      const dt = bfs(s, [tg]);
      for (let d = 0; d < 6; d++) { const n = nb(s, w, d); if (n >= 0 && free(s, n) && dt[n] === dt[w] - 1) return { t: 'move', to: n }; }
      return { t: 'stay' };
    }
    let best = -1, bf = -1;
    for (let d = 0; d < 6; d++) {
      const n = nb(s, w, d);
      if (n >= 0 && free(s, n) && de[n] === de[w] - 1) { const f = nFree(s, n); if (f > bf) { bf = f; best = n; } }
    }
    return { t: 'move', to: best };
  }
  function act(s) {
    const p = plan(s);
    p.from = s.w; s.round++;
    if (p.t === 'stuck') { if (--s.stuck === 0) { s.trap[s.w] = 0; p.free = true; } }
    else if (p.t === 'pause') s.pause--;
    else if (p.t === 'rest') s.rest = 0;
    else if (p.t === 'warn') s.warnAt = p.to;
    else if (p.t === 'eat') { s.sheep[p.to] = 0; s.eaten++; s.pause = 1; }
    else if (p.t !== 'stay' && p.to >= 0) {
      s.w = p.to;
      if (p.t !== 'jump') s.warnAt = -1;
      if (p.t === 'jump') { s.jumps--; s.warnAt = -1; }
      if (s.bone === p.to) { s.bone = -1; p.ateBone = true; }
      if (s.trap[p.to]) { s.stuck = 2; p.trapped = true; }
      if (s.slow && p.t !== 'jump') s.rest = 1;
    }
    return p;
  }
  function trapped(s) { const de = distEdge(s); return de[s.w] >= INF && !(s.jumps > 0 && jumpSpot(s, de) >= 0); }
  const escaped = (s) => isEdge(s, s.w);
  const okCell = (s, c) => c >= 0 && s.b[c] === 0 && c !== s.w && !s.sheep[c] && !s.trap[c] && s.bone !== c;
  const cellsOf = (s, k, c, d) => (k === 'bench' ? [c, nb(s, c, d)] : [c]);
  function canPlace(s, k, c, d) {
    if (!(s.inv[k] > 0) || (k === 'bone' && s.bone >= 0)) return false;
    return cellsOf(s, k, c, d).every((x) => okCell(s, x));
  }
  function place(s, k, c, d) {
    if (k === 'book') s.b[c] = 3;
    else if (k === 'bench') { const c2 = nb(s, c, d); s.b[c] = s.b[c2] = 4; s.benches.push([c, c2, d]); }
    else if (k === 'trap') s.trap[c] = 1;
    else s.bone = c;
    s.inv[k]--; s.turn++;
  }
  const left = (s) => s.inv.book + s.inv.bench + s.inv.trap + s.inv.bone;

  // ---------- 一回合：放一样东西 → 狼走一步；道具用完就看狼自己走 ----------
  function stepTurn(s, mv) {
    place(s, mv.k, mv.c, mv.d);
    if (trapped(s)) return { r: 'win' };
    const p = act(s);
    if (escaped(s)) return { r: 'lose', p };
    if (trapped(s)) return { r: 'win', p };
    return { r: null, p };
  }
  function runOut(s) {
    for (let k = 0; k < 60; k++) { act(s); if (escaped(s)) return 'lose'; if (trapped(s)) return 'win'; }
    return 'lose';
  }
  // 狼到边上至少还要堵几格（顶点不相交路径数，最多数到 cap）：搜索时的估值
  function mincut(s, cap) {
    const n2 = s.N * s.N, T = 2 * n2, V = T + 1, adj = Array.from({ length: V }, () => []), C = new Map();
    const add = (u, v, c) => { const k = u * V + v; if (!C.has(k)) { adj[u].push(v); adj[v].push(u); C.set(k, 0); if (!C.has(v * V + u)) C.set(v * V + u, 0); } C.set(k, C.get(k) + c); };
    for (let i = 0; i < n2; i++) {
      if (!free(s, i)) continue;
      if (i !== s.w) add(2 * i, 2 * i + 1, 1);
      for (let d = 0; d < 6; d++) { const n = nb(s, i, d); if (n >= 0 && free(s, n) && n !== s.w) add(2 * i + 1, 2 * n, 99); }
      if (isEdge(s, i)) add(2 * i + 1, T, 99);
    }
    const S = 2 * s.w + 1, par = new Int32Array(V);
    let flow = 0;
    while (flow < cap) {
      par.fill(-1); par[S] = S; const q = [S];
      for (let h = 0; h < q.length && par[T] < 0; h++) { const u = q[h]; for (const v of adj[u]) if (par[v] < 0 && C.get(u * V + v) > 0) { par[v] = u; q.push(v); } }
      if (par[T] < 0) break;
      for (let v = T; v !== S; v = par[v]) { const u = par[v]; C.set(u * V + v, C.get(u * V + v) - 1); C.set(v * V + u, C.get(v * V + u) + 1); }
      flow++;
    }
    return flow;
  }
  function score(s) {
    if (escaped(s)) return 1e9;
    if (trapped(s)) return -1e9;
    const de = distEdge(s);
    let v = s.eaten * 30;
    if (de[s.w] < INF) v += 200 + mincut(s, 7) * 20 - de[s.w] * 9 - s.stuck * 6;
    else { let k = 0; const n2 = s.N * s.N, dw = bfs(s, [s.w]); for (let i = 0; i < n2; i++) if (dw[i] < INF) k += jumpsOf(s, de, i).length; v += 40 + k * 15; }
    return v;
  }
  function moves(s, R) {
    const out = [], dw = bfs(s, [s.w]), n2 = s.N * s.N, de = distEdge(s), enc = de[s.w] >= INF;
    const near = [];
    for (let c = 0; c < n2; c++) {
      if (!okCell(s, c)) continue;
      let ok = dw[c] <= R;
      if (enc && !ok) for (let d = 0; d < 6 && !ok; d++) { const n = nb(s, c, d); if (n >= 0 && !free(s, n)) { const n2b = nb(s, n, d); ok = n2b >= 0 && dw[n2b] < INF; } }
      if (ok) near.push(c);
    }
    for (const c of near) {
      if (s.inv.book > 0) out.push({ k: 'book', c });
      if (s.inv.bench > 0) for (let d = 0; d < 3; d++) if (canPlace(s, 'bench', c, d)) out.push({ k: 'bench', c, d });
      if (s.inv.trap > 0 && dw[c] <= 2) out.push({ k: 'trap', c });
      if (s.inv.bone > 0 && s.bone < 0 && dw[c] <= 4) out.push({ k: 'bone', c });
    }
    return out;
  }
  // 束搜索找一条能围住狼的走法（找到的就是可行解；turns 是找到的最少回合）
  function solve(s0, o = {}) {
    const B = o.beam || 60, R = o.R || 3;
    let layer = [{ s: clone(s0), path: [] }], best = null;
    if (trapped(s0)) return { turns: 0, path: [] };
    for (let depth = 0; depth < 40 && layer.length; depth++) {
      const next = [], seen = new Set();
      for (const nd of layer) {
        if (left(nd.s) === 0) { const t = clone(nd.s); if (runOut(t) === 'win' && (!best || nd.path.length < best.turns)) best = { turns: nd.path.length, path: nd.path, eaten: t.eaten }; continue; }
        for (const mv of moves(nd.s, R)) {
          const t = clone(nd.s), r = stepTurn(t, mv).r;
          if (r === 'lose') continue;
          const path = nd.path.concat([mv]);
          if (r === 'win') { if (!best || path.length < best.turns || (path.length === best.turns && t.eaten < best.eaten)) best = { turns: path.length, path, eaten: t.eaten }; continue; }
          const key = t.w + ':' + t.b.join('') + t.trap.join('') + t.bone + t.stuck + t.pause + t.rest + t.jumps + t.warnAt;
          if (seen.has(key)) continue; seen.add(key);
          next.push({ s: t, path, v: score(t) + Math.random() * (o.noise || 0) });
        }
      }
      if (best && !o.all) return best;
      next.sort((a, b) => a.v - b.v);
      layer = next.slice(0, B);
    }
    return best;
  }
  // 关卡表：T 松树 R 石头 W 狼 S 小羊；par 是搜索找到的最少回合（测试脚本会重算核对）
  const LEVELS = [
    { name: '树林小路', min: 5, tip: '点草地放书箱。这只狼走得慢，走一步要歇一步', slow: 1, book: 10, map: [
      '.........',
      '...T.....',
      '.........',
      '.....R...',
      '....W....',
      '..T......',
      '.........',
      '......T..',
      '.........'] },
    { name: '书箱不多', min: 7, tip: '书箱只有 10 个，先堵离狼最近的出口', book: 10, map: [
      '.........',
      '..T...R..',
      '...T.....',
      '..R...T..',
      '....W....',
      '.T....R..',
      '...T.....',
      '..R..T...',
      '.........'] },
    { name: '长凳登场', min: 4, tip: '长凳一下挡两格！点“转向”换方向，再点一下草地放下', book: 2, bench: 4, map: [
      '.........',
      '...T.....',
      '......R..',
      '..T......',
      '....W....',
      '......T..',
      '..R......',
      '.....T...',
      '.........'] },
    { name: '狼会跳了', min: 7, tip: '狼被围住会跳过一个障碍！头上冒“！”时，快堵住红圈那格', book: 5, bench: 4, jumps: 1, map: [
      '.........',
      '..T..R...',
      '.....T...',
      '..R......',
      '....W..T.',
      '...T.....',
      '..T...R..',
      '....T....',
      '.........'] },
    { name: '捕兽夹', min: 8, tip: '捕兽夹放在狼的脚印上，夹住它两回合，趁机多放几个', book: 7, trap: 2, jumps: 1, map: [
      '.........',
      '...R..T..',
      '..T......',
      '......R..',
      '....W....',
      '.....T...',
      '..R......',
      '....T.R..',
      '.........'] },
    { name: '山坡', min: 9, tip: '山坡上树少，长凳和捕兽夹一起用', book: 5, bench: 3, trap: 2, jumps: 1, map: [
      '.........',
      '.........',
      '...T.....',
      '.........',
      '....W....',
      '......R..',
      '.........',
      '.........',
      '.........'] },
    { name: '羊圈', min: 7, tip: '狼挨着小羊会先去抓羊，抓完要歇一回合', book: 6, bench: 4, trap: 1, jumps: 1, map: [
      '...........',
      '...T....R..',
      '.....S.....',
      '..R.....T..',
      '...........',
      '.....W..S..',
      '..T........',
      '.......R...',
      '...S.......',
      '..T....T...',
      '...........'] },
    { name: '肉骨头', min: 8, tip: '放下肉骨头，狼下一步一定朝它走，把狼引进角落', book: 6, bench: 3, trap: 1, bone: 2, jumps: 1, map: [
      '...........',
      '..T.....R..',
      '.......S...',
      '.R.T.......',
      '...........',
      '......W....',
      '...S.....T.',
      '..R........',
      '.....T.....',
      '...T....R..',
      '...........'] },
    { name: '大灰狼头领', min: 7, tip: '狼头领被围住能跳两回！四样道具一起用，把退路全堵上', book: 6, bench: 4, trap: 2, bone: 2, jumps: 2, map: [
      '...........',
      '...R....T..',
      '.T....S....',
      '...........',
      '..S.....R..',
      '.....W.....',
      '.T.......T.',
      '...R...S...',
      '...........',
      '..T...R....',
      '...........'] },
  ];
  // 每关一条验证过能围住狼的走法（提示照着它给）：x 书箱 b 长凳(格.方向) p 捕兽夹 o 肉骨头
  const SOL = [
    'x20 x22 x29 x11 x30',
    'x60 x32 x43 x58 x76 x77 x75 x59',
    'b42.1 b22.1 b5.0 x15 b31.0',
    'b13.2 b30.2 b41.2 x3 b20.2 x5 x24 x39',
    'x13 x24 p14 x5 x6 x23 x16 x31',
    'p42 b32.0 b50.2 b43.0 x23 x25 x61 x59 x40',
    'p61 b50.0 b73.1 b72.2 x38 x40 x82 x59',
    'b51.1 b53.2 o52 b62.0 x54 x31 x50 x73',
    'p61 b62.2 b60.1 b72.0 x63 x38 x40 x82 x59',
  ];
  const KC = { x: 'book', b: 'bench', p: 'trap', o: 'bone' };
  LEVELS.forEach((L, i) => { L.sol = SOL[i].split(' ').map((t) => { const [c, d] = t.slice(1).split('.').map(Number); return { k: KC[t[0]], c, d: d || 0 }; }); });

  return { INF, LEVELS, nb, isEdge, load, clone, plan, act, trapped, escaped, canPlace, place, cellsOf, okCell, left, stepTurn, runOut, solve, distEdge, mincut };
})();
//@@GAME@@
// ---------------- 画面与操作 ----------------
Games.wolf = (() => {
  const { W, H, ease } = GK;
  const S3 = Math.sqrt(3), KINDS = ['book', 'bench', 'trap', 'bone'];
  const KN = { book: '书箱', bench: '长凳', trap: '捕兽夹', bone: '肉骨头' }, KS = { book: 3, bench: 4, trap: 5, bone: 6 };
  // 道具盘里每样东西下面的一句作用说明
  const KD = { book: '挡住 1 格', bench: '挡住 2 格', trap: '狼踩上停 2 回合', bone: '狼会朝它走' };
  const PX = 1010, PY = 122, PW = 240, PH = 520;           // 右侧道具盘
  // 棋盘几何：六边形尖顶朝上，奇数行右移半格
  function geo(N) {
    const R = Math.floor(520 / (1.5 * (N - 1) + 2)), w = S3 * R;
    const OX = 600 - ((N - 0.5) * w) / 2, OY = 120 + R;
    return { N, R, w, OX, OY };
  }
  const cxy = (G, i) => { const r = (i / G.N) | 0, c = i % G.N; return [G.OX + G.w * (c + (r & 1 ? 0.5 : 0)), G.OY + G.R * 1.5 * r]; };
  const hexPts = (x, y, R) => Array.from({ length: 6 }, (_, k) => { const a = -Math.PI / 2 + (k * Math.PI) / 3; return [x + Math.cos(a) * R, y + Math.sin(a) * R]; });
  function hitCell(G, x, y) {
    let best = -1, bd = G.R * 0.92;
    for (let i = 0; i < G.N * G.N; i++) { const [a, b] = cxy(G, i), d = Math.hypot(x - a, y - b); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  // 草地棋盘：每格一块水彩草皮，最外一圈是林子边（狼的出口）偏黄褐
  const boards = {};
  function boardImg(G) {
    const k = G.N;
    if (boards[k]) return boards[k];
    Brush.seed(600 + k);
    const c = Brush.canvas(W, H), g = c.getContext('2d'), s = { N: G.N };
    const [x0] = cxy(G, 0), [, y1] = cxy(G, G.N * G.N - 1);
    Brush.watercolor(g, Brush.ellipse(600, (G.OY + y1) / 2, (G.N + 1) * G.w * 0.56, (y1 - G.OY) * 0.62 + G.R * 1.4, 28), 'rgba(250,242,220,1)', { layers: 6, alpha: 0.12, amp: 0.1, edge: false });
    const greens = ['#8fbf5e', '#9cc86a', '#86b85a', '#a3c972'];
    for (let i = 0; i < G.N * G.N; i++) {
      const [x, y] = cxy(G, i), edge = WL.isEdge(s, i);
      const p = hexPts(x, y, G.R * 0.95);
      g.fillStyle = 'rgba(70,50,30,0.12)'; Brush.fillPoly(g, p.map(([a, b]) => [a + 1.5, b + 3]));
      g.fillStyle = edge ? '#efe2bd' : '#e8efcf'; Brush.fillPoly(g, p);
      Brush.watercolor(g, hexPts(x, y, G.R * 0.86), edge ? '#d6b56c' : greens[i % 4], { layers: 5, alpha: 0.2, amp: 0.1, edge: false });
      Brush.ink(g, p, { closed: true, width: 1.3, jitter: 0.25, gaps: true, color: '#4d6a33', alpha: edge ? 0.3 : 0.4 });
      // 几笔小草
      if ((i * 7) % 5 === 0) Brush.ink(g, [[x - 6, y + 8], [x - 3, y - 2], [x, y + 8]], { width: 1.2, jitter: 0.2, color: '#4f7a34', alpha: 0.45 });
    }
    return (boards[k] = c);
  }
  // 狼的脚印：下一步要去的格子
  function paw(g, x, y, a, s) {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.fillStyle = 'rgba(70,40,25,0.55)';
    g.beginPath(); g.ellipse(0, 4, 7, 6, 0, 0, Math.PI * 2); g.fill();
    for (const [tx, ty] of [[-8, -4], [-3, -9], [3, -9], [8, -4]]) { g.beginPath(); g.ellipse(tx, ty, 2.6, 3.4, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  const sprite = (g, i, x, y, size, o) => GK.fit(g, 'wolf', i, x, y, size, o) || GK.stub(g, x, y, size * 0.6, '#9a8a70', ['狼', '羊', '先', '箱', '凳', '夹', '骨', '树', '石'][i]);
  function benchDraw(g, G, a, b, alpha, tint) {
    const [x1, y1] = cxy(G, a), [x2, y2] = b >= 0 ? cxy(G, b) : [x1 + G.w, y1];
    g.save(); g.globalAlpha *= alpha;
    if (tint) { g.fillStyle = tint; for (const [x, y] of [[x1, y1], [x2, y2]]) { g.beginPath(); g.arc(x, y, G.R * 0.8, 0, Math.PI * 2); g.fill(); } }
    let ang = Math.atan2(y2 - y1, x2 - x1); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
    g.translate((x1 + x2) / 2, (y1 + y2) / 2); g.rotate(ang);
    sprite(g, 4, 0, 0, G.w * 1.75);
    g.restore();
  }
  function start(lv, i) {
    const s = WL.load(lv), G = geo(s.N);
    const kinds = KINDS.filter((k) => s.inv[k] > 0);
    return { i, lv, s, G, kinds, sel: kinds[0], benchD: 0, ghost: null, ph: 'play', wolfXY: cxy(G, s.w), anim: null, face: 1,
      endT: 0, res: null, floats: [], dots: [], shake: 0, autoT: 0, hintCell: -1, bump: {}, intro: 4, hist: [], kd: {} };
  }
  // 撤回：回到上一次放道具之前（连同狼那一步一起退回）
  function undo(ls) {
    const h = ls.hist.pop();
    if (!h) { Sound.sfx.bad(); return; }
    ls.s = h.s; ls.wolfXY = h.wolfXY; ls.face = h.face; ls.sel = h.sel;
    ls.anim = null; ls.hintCell = -1; ls.auto = 0; ls.ph = 'play'; P(ls);
    const [x, y] = ls.wolfXY;
    GK.float(ls, '撤回一步', x, y - 56, '#6a4a30'); Sound.sfx.turn();
  }
  const P = (ls) => (ls.plan = WL.plan(ls.s));
  const target = (lv) => lv.min + 2;
  function anyPlace(s) {
    for (const k of KINDS) if (s.inv[k] > 0) for (let c = 0; c < s.N * s.N; c++) for (let d = 0; d < (k === 'bench' ? 6 : 1); d++) if (WL.canPlace(s, k, c, d)) return true;
    return false;
  }
  function endGame(ls, res) { ls.ph = 'end'; ls.res = res; ls.endT = 0; if (res === 'win') { Sound.sfx.sparkle(); const [x, y] = ls.wolfXY; GK.addDots(ls, x, y, ['#e9a93a', '#b8392a', '#8fbf5e', '#fff'], 30, 1.2); } else { Sound.sfx.bad(); ls.shake = 1; } }
  function afterMove(ls) {
    const s = ls.s;
    if (WL.trapped(s)) return endGame(ls, 'win');
    P(ls);
    if (WL.left(s) > 0 && anyPlace(s)) { ls.ph = 'play'; return; }
    ls.ph = 'wolf'; ls.wt = -0.25; ls.auto = (ls.auto || 0) + 1;
    if (ls.auto > 60) endGame(ls, 'lose');
  }
  function tryPlace(ls, c) {
    const s = ls.s, k = ls.sel;
    if (!(s.inv[k] > 0)) { GK.float(ls, KN[k] + '用完啦', ...cxy(ls.G, c), UI.RED); Sound.sfx.bad(); return; }
    let d = 0;
    if (k === 'bench') {
      const order = [ls.benchD, (ls.benchD + 3) % 6, 0, 1, 2, 3, 4, 5];
      d = order.find((dd) => WL.canPlace(s, k, c, dd));
      if (d === undefined) d = -1;
    } else if (!WL.canPlace(s, k, c, 0)) d = -1;
    if (d < 0) { GK.float(ls, k === 'bone' && s.bone >= 0 ? '骨头只能放一根' : '这里放不下', ...cxy(ls.G, c), '#8a6a4a'); Sound.sfx.bad(); return; }
    ls.hist.push({ s: WL.clone(s), wolfXY: ls.wolfXY, face: ls.face, sel: k, mv: { k, c, d } });
    WL.place(s, k, c, d);
    for (const x of WL.cellsOf(s, k, c, d)) { ls.bump[x] = 1; const [a, b] = cxy(ls.G, x); GK.addDots(ls, a, b, k === 'trap' ? ['#8a8a8a', '#5a4a3a'] : ['#c8a060', '#8fbf5e'], 8, 0.6); }
    (k === 'book' || k === 'bench' ? Sound.sfx.thunk : k === 'trap' ? Sound.sfx.click : Sound.sfx.pop)();
    ls.hintCell = -1;
    if (!(s.inv[k] > 0)) ls.sel = KINDS.find((q) => s.inv[q] > 0) || k;
    if (WL.trapped(s)) return endGame(ls, 'win');
    ls.ph = 'wolf'; ls.wt = 0;
  }
  function doAct(ls) {
    const s = ls.s, from = s.w, sheepAt = ls.plan && ls.plan.t === 'eat' ? ls.plan.to : -1;
    const p = WL.act(s);
    ls.anim = { p, from: cxy(ls.G, from), to: cxy(ls.G, s.w), t: 0, sheep: sheepAt };
    const [tx, ty] = ls.anim.to;
    if (Math.abs(tx - ls.anim.from[0]) > 2) ls.face = tx > ls.anim.from[0] ? -1 : 1;
    if (p.t === 'eat') { const [x, y] = cxy(ls.G, p.to); GK.float(ls, '小羊被抓走了！', x, y - 40, UI.RED); GK.addDots(ls, x, y, ['#fff', '#eee', '#ddd'], 16, 0.8); Sound.sfx.bad(); ls.shake = 0.6; }
    else if (p.t === 'warn') { GK.float(ls, '狼要跳了！', ls.wolfXY[0], ls.wolfXY[1] - 60, UI.RED); Sound.sfx.zap(); }
    else if (p.t === 'jump') Sound.sfx.jump();
    else if (p.t === 'stuck') GK.float(ls, p.free ? '挣脱了！' : '被夹住啦', ls.wolfXY[0], ls.wolfXY[1] - 56, '#6a4a30');
    else if (p.t === 'rest' || p.t === 'pause') GK.float(ls, '歇一歇', ls.wolfXY[0], ls.wolfXY[1] - 56, '#6a4a30');
    else Sound.sfx.whoosh();
    if (p.trapped) { GK.float(ls, '咔嚓！夹住了', tx, ty - 56, UI.RED); Sound.sfx.slash(); }
    if (p.ateBone) GK.float(ls, '啃骨头', tx, ty - 56, '#8a5a30');
  }
  function stars(ls) {
    const s = ls.s, lv = ls.lv;
    let n = 1;
    if (s.turn <= target(lv)) n = 2;
    if (n === 2 && (s.sheep0 ? s.eaten === 0 : WL.left(s) > 0)) n = 3;
    if (s.sheep0 && s.eaten > 0) n = Math.max(1, Math.min(n, 3 - s.eaten));
    return n;
  }
  function drawItems(g, ls, t) {
    const s = ls.s, G = ls.G, list = [];
    for (let i = 0; i < s.N * s.N; i++) {
      const [x, y] = cxy(G, i), b = s.b[i], k = ls.bump[i] || 0, sc = 1 + k * 0.25;
      if (b === 1) list.push([y, () => sprite(g, 7, x, y - G.R * 0.25, G.w * 1.25)]);
      else if (b === 2) list.push([y, () => sprite(g, 8, x, y, G.w * 1.0)]);
      else if (b === 3) list.push([y, () => sprite(g, 3, x, y - G.R * 0.15, G.w * 0.86 * sc)]);
      if (s.trap[i]) list.push([y - 1, () => sprite(g, 5, x, y + 2, G.w * 0.85 * sc)]);
      if (s.bone === i) list.push([y - 1, () => sprite(g, 6, x, y, G.w * 0.8 * sc, { rot: -0.3 })]);
      if (s.sheep[i] || (ls.anim && ls.anim.sheep === i && ls.anim.t < 0.6)) {
        const fade = s.sheep[i] ? 1 : 1 - ls.anim.t / 0.6;
        list.push([y, () => sprite(g, 1, x, y - G.R * 0.2 + Math.sin(t * 3 + i) * 1.5, G.w * 0.95, { alpha: fade })]);
      }
    }
    for (const [a, bb, d] of s.benches) { const [, y] = cxy(G, a), k = ls.bump[a] || 0; list.push([y, () => benchDraw(g, G, a, bb, 1, null, 1 + k * 0.2)]); }
    // 狼
    const p = ls.plan || {}, an = ls.anim;
    let [wx, wy] = ls.wolfXY, lift = 0;
    if (an) {
      const e = ease(Math.min(1, an.t)), jump = an.p.t === 'jump', eat = an.p.t === 'eat';
      const k = eat ? Math.sin(Math.min(1, an.t) * Math.PI) * 0.45 : e;
      const tx = eat ? cxy(G, an.p.to)[0] : an.to[0], ty = eat ? cxy(G, an.p.to)[1] : an.to[1];
      wx = an.from[0] + (tx - an.from[0]) * k; wy = an.from[1] + (ty - an.from[1]) * k;
      lift = jump ? Math.sin(e * Math.PI) * 70 : Math.abs(Math.sin(e * Math.PI * 2)) * 6;
    }
    list.push([wy + 0.5, () => {
      g.fillStyle = 'rgba(40,30,20,0.18)'; g.beginPath(); g.ellipse(wx, wy + G.R * 0.35, G.R * 0.75, G.R * 0.25, 0, 0, Math.PI * 2); g.fill();
      const caught = ls.ph === 'end' && ls.res === 'win', sq = s.stuck > 0 ? 0.9 + Math.sin(t * 30) * 0.02 : 1;
      sprite(g, 0, wx, wy - G.R * 0.25 - lift, G.w * 1.35, { flip: ls.face < 0, sy: sq, rot: caught ? Math.sin(t * 2) * 0.05 : 0, ay: 0.6 });
      if (p.t === 'warn' || p.t === 'jump' || s.warnAt >= 0) UI.text(g, '！', wx + 6, wy - G.R * 2 - Math.abs(Math.sin(t * 6)) * 8, 46, { color: UI.RED, stroke: '#fff8e8', strokeW: 7, bold: true });
      if (s.stuck > 0) UI.text(g, '×' + s.stuck, wx + G.R, wy - G.R * 1.5, 22, { color: '#5a4a3a', stroke: '#fff8e8', strokeW: 5 });
      if (caught) UI.text(g, '呜……', wx + G.R * 1.4, wy - G.R * 1.6, 26, { color: '#5a4a3a', stroke: '#fff8e8', strokeW: 5 });
    }]);
    list.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
    for (const k in ls.bump) { ls.bump[k] -= 0.08; if (ls.bump[k] <= 0) delete ls.bump[k]; }
  }
  function drawPlan(g, ls, t) {
    const p = ls.plan, G = ls.G;
    if (!p || ls.anim || ls.ph === 'end' || !(p.to >= 0)) return;
    const [x, y] = cxy(G, p.to), [wx, wy] = ls.wolfXY;
    if (p.t === 'warn' || p.t === 'jump') {
      g.save(); g.strokeStyle = 'rgba(184,57,42,0.85)'; g.lineWidth = 4; g.setLineDash([8, 6]); g.lineDashOffset = -t * 30;
      g.beginPath(); g.arc(x, y, G.R * 0.78, 0, Math.PI * 2); g.stroke(); g.restore();
    }
    paw(g, x, y, Math.atan2(y - wy, x - wx) + Math.PI / 2, (G.R / 37) * (1 + Math.sin(t * 5) * 0.06));
  }
  function drawTray(g, ls, inp, t) {
    const s = ls.s;
    UI.drawCard(g, PX, PY, PW, PH, '#fbf3df');
    UI.text(g, '道具', PX + PW / 2, PY + 30, 26, { color: UI.INK });
    const boxes = {};
    const RH = ls.kinds.length > 3 ? 72 : 90, IS = RH > 80 ? 74 : 62;
    ls.kinds.forEach((k, j) => {
      const y = PY + 54 + j * RH, on = ls.sel === k, n = s.inv[k];
      const b = { x: PX + 14, y, w: PW - 28, h: RH - 8 };
      if (on) { g.fillStyle = 'rgba(233,169,58,0.28)'; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 14); g.fill(); g.strokeStyle = 'rgba(184,57,42,0.7)'; g.lineWidth = 2.5; g.stroke(); }
      g.globalAlpha = n > 0 ? 1 : 0.35;
      sprite(g, KS[k], b.x + 46, y + b.h / 2, IS, k === 'bench' ? { rot: (ls.benchD % 3) * -0.5 } : {});
      UI.text(g, KN[k], b.x + 114, y + b.h / 2 - 15, 22, { color: UI.INK });
      UI.text(g, '× ' + n, b.x + 184, y + b.h / 2 - 15, 20, { color: n > 0 ? UI.RED : '#8a7a6a' });
      // 道具的作用写在名字下面
      UI.text(g, KD[k], b.x + 146, y + b.h / 2 + 15, 17, { color: '#5a3a20' });
      g.globalAlpha = 1;
      boxes[k] = b;
    });
    // 长凳转向 + 撤回：有长凳时并排，没有长凳时撤回居中
    let rot = null;
    const by = PY + 54 + ls.kinds.length * RH + 24, hasBench = ls.kinds.includes('bench'), can = ls.hist.length > 0 && ls.ph === 'play';
    if (hasBench) rot = UI.button(g, '↻ 转向', PX + PW / 2 - 56, by, 104, 44, { size: 20, color: ls.sel === 'bench' ? '#e8c07a' : '#e6dccb' });
    const undoB = UI.button(g, '↶ 撤回', hasBench ? PX + PW / 2 + 56 : PX + PW / 2, by, hasBench ? 104 : 150, 44,
      { size: 20, color: can ? '#e6dccb' : '#ddd3c3', textColor: can ? UI.INK : 'rgba(90,70,50,0.4)' });
    // 回合与小羊
    const yy = PY + PH - 58;
    UI.text(g, `第 ${s.turn} 回合`, PX + PW / 2, yy, 24, { color: UI.INK });
    UI.text(g, `${target(ls.lv)} 回合内围住得两星`, PX + PW / 2, yy + 32, 17, { color: '#8a6a4a' });
    if (s.sheep0) for (let k = 0; k < s.sheep0; k++) GK.fit(g, 'wolf', 1, PX + PW / 2 - (s.sheep0 - 1) * 22 + k * 44, yy - 42, 36, { alpha: k < s.sheep0 - s.eaten ? 1 : 0.25 });
    return { boxes, rot, undoB };
  }
  function ghost(g, ls, inp, t) {
    if (ls.ph !== 'play' || inp.x < 0 || inp.x > PX - 10) return;
    const c = hitCell(ls.G, inp.x, inp.y), s = ls.s, k = ls.sel;
    if (c < 0 || !(s.inv[k] > 0)) return;
    const G = ls.G, [x, y] = cxy(G, c);
    let d = 0, ok;
    if (k === 'bench') { d = [ls.benchD, (ls.benchD + 3) % 6].find((dd) => WL.canPlace(s, k, c, dd)); ok = d !== undefined; if (!ok) d = ls.benchD; }
    else ok = WL.canPlace(s, k, c, 0);
    g.save(); g.globalAlpha = 0.55;
    if (k === 'bench') benchDraw(g, G, c, WL.nb(s, c, d), 1, ok ? 'rgba(255,240,200,0.5)' : 'rgba(184,57,42,0.35)');
    else {
      g.fillStyle = ok ? 'rgba(255,240,200,0.55)' : 'rgba(184,57,42,0.35)'; g.beginPath(); g.arc(x, y, G.R * 0.8, 0, Math.PI * 2); g.fill();
      sprite(g, KS[k], x, y, G.w * 0.8);
    }
    g.restore();
  }
  function update(ls, dt, inp, g, t) {
    const s = ls.s, G = ls.G;
    if (!ls.plan) P(ls);
    // ---- 输入 ----
    let ui = null;
    if (ls.ph === 'wolf') {
      ls.wt += dt;
      if (!ls.anim && ls.wt >= 0.15) doAct(ls);
      if (ls.anim) {
        ls.anim.t += dt * (ls.anim.p.t === 'jump' ? 1.8 : 3.2);
        if (ls.anim.t >= 1) {
          ls.wolfXY = ls.anim.to; ls.anim = null;
          if (WL.escaped(s)) { ls.why = '大灰狼跑进林子里了'; endGame(ls, 'lose'); }
          else afterMove(ls);
        }
      }
    }
    if (ls.ph === 'end') ls.endT += dt;
    ls.intro = Math.max(0, ls.intro - dt);
    // ---- 画面 ----
    GK.bg(g, 'wolf');
    g.fillStyle = 'rgba(248,240,220,0.3)'; g.fillRect(0, 0, W, H);
    g.save();
    if (ls.shake > 0) { g.translate(Math.sin(t * 70) * 6 * ls.shake, 0); ls.shake = Math.max(0, ls.shake - dt * 2); }
    g.drawImage(boardImg(G), 0, 0);
    if (ls.hintCell >= 0) { const [x, y] = cxy(G, ls.hintCell); GK.glow(g, x, y, G.R * 1.6, '255,220,120', 0.5 + Math.sin(t * 6) * 0.2); }
    drawPlan(g, ls, t);
    ghost(g, ls, inp, t);
    drawItems(g, ls, t);
    if (ls.ph === 'end' && ls.res === 'win') {
      const [x, y] = ls.wolfXY;
      g.globalAlpha = Math.min(1, ls.endT * 2); UI.seal(g, '围住', x + G.R * 1.8, y - G.R * 0.6, 62, { rot: -0.12 }); g.globalAlpha = 1;
    }
    g.restore();
    GK.dots(g, ls, dt);
    GK.drawFloats(g, ls, dt);
    GK.finish(g);
    ui = drawTray(g, ls, inp, t);
    // 关卡说明（底部纸条）
    const tip = ls.ph === 'wolf' && WL.left(s) === 0 ? '道具用完了，看狼还能不能逃……' : ls.lv.tip;
    UI.drawCard(g, 440, 652, 548, 46, '#f1e2bf');
    UI.text(g, tip, 714, 676, tip.length > 24 ? 17 : 19, { color: UI.INK });
    // 键盘撤回：Z / Backspace（Ctrl+Z 也是 z）
    for (const k of ['z', 'Backspace']) { const on = !!(inp.keys && inp.keys[k]); if (on && !ls.kd[k] && ls.ph === 'play') undo(ls); ls.kd[k] = on; }
    if (ls.ph === 'play' && inp.pressed) {
      let used = false;
      if (UI.hit(ui.undoB, inp.x, inp.y)) { used = true; undo(ls); }
      for (const k of ls.kinds) if (UI.hit(ui.boxes[k], inp.x, inp.y)) { used = true; if (s.inv[k] > 0) { ls.sel = k; Sound.sfx.click(); } else Sound.sfx.bad(); }
      if (!used && ui.rot && UI.hit(ui.rot, inp.x, inp.y)) { used = true; ls.benchD = (ls.benchD + 1) % 3; if (s.inv.bench > 0) ls.sel = 'bench'; Sound.sfx.turn(); }
      if (!used && inp.x < PX - 10) { const c = hitCell(G, inp.x, inp.y); if (c >= 0) tryPlace(ls, c); }
    }
    if (ls.ph === 'end' && ls.endT > 1.3) {
      if (ls.res === 'win') { ls.stars = stars(ls); return 'win'; }
      ls.why = ls.why || '大灰狼跑掉了'; return 'lose';
    }
  }
  return GL.make({
    id: 'wolf', title: '围住大灰狼', pass: 3,
    levels: WL.LEVELS.map((L) => ({ ...L, star: `${L.min + 2} 回合内围住` + (L.map.some((r) => r.includes('S')) ? '，小羊一只不少' : '，还剩道具') })),
    start, update, hintAt: [710, 663],
    hintCost: true,
    hint(ls) {
      if (ls.ph !== 'play') return { text: '等狼走完这一步', free: true };
      // 照着一条验证过的走法给下一步：还在关卡自带的解上就直接用；走岔了从当前局面现搜一条，搜到就记下来接着用
      const done = ls.hist.map((h) => h.mv), same = (a, b) => a.k === b.k && a.c === b.c && (a.k !== 'bench' || a.d === b.d);
      const on = (g) => g && done.length >= g.at && done.length < g.at + g.path.length && done.slice(g.at).every((m, j) => same(m, g.path[j]));
      if (!on(ls.guide)) ls.guide = { at: 0, path: ls.lv.sol };
      if (!on(ls.guide)) {
        let sol = null;
        for (const beam of [14, 40]) { sol = WL.solve(ls.s, { beam, R: 3 }); if (sol) break; }
        ls.guide = sol && sol.path.length ? { at: done.length, path: sol.path } : null;
      }
      if (!ls.guide) return { text: '这样可能围不住了，点“撤回”退几步再试', free: true };
      const mv = ls.guide.path[done.length - ls.guide.at];
      ls.hintCell = mv.c; ls.sel = mv.k; if (mv.k === 'bench') ls.benchD = mv.d;
      return `试试把${KN[mv.k]}放在发光的那格` + (mv.k === 'bench' ? '（长凳方向已经转好）' : '');
    },
  });
})();



