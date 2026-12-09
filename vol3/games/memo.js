// 高山流水 · 知音翻翻乐：翻牌配对。每对牌 = 同一幅山水 + 同一个音（宫商角徵羽），三轮 4×3 → 4×4 → 5×4
Games.memo = (() => {
  const { W, H, ease } = GK;
  const ROUNDS = [[4, 3], [4, 4], [5, 4]];
  const NOTE = ['宫', '商', '角', '徵', '羽'];
  const NAME = ['高山', '流水', '青松', '明月', '修竹', '飞瀑', '寒梅', '小舟', '云峰', '石桥'];
  const CS = 112, GAP = 16, MID = 396;
  const MIN_FLIPS = ROUNDS.reduce((a, [c, r]) => a + c * r, 0);

  // 牌背：深红漆面 + 金色琴弦 + 一枚小印；牌面：米黄纸 + 墨边。只画一次
  let back = null, face = null;
  function backCanvas() {
    if (back) return back;
    Brush.seed(1501);
    back = Brush.canvas(CS + 16, CS + 16);
    const g = back.getContext('2d');
    g.fillStyle = 'rgba(50,25,10,0.3)'; g.beginPath(); g.roundRect(10, 12, CS, CS, 12); g.fill();
    g.fillStyle = '#7a2a1c'; g.beginPath(); g.roundRect(8, 8, CS, CS, 12); g.fill();
    Brush.watercolor(g, Brush.rect(12, 12, CS - 8, CS - 8, 30), '#a8432a', { layers: 10, alpha: 0.14, amp: 0.12, edge: false });
    g.strokeStyle = 'rgba(233,196,106,0.85)'; g.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) { const y = 26 + i * 12; g.beginPath(); g.moveTo(18, y); g.quadraticCurveTo(8 + CS / 2, y + 3, CS - 2, y); g.stroke(); }
    g.fillStyle = '#e9c46a'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(24 + i * 13, CS - 8, 2.4, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#e9c46a'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(13, 13, CS - 10, CS - 10, 9); g.stroke();
    UI.seal(g, '知音', 8 + CS / 2, 8 + CS / 2, 34, { rot: 0.08, color: '#d9a23a' });
    return back;
  }
  function faceCanvas() {
    if (face) return face;
    Brush.seed(1502);
    face = Brush.canvas(CS + 16, CS + 16);
    const g = face.getContext('2d');
    g.fillStyle = 'rgba(50,25,10,0.25)'; g.beginPath(); g.roundRect(10, 12, CS, CS, 12); g.fill();
    g.fillStyle = '#fbf3df'; g.beginPath(); g.roundRect(8, 8, CS, CS, 12); g.fill();
    Brush.watercolor(g, Brush.rect(12, 12, CS - 8, CS - 8, 30), '#f1e2bf', { layers: 8, alpha: 0.14, amp: 0.1, edge: false });
    Brush.ink(g, Brush.rect(10, 10, CS - 4, CS - 4, 30), { closed: true, width: 1.6, jitter: 0.3, color: '#5a4030', alpha: 0.8 });
    return face;
  }

  function deal(st, round) {
    const [cols, rows] = ROUNDS[round], n = (cols * rows) / 2;
    const kinds = [...Array(10).keys()].sort(() => Math.random() - 0.5).slice(0, n);
    const deck = kinds.concat(kinds).sort(() => Math.random() - 0.5);
    const bw = cols * CS + (cols - 1) * GAP, bh = rows * CS + (rows - 1) * GAP;
    const ox = (W - bw) / 2 + CS / 2, oy = MID - bh / 2 + CS / 2;
    st.mat = { x: (W - bw) / 2 - 28, y: MID - bh / 2 - 24, w: bw + 56, h: bh + 48 };
    st.cards = deck.map((p, i) => ({
      p, x: ox + (i % cols) * (CS + GAP), y: oy + Math.floor(i / cols) * (CS + GAP),
      f: 0, to: 0, gone: false, glow: 0, shake: 0, delay: i * 0.04,
    }));
    st.round = round; st.open = []; st.wait = 0; st.banner = null;
  }
  // 牌桌：一块淡绢，墨线描边，按每轮大小缓存
  const mats = {};
  function matCanvas(m) {
    const k = m.w + 'x' + m.h;
    if (mats[k]) return mats[k];
    Brush.seed(1503 + m.w);
    const c = Brush.canvas(m.w + 20, m.h + 20), g = c.getContext('2d');
    const p = Brush.deform(Brush.rect(10, 10, m.w, m.h, 40), 2, 0.01);
    g.fillStyle = 'rgba(251,243,223,0.62)'; Brush.fillPoly(g, p);
    Brush.watercolor(g, Brush.rect(16, 16, m.w - 12, m.h - 12, 40), '#e6d3a8', { layers: 8, alpha: 0.08, amp: 0.08, edge: false });
    Brush.ink(g, p, { closed: true, width: 1.6, jitter: 0.4, gaps: true, color: '#6a4a30', alpha: 0.55 });
    return (mats[k] = c);
  }
  const hitCard = (c, x, y) => Math.abs(x - c.x) < CS / 2 && Math.abs(y - c.y) < CS / 2;

  function drawCard(g, c) {
    if (c.delay > 0) return;
    const sx = Math.abs(Math.cos(c.f * Math.PI)), up = c.glow > 0 ? -Math.sin(c.glow * Math.PI) * 8 : 0;
    const dx = c.shake > 0 ? Math.sin(c.shake * 60) * 4 : 0;
    g.save(); g.translate(c.x + dx, c.y + up);
    if (c.gone && c.glow <= 0) g.globalAlpha = 0.6;
    if (c.glow > 0) GK.glow(g, 0, 0, CS * 0.9, '255,214,120', c.glow * 0.8);
    g.scale(Math.max(0.02, sx), 1);
    if (c.f < 0.5) g.drawImage(backCanvas(), -CS / 2 - 8, -CS / 2 - 8);
    else {
      g.drawImage(faceCanvas(), -CS / 2 - 8, -CS / 2 - 8);
      if (!GK.fit(g, 'memo', c.p, 0, -8, CS - 26)) UI.text(g, NAME[c.p], 0, -8, 26, { color: UI.INK });
      UI.drawCard(g, -18, CS / 2 - 30, 36, 26, '#e8c07a');
      UI.text(g, NOTE[c.p % 5], 0, CS / 2 - 17, 18, { color: UI.RED });
    }
    g.restore();
  }

  const game = {
    create() { const st = { flips: 0, t: 0, done: -1 }; deal(st, 0); return st; },
    update(st, dt, inp, g, t) {
      st.t += dt;
      GK.bg(g, 'memo');
      g.fillStyle = 'rgba(248,240,220,0.32)'; g.fillRect(0, 0, W, H);
      // 牌桌：一块淡淡的绢面
      g.drawImage(matCanvas(st.mat), st.mat.x - 10, st.mat.y - 10);
      for (const c of st.cards) {
        c.delay -= dt; c.glow = Math.max(0, c.glow - dt * 1.2); c.shake = Math.max(0, c.shake - dt);
        c.f += Math.sign(c.to - c.f) * Math.min(Math.abs(c.to - c.f), dt * 4.5);
      }
      // 翻开两张：一样就是知音，留在桌上发光；不一样 1 秒后盖回
      if (st.open.length === 2 && st.wait <= 0 && st.open.every((c) => c.f >= 1)) {
        const [a, b] = st.open;
        if (a.p === b.p) {
          a.gone = b.gone = true; a.glow = b.glow = 1; st.open = [];
          Sound.sfx.note(a.p % 5); Sound.sfx.note((a.p % 5) + 1);
          GK.addDots(st, (a.x + b.x) / 2, (a.y + b.y) / 2, ['#f1d79a', '#ffffff', '#e8a0a8'], 14, 0.8);
          GK.float(st, `${NAME[a.p]} · ${NOTE[a.p % 5]}`, (a.x + b.x) / 2, Math.min(a.y, b.y) - 40, '#3f7a3a');
        } else { st.wait = 1; a.shake = b.shake = 0.25; }
      }
      if (st.wait > 0) { st.wait -= dt; if (st.wait <= 0) { st.open.forEach((c) => { c.to = 0; }); st.open = []; } }
      // 点牌
      if (inp.pressed && !st.banner && st.done < 0 && st.open.length < 2) {
        const c = st.cards.find((k) => !k.gone && k.to === 0 && k.delay <= 0 && hitCard(k, inp.x, inp.y));
        if (c) { c.to = 1; st.open.push(c); st.flips++; Sound.sfx.note(c.p % 5); }
      }
      st.cards.forEach((c) => drawCard(g, c));
      // 一轮配完：过场字幕，然后发下一轮；三轮都完就是知音
      if (!st.banner && st.done < 0 && st.cards.every((c) => c.gone)) {
        // 故事里也会弹这张字幕，所以不写第几轮
        if (st.round + 1 < ROUNDS.length) { st.banner = { t: 0, txt: '一曲终了' }; Sound.sfx.good(); }
        else { st.done = 0; [0, 1, 2, 3, 4].forEach((k) => Sound.sfx.note(k)); Sound.sfx.sparkle(); }
      }
      if (st.banner) {
        st.banner.t += dt;
        g.globalAlpha = Math.max(0, Math.min(1, st.banner.t * 3, (1.6 - st.banner.t) * 3));
        UI.drawCard(g, W / 2 - 200, H / 2 - 50, 400, 100, '#fbf3df');
        UI.text(g, st.banner.txt, W / 2, H / 2, 40, { color: UI.RED });
        g.globalAlpha = 1;
        if (st.banner.t > 1.6) {
          const min = st.cards.length;
          st.stars = st.flips <= min * 1.7 ? 3 : st.flips <= min * 2.4 ? 2 : 1;
          return 'win';
        }
      }
      GK.dots(g, st, dt); GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `第 ${st.round + 1} / 3 轮 · 已配 ${st.cards.filter((c) => c.gone).length / 2} / ${st.cards.length / 2} 对`);
      UI.drawCard(g, 40, 100, 170, 50, '#fbf3df');
      UI.text(g, `翻牌 ${st.flips} 次`, 125, 125, 24, { color: '#8a5a1a' });
      if (st.done >= 0) {
        st.done += dt;
        const k = ease(st.done / 0.5);
        g.fillStyle = `rgba(35,25,18,${0.3 * k})`; g.fillRect(0, 0, W, H);
        g.globalAlpha = k;
        UI.text(g, '知 音 ！', W / 2, H / 2 - 10, 96, { color: UI.RED, stroke: 'rgba(255,248,225,0.95)', strokeW: 10 });
        UI.text(g, '高山流水，一听就懂', W / 2, H / 2 + 70, 30, { color: '#fbf3df', stroke: '#3b2a1f', strokeW: 5 });
        g.globalAlpha = 1;
        if (st.done > 2.2) {
          st.stars = st.flips <= st.cards.length * 1.7 ? 3 : st.flips <= st.cards.length * 2.4 ? 2 : 1;
          return 'win';
        }
      }
    },
  };
  return GL.make({
    id: 'memo', title: '高山流水', stage: true, direct: true, pass: 3,
    levels: ROUNDS.map(([cols, rows]) => ({ name: `${cols} × ${rows} 知音配对` })),
    start(_, i) { const st = game.create(); deal(st, i); return st; },
    update: game.update,
    stats: (st, old) => ({ flips: Math.min(old?.flips ?? Infinity, st.flips) }),
    summary: (stats) => { const flips = stats.slice(0, 3).reduce((a, s) => a + (s?.flips ?? 1000), 0); return flips <= MIN_FLIPS * 1.7 ? 3 : flips <= MIN_FLIPS * 2.4 ? 2 : 1; },
  });
})();
