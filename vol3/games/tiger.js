// 武松打虎 · 景阳冈：老虎三招都有前摇——扑（看红爪印落在哪边，往另一边躲）、剪尾（蹲）、掀（跳）；
// 躲开后老虎喘气 1.2 秒，快点“出拳”或点老虎；血掉一半老虎变快、还会连招；被打中 3 次就输
Games.tiger = (() => {
  const { W, H, rnd } = GK;
  const GY = 556, WX = 430, TX = 930, PX = 700, MAXHP = 12, PANT = 1.2;
  // tag：虎头上的朱印；zone：打到武松哪里（标签位置）
  const ATK = {
    pL: { need: 'R', tag: '扑左', zone: '扑这里', hurt: '被扑中了！', land: 290 },
    pR: { need: 'L', tag: '扑右', zone: '扑这里', hurt: '被扑中了！', land: 570 },
    tail: { need: 'D', tag: '甩尾', zone: '扫上身', hurt: '被尾巴扫到了！' },
    lift: { need: 'U', tag: '低掀', zone: '掀脚下', hurt: '被掀翻了！' },
  };
  const IMP = { pL: 0.5, pR: 0.42, tail: 0.32, lift: 0.4 };   // 出招后多久打到武松
  // 倒 T 方向键：[中心x, 中心y, 字, 键位]
  const KW = 86, KH = 62;
  const PAD = { U: [150, 594, '跳', 'W'], L: [56, 664, '左躲', 'A'], D: [150, 664, '蹲', 'S'], R: [244, 664, '右躲', 'D'] };
  const SB = { x: 1190, y: 628, r: 62 };                       // 出拳朱印
  const KEYS = { ArrowLeft: 'L', a: 'L', ArrowRight: 'R', d: 'R', ArrowDown: 'D', s: 'D', ArrowUp: 'U', w: 'U', j: 'P', k: 'P', x: 'P' };
  const box = (k) => ({ x: PAD[k][0] - KW / 2, y: PAD[k][1] - KH / 2, w: KW, h: KH });
  const backOut = (x) => { const c = 1.70158; x = Math.min(1, x) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
  let C = null;

  function cache() {
    Brush.seed(3301);
    const sh = Brush.canvas(260, 60), s = sh.getContext('2d');
    Brush.watercolor(s, Brush.ellipse(130, 30, 118, 18, 16), '#3a2614', { layers: 7, alpha: 0.13, amp: 0.15, edge: false });
    const claw = Brush.canvas(260, 100), c = claw.getContext('2d');
    Brush.watercolor(c, Brush.ellipse(130, 50, 118, 36, 16), '#c0392b', { layers: 6, alpha: 0.13, amp: 0.25, edge: false });
    for (let i = 0; i < 3; i++) Brush.ink(c, [[70 + i * 48, 20], [88 + i * 48, 48], [98 + i * 48, 80]], { width: 7, jitter: 0.6, color: '#a32a1e', alpha: 0.85 });
    const veil = Brush.canvas(W, H), v = veil.getContext('2d');
    v.fillStyle = 'rgba(248,240,220,0.16)'; v.fillRect(0, 0, W, H);
    Brush.watercolor(v, Brush.deform(Brush.rect(40, GY - 24, W - 80, 70, 40), 2, 0.05), '#8a6a40', { layers: 5, alpha: 0.07, amp: 0.2, edge: false });
    // 扑：爪印外一圈晕染
    const halo = Brush.canvas(340, 150), ha = halo.getContext('2d');
    Brush.watercolor(ha, Brush.ellipse(170, 75, 150, 52, 18), '#d0503a', { layers: 7, alpha: 0.07, amp: 0.22, edge: false });
    // 甩尾：横扫上身的弧带，左端一个回锋
    const band = Brush.canvas(420, 120), bd = band.getContext('2d'), top = [], bot = [], mid = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, x = 24 + 372 * u, yc = 72 - Math.sin(Math.PI * u) * 26, th = 6 + 16 * Math.sin(Math.PI * u);
      top.push([x, yc - th]); bot.push([x, yc + th]); if (i > 1 && i < 15) mid.push([x, yc]);
    }
    Brush.watercolor(bd, top.concat(bot.reverse()), '#c0392b', { layers: 8, alpha: 0.1, amp: 0.12, edgeAlpha: 0.16 });
    Brush.ink(bd, mid, { width: 4, jitter: 0.5, color: '#a32a1e', alpha: 0.6 });
    Brush.ink(bd, mid.slice(3, -3).map(([x, y]) => [x + 10, y - 13]), { width: 2.4, jitter: 0.5, color: '#a32a1e', alpha: 0.4 });
    Brush.ink(bd, [[66, 50], [40, 66], [66, 82]], { width: 4.5, jitter: 0.4, color: '#a32a1e', alpha: 0.75 });
    // 低掀：脚下一条地带 + 往上挑的笔触
    const low = Brush.canvas(320, 110), lw = low.getContext('2d');
    Brush.watercolor(lw, Brush.ellipse(160, 80, 142, 20, 18), '#c0392b', { layers: 7, alpha: 0.11, amp: 0.2, edge: false });
    for (let j = 0; j < 5; j++) { const x0 = 52 + j * 54; Brush.ink(lw, [[x0, 88], [x0 + 3, 66], [x0 + 10, 42], [x0 + 20, 24]], { width: 4.5, jitter: 0.5, color: '#a32a1e', alpha: 0.7 }); }
    // 方向键上的墨箭头：常态 / 按下更深
    const arw = {};
    for (const d of ['U', 'L', 'D', 'R']) arw[d] = ['#5a4030', '#24160c'].map((col) => {
      const cv = Brush.canvas(40, 40), a = cv.getContext('2d');
      a.translate(20, 20); a.rotate({ U: 0, R: Math.PI / 2, D: Math.PI, L: -Math.PI / 2 }[d]); a.translate(-20, -20);
      Brush.ink(a, [[20, 34], [20, 8]], { width: 5, jitter: 0.3, color: col });
      Brush.ink(a, [[9, 18], [20, 6], [31, 18]], { width: 5, jitter: 0.3, color: col });
      return cv;
    });
    // 该按的键外面一圈朱红笔线
    const ring = Brush.canvas(KW + 24, KH + 24), rg = ring.getContext('2d');
    Brush.ink(rg, Brush.deform(Brush.rect(6, 6, KW + 12, KH + 12, 26), 2, 0.012), { closed: true, width: 3.2, jitter: 0.4, color: UI.RED, taper: false });
    // 出拳：朱红圆印，边缘粗糙、留几处飞白
    const disc = Brush.canvas(160, 160), dc = disc.getContext('2d'), dp = Brush.deform(Brush.ellipse(80, 80, SB.r, SB.r, 22), 2, 0.04);
    dc.fillStyle = 'rgba(60,35,15,0.22)'; Brush.fillPoly(dc, dp.map(([x, y]) => [x + 3, y + 5]));
    dc.fillStyle = UI.RED; Brush.fillPoly(dc, dp);
    Brush.watercolor(dc, Brush.ellipse(80, 80, SB.r - 8, SB.r - 8, 16), '#d65a40', { layers: 8, alpha: 0.12, amp: 0.2, edge: false });
    Brush.ink(dc, Brush.ellipse(80, 80, SB.r - 9, SB.r - 9, 28), { closed: true, width: 1.6, jitter: 0.4, color: '#fff0dc', alpha: 0.45 });
    dc.globalCompositeOperation = 'destination-out'; dc.globalAlpha = 0.5;
    for (let i = 0; i < 36; i++) dc.fillRect(Brush.rand(24, 136), Brush.rand(24, 136), Brush.rand(1, 3), Brush.rand(1, 3));
    return { sh, claw, veil, halo, band, low, arw, ring, disc };
  }
  function startWind(st, chained) {
    const half = st.hp <= MAXHP / 2;
    let a = st.n < 3 ? ['pL', 'tail', 'lift'][st.n] : GK.pick(['pL', 'pR', 'tail', 'lift']);
    if (st.n >= 3 && a === st.atk && Math.random() < 0.7) a = GK.pick(['pL', 'pR', 'tail', 'lift'].filter((x) => x !== a));
    st.atk = a; st.n++;
    if (!chained) st.combo = half && Math.random() < 0.65 ? 1 : 0;
    st.ts = 'wind'; st.tt = 0; st.dur = half ? rnd(0.6, 0.72) : rnd(0.82, 1.0);
    Sound.sfx.beat(true);
  }
  function resolve(st) {
    const ok = st.act && st.act.k === ATK[st.atk].need;
    st.hit = !ok;
    if (ok) { Sound.sfx.whoosh(); st.dodges++; GK.float(st, '躲开啦！', st.wx, GY - 340, '#2f6f3a'); return; }
    st.hits++; st.hurt = 0.8; st.shake = 0.5; st.flash = 0.45; st.combo = 0; st.act = null;
    Sound.sfx.bang(); GK.float(st, ATK[st.atk].hurt, WX, GY - 340, UI.RED);
    GK.addDots(st, WX, GY - 160, ['#c0392b', '#f1d79a', '#8a5a3a'], 14, 1.2);
    if (st.hits >= 3) { st.over = 'lose'; st.endT = 0; }
  }
  function punch(st) {
    if (st.punchT > 0 || st.over || st.ts === 'ko') return;
    if (st.ts !== 'pant' && st.act) return;
    st.punchT = 0.24;
    if (st.ts === 'pant') {
      st.act = null; st.hp--; st.flinch = 0.15; Sound.sfx.thunk();
      GK.addDots(st, st.tx - 110, GY - 150, ['#f6d77a', '#fff4c8', '#e08a3a'], 9);
      GK.float(st, GK.pick(['嘿！', '哈！', '着！']), st.tx - 90 + rnd(-40, 40), GY - 270, UI.RED);
      if (st.hp <= 0) { st.ts = 'ko'; st.tt = 0; st.over = 'win'; st.endT = 0; Sound.sfx.gong(); }
      else if (st.hp === MAXHP / 2) GK.float(st, '老虎发怒了，变快啦！', W / 2, 180, UI.RED);
    } else {
      Sound.sfx.click();
      if (st.whiff <= 0) { GK.float(st, '等它喘气再打！', WX + 90, GY - 340, '#7a5a3a'); st.whiff = 1.5; }
    }
  }
  function act(st, k) {
    if (st.over) return;
    if (k === 'P') return punch(st);
    if (st.act && st.ts !== 'wind') return;         // 出招中已经做了动作就不能改
    if (st.ts === 'pant' || st.ts === 'ko') return;
    st.act = { k, t: 0 }; Sound.sfx[k === 'U' ? 'jump' : 'turn']();
  }

  function think(st, dt) {
    st.tt += dt;
    const lerp = (to, s) => { st.tx += (to - st.tx) * Math.min(1, dt * s); st.ty += (GY - st.ty) * Math.min(1, dt * s); };
    if (st.ts === 'idle') { lerp(TX, 6); if (st.tt >= st.dur) startWind(st); }
    else if (st.ts === 'wind') { if (st.tt >= st.dur) { st.ts = 'strike'; st.tt = 0; st.hit = null; st.sx = st.tx; Sound.sfx.whoosh(); } }
    else if (st.ts === 'strike') {
      const a = st.atk, imp = IMP[a], k = Math.min(1, st.tt / imp);
      if (a === 'pL' || a === 'pR') { st.tx = st.sx + (ATK[a].land - st.sx) * k; st.ty = GY - Math.sin(Math.PI * k) * 250; }
      else if (a === 'tail') st.tx = st.sx + (620 - st.sx) * GK.ease(k);
      else st.tx = st.sx + (WX - st.sx) * k * 1.25;     // 掀：贴地冲过武松脚下
      if (st.hit === null && st.tt >= imp) resolve(st);
      if (st.tt >= imp + 0.28) {
        st.tt = 0;
        if (st.hit) { st.ts = 'back'; st.chain = false; st.gap = rnd(1.1, 1.5); }
        else if (st.combo > 0) { st.combo--; st.ts = 'back'; st.chain = true; }
        else { st.ts = 'pant'; st.dur = PANT; Sound.sfx.pop(); }
      }
    } else if (st.ts === 'pant') { lerp(PX, 8); if (st.tt >= st.dur) { st.ts = 'back'; st.tt = 0; st.chain = false; st.gap = st.hp <= MAXHP / 2 ? rnd(0.5, 0.8) : rnd(0.8, 1.3); } }
    else if (st.ts === 'back') {
      lerp(TX, 7);
      if (st.tt >= (st.chain ? 0.32 : 0.45)) { if (st.chain) startWind(st, true); else { st.ts = 'idle'; st.tt = 0; st.dur = st.gap; } }
    } else if (st.ts === 'ko') lerp(PX + 30, 4);
    // 武松的动作：前摇时摆好架势不计时，老虎出招后才开始计时
    if (st.act && st.ts !== 'wind') { st.act.t += dt; if (st.act.t > 0.7) st.act = null; }
  }

  const tagAt = (st) => [st.tx - 118, GY - 84];
  // 攻击落点：一块朱红水彩 + 小字，[标签x, 标签y]
  function drawZone(g, a, t) {
    if (a === 'pL' || a === 'pR') {
      const lx = ATK[a].land;
      g.drawImage(C.halo, lx - 170, GY + 15); g.drawImage(C.claw, lx - 130, GY + 40);
      return [lx, GY + 4];
    }
    if (a === 'tail') { g.drawImage(C.band, WX - 190 + Math.sin(t * 7) * 6, GY - 165); return [WX + 262, GY - 128]; }
    g.drawImage(C.low, WX - 160, GY + 40 - (Math.sin(t * 9) + 1) * 3);
    return [WX + 206, GY + 112];
  }
  // 从虎头朱印牵一条淡墨虚线到标签
  function drawLeader(g, from, to) {
    const [x0, y0] = [from[0] - 40, from[1]], [x1, y1] = [to[0] + 44, to[1] - 4];
    g.save(); g.strokeStyle = 'rgba(160,48,34,0.55)'; g.lineWidth = 2.2; g.lineCap = 'round'; g.setLineDash([2, 9]);
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 60, x1, y1); g.stroke();
    g.restore();
  }
  function drawPad(st, g, t) {
    const need = st.ts === 'wind' && st.n <= 4 ? ATK[st.atk].need : null, k = st.ts === 'wind' ? Math.min(1, st.tt / st.dur) : 0;
    for (const key in PAD) {
      const [cx, cy, label, letter] = PAD[key], b = box(key), on = st.act && st.act.k === key, dy = on ? 4 : 0;
      if (need === key) GK.glow(g, cx, cy, 82, '255,200,90', 0.35 + 0.25 * Math.sin(t * 10));
      UI.drawCard(g, b.x, b.y + dy, KW, KH, on ? '#e8c07a' : '#f1e3c0');
      if (need === key) { g.globalAlpha = 0.35 + 0.65 * k; g.drawImage(C.ring, b.x - 12, b.y - 12 + dy); g.globalAlpha = 1; }
      g.drawImage(C.arw[key][on ? 1 : 0], cx - 20, cy - 33 + dy);
      UI.text(g, label, cx, cy + 15 + dy, 19, { color: on ? '#24160c' : UI.INK });
      UI.text(g, letter, b.x + KW - 12, b.y + KH - 11 + dy, 13, { color: 'rgba(90,64,48,0.5)' });
    }
  }
  function drawPunch(st, g, t) {
    const pant = st.ts === 'pant', s = st.punchT > 0 ? 0.92 : pant ? 1.03 + 0.05 * Math.sin(t * 10) : 1;
    if (pant) GK.glow(g, SB.x, SB.y, 130, '255,120,80', 0.35 + 0.3 * Math.sin(t * 12));
    g.save(); g.translate(SB.x, SB.y); g.scale(s, s); g.globalAlpha = pant ? 1 : 0.84;
    g.drawImage(C.disc, -80, -80);
    UI.text(g, '出拳', 0, -9, 36, { color: '#fff6e8', spacing: 2 });
    UI.text(g, '空格 · J', 0, 27, 15, { color: 'rgba(255,240,222,0.85)' });
    g.restore();
  }
  function drawTiger(st, g, t) {
    const a = st.atk, x = st.tx + (st.flinch > 0 ? 14 : 0);
    let i = 3, size = 360, y = st.ty, rot = 0, sy = 1;
    if (st.ts === 'wind') {             // 前摇：压低身子、抖动，扑之前往那一边歪
      const k = Math.min(1, st.tt / st.dur), shake = Math.sin(t * 60) * 3 * k;
      sy = 1 - 0.12 * k; y += shake * 0.3;
      if (a === 'pL' || a === 'pR') rot = (a === 'pL' ? -1 : 1) * 0.08 * k;
      if (a === 'lift') rot = -0.16 * k;
      g.save(); g.translate(shake, 0);
      GK.glow(g, x, GY - 110, 170, '220,60,40', 0.18 + 0.2 * k);
      GK.fit(g, 'tiger', 3, x, y, size, { sy, rot }) || GK.stub(g, x, y - 100, 160, '#e0943a', '虎');
      if (a === 'tail') {   // 尾巴高高翘起，一道红色横扫的弧线
        g.strokeStyle = `rgba(184,57,42,${0.3 + 0.5 * k})`; g.lineWidth = 10; g.lineCap = 'round';
        g.beginPath(); g.arc(x + 120, GY - 220, 60 + Math.sin(t * 18) * 8, -2.6, -0.2); g.stroke();
      }
      // 虎头上的朱印：这一招叫什么，弹出来
      const [sx, sy2] = tagAt(st), pop = 0.6 + 0.4 * backOut(st.tt / 0.18);
      GK.glow(g, sx, sy2, 74, '235,90,60', 0.16 + 0.22 * k);
      UI.seal(g, ATK[a].tag, sx, sy2, 72, { scale: pop, rot: -0.06, alpha: 0.96 });
      g.restore();
      return;
    }
    if (st.ts === 'strike') {
      if (a === 'pL' || a === 'pR') { i = 4; size = 400; y = st.ty + 10; }
      else if (a === 'tail') { rot = Math.sin(st.tt * 30) * 0.08; }
      else { rot = -0.22; y = GY + 6; }
      GK.fit(g, 'tiger', i, x, y, size, { rot }) || GK.stub(g, x, y - 100, 160, '#e0943a', '扑');
      if (a === 'tail' && st.tt < IMP.tail + 0.1) {        // 扫尾的风
        g.strokeStyle = 'rgba(120,80,40,0.45)'; g.lineWidth = 6;
        for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(x - 40, GY - 30 - j * 14, 150 + j * 20, Math.PI * 0.9, Math.PI * 1.15); g.stroke(); }
      }
      return;
    }
    if (st.ts === 'pant' || st.ts === 'ko') {
      const b = Math.sin(t * 9) * 4;
      GK.fit(g, 'tiger', 5, x, y + 4, 330, { sy: 1 + b * 0.006 }) || GK.stub(g, x, y - 100, 160, '#e0943a', '晕');
      if (st.ts === 'pant') {           // 头上冒汗气：可以打了
        const k = 1 - st.tt / st.dur;
        GK.bar(g, x - 70, GY - 300, 140, 14, k, '#e0a040');
        UI.text(g, '快打它！', x, GY - 330 + Math.sin(t * 8) * 3, 30, { color: UI.RED, stroke: 'rgba(255,250,235,0.95)', strokeW: 7 });
      }
      return;
    }
    GK.fit(g, 'tiger', 3, x, y + Math.sin(t * 3) * 2, size) || GK.stub(g, x, y - 100, 160, '#e0943a', '虎');
  }
  function drawWu(st, g, t) {
    const a = st.act && st.act.k, at = st.act ? st.act.t : 0;
    let i = 0, y = GY, size = 290;
    if (st.punchT > 0) i = 1, size = 330;
    else if (a === 'D') i = 2, size = 250;
    else if (a === 'U') y = GY - Math.sin(Math.PI * Math.min(1, at / 0.7)) * 170;
    if (st.hurt > 0) { g.save(); g.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t * 30)); }
    GK.fit(g, 'tiger', i, st.wx, y + 4, size) || GK.stub(g, st.wx, y - 120, 120, '#8a5a3a', '武');
    if (st.hurt > 0) g.restore();
  }

  return {
    create: () => ({ hp: MAXHP, hits: 0, dodges: 0, n: 0, ts: 'idle', tt: 0, dur: 1.6, atk: null, combo: 0, act: null, tx: TX, ty: GY, sx: TX, wx: WX, punchT: 0, hurt: 0, flinch: 0, shake: 0, flash: 0, whiff: 0, kd: {}, time: 0 }),
    update(st, dt, inp, g, t) {
      C = C || cache();
      // ---- 输入 ----
      if (!st.over && dt > 0) {
        for (const k in KEYS) { const on = !!(inp.keys && inp.keys[k]); if (on && !st.kd[k]) act(st, KEYS[k]); st.kd[k] = on; }
        for (const k of [' ', 'Enter']) { const on = !!(inp.keys && inp.keys[k]); if (on && !st.kd[k]) act(st, 'P'); st.kd[k] = on; }
        if (inp.pressed) {
          let used = false;
          for (const k in PAD) if (UI.hit(box(k), inp.x, inp.y)) { act(st, k); used = true; }
          if (!used && (Math.hypot(inp.x - SB.x, inp.y - SB.y) < SB.r + 8 || (Math.abs(inp.x - st.tx) < 190 && inp.y > GY - 290 && inp.y < GY + 20))) act(st, 'P');
        }
      }
      // ---- 推进 ----
      if (dt > 0) {
        st.time += dt;
        if (!st.over || st.over === 'win') think(st, dt);
        for (const k of ['punchT', 'hurt', 'flinch', 'shake', 'flash', 'whiff']) st[k] = Math.max(0, st[k] - dt);
        const a = st.act && st.act.k;
        const tw = st.punchT > 0 ? Math.max(WX, st.tx - 250) : a === 'L' ? WX - 170 : a === 'R' ? WX + 170 : st.hurt > 0 ? WX - 40 : WX;
        st.wx += (tw - st.wx) * Math.min(1, dt * 16);
      }
      // ---- 画 ----
      GK.bg(g, 'tiger');
      g.save(); if (st.shake) g.translate(rnd(-10, 10) * st.shake, rnd(-6, 6) * st.shake);
      g.drawImage(C.veil, 0, 0);
      // 前摇提示：攻击落点（扑的爪印 / 扫上身的弧带 / 脚下的挑痕）
      let zone = null;
      if (st.ts === 'wind') {
        g.globalAlpha = 0.35 + 0.65 * Math.min(1, st.tt / st.dur);
        zone = drawZone(g, st.atk, t);
        g.globalAlpha = 1;
      }
      // 精灵按中心定位，脚底在 GY 下方约 120 / 90，影子跟着脚
      g.drawImage(C.sh, st.wx - 110, GY + 100, 220, 44);
      g.drawImage(C.sh, st.tx - 150, GY + 62, 300, 56);
      if (st.tx < st.wx) { drawTiger(st, g, t); drawWu(st, g, t); } else { drawWu(st, g, t); drawTiger(st, g, t); }
      g.restore();
      // 落点标签和牵线画在人物上面，不被挡住
      if (zone && !st.over) {
        const k = Math.min(1, st.tt / st.dur);
        g.globalAlpha = Math.min(1, 0.3 + 1.4 * k);
        drawLeader(g, tagAt(st), zone);
        UI.text(g, ATK[st.atk].zone, zone[0], zone[1], 26, { color: UI.RED, stroke: 'rgba(255,250,235,0.95)', strokeW: 7 });
        g.globalAlpha = 1;
      }
      if (st.flash) { g.fillStyle = `rgba(200,40,30,${st.flash * 0.35})`; g.fillRect(0, 0, W, H); }
      GK.dots(g, st, dt, 300);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      // ---- HUD ----
      UI.drawCard(g, W / 2 - 200, 24, 400, 58, '#fbf3df');
      UI.text(g, '老虎', W / 2 - 150, 53, 26, { color: UI.INK });
      GK.bar(g, W / 2 - 112, 42, 290, 22, st.hp / MAXHP, st.hp <= MAXHP / 2 ? '#c0392b' : '#e08a2a');
      UI.drawCard(g, 40, 24, 200, 58, '#fbf3df');
      UI.text(g, '武松', 82, 53, 24, { color: UI.INK });
      GK.hearts(g, 3 - st.hits, 3, 132, 53);
      // ---- 按钮 ----
      drawPad(st, g, t);
      drawPunch(st, g, t);
      // ---- 结束 ----
      if (st.over) {
        st.endT += dt;
        if (st.over === 'win') {
          if (st.endT < 0.1 && dt > 0) GK.addDots(st, st.tx, GY - 150, ['#f6d77a', '#fff4c8', '#c0392b'], 30, 1.4);
          UI.text(g, '打虎英雄！', W / 2, 250, 60, { color: UI.RED, stroke: 'rgba(255,250,235,0.95)', strokeW: 9 });
          if (st.endT > 1.4) { st.stars = st.hits === 0 ? 3 : st.hits === 1 ? 2 : 1; return 'win'; }
        } else if (st.endT > 1.1) return 'lose';
      }
    },
  };
})();
