// 大禹治水 ·「疏河闯关」：八关，一关比一关大——山石、村庄、双泉/三泉依次出现（并自 youxi-fuke/dayu-zhishui）。
// 外壳用 js/games/levels.js 的 GL.make：故事里只玩第 1 关；挑战模式是选关山路 → 一关 → 结算（星星 / 下一关）→ 回选关。
// 每关三星看三样：不用提示、步数不超过目标、用时不超过目标；卡住了点左下角「提示」，会帮你转正一块石头。
const RiverLevels = (() => {
  const { ease, W, H } = GK;
  // 方向 0上 1右 2下 3左；每种石块的基准连通方向（rot=0）
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const BASE = { I: [1, 3], L: [0, 1], T: [0, 1, 3], X: [0, 1, 2, 3] };
  const armsOf = (cell) => BASE[cell.type].map((d) => (d + cell.rot) % 4);

  const LEVELS = [
    { name: '初试通渠', rows: 4, cols: 5, sources: [1], exit: 1, rocks: 0, villages: 0, pad: 3, twist: 0, min: 4, seed: 11, minGoal: 8,
      intro: [['turn', '点一下石块，它会顺时针转一格。把山泉的水一路接到右边的大海，就过关啦。']] },
    { name: '顺水开渠', rows: 4, cols: 6, sources: [1], exit: 2, rocks: 0, villages: 0, pad: 2, twist: 0.1, min: 10, seed: 22, minGoal: 16 },
    { name: '绕石而行', rows: 5, cols: 6, sources: [2], exit: 1, rocks: 3, villages: 1, pad: 2, twist: 0.15, min: 14, seed: 33, minGoal: 24,
      intro: [['rock', '山石：灰色的大石头转不动，水也流不过去，河道要绕开它。'], ['hut', '村庄：画着小房子的格子，河道一定要流过这里，村里的人才有水用。']] },
    { name: '引水入村', rows: 5, cols: 6, sources: [0], exit: 3, rocks: 2, villages: 2, pad: 2, twist: 0.2, min: 17, seed: 44, minGoal: 30 },
    { name: '双泉合流', rows: 5, cols: 7, sources: [0, 4], exit: 2, rocks: 2, villages: 1, pad: 2, twist: 0.2, min: 21, seed: 55, minGoal: 38,
      intro: [['spring', '两个山泉：每个山泉的水都要接进大海，少一个都不算通。'], ['tx', '两股水汇合的地方是三岔和十字石块：三岔连三个方向，十字四面都通、不用转。']] },
    { name: '三泉归一', rows: 6, cols: 7, sources: [0, 3, 5], exit: 2, rocks: 3, villages: 2, pad: 2, twist: 0.3, min: 29, seed: 77, minGoal: 50,
      intro: [['spring', '三个山泉：三股水都要汇进大海，一股都不能漏。']] },
    { name: '九河归海', rows: 6, cols: 8, sources: [0, 2, 5], exit: 3, rocks: 4, villages: 3, pad: 2, twist: 0.35, min: 33, seed: 88, minGoal: 54 },
    // 压轴：7×9 大河网，三泉、四个村庄、五块山石，拐弯最多
    { name: '四海安澜', rows: 7, cols: 9, sources: [0, 3, 6], exit: 2, rocks: 5, villages: 4, pad: 2, twist: 0.4, min: 42, seed: 99, minGoal: 64 },
  ];

  // 固定种子的随机数：同一关每次进来都是同一道题，提示才靠得住
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 从泉眼往右开一条弯弯的主渠，记下每格必须有的连通方向
  function carve(req, rows, cols, sr, er, rand) {
    let r = sr;
    req[sr][0].add(3); // 山泉从左进来
    for (let c = 0; c < cols - 1; c++) {
      let to = r;
      if (c === cols - 2) to = er;                      // 最后一列必须走到出海口那一行
      else if (rand() < 0.5) {                          // 中途拐去别的行，河道才有长度
        const other = [];
        for (let x = 0; x < rows; x++) if (x !== r) other.push(x);
        to = other[(rand() * other.length) | 0];
      }
      if (to !== r) {
        const step = to > r ? 1 : -1;
        for (let rr = r; rr !== to; rr += step) {
          req[rr][c].add(step > 0 ? 2 : 0);
          req[rr + step][c].add(step > 0 ? 0 : 2);
        }
        r = to;
      }
      req[r][c].add(1);
      req[r][c + 1].add(3);
    }
    req[r][cols - 1].add(1); // 出海口，水从这里流进大海
  }

  // 需要的方向 → 用哪种石块
  function typeFor(mask) {
    if (mask.length >= 4) return 'X';
    if (mask.length === 3) return 'T';
    if (mask.length === 2) return (mask[0] + 2) % 4 === mask[1] ? 'I' : 'L';
    return 'L';
  }
  // 这块石头转到哪些角度能满足需要
  function candidates(type, mask) {
    const out = [];
    for (let rot = 0; rot < 4; rot++) {
      const a = BASE[type].map((d) => (d + rot) % 4);
      if (mask.every((m) => a.includes(m))) out.push(rot);
    }
    return out;
  }
  // 还差几步能对上（0 就是已经对了）
  function dist(cell) {
    let m = 4;
    for (const c of cell.cand) m = Math.min(m, ((c - cell.rot) % 4 + 4) % 4);
    return m;
  }

  function generate(cfg, seedShift = 0) {
    const { rows, cols } = cfg;
    const rand = rng(cfg.seed + seedShift * 977);
    const req = Array.from({ length: rows }, () => Array.from({ length: cols }, () => new Set()));
    for (const sr of cfg.sources) carve(req, rows, cols, sr, cfg.exit, rand);

    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    const net = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (req[r][c].size) net.push([r, c]);

    // 主渠上的石块：先转到一个“错”的角度，玩家一下就能转对
    for (const [r, c] of net) {
      const mask = [...req[r][c]];
      const type = typeFor(mask);
      const cand = candidates(type, mask);
      const solRot = cand[(rand() * cand.length) | 0];
      let rot = solRot;
      if (type !== 'X') {
        rot = rand() < cfg.twist && type !== 'I' ? (solRot + 2) % 4 : (solRot + (rand() < 0.5 ? 1 : 3)) % 4;
      }
      grid[r][c] = { type, rot, solRot, cand, ang: rot, turns: rot, wet: 0, v: (rand() * 3) | 0 };
    }
    // 空地：放些岔路的碎石（转着玩，不接主渠也通不了关）
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (grid[r][c]) continue;
      const t = ['I', 'L', 'T'][(rand() * 3) | 0];
      grid[r][c] = { type: t, rot: (rand() * 4) | 0, solRot: 0, cand: [0, 1, 2, 3], ang: 0, turns: 0, wet: 0, v: (rand() * 3) | 0, decoy: true };
      grid[r][c].ang = grid[r][c].turns = grid[r][c].rot;
    }
    // 山石：不能转、不能过
    const free = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!req[r][c].size) free.push([r, c]);
    for (let i = 0; i < cfg.rocks && free.length; i++) {
      const k = (rand() * free.length) | 0, [r, c] = free.splice(k, 1)[0];
      grid[r][c] = { rock: true, v: (rand() * 3) | 0 };
    }
    // 村庄：主渠上的格子，水必须流过
    const cands = net.filter(([r, c]) => !(c === 0 && cfg.sources.includes(r)) && !(c === cols - 1 && r === cfg.exit));
    const villages = [];
    while (villages.length < cfg.villages && cands.length) {
      const k = (rand() * cands.length) | 0, [r, c] = cands.splice(k, 1)[0];
      villages.push({ r, c });
    }

    // 从泉眼顺着主渠排个先后，提示按这个顺序找
    const order = [], seen = new Set(), q = [];
    for (const sr of cfg.sources) if (!seen.has(sr + ',0')) { seen.add(sr + ',0'); q.push([sr, 0]); }
    while (q.length) {
      const [r, c] = q.shift();
      order.push([r, c]);
      for (const d of req[r][c]) {
        const nr = r + DY[d], nc = c + DX[d];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (!req[nr][nc].has((d + 2) % 4)) continue;
        const k = nr + ',' + nc;
        if (seen.has(k)) continue;
        seen.add(k); q.push([nr, nc]);
      }
    }
    const base = net.reduce((a, [r, c]) => a + (grid[r][c].type === 'X' ? 0 : dist(grid[r][c])), 0);
    return { grid, req, net, order, villages, rows, cols, sources: cfg.sources, exit: cfg.exit, base, goal: base + cfg.pad };
  }

  // 水流：从每个泉眼出发；同时从出海口回溯，检查所有泉眼和村庄是不是都接上了
  function flow(ls) {
    const { grid, rows, cols, sources, exit, villages } = ls;
    const walk = (seeds) => {
      const seen = new Set(), q = [];
      for (const [r, c] of seeds) { const k = r + ',' + c; if (!seen.has(k)) { seen.add(k); q.push([r, c]); } }
      while (q.length) {
        const [r, c] = q.pop();
        for (const d of armsOf(grid[r][c])) {
          const nr = r + DY[d], nc = c + DX[d];
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          const nb = grid[nr][nc];
          if (!nb || nb.rock) continue;
          if (!armsOf(nb).includes((d + 2) % 4)) continue;
          const k = nr + ',' + nc;
          if (seen.has(k)) continue;
          seen.add(k); q.push([nr, nc]);
        }
      }
      return seen;
    };
    // 泉眼必须真的朝向河道（左边有口）才算接上；否则只是别的泉水流到了这一格
    const joined = (r) => armsOf(grid[r][0]).includes(3);
    ls.wet = walk(sources.filter(joined).map((r) => [r, 0]));
    const ek = exit + ',' + (cols - 1);
    const out = armsOf(grid[exit][cols - 1]).includes(1);
    ls.linked = out ? walk([[exit, cols - 1]]) : new Set();
    ls.done = out && sources.every((r) => joined(r) && ls.linked.has(r + ',0')) &&
      villages.every((v) => ls.linked.has(v.r + ',' + v.c));
  }

  // 在副本上照着“提示”的顺序转一遍，估算这一关至少要转多少下；用来定三星目标和关卡长度
  function simLen(ls) {
    const grid = ls.grid.map((row) => row.map((cell) => cell.rock ? { rock: true } : { type: cell.type, rot: cell.rot, cand: cell.cand }));
    const copy = { grid, rows: ls.rows, cols: ls.cols, sources: ls.sources, exit: ls.exit, villages: ls.villages, order: ls.order };
    let moves = 0;
    for (let step = 0; step < 400; step++) {
      flow(copy);
      if (copy.done) break;
      let did = false;
      for (const [r, c] of copy.order) {
        const cell = grid[r][c];
        if (cell.rock || cell.type === 'X') continue;
        let bd = 5;
        for (const cand of cell.cand) bd = Math.min(bd, ((cand - cell.rot) % 4 + 4) % 4);
        if (bd > 0) { cell.rot = (cell.rot + 1) % 4; moves++; did = true; break; }
      }
      if (!did) break;
    }
    return moves;
  }

  // 纸上的土块，按格子大小缓存
  const earthCache = {};
  function tiles(C) {
    if (earthCache[C]) return earthCache[C];
    earthCache[C] = ['#c9a66b', '#bf9a5c', '#d1b07a'].map((col, v) => {
      Brush.seed(300 + v + C);
      const c = Brush.canvas(C, C), cg = c.getContext('2d');
      Brush.watercolor(cg, Brush.rect(4, 4, C - 8, C - 8, C * 0.3), col, { layers: 12, alpha: 0.14, amp: 0.12 });
      Brush.ink(cg, Brush.rect(5, 5, C - 10, C - 10, C * 0.3), { closed: true, width: 1.2, jitter: 0.3, color: '#6a4a2a', alpha: 0.5 });
      return c;
    });
    return earthCache[C];
  }

  // 一条渠：先画土槽，再画水。弯道和故事里那关一样是圆弧（连上和右的四分之一圆），直道、三岔、十字从中心往外画
  function channel(g, type, wet, t, C) {
    g.lineCap = 'round';
    const paths = () => {
      if (type === 'L') { g.beginPath(); g.arc(C / 2, -C / 2, C / 2, Math.PI / 2, Math.PI); g.stroke(); return; }
      for (const d of BASE[type]) {
        g.beginPath(); g.moveTo(0, 0); g.lineTo(DX[d] * C * 0.5, DY[d] * C * 0.5); g.stroke();
      }
    };
    const stroke = (w, col) => { g.strokeStyle = col; g.lineWidth = w; paths(); };
    stroke(C * 0.32, '#7a5634');
    stroke(C * 0.25, '#9a7248');
    if (wet > 0) {
      g.globalAlpha = wet;
      stroke(C * 0.22, '#4b8ec0');
      g.strokeStyle = 'rgba(220,240,255,0.75)'; g.lineWidth = C * 0.035;
      g.setLineDash([C * 0.14, C * 0.18]); g.lineDashOffset = -t * 60;
      paths();
      g.setLineDash([]); g.globalAlpha = 1;
    }
  }

  function rocks(g, cell, C) {
    g.save();
    g.globalAlpha = 0.75; g.drawImage(tiles(C)[cell.v], -C / 2, -C / 2); g.globalAlpha = 1;
    for (const [ox, oy, rr] of [[-0.14, 0.04, 0.22], [0.13, -0.05, 0.17], [0.05, 0.15, 0.13]]) {
      g.fillStyle = '#7a6b57';
      g.beginPath(); g.ellipse(ox * C, oy * C, rr * C, rr * C * 0.8, -0.2, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(58,42,28,0.75)'; g.lineWidth = 1.6; g.stroke();
    }
    g.restore();
  }

  function drawLevel(g, ls, inp, dt, t) {
    GK.bg(g, 'river');
    if (ls.hintT > 0) ls.hintT -= dt;
    if (!ls.done && !ls.introOpen) ls.time += dt;
    const { grid, rows, cols, sources, exit, villages, req } = ls;
    const C = Math.min(108, Math.floor(660 / cols), Math.floor(450 / rows));
    const X0 = (GK.W - cols * C) / 2, Y0 = 112;
    const hc = inp.pressed || inp.down ? [Math.floor((inp.y - Y0) / C), Math.floor((inp.x - X0) / C)] : [-1, -1];

    // 泉眼和水面
    for (const sr of sources) {
      const sy = Y0 + sr * C + C / 2;
      const joined = armsOf(grid[sr][0]).includes(3);
      GK.glow(g, X0 - 30, sy, C * 0.7, '120,180,230', joined ? 0.45 : 0.2);
      g.fillStyle = '#4b8ec0'; g.beginPath(); g.ellipse(X0 - 30, sy, C * 0.28, C * 0.2, 0, 0, Math.PI * 2); g.fill();
      UI.text(g, '山泉', X0 - 30, sy - C * 0.42, 20, { color: '#2f5f88', stroke: 'rgba(255,250,235,0.9)', strokeW: 5 });
      // 泉眼到第一块石头的这段：接上了才是蓝的，没接上就是一段干渠
      g.strokeStyle = joined ? '#4b8ec0' : '#a98c66';
      g.lineWidth = C * 0.2;
      g.globalAlpha = joined ? 1 : 0.75;
      g.beginPath(); g.moveTo(X0 - 26, sy); g.lineTo(joined ? X0 + 2 : X0 - 7, sy); g.stroke();
      g.globalAlpha = 1;
    }
    const ey = Y0 + exit * C + C / 2, ex = X0 + cols * C;
    g.strokeStyle = ls.done ? '#4b8ec0' : '#9a7248'; g.lineWidth = C * 0.2;
    g.beginPath(); g.moveTo(ex - 2, ey); g.lineTo(ex + 30, ey); g.stroke();
    UI.text(g, '大海', ex + 52, ey - C * 0.42, 20, { color: '#2f5f88', stroke: 'rgba(255,250,235,0.9)', strokeW: 5 });

    // 石块与山石
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      const x = X0 + c * C + C / 2, y = Y0 + r * C + C / 2;
      const hov = !cell.rock && hc[0] === r && hc[1] === c && !ls.done;
      g.save(); g.translate(x, y - (hov ? 3 : 0));
      if (cell.rock) { rocks(g, cell, C); g.restore(); continue; }
      cell.ang += (cell.turns - cell.ang) * Math.min(1, dt * 14);
      const wet = ls.wet && ls.wet.has(r + ',' + c);
      cell.wet += ((wet ? 1 : 0) - cell.wet) * Math.min(1, dt * 7);
      g.drawImage(tiles(C)[cell.v], -C / 2, -C / 2);
      // 石块缝：让一块一块的石头看得出来
      g.strokeStyle = 'rgba(80,55,35,0.20)'; g.lineWidth = 1.3;
      g.beginPath(); g.roundRect(-C / 2 + 2, -C / 2 + 2, C - 4, C - 4, C * 0.26); g.stroke();
      g.rotate((cell.ang * Math.PI) / 2);
      channel(g, cell.type, cell.wet, t, C);
      g.restore();
    }

    // 村庄：小茅屋，水到了就发亮
    for (const v of villages) {
      const x = X0 + v.c * C + C / 2, y = Y0 + v.r * C + C / 2;
      if (ls.wet && ls.wet.has(v.r + ',' + v.c)) GK.glow(g, x, y, C * 0.62, '120,190,120', 0.4);
      const ok = Assets.draw(g, 'river', 1, x + C * 0.24, y - C * 0.16, C * 0.52, { ay: 0.9, alpha: 0.96 });
      if (!ok) UI.text(g, '村', x + C * 0.24, y - C * 0.2, C * 0.3, { color: '#7a4a2a' });
    }

    // 提示：金圈
    if (ls.hintCell && ls.hintT > 0) {
      const { r, c } = ls.hintCell;
      g.save();
      g.globalAlpha = 0.55 + 0.35 * Math.sin(t * 6);
      g.strokeStyle = '#e0a22e'; g.lineWidth = 5; g.setLineDash([C * 0.16, C * 0.12]);
      g.beginPath(); g.arc(X0 + c * C + C / 2, Y0 + r * C + C / 2, C * 0.56, 0, Math.PI * 2); g.stroke();
      g.restore();
    }

    GK.dots(g, ls, dt);
    GK.finish(g);

    // 左上角的小账本：步数 / 目标 / 提示次数
    UI.drawCard(g, 24, 22, 420, 54, '#fbf3df');
    UI.text(g, `步数 ${ls.moves} / ${ls.goal}`, 24 + 78, 49, 20, { color: ls.moves > ls.goal ? UI.RED : UI.INK });
    UI.text(g, `用时 ${Math.floor(ls.time)} / ${ls.tgoal} 秒`, 24 + 238, 49, 20, { color: ls.time > ls.tgoal ? UI.RED : UI.INK });
    UI.text(g, `提示 ${ls.hints}`, 24 + 370, 49, 19, { color: '#8a6a4a' });

    if (ls.introOpen) { introCard(g, ls, inp, t); return null; }

    // 点石块：转一下
    if (!ls.done && inp.pressed) {
      const r = Math.floor((inp.y - Y0) / C), c = Math.floor((inp.x - X0) / C);
      if (r >= 0 && r < rows && c >= 0 && c < cols && !grid[r][c].rock) {
        const cell = grid[r][c];
        cell.rot = (cell.rot + 1) % 4; cell.turns++; ls.moves++;
        ls.hintCell = null;
        Sound.sfx.turn();
        flow(ls);
      }
    }

    if (ls.done) {
      ls.doneT = (ls.doneT || 0) + dt;
      if (!ls.wasDone) {
        ls.wasDone = true;
        Sound.sfx.splash();
        GK.addDots(ls, ex + 24, ey, ['#4b8ec0', '#9ad0f0', '#ffffff'], 26, 1.3);
      }
      if (dt > 0 && ls.doneT > 1.15) {
        const okMoves = ls.moves <= ls.goal, okTime = ls.time <= ls.tgoal;
        ls.stars = ls.hints === 0 && okMoves && okTime ? 3 :
          ls.moves <= Math.ceil(ls.goal * 1.8) + 2 && ls.time <= ls.tgoal * 2 ? 2 : 1;
        return 'win';
      }
    }
    return null;
  }

  // 新规则说明卡：这一关第一次出现的东西（山石、村庄、多个山泉、三岔十字），配小图讲一句
  function introIcon(g, kind, x, y, t) {
    const S = 64;
    g.save(); g.translate(x, y);
    if (kind === 'rock') rocks(g, { v: 0 }, S);
    else if (kind === 'hut') { g.drawImage(tiles(S)[1], -S / 2, -S / 2); if (!Assets.draw(g, 'river', 1, 0, S * 0.22, S * 0.8)) UI.text(g, '村', 0, 0, 30, { color: '#7a4a2a' }); }
    else if (kind === 'spring') {
      GK.glow(g, 0, 0, 40, '120,180,230', 0.45);
      g.fillStyle = '#4b8ec0'; g.beginPath(); g.ellipse(0, 0, 24, 17, 0, 0, Math.PI * 2); g.fill();
    } else if (kind === 'tx') {
      for (const [dx, type] of [[-36, 'T'], [36, 'X']]) {
        g.save(); g.translate(dx, 0); g.scale(0.85, 0.85);
        g.drawImage(tiles(S)[0], -S / 2, -S / 2); channel(g, type, 1, t, S); g.restore();
      }
    } else { g.drawImage(tiles(S)[2], -S / 2, -S / 2); g.rotate(Math.sin(t * 2) * 0.35); channel(g, 'L', 1, t, S); }
    g.restore();
  }
  function introCard(g, ls, inp, t) {
    const items = ls.intro, ih = 92, h = 150 + items.length * ih, x = W / 2 - 340, y = Math.max(120, (H - h) / 2);
    g.fillStyle = 'rgba(35,25,18,0.35)'; g.fillRect(0, 0, W, H);
    UI.drawCard(g, x, y, 680, h, '#fbf3df');
    UI.text(g, '新规则', W / 2, y + 42, 32, { color: UI.RED });
    items.forEach(([kind, text], k) => {
      const cy = y + 112 + k * ih;
      introIcon(g, kind, x + (kind === 'tx' ? 106 : 90), cy, t);
      const rows = UI.wrap(g, text, 22, 460);
      rows.forEach((r, j) => UI.text(g, r, x + 184, cy + (j - (rows.length - 1) / 2) * 32, 22, { color: UI.INK, align: 'left' }));
    });
    UI.button(g, '知道了', W / 2, y + h - 40, 170, 50, { size: 24, color: '#e8c07a' });
    if (inp.pressed) { ls.introOpen = false; Sound.sfx.click(); }
  }

  // 提示：按泉眼到出海口的主渠顺序，找第一块还不对的石头，直接帮你转正
  function hint(ls) {
    // 说明卡还开着时点了“提示”：只当关掉说明卡，返回 free 不计提示次数、不扣星
    if (ls.introOpen) { ls.introOpen = false; return { text: '', free: true }; }
    if (ls.done) return '水道已经通到大海啦！';
    let pick = null;
    for (const [r, c] of ls.order) {
      const cell = ls.grid[r][c];
      if (!cell.rock && cell.type !== 'X' && dist(cell) > 0) { pick = { r, c, cell }; break; }
    }
    if (!pick) return '再顺着水流看看，也许还有石头挡着。';
    const { cell } = pick;
    let d = ((cell.solRot - cell.rot) % 4 + 4) % 4;
    if (d === 3) d = -1;
    cell.rot = cell.solRot; cell.turns += d;
    ls.hintCell = { r: pick.r, c: pick.c }; ls.hintT = 2.6;
    flow(ls);
    Sound.sfx.pop();
    return '金圈里的石头帮你转正了，顺着水流再找下一处。';
  }
  // 用时目标：每一步给两秒，再加 15 秒看图，凑成 5 的倍数；步数目标越往后越多，用时也跟着递增
  const timeGoal = (goal) => Math.round((15 + goal * 2) / 5) * 5;

  return GL.make({
    id: 'river', title: '疏通河道', bgId: 'river',
    mapTip: `八关一关比一关难，打通一关开下一关　已通 {n} / ${LEVELS.length} 关`,
    levels: LEVELS.map((l) => ({ ...l })),
    start(cfg, i) {
      // 换几个种子，挑一条够长、又不至于一开始就通了的水道，保证一关比一关费工夫
      let best = null, bestLen = 0;
      for (let k = 0; k < 60; k++) {
        const cand = generate(cfg, k);
        const len = simLen(cand);
        if (len === 0) continue;
        if (len > bestLen) { best = cand; bestLen = len; }
        if (len >= cfg.min) { best = cand; bestLen = len; break; }
      }
      const s = best || generate(cfg);
      flow(s);
      s.goal = Math.max(cfg.minGoal, bestLen + cfg.pad);
      s.tgoal = timeGoal(s.goal);
      cfg.star = `不提示 · ${s.goal} 步内 · ${s.tgoal} 秒内`;
      // 这一关有新东西、而且还没通过：开局先弹说明卡
      const cleared = (Book.rec[Book.story().id]?.lv || [])[i] > 0;
      return { ...s, moves: 0, time: 0, hints: 0, doneT: 0, hintCell: null, hintT: 0, stars: 1, intro: cfg.intro, introOpen: !!cfg.intro && !cleared };
    },
    update(ls, dt, inp, g, t) { return drawLevel(g, ls, inp, dt, t); },
    detail: (ls) => `用时 ${Math.floor(ls.time)} 秒 · 步数 ${ls.moves}${ls.hints ? ` · 提示 ${ls.hints} 次` : ''}`,
    hint,
  });
})();

// 大禹治水 · 疏通河道：故事里玩「疏河闯关」的第 1 关，挑战模式是完整八关（都由 GL 外壳管）
Games.river = RiverLevels;
