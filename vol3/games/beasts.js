// 狐假虎威 · 吹牛点头：狐狸站在巡山路上，老虎躲在它身后的草丛里，隔一会儿探一次头（探头前草丛先抖）。
// 动物从右边一只只走来，走进狐狸面前发亮的圆斑时按“挺胸”（空格 / J / Enter / 点右下朱印 / 点画面）：
// 老虎正探着头 → 动物吓跑，“老虎信了”+1；老虎没露头、或只露出尾巴尖 → 牛皮吹破，扣一颗心；
// 动物撞到狐狸还没按 → 被撞翻，扣一颗心；圆斑里还没动物就按 → “太早啦”，0.5 秒内再按无效。
// 一共 12 只，越往后老虎探头越短、越不规律，还会假探头；每只动物在圆斑里时老虎一定会真探一次头。
Games.beasts = (() => {
  const { W, H, rnd, ease } = GK;
  const GY = 560, FX = 420, BX = 210, ZL = 560, ZR = 770, ZC = (ZL + ZR) / 2, X0 = 1380, N = 12;
  const TY0 = GY - 40, TY1 = GY - 250, RISE = 0.22, FALL = 0.2;
  const SB = { x: 1170, y: 610, r: 64 };
  const KEYS = [' ', 'j', 'J', 'Enter'];
  const SIZE = { 0: 190, 3: 150, 4: 130, 5: 110 };
  // [头像(0象 3狼 4猫 5鼠), 速度 px/s, 和上一只相隔 s, 难度段, 先来一次假探头]
  const LIST = [
    [5, 100, 6.0, 0], [5, 100, 4.6, 0], [4, 105, 4.6, 0],
    [4, 130, 4.0, 1], [3, 130, 3.8, 1], [5, 110, 4.2, 1, 1], [3, 110, 4.4, 1, 1], [4, 145, 3.8, 1],
    [3, 160, 3.8, 2], [3, 160, 1.0, 2], [0, 220, 3.6, 2, 2], [0, 230, 3.4, 2],
  ];
  const TIER = [{ pre: 0.7, hold: 1.2 }, { pre: 0.45, hold: 0.7 }, { pre: 0.35, hold: 0.5 }];
  let C = null;

  function cache() {
    Brush.seed(5207);
    const sh = Brush.canvas(260, 60), s = sh.getContext('2d');
    Brush.watercolor(s, Brush.ellipse(130, 30, 118, 18, 16), '#3a2614', { layers: 7, alpha: 0.13, amp: 0.15, edge: false });
    // 巡山路：整体压淡，路面一条土黄带子，两边草尖
    const veil = Brush.canvas(W, H), v = veil.getContext('2d');
    v.fillStyle = 'rgba(248,240,220,0.3)'; v.fillRect(0, 0, W, H);
    v.fillStyle = 'rgba(214,186,140,0.55)'; Brush.fillPoly(v, Brush.deform(Brush.rect(-40, GY - 30, W + 80, 110, 40), 2, 0.03));
    Brush.watercolor(v, Brush.deform(Brush.rect(-40, GY - 36, W + 80, 124, 40), 2, 0.04), '#b08a58', { layers: 7, alpha: 0.1, amp: 0.15, edge: false });
    for (let x = 6; x < W; x += Brush.rand(26, 44)) {
      for (const [y0, dir] of [[GY - 28, -1], [GY + 78, 1]]) {
        Brush.ink(v, [[x, y0], [x - 4, y0 + dir * Brush.rand(14, 26)]], { width: 3, jitter: 0.4, color: '#4f7a3a', alpha: 0.7 });
        Brush.ink(v, [[x + 6, y0], [x + 10, y0 + dir * Brush.rand(10, 20)]], { width: 2.5, jitter: 0.4, color: '#6a9a48', alpha: 0.6 });
      }
    }
    // 判定圆斑
    const zone = Brush.canvas(280, 80), z = zone.getContext('2d');
    Brush.watercolor(z, Brush.ellipse(140, 40, 124, 28, 18), '#f0c860', { layers: 7, alpha: 0.18, amp: 0.2, edge: false });
    Brush.ink(z, Brush.ellipse(140, 40, 122, 27, 30), { closed: true, width: 2.5, jitter: 0.4, color: '#c08a30', alpha: 0.6, taper: false });
    // 草丛：先铺实色挡住后面的老虎，再上水彩和叶子笔触
    const bush = Brush.canvas(360, 250), b = bush.getContext('2d');
    const blobs = [[95, 170, 88, 66, '#3f6a32'], [265, 170, 88, 66, '#3f6a32'], [180, 124, 115, 86, '#5a8a40'], [112, 104, 62, 52, '#6f9e4c'], [248, 98, 64, 54, '#6f9e4c'], [180, 196, 160, 48, '#355c2c']];
    for (const [x, y, rx, ry, c] of blobs) { b.fillStyle = c; Brush.fillPoly(b, Brush.deform(Brush.ellipse(x, y, rx, ry, 18), 2, 0.06)); }
    for (const [x, y, rx, ry, c] of blobs) Brush.watercolor(b, Brush.deform(Brush.ellipse(x, y - 6, rx * 0.8, ry * 0.7, 16), 2, 0.08), c === '#6f9e4c' ? '#8cbc5c' : '#6f9e4c', { layers: 6, alpha: 0.12, amp: 0.2, edge: false });
    for (let i = 0; i < 28; i++) { const x = Brush.rand(40, 320), y = Brush.rand(56, 220); Brush.ink(b, [[x, y], [x + Brush.rand(-10, 10), y - Brush.rand(10, 22)]], { width: 3, jitter: 0.4, color: '#2c4a22', alpha: 0.55 }); }
    // 挺胸：朱红圆印
    const disc = Brush.canvas(160, 160), dc = disc.getContext('2d'), dp = Brush.deform(Brush.ellipse(80, 80, SB.r, SB.r, 22), 2, 0.04);
    dc.fillStyle = 'rgba(60,35,15,0.22)'; Brush.fillPoly(dc, dp.map(([x, y]) => [x + 3, y + 5]));
    dc.fillStyle = UI.RED; Brush.fillPoly(dc, dp);
    Brush.watercolor(dc, Brush.ellipse(80, 80, SB.r - 8, SB.r - 8, 16), '#d65a40', { layers: 8, alpha: 0.12, amp: 0.2, edge: false });
    Brush.ink(dc, Brush.ellipse(80, 80, SB.r - 9, SB.r - 9, 28), { closed: true, width: 1.6, jitter: 0.4, color: '#fff0dc', alpha: 0.45 });
    dc.globalCompositeOperation = 'destination-out'; dc.globalAlpha = 0.5;
    for (let i = 0; i < 36; i++) dc.fillRect(Brush.rand(24, 136), Brush.rand(24, 136), Brush.rand(1, 3), Brush.rand(1, 3));
    return { sh, veil, zone, bush, disc };
  }

  // ---- 排程：每只动物走进圆斑的时刻固定，老虎的真探头对齐它在圆斑里的那段时间 ----
  const pend = (p) => (p.kind === 'real' ? p.fs + p.hold + FALL : p.s + p.pre + p.dur);
  function plan() {
    const A = [], P = [];
    let te = 0;
    LIST.forEach(([k, v, gap, tier, fake], i) => {
      te += gap;
      const T = TIER[tier], win = (ZR - ZL) / v;
      A.push({ i, k, v, te, t0: te - (X0 - ZR) / v, x: X0, s: 'wait', tt: 0, vx: 0 });
      let hold = T.hold, pre = T.pre, fs;
      const first = !P.some((p) => p.kind === 'fake');
      if (fake === 2) P.push({ kind: 'fake', s: te - 0.95, pre: 0.2, dur: 0.5, first });   // 快的动物：还没进圆斑先晃一下尾巴
      if (fake === 1) {                  // 动物刚进圆斑先晃尾巴尖，晚一点再真探头（只给走得慢的，圆斑里至少 1.8 秒）
        P.push({ kind: 'fake', s: te - 0.3, pre: 0.2, dur: 0.55, first });
        hold = 0.7; pre = 0.3; fs = te + win - hold - 0.12;
      } else if (tier === 0) fs = te + 0.25;
      else fs = te + rnd(0.1, Math.max(0.1, win - hold - 0.12));
      const s = fs - RISE - pre, last = P.filter((p) => p.kind === 'real').pop();
      if (last && s < pend(last) + 0.2) { last.hold = Math.max(last.hold, fs + hold - last.fs); return; }   // 挨着来的两只共用一次长探头
      P.push({ kind: 'real', s, pre, fs, hold });
    });
    P.sort((a, b) => a.s - b.s);
    return { A, P };
  }
  // 老虎此刻的样子：kind real/fake；ph shake 前摇 / rise / hold / fall / tail；k 露出多少
  function tigerAt(st, tm) {
    for (const p of st.P) {
      if (tm < p.s || tm > pend(p)) continue;
      const u = tm - p.s;
      if (p.kind === 'fake') return u < p.pre ? { p, kind: 'fake', ph: 'shake', k: 0, sh: 0.5 } : { p, kind: 'fake', ph: 'tail', k: Math.sin(Math.PI * Math.min(1, (u - p.pre) / p.dur)) };
      if (u < p.pre) return { p, kind: 'real', ph: 'shake', k: 0, sh: u / p.pre };
      if (tm < p.fs) return { p, kind: 'real', ph: 'rise', k: Math.max(0, 1 - (p.fs - tm) / RISE) };
      if (tm < p.fs + p.hold) return { p, kind: 'real', ph: 'hold', k: 1 };
      return { p, kind: 'real', ph: 'fall', k: Math.max(0, 1 - (tm - p.fs - p.hold) / FALL) };
    }
    return null;
  }
  const showing = (tp) => tp && tp.kind === 'real' && tp.k >= 0.6;
  function front(st) {
    let f = null;
    for (const a of st.A) if (a.s === 'walk' && a.x <= ZR && a.x > ZL && (!f || a.x < f.x)) f = a;
    return f;
  }
  function hurt(st, a, word) {
    st.hits++; st.bump = 0.6; a.s = 'laugh'; a.tt = 0;
    Sound.sfx.bad(); GK.float(st, word, a.x, GY - 260, UI.RED);
    if (st.hits >= 3) { st.over = 'lose'; st.endT = 0; st.flash = 0.5; Sound.sfx.bang(); }
  }
  function press(st) {
    if (st.cool > 0 || st.over) return;
    st.puff = 0.7;
    const a = front(st);
    if (!a) { st.cool = 0.5; Sound.sfx.click(); GK.float(st, '太早啦', FX + 170, GY - 300, '#7a5a3a'); return; }
    st.cool = 0.18;
    const tp = tigerAt(st, st.time);
    if (showing(tp)) {
      const great = tp.ph === 'hold';
      a.s = 'flee'; a.tt = 0; a.vx = a.v * 2.2 + 280;
      st.fooled++; st.mark = 1;
      Sound.sfx[great ? 'good' : 'pop'](); Sound.sfx.whoosh();
      GK.float(st, great ? '好威风！' : '威风！', a.x, GY - 270, '#2f6f3a');
      GK.addDots(st, a.x, GY - 150, ['#7ab0e0', '#cfe6f6', '#ffffff'], 10, 1);
    } else hurt(st, a, tp && tp.kind === 'fake' ? '那是尾巴尖，吹破啦！' : '老虎没露头，吹破啦！');
  }

  function think(st, dt) {
    for (const a of st.A) {
      a.tt += dt;
      if (a.s === 'wait' && st.time >= a.t0) { a.s = 'walk'; a.x = X0; }
      else if (a.s === 'walk') { a.x -= a.v * dt; if (a.x <= ZL) hurt(st, a, '撞翻啦！'); }
      else if (a.s === 'flee') { a.x += a.vx * dt; if (a.x > W + 160) a.s = 'gone'; }
      else if (a.s === 'laugh') { if (a.tt > 0.9) a.x += 160 * dt; if (a.x > W + 160 || a.tt > 3) a.s = 'gone'; }
    }
    if (!st.over && st.A.every((a) => a.s === 'gone')) { st.over = 'win'; st.endT = 0; Sound.sfx.gong(); }
  }

  // ---- 画 ----
  function drawTiger(st, g, t, tp) {
    let k = tp && tp.kind === 'real' ? tp.k : 0, x = BX, y;
    if (st.over === 'win') k = 1, x = BX - Math.max(0, st.endT - 1.0) * 520;
    if (st.over === 'lose') k = 1;
    y = TY0 + (TY1 - TY0) * ease(k);
    if (st.over === 'lose') { const u = Math.min(1, st.endT / 0.5); x = BX + (FX + 40 - BX) * ease(u); y -= Math.sin(Math.PI * u) * 90 - u * 60; }
    if (k <= 0) return;
    if (showing(tp) && !st.over) GK.glow(g, x, y, 150, '255,205,90', 0.35 + 0.2 * Math.sin(t * 12));
    GK.fit(g, 'beasts', 1, x, y, 200, { rot: Math.sin(t * 5) * 0.04, flip: st.over === 'win' && st.endT > 1 }) || GK.stub(g, x, y, 140, '#e0943a', '虎');
    if (st.mark > 0 && !st.over) UI.text(g, '！', x + 96, y - 70 - (1 - st.mark) * 20, 44, { color: UI.RED, stroke: 'rgba(255,250,235,0.95)', strokeW: 6 });
  }
  function drawTail(g, t, k) {
    const x = BX + 90, y0 = GY - 150, h = 110 * k;
    if (h < 4) return;
    const pts = [];
    for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push([x + Math.sin(u * 2.4 + t * 8) * 16 * u, y0 - h * u]); }
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#e08a2a'; g.lineWidth = 18; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke();
    g.strokeStyle = '#2a1a10'; g.lineWidth = 18;
    for (let i = 3; i <= 9; i += 3) { const [px, py] = pts[i]; g.beginPath(); g.moveTo(px - 9, py); g.lineTo(px + 9, py - 3); g.lineWidth = 5; g.stroke(); }
    const [ex, ey] = pts[10]; g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(ex, ey, 10, 0, 7); g.fill();
    g.restore();
  }
  function drawFox(st, g, t) {
    const puff = st.puff > 0 ? Math.sin(Math.PI * Math.min(1, (0.7 - st.puff) / 0.25)) : 0;
    const wob = st.bump > 0 ? Math.sin(st.bump * 30) * 0.18 * st.bump / 0.6 : 0;
    const bob = Math.abs(Math.sin(t * 5)) * 6, s = 1 + 0.14 * Math.max(0, puff);
    g.drawImage(C.sh, FX - 100, GY + 22, 200, 40);
    g.save(); g.translate(FX, GY + 30); g.rotate(wob - 0.06 * Math.max(0, puff)); g.scale(s, s);
    GK.fit(g, 'beasts', 2, 0, -80 - bob, 190) || GK.stub(g, 0, -80, 130, '#d9783a', '狐');
    g.restore();
    if (st.puff > 0 && !st.over) {
      UI.drawCard(g, FX - 30, GY - 330, 230, 56, '#fffaf0');
      UI.text(g, '我是百兽之王！', FX + 85, GY - 302, 26, { color: UI.RED });
    }
  }
  function drawAnimal(st, g, t, a) {
    if (a.s === 'wait' || a.s === 'gone') return;
    const size = SIZE[a.k], walk = a.s === 'walk';
    const bob = walk ? Math.abs(Math.sin(a.tt * 7)) * 10 : a.s === 'flee' ? Math.abs(Math.sin(a.tt * 16)) * 22 : Math.abs(Math.sin(a.tt * 18)) * 6;
    const y = GY + 10 - size * 0.42 - bob, alpha = a.s === 'laugh' ? Math.max(0, 1 - Math.max(0, a.tt - 1.6) / 1.2) : 1;
    g.save(); g.globalAlpha = alpha;
    g.drawImage(C.sh, a.x - size * 0.5, GY + 22, size, size * 0.2);
    GK.fit(g, 'beasts', a.k, a.x, y, size, { rot: a.s === 'flee' ? 0.25 : a.s === 'laugh' ? Math.sin(a.tt * 20) * 0.08 : Math.sin(a.tt * 7) * 0.06 }) || GK.stub(g, a.x, y, size * 0.8, '#999', '兽');
    if (a.s === 'flee' && a.tt < 0.8) for (let j = 0; j < 3; j++) { g.fillStyle = '#7ab0e0'; g.beginPath(); g.ellipse(a.x - size * 0.45 - j * 14, y - size * 0.3 + j * 10, 5, 8, 0, 0, 7); g.fill(); }
    if (a.s === 'laugh' && a.tt < 1.4) UI.text(g, '哈哈哈！', a.x, y - size * 0.62, 26, { color: '#7a4a20', stroke: 'rgba(255,250,235,0.9)', strokeW: 5 });
    g.restore();
  }
  function drawButton(st, g, t, hot) {
    const s = st.puff > 0.55 ? 0.92 : hot ? 1.04 + 0.05 * Math.sin(t * 12) : 1;
    if (hot) GK.glow(g, SB.x, SB.y, 140, '255,190,80', 0.4 + 0.3 * Math.sin(t * 12));
    g.save(); g.translate(SB.x, SB.y); g.scale(s, s); g.globalAlpha = hot ? 1 : 0.85;
    g.drawImage(C.disc, -80, -80);
    UI.text(g, '挺胸', 0, -9, 38, { color: '#fff6e8', spacing: 2 });
    UI.text(g, '空格 · J', 0, 28, 15, { color: 'rgba(255,240,222,0.85)' });
    g.restore();
  }
  function guide(st, tp) {
    if (st.over) return null;
    if (tp && tp.kind === 'fake' && tp.p.first) return ['只露出尾巴尖，别上当！', '#7a4a20'];
    const a = front(st) || st.A.find((x) => x.s === 'walk');
    if (!a || a.i > 2) return null;
    if (a.x > ZR) return a.i === 0 ? ['动物走进亮圈时，看身后的老虎', UI.INK] : null;
    return showing(tp) ? ['老虎探头了，快按挺胸！', UI.RED] : ['等老虎从草丛里探出头……', UI.INK];
  }

  return {
    create: () => ({ ...plan(), time: 0, hits: 0, fooled: 0, puff: 0, cool: 0, bump: 0, mark: 0, flash: 0, kd: {}, over: null, endT: 0 }),
    update(st, dt, inp, g, t) {
      C = C || cache();
      if (!st.over && dt > 0) {
        for (const k of KEYS) { const on = !!(inp.keys && inp.keys[k]); if (on && !st.kd[k]) press(st); st.kd[k] = on; }
        if (inp.pressed && inp.y > 100) press(st);
      }
      if (dt > 0) {
        if (!st.over) st.time += dt;
        think(st, dt);
        for (const k of ['puff', 'cool', 'bump', 'flash']) st[k] = Math.max(0, st[k] - dt);
        st.mark = Math.max(0, st.mark - dt * 1.2);
      }
      const tp = st.over ? null : tigerAt(st, st.time), hot = showing(tp) && !!front(st);
      // 背景、圆斑
      GK.bg(g, 'beasts');
      g.drawImage(C.veil, 0, 0);
      const inZone = !!front(st);
      g.save(); g.globalAlpha = inZone ? 0.8 + 0.2 * Math.sin(t * 10) : 0.7;
      if (inZone) GK.glow(g, ZC, GY + 20, 150, '255,215,110', hot ? 0.45 : 0.22);
      g.drawImage(C.zone, ZC - 140, GY - 20); g.restore();
      // 老虎在草丛后面
      drawTiger(st, g, t, tp);
      if (tp && tp.kind === 'fake' && tp.ph === 'tail') drawTail(g, t, tp.k);
      const shake = tp && tp.ph === 'shake' ? Math.sin(t * 45) * 5 * (0.4 + tp.sh) : 0;
      g.drawImage(C.bush, BX - 180 + shake, GY - 210);
      drawFox(st, g, t);
      for (const a of st.A.slice().reverse()) drawAnimal(st, g, t, a);
      if (st.flash) { g.fillStyle = `rgba(200,40,30,${st.flash * 0.35})`; g.fillRect(0, 0, W, H); }
      GK.dots(g, st, dt, 300);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      // HUD
      UI.drawCard(g, 40, 24, 200, 58, '#fbf3df');
      UI.text(g, '狐狸', 82, 53, 24, { color: UI.INK });
      GK.hearts(g, 3 - st.hits, 3, 132, 53);
      UI.drawCard(g, W / 2 - 220, 24, 440, 58, '#fbf3df');
      UI.text(g, '老虎信了', W / 2 - 152, 53, 24, { color: UI.INK });
      GK.bar(g, W / 2 - 92, 42, 200, 22, st.fooled / N, '#e08a2a');
      const done = st.A.filter((a) => a.s !== 'wait' && a.s !== 'walk').length;
      UI.text(g, `${Math.min(N, done + 1)} / ${N}`, W / 2 + 160, 53, 22, { color: '#6a4a30' });
      const gd = guide(st, tp);
      if (gd) { UI.drawCard(g, W / 2 - 230, 110, 460, 56, '#fffaf0'); UI.text(g, gd[0], W / 2, 138, 28, { color: gd[1] }); }
      drawButton(st, g, t, hot);
      // 结束
      if (st.over) {
        st.endT += dt;
        if (st.over === 'win') {
          if (st.endT < 0.8) { UI.drawCard(g, BX - 40, TY1 - 170, 300, 56, '#fffaf0'); UI.text(g, '狐狸真是百兽之王……', BX + 110, TY1 - 142, 24, { color: UI.INK }); }
          else if (st.endT < 1.0 && dt > 0) GK.addDots(st, W / 2, 260, ['#f6d77a', '#fff4c8', '#c0392b'], 30, 1.4);
          UI.text(g, '狐假虎威！', W / 2, 270, 64, { color: UI.RED, stroke: 'rgba(255,250,235,0.95)', strokeW: 9 });
          if (st.endT > 2.4) { st.stars = 3 - st.hits; return 'win'; }
        } else {
          UI.text(g, '被老虎识破了！', W / 2, 270, 58, { color: UI.RED, stroke: 'rgba(255,250,235,0.95)', strokeW: 9 });
          if (st.endT > 1.8) return 'lose';
        }
      }
    },
  };
})();
