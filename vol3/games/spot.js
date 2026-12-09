// 杯弓蛇影 · 找不同：左右两幅宴席图藏着五处不一样，点中就画红圈；右图杯里有“蛇”，找到墙上的弓才明白是弓的影子
Games.spot = (() => {
  const { W, H, ease } = GK;
  const PW = 600, PH = 400, PY = 106, PX = [26, 654], CX = 130, CY = 20, S = PW / 1020;
  const TIME = 60;
  const NAME = ['结', '酒杯', '馒头', '灯笼', '花瓶', '茶壶', '蜡烛', '花猫', '团扇', '葡萄'];
  // 坐标都是背景图坐标；diffs 只改右图：miss 少了 / flip 反了 / tint 变色 / move 挪了 / swap 换了 / big 变大 / bow 墙上的弓
  const ROUNDS = [
    { name: '杯弓蛇影', cup: 1, tip: '客人说杯里有蛇……真的吗？', items: [
      { k: 3, x: 600, y: 100, s: 110, hang: 1 }, { k: 1, x: 640, y: 560, s: 190 }, { k: 2, x: 430, y: 615, s: 110 },
      { k: 9, x: 830, y: 625, s: 75 }, { k: 5, x: 280, y: 570, s: 95 }, { k: 7, x: 1040, y: 625, s: 130 },
      { k: 8, x: 905, y: 515, s: 70, rot: 0.3 }, { k: 4, x: 1085, y: 465, s: 110 }],
      diffs: [{ i: 3, t: 'miss' }, { i: 4, t: 'move', dx: 25, dy: 60 }, { i: 2, t: 'big', f: 1.3 }, { i: 7, t: 'swap', k: 6 }, { t: 'bow', x: 862, y: 172, r: 95 }] },
  ];
  const scr = (side, bx, by) => [PX[side] + (bx - CX) * S, PY + (by - CY) * S];
  function mk(ri) {
    const R = ROUNDS[ri];
    return R.diffs.map((d, j) => {
      if (d.t === 'bow') return { ...d, j, lp: [d.x, d.y], rp: [d.x, d.y], f: 0 };
      const it = R.items[d.i], lp = [it.x, it.y], rp = d.t === 'move' ? [it.x + d.dx, it.y + d.dy] : lp;
      return { ...d, j, lp, rp, r: Math.max(58, it.s * 0.55 * (d.f || 1)), f: 0 };
    });
  }
  // 墙上挂的弓：朱漆弓身、缠把、弓弦、钉子和挂绳（精灵 0 画成了蝴蝶结，这里用代码画一张真正的弓）
  function drawBow(c, x, y, h) {
    c.save(); c.translate(x, y); c.lineCap = c.lineJoin = 'round';
    const limb = () => { c.beginPath(); c.moveTo(h * 0.13, -h * 0.5); c.quadraticCurveTo(h * 0.04, -h * 0.47, h * 0.02, -h * 0.4); c.quadraticCurveTo(-h * 0.3, 0, h * 0.02, h * 0.4); c.quadraticCurveTo(h * 0.04, h * 0.47, h * 0.13, h * 0.5); };
    c.save(); c.translate(8, 10); c.strokeStyle = 'rgba(70,35,15,0.2)'; c.lineWidth = h * 0.07; limb(); c.stroke(); c.restore();
    c.strokeStyle = '#4a2a1a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-h * 0.02, -h * 0.62); c.lineTo(-h * 0.07, -h * 0.3); c.moveTo(-h * 0.02, -h * 0.62); c.lineTo(h * 0.1, -h * 0.36); c.stroke();
    c.fillStyle = '#3a2418'; c.beginPath(); c.arc(-h * 0.02, -h * 0.62, 5, 0, 7); c.fill();
    c.strokeStyle = '#efe4c8'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(h * 0.12, -h * 0.49); c.lineTo(h * 0.12, h * 0.49); c.stroke();
    c.strokeStyle = '#3b1a12'; c.lineWidth = h * 0.06 + 4; limb(); c.stroke();
    c.strokeStyle = '#b3352a'; c.lineWidth = h * 0.06; limb(); c.stroke();
    c.strokeStyle = 'rgba(255,190,150,0.5)'; c.lineWidth = h * 0.015; limb(); c.stroke();
    c.strokeStyle = '#6a4428'; c.lineWidth = h * 0.085; c.beginPath(); c.moveTo(-h * 0.125, -h * 0.07); c.lineTo(-h * 0.125, h * 0.07); c.stroke();
    c.fillStyle = '#d9a84a'; for (const s of [-1, 1]) { c.beginPath(); c.arc(h * 0.13, s * h * 0.5, h * 0.025, 0, 7); c.fill(); }
    c.restore();
  }
  // 酒面：show 时画倒影，k=0 是一条扭动的蛇影，k=1 变回弓的倒影
  function reflection(g, cx, cy, rx, ry, k, t, show) {
    g.save(); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.clip();
    const gr = g.createRadialGradient(cx - rx * 0.3, cy - ry * 0.3, 0, cx, cy, rx);
    gr.addColorStop(0, '#c8584a'); gr.addColorStop(1, '#7a2418'); g.fillStyle = gr; g.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    g.lineCap = 'round';
    if (show && k < 1) {
      g.globalAlpha = 1 - k; g.strokeStyle = 'rgba(20,10,6,0.85)'; g.beginPath();
      for (let i = 0; i <= 24; i++) { const u = i / 24, x = cx + (u - 0.5) * rx * 1.4, y = cy + Math.sin(u * 9 + t * 2.5) * ry * 0.3; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.lineWidth = Math.max(2.5, ry * 0.36); g.stroke();
      const hx = cx + rx * 0.72, hy = cy + Math.sin(9 + t * 2.5) * ry * 0.3;
      g.fillStyle = 'rgba(20,10,6,0.9)'; g.beginPath(); g.ellipse(hx, hy, ry * 0.5, ry * 0.34, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(240,70,50,0.9)'; g.lineWidth = Math.max(1, ry * 0.05); g.beginPath(); g.moveTo(hx + ry * 0.28, hy); g.lineTo(hx + ry * 0.55, hy + Math.sin(t * 9) * ry * 0.08); g.stroke();
    }
    if (show && k > 0) {
      g.globalAlpha = k; const w = Math.sin(t * 3) * ry * 0.05;
      g.strokeStyle = 'rgba(25,10,6,0.8)'; g.lineWidth = Math.max(2.5, ry * 0.3);
      g.beginPath(); g.moveTo(cx - rx * 0.7, cy - ry * 0.25 + w); g.quadraticCurveTo(cx, cy + ry * 0.8 - w, cx + rx * 0.7, cy - ry * 0.25 + w); g.stroke();
      g.lineWidth = Math.max(0.8, ry * 0.05); g.beginPath(); g.moveTo(cx - rx * 0.7, cy - ry * 0.3); g.lineTo(cx + rx * 0.7, cy - ry * 0.3); g.stroke();
    }
    g.globalAlpha = 0.3; g.strokeStyle = '#ffd9b0'; g.lineWidth = 1;
    const p = (t * 0.5) % 1; g.beginPath(); g.ellipse(cx, cy, rx * (0.3 + p * 0.6), ry * (0.3 + p * 0.6), 0, 0, 7); g.stroke();
    g.restore();
  }
  const cache = {};
  function panel(ri, side) {
    const key = ri + '_' + side;
    if (cache[key]) return cache[key];
    const bg = Assets.get(Assets.gameBg('spot')), R = ROUNDS[ri];
    const c = Brush.canvas(PW, PH), pg = c.getContext('2d');
    let ok = !!bg;
    pg.save(); pg.scale(S, S); pg.translate(-CX, -CY);
    if (bg) {
      pg.drawImage(bg, 0, 0, W, H);
      // 把墙上的红绸结抹成白墙，好挂弓
      { pg.save(); pg.beginPath(); pg.rect(784, 64, 158, 218); pg.clip(); pg.filter = 'blur(5px)'; pg.drawImage(bg, 766, 50, 20, 250, 770, 50, 186, 250); pg.filter = 'none'; pg.restore(); }
    }
    R.items.forEach((it, i) => {
      const d = side ? R.diffs.find((e) => e.i === i) : null;
      if (d && d.t === 'miss') return;
      let x = it.x, y = it.y, s = it.s, k = it.k;
      if (d && d.t === 'move') { x += d.dx; y += d.dy; }
      if (d && d.t === 'big') s *= d.f;
      if (d && d.t === 'swap') k = d.k;
      const m = SPRITES.spot && SPRITES.spot[k], hh = m ? (s * m.h) / Math.max(m.w, m.h) : s;
      if (!it.hang) { pg.fillStyle = 'rgba(70,40,20,0.2)'; pg.beginPath(); pg.ellipse(x, y + hh * 0.46, s * 0.42, s * 0.08, 0, 0, 7); pg.fill(); }
      if (d && d.t === 'tint') pg.filter = 'hue-rotate(150deg) saturate(1.3)';
      if (!GK.fit(pg, 'spot', k, x, y, s, { flip: !!(d && d.t === 'flip'), rot: it.rot || 0 })) { ok = false; GK.stub(pg, x, y, s * 0.7, '#c9a35a', NAME[k][0]); }
      pg.filter = 'none';
    });
    if (side === 1) drawBow(pg, 862, 172, 180);
    pg.restore();
    Brush.seed(400 + ri * 2 + side);
    Brush.ink(pg, Brush.rect(3, 3, PW - 6, PH - 6, 60), { closed: true, width: 2.6, jitter: 0.4, color: '#4a3424', alpha: 0.85, taper: false });
    if (ok) cache[key] = c;
    return c;
  }
  const rings = {};
  function ring(r, seed) {
    const key = Math.round(r) + '_' + seed;
    if (rings[key]) return rings[key];
    Brush.seed(seed * 31 + 7);
    const c = Brush.canvas(r * 2 + 30, r * 2 + 30), cg = c.getContext('2d'), pts = [], a0 = Brush.rand(0, 6);
    for (let i = 0; i <= 44; i++) { const a = a0 + (i / 44) * (Math.PI * 2 + 0.6), rr = r * (1 + 0.05 * Math.sin(i * 0.6)) + i * 0.12; pts.push([r + 15 + Math.cos(a) * rr, r + 15 + Math.sin(a) * rr * 0.92]); }
    Brush.ink(cg, pts, { width: 4.4, jitter: 0.35, color: '#c0392b' });
    return (rings[key] = c);
  }
  // 酒杯精灵里酒面的位置（按精灵比例量出来）
  function cupWine(side, it) { const [x, y] = scr(side, it.x, it.y - 0.2 * it.s); return [x, y, 0.33 * it.s * S, 0.09 * it.s * S]; }
  const HINT = { x: 1030, y: 618, w: 170, h: 54 };
  function toBg(side, x, y) { return [(x - PX[side]) / S + CX, (y - PY) / S + CY]; }
  function startRound(st, ri) { Object.assign(st, { ri, time: TIME, diffs: mk(ri), phase: 'play', pt: 0, hintT: 0, hintD: null, morph: 0, bowT: 0 }); }
  function tap(st, x, y) {
    const side = x >= PX[0] && x <= PX[0] + PW ? 0 : x >= PX[1] && x <= PX[1] + PW ? 1 : -1;
    if (side < 0 || y < PY || y > PY + PH) return false;
    const [bx, by] = toBg(side, x, y), R = ROUNDS[st.ri];
    const d = st.diffs.find((e) => !e.f && [e.lp, e.rp].some((p) => Math.hypot(bx - p[0], by - p[1]) < e.r));
    if (d) {
      d.f = 0.001; st.found++;
      Sound.sfx.good(); GK.addDots(st, x, y, ['#c0392b', '#f1d79a', '#ffffff'], 14);
      GK.float(st, d.t === 'bow' ? '墙上挂着一张弓！' : '找到了！', x, y - 40, UI.RED);
      if (d.t === 'bow') { st.bowT = 3.2; Sound.sfx.sparkle(); }
      return true;
    }
    // 点酒杯：只是提醒，不扣时间
    if (R.cup !== undefined) {
      const c = R.items[R.cup];
      if (Math.hypot(bx - c.x, by - c.y) < c.s * 0.5) { GK.float(st, st.morph >= 1 ? '只是弓的倒影' : '杯里有蛇？看看墙上…', x, y - 40, '#6a4a30'); Sound.sfx.drink(); return true; }
    }
    st.time = Math.max(0, st.time - 3); st.wrong++; st.shake = 0.3;
    Sound.sfx.bad(); GK.float(st, '−3 秒', x, y - 30, '#9a6a5a');
    return true;
  }
  function drawPanels(g, st, t) {
    const R = ROUNDS[st.ri], sh = st.shake > 0 ? Math.sin(t * 60) * st.shake * 10 : 0;
    for (let side = 0; side < 2; side++) {
      const x0 = PX[side] + sh;
      UI.drawCard(g, x0 - 10, PY - 10, PW + 20, PH + 20, '#efe0bf');
      g.drawImage(panel(st.ri, side), x0, PY);
      if (R.cup !== undefined) {
        const [cx, cy, rx, ry] = cupWine(side, R.items[R.cup]);
        reflection(g, cx + sh, cy, rx, ry, st.morph, t, side === 1);
      }
      g.save(); g.beginPath(); g.rect(x0, PY, PW, PH); g.clip();
      for (const d of st.diffs) {
        const p = side ? d.rp : d.lp, [sx, sy] = scr(side, p[0], p[1]), r = d.r * S;
        if (d.f) {
          const k = ease(d.f), c = ring(r, d.j + st.ri * 5);
          g.globalAlpha = k; g.save(); g.translate(sx + sh, sy); g.scale(1.3 - 0.3 * k, 1.3 - 0.3 * k);
          g.drawImage(c, -r - 15, -r - 15); g.restore(); g.globalAlpha = 1;
        } else if (st.hintD === d && st.hintT > 0) {
          GK.glow(g, sx + sh, sy, r * 1.4, '255,220,120', 0.35 + 0.25 * Math.sin(t * 8));
        }
      }
      g.restore();
    }
    // 两幅画之间的小印章
    UI.seal(g, '影', 640, PY + PH / 2, 30, { rot: 0.1, alpha: 0.8 });
  }
  function drawBottom(g, st, t, inp) {
    const R = ROUNDS[st.ri];
    UI.drawCard(g, 60, 538, 1160, 140, '#fbf3df');
    UI.text(g, R.name, 90, 572, 28, { color: UI.RED, align: 'left' });
    UI.text(g, R.tip, 90, 612, 22, { color: '#6a4a30', align: 'left' });
    for (let i = 0; i < 5; i++) {
      const x = 350 + i * 46, y = 652, on = i < st.found;
      g.fillStyle = on ? 'rgba(192,57,43,0.85)' : 'rgba(90,64,48,0.15)';
      g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill();
      if (on) UI.text(g, '✓', x, y + 1, 18, { color: '#fff8e8' });
    }
    UI.text(g, `还剩 ${Math.ceil(st.time)} 秒`, 560, 572, 24, { color: st.time < 15 ? UI.RED : UI.INK });
    GK.bar(g, 480, 600, 420, 20, st.time / TIME, st.time < 15 ? '#d8473a' : '#e9a93a');
    UI.text(g, '点错扣 3 秒', 690, 650, 18, { color: '#8a7a6a' });
    const can = st.phase === 'play' && st.time > 11;
    g.globalAlpha = can ? 1 : 0.45;
    UI.button(g, '提示 −10秒', HINT.x + HINT.w / 2, HINT.y + HINT.h / 2 - 6, HINT.w, HINT.h, { size: 22, color: '#e8c07a' });
    g.globalAlpha = 1;
  }
  function banner(g, text, sub, k, color) {
    g.globalAlpha = k;
    UI.drawCard(g, W / 2 - 260, 236, 520, 150, '#fbf3df');
    UI.text(g, text, W / 2, 292, 44, { color: color || '#3f7a3a' });
    if (sub) UI.text(g, sub, W / 2, 346, 24, { color: '#6a4a30' });
    g.globalAlpha = 1;
  }

  const game = {
    create() { const st = { found: 0, wrong: 0, hints: 0, shake: 0 }; startRound(st, 0); return st; },
    update(st, dt, inp, g, t) {
      GK.bg(g, 'spot');
      g.fillStyle = 'rgba(248,240,220,0.5)'; g.fillRect(0, 0, W, H);
      if (st.phase === 'play') {
        st.time -= dt;
        if (inp.pressed) {
          if (UI.hit(HINT, inp.x, inp.y)) {
            if (st.time > 11) {
              const d = st.diffs.find((e) => !e.f);
              if (d) { st.time -= 10; st.hints++; st.hintD = d; st.hintT = 3; Sound.sfx.sparkle(); GK.float(st, '−10 秒', HINT.x + HINT.w / 2, HINT.y - 10, '#9a6a5a'); }
            } else Sound.sfx.bad();
          } else tap(st, inp.x, inp.y);
        }
        if (st.found >= 5) { st.phase = 'reveal'; st.pt = 0; Sound.sfx.gong(); }
      } else st.pt += dt;
      st.hintT -= dt; st.shake = Math.max(0, st.shake - dt);
      for (const d of st.diffs) if (d.f && d.f < 1) d.f = Math.min(1, d.f + dt / 0.45);
      if (st.diffs.some((d) => d.t === 'bow' && d.f)) st.morph = Math.min(1, st.morph + dt / 1.6);
      if (st.bowT > 0) st.bowT -= dt;
      drawPanels(g, st, t);
      GK.dots(g, st, dt, 120);
      GK.drawFloats(g, st, dt);
      drawBottom(g, st, t, inp);
      GK.finish(g);
      GK.hud(g, `杯里有蛇吗 · ${st.found} / 5`);
      if (st.bowT > 0 && st.phase === 'play') banner(g, '原来是弓的影子！', '墙上的弓倒映在酒里，像一条蛇', Math.min(1, st.bowT, (3.2 - st.bowT) * 4), UI.RED);
      if (st.phase === 'reveal') {
        banner(g, '原来是弓的影子！', '杯里根本没有蛇，客人的病也好了', ease(st.pt / 0.4), UI.RED);
        if (st.pt > 2.8) { st.stars = st.time >= 35 ? 3 : st.time >= 20 ? 2 : 1; return 'win'; }
      }
      if (st.phase === 'play' && st.time <= 0) { st.time = 0; return 'lose'; }
    },
    _rounds: ROUNDS, _scr: scr,
  };
  return game;
})();
