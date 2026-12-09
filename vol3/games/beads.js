// 水漫金山 · 祖玛：法海的彩色念珠顺着水路滚向金山寺，小青站在漩涡中间吐水珠，三颗同色就消掉
Games.beads = (() => {
  const { W, H, ease } = GK;
  const CX = 620, CY = 398, RX = 540, RY = 268, D = 38, R = D / 2, STEP = 2;
  const COLS = ['#d0463a', '#3d7fc4', '#4f9a52', '#e0ad32', '#8a5bb0'];
  const LIGHT = ['#ffb4a0', '#bfe0ff', '#c8f0b8', '#fff2b0', '#e6c8ff'];
  const ROUNDS = [
    { name: '第一浪', n: 42, cols: 4, v: 30 },
    { name: '第二浪', n: 62, cols: 5, v: 40 },
  ];
  // 水路：一条绕着小青转一圈多的螺旋，从左下的漩涡流出，钻进右上金山寺门口
  const P = (() => {
    const raw = [], a0 = 176, a1 = 720;
    for (let a = a0; a <= a1; a += 0.25) {
      const k = (a - a0) / (a1 - a0), r = 1.07 - 0.47 * k, t = (a * Math.PI) / 180;
      raw.push([CX + RX * r * Math.cos(t), CY + RY * r * Math.sin(t)]);
    }
    const out = [raw[0]]; let need = STEP;
    for (let i = 1; i < raw.length; i++) {
      const [x0, y0] = raw[i - 1], [x1, y1] = raw[i], d = Math.hypot(x1 - x0, y1 - y0);
      let pos = 0;
      while (d - pos >= need) { pos += need; out.push([x0 + ((x1 - x0) * pos) / d, y0 + ((y1 - y0) * pos) / d]); need = STEP; }
      need -= d - pos;
    }
    return out;
  })();
  const L = (P.length - 1) * STEP;
  const at = (s) => { const i = Math.max(0, Math.min(P.length - 2, Math.floor(s / STEP))), u = Math.max(0, Math.min(1, s / STEP - i)); return [P[i][0] + (P[i + 1][0] - P[i][0]) * u, P[i][1] + (P[i + 1][1] - P[i][1]) * u]; };
  const tan = (s) => { const [a, b] = at(s - 3), [c, d] = at(s + 3), l = Math.hypot(c - a, d - b) || 1; return [(c - a) / l, (d - b) / l]; };
  const END = at(L), START = at(60), TEMPLE = [END[0] + 46, END[1] - 30], FAHAI = [END[0] + 112, END[1] + 4], QX = 600, QY = 430;

  let river = null;
  function riverCanvas() {
    if (river) return river;
    Brush.seed(1010);
    river = Brush.canvas(W, H); const c = river.getContext('2d');
    c.lineCap = c.lineJoin = 'round';
    c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = 'rgba(40,90,100,0.22)'; c.lineWidth = D + 22; c.stroke();
    c.strokeStyle = 'rgba(235,248,245,0.55)'; c.lineWidth = D + 12; c.stroke();
    c.strokeStyle = 'rgba(150,205,210,0.35)'; c.lineWidth = D - 6; c.stroke();
    // 两岸墨线（隔一段断一下，像毛笔）
    for (const side of [-1, 1]) {
      const pts = [];
      for (let i = 0; i < P.length; i += 6) { const s = i * STEP, [tx, ty] = tan(s), [x, y] = P[i]; pts.push([x - ty * side * (D / 2 + 11), y + tx * side * (D / 2 + 11)]); }
      for (let k = 0; k < pts.length; k += 40) Brush.ink(c, pts.slice(k, k + 42), { width: 2, jitter: 0.5, color: '#2f5560', alpha: 0.55 });
    }
    // 浪花小弧
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.6;
    for (let i = 30; i < P.length - 30; i += 37) { const [x, y] = P[i], [tx, ty] = tan(i * STEP); c.beginPath(); c.arc(x - ty * 8, y + tx * 8, 6, Math.atan2(ty, tx), Math.atan2(ty, tx) + 2.4); c.stroke(); }
    return river;
  }
  const beadImg = {};
  function bead(ci) {
    if (beadImg[ci]) return beadImg[ci];
    const c = Brush.canvas(D + 8, D + 8), b = c.getContext('2d'), m = D / 2 + 4;
    const gr = b.createRadialGradient(m - R * 0.35, m - R * 0.4, 1, m, m, R);
    gr.addColorStop(0, LIGHT[ci]); gr.addColorStop(0.45, COLS[ci]); gr.addColorStop(1, '#2a1a14');
    b.fillStyle = gr; b.beginPath(); b.arc(m, m, R - 1, 0, 7); b.fill();
    b.strokeStyle = 'rgba(40,25,15,0.75)'; b.lineWidth = 1.6; b.stroke();
    b.fillStyle = 'rgba(255,255,255,0.75)'; b.beginPath(); b.ellipse(m - R * 0.35, m - R * 0.42, R * 0.32, R * 0.18, -0.6, 0, 7); b.fill();
    b.fillStyle = 'rgba(255,255,255,0.25)'; b.beginPath(); b.arc(m + R * 0.3, m + R * 0.35, R * 0.18, 0, 7); b.fill();
    return (beadImg[ci] = c);
  }
  function drawBead(g, ci, x, y, sp, sc = 1, rot = 0) {
    const im = bead(ci);
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.drawImage(im, -im.width / 2, -im.height / 2); g.restore();
    if (sp) UI.text(g, sp === 'slow' ? '慢' : '退', x, y + 1, 18 * sc, { color: '#fffbe8', stroke: 'rgba(40,20,10,0.6)', strokeW: 3 });
  }
  // 起点：一团墨色漩涡
  function whirl(g, t) {
    const [x, y] = START;
    g.save(); g.translate(x, y); g.rotate(t * 1.5);
    for (let k = 0; k < 3; k++) {
      g.strokeStyle = `rgba(40,80,95,${0.5 - k * 0.12})`; g.lineWidth = 3 - k * 0.6; g.beginPath();
      for (let a = 0; a < 9; a += 0.2) { const r = 6 + a * 4.2; g.lineTo(Math.cos(a + k * 2.1) * r, Math.sin(a + k * 2.1) * r * 0.75); }
      g.stroke();
    }
    g.restore();
  }
  const pick = (st) => {
    const live = [...new Set(st.beads.map((b) => b.c))];
    return live.length ? live[(Math.random() * live.length) | 0] : (Math.random() * ROUNDS[st.ri].cols) | 0;
  };
  function newChain(ri) {
    const R0 = ROUNDS[ri], out = [];
    let last = -1, run = 0;
    for (let i = 0; i < R0.n; i++) {
      let c = (Math.random() * R0.cols) | 0;
      if (c === last && run >= 2) c = (c + 1 + ((Math.random() * (R0.cols - 1)) | 0)) % R0.cols;
      run = c === last ? run + 1 : 1; last = c;
      const r = Math.random(), sp = i > 6 && r < 0.05 ? 'slow' : i > 6 && r < 0.085 ? 'back' : null;
      out.unshift({ c, s: -i * D, sp });
    }
    // 数组 0 号在最后面（靠漩涡），最后一个在最前面（靠金山寺）
    return out.map((b, i) => ({ ...b, s: (i - R0.n + 1) * D }));
  }
  function startRound(st, ri) {
    Object.assign(st, { ri, beads: newChain(ri), shots: [], phase: 'play', pt: 0, slowT: 0, backT: 0, combo: 0, cool: 0, entering: true });
    st.cur = pick(st); st.next = pick(st);
  }
  const segStart = (b, i) => i === 0 || b[i].s - b[i - 1].s > D + 0.5;
  function runAt(b, i) {
    let lo = i, hi = i;
    while (lo > 0 && b[lo - 1].c === b[i].c && !segStart(b, lo)) lo--;
    while (hi < b.length - 1 && b[hi + 1].c === b[i].c && !segStart(b, hi + 1)) hi++;
    return [lo, hi];
  }
  function tryPop(st, i, chain) {
    const b = st.beads; if (!b[i]) return false;
    const [lo, hi] = runAt(b, i);
    if (hi - lo + 1 < 3) return false;
    const gone = b.splice(lo, hi - lo + 1);
    st.combo = chain ? st.combo + 1 : 1; st.popped += gone.length;
    const mid = gone[gone.length >> 1], [x, y] = at(mid.s);
    GK.addDots(st, x, y, [COLS[mid.c], LIGHT[mid.c], '#ffffff'], 10 + gone.length * 3, 1.2);
    Sound.sfx.note(Math.min(5, st.combo + 1)); Sound.sfx.splash();
    if (st.combo > 1) GK.float(st, `连消 ×${st.combo}！`, x, y - 36, UI.RED);
    for (const gb of gone) {
      if (gb.sp === 'slow') { st.slowT = 5; GK.float(st, '水流变慢了', x, y - 70, '#3d7fc4'); }
      if (gb.sp === 'back') { st.backT = 1.6; GK.float(st, '念珠后退！', x, y - 70, '#4f9a52'); }
    }
    return true;
  }
  function move(st, dt) {
    const b = st.beads, R0 = ROUNDS[st.ri];
    if (!b.length) return;
    const front = b[b.length - 1].s;
    if (st.entering && front > L * 0.16) st.entering = false;
    let v = st.entering ? R0.v * 7 : R0.v;
    if (st.slowT > 0) v *= 0.4;
    if (st.backT > 0) v = -R0.v * 3;
    // 最后面那一段被推着走
    let e = 1; while (e < b.length && !segStart(b, e)) e++;
    for (let k = 0; k < e; k++) b[k].s += v * dt;
    // 缺口两边同色：前面那一段被吸回来
    for (let i = 1; i < b.length; i++) {
      if (!segStart(b, i) || b[i].c !== b[i - 1].c) continue;
      let j = i + 1; while (j < b.length && !segStart(b, j)) j++;
      for (let k = i; k < j; k++) b[k].s -= 520 * dt;
      if (b[i].s - b[i - 1].s <= D) {
        const fix = b[i - 1].s + D - b[i].s; for (let k = i; k < j; k++) b[k].s += fix;
        Sound.sfx.thunk(); if (tryPop(st, i, true)) return;
      }
    }
    for (let k = 1; k < b.length; k++) if (b[k].s < b[k - 1].s + D) b[k].s = b[k - 1].s + D;
  }
  function insert(st, sh, i) {
    const b = st.beads, [x, y] = at(b[i].s), [tx, ty] = tan(b[i].s);
    const after = (sh.x - x) * tx + (sh.y - y) * ty > 0, idx = after ? i + 1 : i;
    const nb = { c: sh.c, s: after ? b[i].s + D : b[i].s, sp: null, fx: sh.x, fy: sh.y, ft: 0 };
    b.splice(idx, 0, nb);
    for (let k = idx + 1; k < b.length; k++) if (b[k].s < b[k - 1].s + D) b[k].s = b[k - 1].s + D;
    Sound.sfx.pop();
    if (!tryPop(st, idx, false)) st.combo = 0;
  }
  function shoot(st, x, y) {
    const a = Math.atan2(y - (QY - 62), x - QX);
    st.shots.push({ c: st.cur, x: QX + Math.cos(a) * 30, y: QY - 62 + Math.sin(a) * 30, vx: Math.cos(a) * 1100, vy: Math.sin(a) * 1100 });
    st.cur = st.next; st.next = pick(st); st.cool = 0.22; st.shotN++;
    Sound.sfx.whoosh();
  }
  function drawShooter(g, st, t, ax, ay) {
    const a = Math.atan2(ay - (QY - 62), ax - QX), tilt = Math.max(-0.25, Math.min(0.25, Math.cos(a) * 0.25));
    // 脚下一朵浪花莲台
    g.fillStyle = 'rgba(230,248,245,0.7)'; g.beginPath(); g.ellipse(QX, QY + 74, 70, 18, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(47,85,96,0.5)'; g.lineWidth = 2; g.stroke();
    // 瞄准虚线
    g.save(); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 3; g.setLineDash([4, 12]); g.lineDashOffset = -t * 40;
    g.beginPath(); g.moveTo(QX + Math.cos(a) * 34, QY - 62 + Math.sin(a) * 34); g.lineTo(QX + Math.cos(a) * 230, QY - 62 + Math.sin(a) * 230); g.stroke(); g.restore();
    if (!GK.fit(g, 'beads', 0, QX, QY, 170, { rot: tilt })) GK.stub(g, QX, QY, 110, '#5fa37a', '青');
    GK.glow(g, QX, QY - 62, 40, '170,230,255', 0.45);
    drawBead(g, st.cur, QX, QY - 62, null, 1.05);
    // 下一颗：在莲台边
    UI.drawCard(g, QX + 62, QY + 44, 64, 64, '#fbf3df');
    drawBead(g, st.next, QX + 94, QY + 70, null, 0.7);
    UI.text(g, '下一颗', QX + 94, QY + 120, 16, { color: '#2f5560', stroke: 'rgba(251,243,223,0.9)', strokeW: 4 });
  }
  function drawTemple(g, st, t) {
    const danger = st.beads.length ? Math.max(0, (st.beads[st.beads.length - 1].s / L - 0.7) / 0.3) : 0;
    if (danger > 0) GK.glow(g, END[0], END[1], 110, '255,80,50', 0.5 * danger * (0.6 + 0.4 * Math.sin(t * 10)));
    g.fillStyle = 'rgba(40,30,20,0.25)'; g.beginPath(); g.ellipse(TEMPLE[0], TEMPLE[1] + 60, 70, 14, 0, 0, 7); g.fill();
    if (!GK.fit(g, 'beads', 1, TEMPLE[0], TEMPLE[1], 150)) GK.stub(g, TEMPLE[0], TEMPLE[1], 110, '#c9a35a', '寺');
    const bob = Math.sin(t * 2) * 3;
    if (!GK.fit(g, 'beads', 2, FAHAI[0], FAHAI[1] + bob, 118, { flip: true })) GK.stub(g, FAHAI[0], FAHAI[1], 80, '#c0583e', '海');
  }
  function drawBeads(g, st, dt) {
    for (const b of st.beads) {
      if (b.s < 4) continue;
      let [x, y] = at(b.s);
      if (b.ft !== undefined && b.ft < 1) { b.ft = Math.min(1, b.ft + dt / 0.12); const k = ease(b.ft); x = b.fx + (x - b.fx) * k; y = b.fy + (y - b.fy) * k; }
      const [tx, ty] = tan(b.s), near = Math.max(0, 1 - (L - b.s) / 60);
      drawBead(g, b.c, x, y, b.sp, 1 - near * 0.5, Math.atan2(ty, tx) + b.s / R);
    }
  }
  function stepShots(st, dt) {
    for (const sh of st.shots) {
      const n = 3;
      for (let k = 0; k < n && !sh.dead; k++) {
        sh.x += (sh.vx * dt) / n; sh.y += (sh.vy * dt) / n;
        if (sh.x < -40 || sh.x > W + 40 || sh.y < -40 || sh.y > H + 40) { sh.dead = true; break; }
        let best = -1, bd = D * 0.92;
        st.beads.forEach((b, i) => { if (b.s < 10) return; const [x, y] = at(b.s), d = Math.hypot(x - sh.x, y - sh.y); if (d < bd) { bd = d; best = i; } });
        if (best >= 0) { sh.dead = true; insert(st, sh, best); }
      }
    }
    st.shots = st.shots.filter((s) => !s.dead);
  }

  const game = {
    create() { const st = { popped: 0, shotN: 0, worst: 0, ax: QX + 200, ay: QY - 150 }; startRound(st, 0); return st; },
    update(st, dt, inp, g, t) {
      GK.bg(g, 'beads');
      g.fillStyle = 'rgba(248,240,220,0.28)'; g.fillRect(0, 0, W, H);
      g.drawImage(riverCanvas(), 0, 0);
      whirl(g, t);
      if (inp.x >= 0) { st.ax = inp.x; st.ay = inp.y; }
      if (st.phase === 'play') {
        st.cool -= dt; st.slowT -= dt; st.backT -= dt;
        if (inp.pressed) {
          if (Math.hypot(inp.x - QX, inp.y - (QY - 10)) < 62) { [st.cur, st.next] = [st.next, st.cur]; Sound.sfx.turn(); }
          else if (st.cool <= 0) shoot(st, inp.x, inp.y);
        } else if (inp.jump && st.cool <= 0) shoot(st, st.ax, st.ay);
        if (inp.keys && (inp.keys.Shift || inp.keys.x)) { if (!st.swapK) { [st.cur, st.next] = [st.next, st.cur]; st.swapK = 1; } } else st.swapK = 0;
        move(st, dt);
        stepShots(st, dt);
        if (!st.beads.some((b) => b.c === st.cur) && st.beads.length) st.cur = pick(st);
        if (!st.beads.some((b) => b.c === st.next) && st.beads.length) st.next = pick(st);
        const b = st.beads;
        if (b.length) st.worst = Math.max(st.worst, b[b.length - 1].s / L);
        if (!b.length) { st.phase = 'clear'; st.pt = 0; Sound.sfx.gong(); GK.addDots(st, QX, QY - 60, COLS, 40, 1.6); }
        else if (b[b.length - 1].s >= L) { st.phase = 'lost'; st.pt = 0; Sound.sfx.bang(); }
      } else st.pt += dt;
      if (st.phase === 'lost') for (const b of st.beads) b.s += 300 * dt;
      drawTemple(g, st, t);
      drawBeads(g, st, dt);
      for (const sh of st.shots) drawBead(g, sh.c, sh.x, sh.y, null, 0.95);
      drawShooter(g, st, t, st.ax, st.ay);
      GK.dots(g, st, dt, 160);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      const left = st.beads.length, front = left ? st.beads[left - 1].s / L : 0;
      GK.hud(g, `水漫金山 · ${ROUNDS[st.ri].name}`);
      UI.drawCard(g, 40, 30, 250, 74, '#fbf3df');
      UI.text(g, `剩余念珠 ${left}`, 64, 52, 22, { color: UI.INK, align: 'left' });
      GK.bar(g, 64, 74, 200, 14, 1 - front, front > 0.75 ? '#d8473a' : '#4f9ab0');
      if (st.slowT > 0) UI.text(g, '慢', 276, 52, 22, { color: '#3d7fc4' });
      if (st.phase === 'clear') {
        const k = ease(st.pt / 0.4);
        g.globalAlpha = k; UI.drawCard(g, W / 2 - 230, 250, 460, 130, '#fbf3df');
        UI.text(g, st.ri === 0 ? '第一浪 念珠全冲散！' : '金山寺前 水漫成功！', W / 2, 296, 36, { color: '#2f6a7a' });
        UI.text(g, st.ri === 0 ? '法海又撒出一串更长的…' : '小青好厉害！', W / 2, 346, 22, { color: '#6a4a30' });
        g.globalAlpha = 1;
        if (st.pt > 2) {
          st.stars = st.worst < 0.6 ? 3 : st.worst < 0.85 ? 2 : 1; return 'win';
        }
      }
      if (st.phase === 'lost') {
        g.globalAlpha = ease(st.pt / 0.4); UI.drawCard(g, W / 2 - 220, 260, 440, 100, '#fbf3df');
        UI.text(g, '念珠滚进金山寺了！', W / 2, 310, 34, { color: UI.RED }); g.globalAlpha = 1;
        if (st.pt > 1.4) return 'lose';
      }
    },
    _P: () => ({ L, D, QX, QY: QY - 62, at, END }),
  };
  const navigation = GL.make({
    id: 'beads', title: '水漫金山', stage: true, direct: true, pass: 2, levels: ROUNDS,
    start(_, i) { const st = game.create(); startRound(st, i); return st; },
    update: game.update,
    stats: (st, old) => ({ worst: Math.min(old?.worst ?? 1, st.worst) }),
    summary: (stats) => { const worst = Math.max(...stats.slice(0, 2).map((s) => s?.worst ?? 1)); return worst < 0.6 ? 3 : worst < 0.85 ? 2 : 1; },
  });
  return { ...navigation, _P: game._P };
})();
