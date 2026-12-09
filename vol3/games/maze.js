// 南郭先生溜了 · 吃豆人：宫里红漆回廊金砖地，捡够 GOAL 颗金豆子宫门就开；捡到竽吹一声，太监们晕 6 秒，碰一下就把他们送回值房
// 操作：按住方向键 / WASD / 屏幕右下的方向盘就连续地走，松开当场停，快到路口按方向能提前拐
Games.maze = (() => {
  const { W, H, ease } = GK;
  const MAP = [
    '#########E#########',
    '#o...............o#',
    '#.##.##.#.#.##.##.#',
    '#.................#',
    '#.##.#.##-##.#.##.#',
    '.....#.#HHH#.#.....',
    '#.##.#.#####.#.##.#',
    '#........P........#',
    '#.##.##.###.##.##.#',
    '#o...............o#',
    '###################',
  ];
  const COLS = 19, ROWS = 11, C = 48, OX = 184, OY = 112;
  // 方向盘（倒 T）：[x, y, 键位]
  const PAD = { U: [1180, 524, 'W'], L: [1128, 578, 'A'], D: [1180, 578, 'S'], R: [1232, 578, 'D'] }, PK = 23;
  const ARROW = { U: '↑', D: '↓', L: '←', R: '→' };
  const DIRS = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }, REV = { L: 'R', R: 'L', U: 'D', D: 'U' };
  const KEYS = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', a: 'L', d: 'R', w: 'U', s: 'D' };
  const START = [9, 7], DOOR = [9, 4], GATE = [9, 0], GOAL = 80;
  const ROLE = [
    { name: '追', col: '#c0392b', corner: [17, 1] }, { name: '堵', col: '#d46a9a', corner: [1, 1] },
    { name: '绕', col: '#3a8fa8', corner: [17, 9] }, { name: '乱', col: '#e0922f', corner: [1, 9] },
  ];
  const HOME = [[9, 5], [8, 5], [10, 5], [9, 5]], RELEASE = [1, 5, 10, 15];
  const SPD = { p: 4.4, g: 2.6, dizzy: 1.6, eyes: 9 };
  const ch = (c, r) => (r < 0 || r >= ROWS ? '#' : MAP[r][((c % COLS) + COLS) % COLS]);
  const wrap = (c) => ((c % COLS) + COLS) % COLS;
  const cx = (c) => OX + c * C + C / 2, cy = (r) => OY + r * C + C / 2;
  function openFor(st, e, c, r) {
    const k = ch(c, r);
    if (k === '#' || k === 'H') return false;
    if (k === 'E') return e === st.p && st.gateOpen;
    if (k === '-') return e !== st.p && e.state === 'eyes';
    return true;
  }
  // 回值房的路：从门口出发的 BFS 距离图
  const HOMEDIST = (() => {
    const d = MAP.map((row) => [...row].map(() => 1e9)), q = [DOOR]; d[DOOR[1]][DOOR[0]] = 0;
    while (q.length) {
      const [c, r] = q.shift();
      for (const k in DIRS) {
        const nc = wrap(c + DIRS[k][0]), nr = r + DIRS[k][1], t = ch(nc, nr);
        if (t === '#' || t === 'H' || t === 'E' || d[nr][nc] <= d[r][c] + 1) continue;
        d[nr][nc] = d[r][c] + 1; q.push([nc, nr]);
      }
    }
    return d;
  })();

  let board = null;
  function boardCanvas() {
    if (board) return board;
    Brush.seed(1919);
    board = Brush.canvas(W, H); const b = board.getContext('2d');
    // 金砖地：一层暖金水彩
    Brush.watercolor(b, Brush.rect(OX - 6, OY - 6, COLS * C + 12, ROWS * C + 12, 60), '#f3d48a', { layers: 10, alpha: 0.12, amp: 0.05, edge: false });
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const k = MAP[r][c];
      if (k === '#' || k === 'H' || k === 'E') continue;
      b.fillStyle = (r + c) % 2 ? 'rgba(255,236,170,0.32)' : 'rgba(230,190,100,0.22)';
      Brush.fillPoly(b, Brush.deform(Brush.rect(OX + c * C + 3, OY + r * C + 3, C - 6, C - 6, 14), 2, 0.05));
    }
    // 红漆回廊：先投影，再漆面，再顶面高光和金边
    const isW = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS && (MAP[r][c] === '#' || MAP[r][c] === 'E');
    const rects = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!isW(c, r)) continue;
      const m = 8, x0 = OX + c * C + (isW(c - 1, r) ? 0 : m), x1 = OX + (c + 1) * C - (isW(c + 1, r) ? 0 : m);
      const y0 = OY + r * C + (isW(c, r - 1) ? 0 : m), y1 = OY + (r + 1) * C - (isW(c, r + 1) ? 0 : m);
      rects.push([x0, y0, x1 - x0, y1 - y0]);
    }
    b.fillStyle = 'rgba(60,20,10,0.28)'; for (const [x, y, w, h] of rects) b.fillRect(x + 4, y + 6, w, h);
    b.fillStyle = '#8e2a20'; for (const [x, y, w, h] of rects) b.fillRect(x, y, w, h);
    b.fillStyle = '#b8402e'; for (const [x, y, w, h] of rects) b.fillRect(x, y, w, h - 7);
    b.fillStyle = 'rgba(255,170,120,0.25)'; for (const [x, y, w, h] of rects) b.fillRect(x + 3, y + 3, w - 6, Math.min(6, h - 10));
    // 金边：每段墙露在外面的边描一笔
    b.strokeStyle = '#d9a84a'; b.lineWidth = 2;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!isW(c, r)) continue;
      const m = 8, x0 = OX + c * C, y0 = OY + r * C;
      b.beginPath();
      if (!isW(c, r - 1)) { b.moveTo(x0 + (isW(c - 1, r) ? 0 : m), y0 + m); b.lineTo(x0 + C - (isW(c + 1, r) ? 0 : m), y0 + m); }
      if (!isW(c, r + 1)) { b.moveTo(x0 + (isW(c - 1, r) ? 0 : m), y0 + C - m - 7); b.lineTo(x0 + C - (isW(c + 1, r) ? 0 : m), y0 + C - m - 7); }
      b.stroke();
    }
    // 宫灯花纹：长墙中间点几个金点
    b.fillStyle = '#e8c06a';
    for (const [x, y, w, h] of rects) if (w > C * 1.5 && h < C) for (let k = x + C * 0.75; k < x + w - 10; k += C) { b.beginPath(); b.arc(k, y + h / 2 - 3, 3, 0, 7); b.fill(); }
    // 值房：深色木地板 + 金门槛
    const hx = OX + 8 * C, hy = OY + 5 * C;
    b.fillStyle = 'rgba(90,50,30,0.55)'; b.fillRect(hx + 2, hy + 4, 3 * C - 4, C - 8);
    b.strokeStyle = 'rgba(240,200,120,0.5)'; b.lineWidth = 1.5; for (let k = 1; k < 6; k++) { b.beginPath(); b.moveTo(hx + k * C / 2, hy + 6); b.lineTo(hx + k * C / 2, hy + C - 6); b.stroke(); }
    UI.text(b, '值房', hx + 1.5 * C, hy + C / 2, 20, { color: '#f6e3b0' });
    b.fillStyle = '#d9a84a'; b.fillRect(OX + 9 * C + 4, OY + 4 * C + C / 2 - 4, C - 8, 8);
    Brush.ink(b, Brush.rect(OX - 4, OY - 4, COLS * C + 8, ROWS * C + 8, 60), { closed: true, width: 2.4, jitter: 0.5, gaps: true, color: '#4a2418', alpha: 0.7 });
    return board;
  }
  let beanImg = null;
  function bean() {
    if (beanImg) return beanImg;
    beanImg = Brush.canvas(20, 20); const b = beanImg.getContext('2d');
    const gr = b.createRadialGradient(8, 8, 1, 10, 10, 8); gr.addColorStop(0, '#fff6c0'); gr.addColorStop(0.5, '#e8b440'); gr.addColorStop(1, '#8a5a18');
    b.fillStyle = gr; b.beginPath(); b.arc(10, 10, 7, 0, 7); b.fill();
    b.strokeStyle = 'rgba(80,50,10,0.6)'; b.lineWidth = 1; b.stroke();
    return beanImg;
  }
  function newGuards() { return ROLE.map((R0, i) => ({ i, c: HOME[i][0], r: HOME[i][1], t: 0, dir: 'L', state: 'house', wait: RELEASE[i], fade: 0, pc: 0 })); }
  function resetActors(st) {
    st.p = { c: START[0], r: START[1], t: 0, dir: 'L', q: null, face: 1 }; st.walking = false;
    st.g = newGuards(); st.power = 0; st.phase = 'ready'; st.pt = 0; st.eatN = 0;
  }
  const pos = (e) => [e.c + DIRS[e.dir][0] * e.t, e.r + DIRS[e.dir][1] * e.t];
  const canGo = (st, e, d) => openFor(st, e, wrap(e.c + DIRS[d][0]), e.r + DIRS[d][1]);
  function stepEnt(st, e, v, dt, decide, onTile) {
    let rem = v * dt, guard = 0;
    while (rem > 1e-6 && guard++ < 8) {
      if (e.t === 0) { const nd = decide(e); if (!nd) return; e.dir = nd; }
      const need = 1 - e.t;
      if (rem < need) { e.t += rem; rem = 0; }
      else { rem -= need; e.c = wrap(e.c + DIRS[e.dir][0]); e.r += DIRS[e.dir][1]; e.t = 0; if (onTile && onTile(e)) return; }
    }
  }
  // 南郭先生连续地走：按住就走，松手当场停（不用走满一格）；
  // 快到路口时按拐弯方向，离路口 TURN 格以内就直接拐过去，不用正好卡在格子中间；
  // 按的方向是墙时，走着的就顺着原方向走到能拐的路口，停着的就不动
  const TURN = 0.42;
  function stepPlayer(st, dt) {
    const p = st.p, h = st.hold;
    if (!h) { st.walking = false; return; }
    const perp = DIRS[h][0] * DIRS[p.dir][0] + DIRS[h][1] * DIRS[p.dir][1] === 0;
    const from = (c, r, d) => openFor(st, p, wrap(c + DIRS[d][0]), r + DIRS[d][1]);
    const arrive = () => { p.c = wrap(p.c + DIRS[p.dir][0]); p.r += DIRS[p.dir][1]; p.t = 0; eatAt(st, p.c, p.r); };
    // 拐角宽容：刚过路口退回去拐，快到路口提前拐
    if (p.t > 0 && perp) {
      if (p.t < TURN && from(p.c, p.r, h)) { p.t = 0; p.dir = h; }
      else if (p.t > 1 - TURN && from(wrap(p.c + DIRS[p.dir][0]), p.r + DIRS[p.dir][1], h)) { arrive(); p.dir = h; }
      else if (!st.walking) return;               // 停在走廊中间按侧面的墙：不动
    }
    let rem = SPD.p * dt, guard = 0;
    while (rem > 1e-6 && guard++ < 8) {
      if (p.t === 0) {
        const nd = canGo(st, p, h) ? h : st.walking && canGo(st, p, p.dir) ? p.dir : null;
        if (!nd) { st.walking = false; return; }
        p.dir = nd;
      }
      const need = 1 - p.t;
      if (rem < need) { p.t += rem; rem = 0; } else { rem -= need; arrive(); }
    }
    st.walking = true;
  }
  function target(st, gd) {
    const p = st.p, R0 = ROLE[gd.i];
    if (st.clock % 20 < 8) return R0.corner;
    if (gd.i === 0) return [p.c, p.r];
    if (gd.i === 1) return [p.c + DIRS[p.dir][0] * 4, p.r + DIRS[p.dir][1] * 4];
    if (gd.i === 2) { const k = Math.floor(st.clock / 5) % 4; return ROLE[k].corner; }
    return null;
  }
  function gDecide(st) {
    return (e) => {
      if (e.state === 'eyes') {
        let best = null, bd = 1e9;
        for (const k in DIRS) { const nc = wrap(e.c + DIRS[k][0]), nr = e.r + DIRS[k][1]; if (!openFor(st, e, nc, nr)) continue; const d = HOMEDIST[nr][nc]; if (d < bd) { bd = d; best = k; } }
        return best;
      }
      let opts = Object.keys(DIRS).filter((k) => k !== REV[e.dir] && canGo(st, e, k));
      if (!opts.length) opts = [REV[e.dir]];
      const tg = e.state === 'dizzy' ? null : target(st, e);
      if (!tg) return opts[(Math.random() * opts.length) | 0];
      let best = opts[0], bd = 1e9;
      for (const k of opts) { const d = Math.hypot(e.c + DIRS[k][0] - tg[0], e.r + DIRS[k][1] - tg[1]); if (d < bd) { bd = d; best = k; } }
      return best;
    };
  }
  const got = (st) => st.total - st.beans.size - st.yus.size;
  function eatAt(st, c, r) {
    const k = c + ',' + r;
    if (st.beans.has(k)) {
      st.beans.delete(k); st.eaten++;
      if (st.eaten % 3 === 0) Sound.sfx.click();
      if (got(st) >= GOAL) openGate(st);
    }
    if (st.yus.has(k)) {
      st.yus.delete(k); st.power = 6; st.eatN = 0;
      [0, 2, 4, 5].forEach((n, i) => setTimeout(() => Sound.sfx.note(n), i * 110));
      GK.float(st, '吹竽！太监吓晕了，快去碰他们！', cx(c), cy(r) - 40, '#3f7a3a');
      GK.addDots(st, cx(c), cy(r), ['#f1d79a', '#8fc79a', '#ffffff'], 18);
      for (const gd of st.g) if (gd.state === 'chase') { gd.state = 'dizzy'; gd.dir = REV[gd.dir]; if (gd.t > 0) { gd.c = wrap(gd.c + DIRS[REV[gd.dir]][0]); gd.r += DIRS[REV[gd.dir]][1]; gd.t = 1 - gd.t; } }
      if (got(st) >= GOAL) openGate(st);
    }
  }
  function openGate(st) {
    if (st.gateOpen) return;
    st.gateOpen = true; Sound.sfx.gong();
    GK.float(st, '宫门开了！快溜！', cx(GATE[0]), cy(GATE[1]) + 70, UI.RED);
  }
  const padBox = (k) => ({ x: PAD[k][0] - PK, y: PAD[k][1] - PK, w: PK * 2, h: PK * 2 });
  // 这一帧按着哪个方向：键盘（最后按下的优先）> 方向盘 > 在宫里按住拖动（像摇杆）
  function input(st, inp) {
    let h = null;
    const K = inp.keys || {};
    for (const k in KEYS) if (K[k] && !st.kp[k]) st.last = KEYS[k];
    st.kp = { ...K };
    if (st.last && Object.keys(KEYS).some((k) => K[k] && KEYS[k] === st.last)) h = st.last;
    else for (const k in KEYS) if (K[k]) h = KEYS[k];
    if (!h && inp.down) for (const k in PAD) if (UI.hit(padBox(k), inp.x, inp.y)) h = k;
    if (inp.pressed && !h) st.sw = { x: inp.x, y: inp.y };
    if (!inp.down) st.sw = null;
    if (!h && st.sw) { const dx = inp.x - st.sw.x, dy = inp.y - st.sw.y; if (Math.hypot(dx, dy) > 24) h = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U'; }
    // 往回走不用等走到格子中间
    const p = st.p;
    if (h && p.t > 0 && h === REV[p.dir]) { p.c = wrap(p.c + DIRS[p.dir][0]); p.r += DIRS[p.dir][1]; p.t = 1 - p.t; p.dir = h; }
    st.hold = h;
  }
  function drawPad(g, st) {
    for (const k in PAD) {
      const [x, y, key] = PAD[k], on = st.hold === k;
      UI.drawCard(g, x - PK, y - PK + (on ? 3 : 0), PK * 2, PK * 2, on ? '#e8c07a' : '#f1e3c0');
      UI.text(g, ARROW[k], x, y - 4 + (on ? 3 : 0), 26, { color: on ? UI.RED : UI.INK, bold: true });
      UI.text(g, key, x + PK - 9, y + PK - 9 + (on ? 3 : 0), 12, { color: 'rgba(90,64,48,0.55)' });
    }
    UI.text(g, '按住才走', 1180, 622, 16, { color: '#8a6a4a' });
  }
  // 左边的规则卡：竽有什么用
  function drawLegend(g, st, t) {
    UI.drawCard(g, 28, 112, 140, 300, '#fbf3df');
    UI.text(g, '竽有什么用', 98, 138, 18, { color: '#8a6a4a' });
    GK.glow(g, 98, 192, 34, '255,220,120', 0.35 + 0.15 * Math.sin(t * 4));
    GK.fit(g, 'maze', 2, 98, 192, 54) || GK.stub(g, 98, 192, 36, '#c9a35a', '竽');
    const lines = [['1 捡到竽', UI.INK], ['2 太监吓晕 6 秒', UI.INK], ['3 碰晕的太监', UI.RED], ['  送回值房！', UI.RED]];
    lines.forEach(([s, col], i) => UI.text(g, s, 40, 252 + i * 30, 17, { color: col, align: 'left' }));
    UI.text(g, '宫里有 4 支竽', 98, 384, 15, { color: '#8a6a4a' });
  }
  function update(st, dt) {
    st.clock += dt; st.power = Math.max(0, st.power - dt);
    const p = st.p;
    stepPlayer(st, dt);
    if (p.dir === 'L') p.face = -1; if (p.dir === 'R') p.face = 1;
    if (st.phase === 'play' && st.gateOpen) { const [gx, gy] = pos(p); if (Math.hypot(gx - GATE[0], gy - GATE[1]) < 0.4) { st.phase = 'out'; st.pt = 0; Sound.sfx.win(); return; } }
    for (const gd of st.g) {
      if (gd.state === 'house') { gd.wait -= dt; if (gd.wait <= 0) Object.assign(gd, { c: DOOR[0], r: DOOR[1] - 1, t: 0, dir: gd.i % 2 ? 'R' : 'L', state: st.power > 0 ? 'dizzy' : 'chase', fade: 0 }); continue; }
      gd.fade = Math.min(1, gd.fade + dt * 3);
      if (gd.state === 'dizzy' && st.power <= 0) gd.state = 'chase';
      const v = gd.state === 'eyes' ? SPD.eyes : gd.state === 'dizzy' ? SPD.dizzy : SPD.g + Math.min(0.5, st.eaten * 0.005);
      stepEnt(st, gd, v, dt, gDecide(st), (e) => { if (e.state === 'eyes' && e.c === DOOR[0] && e.r === DOOR[1]) { Object.assign(e, { c: HOME[e.i][0], r: HOME[e.i][1], t: 0, state: 'house', wait: 2 }); return true; } });
      if (gd.state === 'house' || gd.state === 'eyes') continue;
      const [ax, ay] = pos(p), [bx, by] = pos(gd);
      let dx = Math.abs(ax - bx); if (dx > COLS / 2) dx = COLS - dx;
      if (Math.hypot(dx, ay - by) < 0.55) {
        if (gd.state === 'dizzy') {
          gd.state = 'eyes'; st.eatN++; st.sent++; st.maxEat = Math.max(st.maxEat || 0, st.eatN);
          Sound.sfx.zap(); GK.float(st, st.eatN > 1 ? `又送回一个！×${st.eatN}` : '送回值房！', cx(bx), cy(by) - 40, '#3f7a3a');
          GK.addDots(st, cx(bx), cy(by), ['#3a4a8a', '#f1d79a', '#ffffff'], 14);
        } else {
          st.lives--; st.phase = st.lives > 0 ? 'caught' : 'lost'; st.pt = 0; st.shake = 0.5;
          Sound.sfx.bang(); GK.float(st, '被太监逮住了！', cx(ax), cy(ay) - 50, UI.RED);
          return;
        }
      }
    }
  }
  function drawGate(g, st, t) {
    const x = OX + GATE[0] * C, y = OY + GATE[1] * C;
    if (st.gateOpen) {
      GK.glow(g, x + C / 2, y + C / 2, 70, '255,220,130', 0.55 + 0.2 * Math.sin(t * 5));
      g.fillStyle = '#fff1c4'; g.fillRect(x + 6, y + 2, C - 12, C - 4);
      g.fillStyle = '#b8402e'; g.fillRect(x - 4, y + 2, 10, C - 4); g.fillRect(x + C - 6, y + 2, 10, C - 4);
      UI.text(g, '出', x + C / 2, y + C / 2 + 2, 26, { color: UI.RED });
    } else {
      g.fillStyle = '#7a2218'; g.fillRect(x + 2, y + 2, C - 4, C - 4);
      g.fillStyle = '#a8352a'; g.fillRect(x + 4, y + 4, C / 2 - 5, C - 8); g.fillRect(x + C / 2 + 1, y + 4, C / 2 - 5, C - 8);
      g.fillStyle = '#e0b050'; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { g.beginPath(); g.arc(x + 12 + j * 28, y + 14 + i * 12, 2.6, 0, 7); g.fill(); }
      g.fillStyle = '#e0b050'; g.fillRect(x + C / 2 - 6, y + C / 2 - 3, 12, 6);
    }
  }
  function drawGuard(g, st, gd, t) {
    const [px, py] = gd.state === 'house' ? [HOME[gd.i][0] + (gd.i === 3 ? 0.0 : 0), HOME[gd.i][1]] : pos(gd);
    const x = cx(px) + (gd.state === 'house' ? (gd.i - 1.5) * 14 : 0), y = cy(py);
    const R0 = ROLE[gd.i], bob = Math.sin(t * 8 + gd.i) * 2;
    if (gd.state === 'eyes') {
      g.globalAlpha = 0.35; GK.fit(g, 'maze', 1, x, y - 8, 46); g.globalAlpha = 1;
      UI.text(g, '回', x, y - 34, 16, { color: '#3a4a8a' });
      return;
    }
    const dz = gd.state === 'dizzy', blink = dz && st.power < 1.5 && Math.sin(t * 20) > 0;
    g.fillStyle = 'rgba(40,20,10,0.25)'; g.beginPath(); g.ellipse(x, y + 22, 18, 5, 0, 0, 7); g.fill();
    g.strokeStyle = R0.col; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y + 22, 20, 7, 0, 0, 7); g.stroke();
    g.save();
    if (dz) { g.translate(x, y); g.rotate(Math.sin(t * 6) * 0.25); g.translate(-x, -y); g.globalAlpha = blink ? 0.5 : 0.85; }
    if (!GK.fit(g, 'maze', 1, x, y - 8 + bob, 64, { flip: gd.dir === 'L' })) GK.stub(g, x, y, 40, '#3a4a8a', '监');
    g.restore(); g.globalAlpha = 1;
    if (dz) for (let k = 0; k < 3; k++) { const a = t * 4 + k * 2.1; UI.text(g, '★', x + Math.cos(a) * 18, y - 40 + Math.sin(a) * 6, 14, { color: '#f0c040' }); }
    if (dz) UI.text(g, '碰我！', x, y - 52, 15, { color: '#3f7a3a', stroke: '#fffaf0', strokeW: 5 });
    else UI.text(g, R0.name, x + 20, y - 34, 15, { color: '#fffaf0', stroke: R0.col, strokeW: 5 });
  }
  function drawPlayer(g, st, t) {
    const p = st.p, [px, py] = pos(p), x = cx(px), y = cy(py);
    const moving = st.phase === 'play', step = moving ? Math.abs(Math.sin(t * 12)) * 4 : 0;
    if (st.power > 0) GK.glow(g, x, y, 46, '160,230,150', 0.45);
    g.fillStyle = 'rgba(40,20,10,0.25)'; g.beginPath(); g.ellipse(x, y + 22, 18, 5, 0, 0, 7); g.fill();
    const caught = st.phase === 'caught' || st.phase === 'lost';
    if (!GK.fit(g, 'maze', 0, x, y - 8 - step, 64, { flip: p.face < 0, rot: caught ? Math.sin(t * 30) * 0.2 : 0 })) GK.stub(g, x, y, 40, '#5fa37a', '郭');
    if (st.power > 0) GK.fit(g, 'maze', 2, x + p.face * 22, y - 18, 34, { rot: p.face * 0.5 });
  }
  function newBeans() {
    const beans = new Set(), yus = new Set();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const k = MAP[r][c]; if (k === '.') beans.add(c + ',' + r); if (k === 'o') yus.add(c + ',' + r); }
    return { beans, yus };
  }

  return {
    create() {
      const st = { lives: 3, eaten: 0, sent: 0, clock: 0, gateOpen: false, shake: 0, hold: null, last: null, kp: {}, ...newBeans() };
      st.total = st.beans.size + st.yus.size; resetActors(st); return st;
    },
    update(st, dt, inp, g, t) {
      GK.bg(g, 'maze');
      g.fillStyle = 'rgba(248,240,220,0.3)'; g.fillRect(0, 0, W, H);
      if (st.phase === 'play' || st.phase === 'ready') input(st, inp);
      if (st.phase === 'ready') { st.pt += dt; if (st.hold && st.pt > 0.3) st.phase = 'play'; }
      else if (st.phase === 'play') update(st, Math.min(dt, 0.05));
      else st.pt += dt;
      st.shake = Math.max(0, st.shake - dt);
      const sx = st.shake > 0 ? Math.sin(t * 50) * st.shake * 10 : 0;
      g.save(); g.translate(sx, 0);
      g.drawImage(boardCanvas(), 0, 0);
      drawGate(g, st, t);
      const bi = bean();
      for (const k of st.beans) { const [c, r] = k.split(','); g.drawImage(bi, cx(+c) - 10, cy(+r) - 10); }
      for (const k of st.yus) { const [c, r] = k.split(',').map(Number); GK.glow(g, cx(c), cy(r), 30, '255,220,120', 0.4 + 0.2 * Math.sin(t * 5)); if (!GK.fit(g, 'maze', 2, cx(c), cy(r) - 2 + Math.sin(t * 4) * 2, 44)) GK.stub(g, cx(c), cy(r), 30, '#c9a35a', '竽'); }
      const ents = [...st.g.map((gd) => ({ y: gd.state === 'house' ? HOME[gd.i][1] : pos(gd)[1], f: () => drawGuard(g, st, gd, t) })), { y: pos(st.p)[1], f: () => drawPlayer(g, st, t) }];
      ents.sort((a, b) => a.y - b.y).forEach((e) => e.f());
      GK.dots(g, st, dt, 80);
      GK.drawFloats(g, st, dt);
      g.restore();
      GK.finish(g);
      drawLegend(g, st, t); drawPad(g, st);
      GK.hud(g, st.gateOpen ? '宫门开了 · 快跑到“出”' : `金豆 ${Math.min(GOAL, got(st))} / ${GOAL}`);
      UI.drawCard(g, 40, 28, 150, 50, '#fbf3df'); GK.hearts(g, st.lives, 3, 72, 53);
      if (st.power > 0) { UI.drawCard(g, 214, 30, 250, 46, '#e9f3dc'); UI.text(g, `竽声 ${Math.ceil(st.power)} 秒 · 碰太监！`, 339, 53, 22, { color: '#3f7a3a' }); }
      const msg = (a, b, col) => { UI.drawCard(g, W / 2 - 210, 300, 420, 110, '#fbf3df'); UI.text(g, a, W / 2, 340, 34, { color: col || UI.INK }); if (b) UI.text(g, b, W / 2, 382, 20, { color: '#6a4a30' }); };
      if (st.phase === 'ready') msg('悄悄溜……', '按住方向键 / WASD / 右下方向盘开始');
      if (st.phase === 'caught') { msg('被逮住了！', `还剩 ${st.lives} 条命，再溜一次`, UI.RED); if (st.pt > 1.6) { resetActors(st); } }
      if (st.phase === 'lost') { msg('被抓去吹竽了……', '', UI.RED); if (st.pt > 1.6) return 'lose'; }
      if (st.phase === 'out') { msg('溜出宫啦！', '南郭先生再也不用装样子了', '#3f7a3a'); if (st.pt > 1.4) { st.stars = st.lives >= 3 ? 3 : st.lives === 2 ? 2 : 1; return 'win'; } }
    },
    _dbg: { MAP, COLS, ROWS, START, GATE, DIRS, cx, cy, pos, openFor },
  };
})();
