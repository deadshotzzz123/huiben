// 岳家军守城（画）：字卡、敌人、弹道和特效、金牌、手牌栏、右侧信息栏、敌人介绍弹窗
const YJD = (() => {
  const { C, R, S, OX, OY, TROOP, LV_COL, HEROES, FOES, BOSSES, SKILL_DESC, MAPS } = YJ;
  const L = YJL, W = 1280, H = 720;
  const cache = {};
  // 一张米黄纸片上写一个毛笔字；lv 决定边框颜色（白绿蓝紫金），hero 金边，red 朱红边
  function tile(ch, lv, kind, size = S - 10) {
    const key = [ch, lv, kind, size].join();
    if (cache[key]) return cache[key];
    Brush.seed(ch.charCodeAt(0) + lv * 13 + size);
    const c = Brush.canvas(size + 16, size + 16), g = c.getContext('2d');
    const p = Brush.deform(Brush.rect(8, 8, size, size, 28), 2, 0.015);
    g.fillStyle = 'rgba(50,30,15,0.22)'; Brush.fillPoly(g, p.map(([x, y]) => [x + 2, y + 4]));
    const bgc = kind === 'foe' ? '#efe4cf' : kind === 'elite' ? '#f4ddd2' : kind === 'boss' ? '#f3dfb4' : kind === 'hero' ? '#fbefc8' : kind === 'red' ? '#f8e0d6' : LV_COL[lv - 1] || '#f6efe0';
    g.fillStyle = bgc; Brush.fillPoly(g, p);
    Brush.watercolor(g, Brush.rect(14, 14, size - 12, size - 12, 30), bgc, { layers: 8, alpha: 0.18, amp: 0.15, edge: false });
    const edge = kind === 'hero' || kind === 'boss' ? '#b8892a' : kind === 'elite' || kind === 'red' ? '#b8392a' : kind === 'foe' ? '#5a4030' : ['#6a5440', '#4f8a3a', '#3f6fa8', '#8a4fb0', '#c9962a'][lv - 1];
    Brush.ink(g, p, { closed: true, width: lv >= 3 || kind === 'hero' || kind === 'boss' ? 3.2 : 2, jitter: 0.3, color: edge, alpha: 0.95 });
    if (kind === 'hero' || lv >= 4) Brush.ink(g, Brush.deform(Brush.rect(13, 13, size - 10, size - 10, 28), 1, 0.01), { closed: true, width: 1, jitter: 0.2, color: edge, alpha: 0.6 });
    const ink = kind === 'red' ? '#b8392a' : kind === 'hero' || kind === 'boss' ? '#7a4a10' : kind === 'elite' ? '#8a2a1a' : '#2a1d14';
    UI.text(g, ch, 8 + size / 2, 8 + size / 2 + 2, size * (kind === 'boss' ? 0.5 : 0.64), { color: ink, seed: ch.charCodeAt(0) });
    return (cache[key] = c);
  }
  function drawTile(g, ch, lv, kind, x, y, o = {}) {
    const sz = o.size || S - 10, im = tile(ch, lv, kind, sz);
    g.save(); g.translate(x, y);
    if (o.rot) g.rotate(o.rot);
    if (o.sc) g.scale(o.sc, o.sc);
    if (o.alpha !== undefined) g.globalAlpha *= o.alpha;
    if (o.gray) g.filter = 'grayscale(1) brightness(0.85)';
    g.drawImage(im, -sz / 2 - 8, -sz / 2 - 8);
    g.restore();
    if (lv > 1 && (kind === 'troop' || kind === 'hero') && !o.noLv) UI.text(g, String(lv), x + sz / 2 - 9, y - sz / 2 + 12, 20, { color: ['', '#4f8a3a', '#3f6fa8', '#8a4fb0', '#c9962a'][lv - 1] || UI.INK, stroke: 'rgba(255,250,235,0.95)', strokeW: 5 });
  }
  // 固定分辨率只缓存一次；手牌放大、拖动透明度不生成新 canvas。
  let shovelCard = null;
  function drawShovel(g, x, y, o = {}) {
    if (!shovelCard) {
      shovelCard = Brush.canvas(86, 86);
      const p = shovelCard.getContext('2d');
      p.drawImage(tile(' ', 1, 'troop', 70), 0, 0);
      p.translate(43, 43); p.rotate(-0.55);
      p.lineJoin = p.lineCap = 'round';
      p.strokeStyle = '#513b27'; p.lineWidth = 9;
      p.beginPath(); p.moveTo(0, -17); p.lineTo(0, 14); p.stroke();
      p.strokeStyle = '#bc874c'; p.lineWidth = 5; p.stroke();
      p.lineWidth = 4; p.beginPath(); p.roundRect(-9, -29, 18, 14, 4); p.stroke();
      p.strokeStyle = '#435464'; p.lineWidth = 2;
      p.fillStyle = '#9cabb6'; p.beginPath(); p.moveTo(-13, 9); p.lineTo(13, 9);
      p.lineTo(12, 23); p.quadraticCurveTo(9, 31, 0, 35); p.quadraticCurveTo(-9, 31, -12, 23); p.closePath(); p.fill(); p.stroke();
      p.fillStyle = '#e3edf0'; p.beginPath(); p.moveTo(-9, 12); p.lineTo(-2, 12); p.lineTo(-2, 29); p.lineTo(-8, 23); p.closePath(); p.fill();
      p.strokeStyle = '#647684'; p.lineWidth = 3; p.beginPath(); p.moveTo(0, 7); p.lineTo(0, 23); p.stroke();
    }
    const sc = ((o.size ?? S - 10) / 70) * (o.sc ?? 1);
    g.save(); g.translate(x, y); g.scale(sc, sc); g.globalAlpha *= o.alpha ?? 1;
    g.drawImage(shovelCard, -43, -43); g.restore();
  }
  const kindOf = (cd) => (cd.t === 'troop' ? 'troop' : cd.t === 'hero' ? 'hero' : cd.t === 'red' ? 'red' : 'troop');
  const SUPPORT = {
    岳母: { col: '#ae3f2f', text: '攻击↑', icon: 'atk' },
    宗泽: { col: '#267f8b', text: '攻速↑', icon: 'speed' },
    李娃: { col: '#56813a', text: '补给', icon: 'bun' },
    王佐: { col: '#86549e', text: '易伤', icon: 'weak' },
  };
  function supportMark(g, h, t) {
    const b = SUPPORT[h.h.name]; if (!b) return;
    const x = h.x, y = h.y - S / 2 + 2, pulse = (Math.sin(t * 3) + 1) / 2;
    g.save(); g.translate(x, y); g.strokeStyle = b.col; g.fillStyle = '#fff8e8'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(-36, -10, 72, 20, 7); g.fill(); g.stroke();
    g.fillStyle = b.col; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.text, 10, 0);
    g.translate(-22, 0); g.lineWidth = 2;
    if (b.icon === 'atk') {
      line(g, 0, 6, 0, -6); line(g, -5, -1, 0, -6); line(g, 0, -6, 5, -1); line(g, -5, 6, 5, 6);
    } else if (b.icon === 'speed') {
      for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * 5 - 3, -5); g.lineTo(i * 5 + 1, 0); g.lineTo(i * 5 - 3, 5); g.stroke(); }
    } else if (b.icon === 'bun') {
      g.fillStyle = '#f3dfae'; g.beginPath(); g.ellipse(0, 2, 8, 5, 0, Math.PI, Math.PI * 2); g.lineTo(8, 5); g.lineTo(-8, 5); g.closePath(); g.fill(); g.stroke();
      line(g, -3, -2, 0, 1); line(g, 3, -2, 1, 1);
    } else {
      g.beginPath(); g.moveTo(-6, -5); g.lineTo(6, -5); g.lineTo(5, 2); g.lineTo(0, 7); g.lineTo(-5, 2); g.closePath(); g.stroke();
      line(g, 1, -5, -2, 0); line(g, -2, 0, 2, 2);
    }
    g.restore();
    // 常驻细环表示增益，不生成逐帧 FX 或文字位图缓存。
    g.save(); g.strokeStyle = b.col; g.globalAlpha *= 0.18 + pulse * 0.12; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, h.y + 22, S * (0.82 + pulse * 0.08), 13 + pulse * 3, 0, 0, Math.PI * 2); g.stroke(); g.restore();
  }
  function line(g, x0, y0, x1, y1) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  function flame(g, x, y, size, phase) {
    g.save(); g.translate(x, y); g.scale(size, size);
    g.fillStyle = '#d94a20'; g.beginPath(); g.moveTo(-7, 5);
    g.quadraticCurveTo(-12, -2, -4, -12); g.lineTo(-2, -4);
    g.quadraticCurveTo(5 + Math.sin(phase) * 3, -12, 3, -21);
    g.quadraticCurveTo(18, -5, 8, 5); g.closePath(); g.fill();
    g.fillStyle = '#ffdb65'; g.beginPath(); g.moveTo(-3, 5); g.quadraticCurveTo(-5, 0, 2, -9); g.quadraticCurveTo(8, 0, 4, 5); g.closePath(); g.fill(); g.restore();
  }

  // ---------- 棋盘底图：路、荒地、山石、高台、水和船 ----------
  let boardKey = '', board = null;
  function boardCanvas(G) {
    const key = G.map + '|' + G.cells.flat().map((c) => c.t[0] + (c.treasure ? 'T' : '')).join('');
    if (key === boardKey) return board;
    boardKey = key; Brush.seed(900 + G.map);
    board = Brush.canvas(W, H);
    const g = board.getContext('2d');
    // 整块棋盘先铺一层淡淡的草地，让荒地、空地都像长在地上
    Brush.watercolor(g, Brush.rect(OX - 6, OY - 6, C * S + 12, R * S + 12, 60), '#a8b878', { layers: 10, alpha: 0.12, amp: 0.05, edge: false });
    // 路：沿路线画一条连续的土路（宽一点的土黄 + 浅一点的路心 + 两边断续墨线），城墙格另外画砖
    g.lineCap = g.lineJoin = 'round';
    for (const p of G.paths) {
      g.strokeStyle = 'rgba(160,120,78,0.55)'; g.lineWidth = S * 0.9;
      g.beginPath(); p.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      g.strokeStyle = 'rgba(226,196,148,0.75)'; g.lineWidth = S * 0.72; g.stroke();
      for (let i = 0; i < 26; i++) { const [x, y] = YJL.pos(p, Math.random() * p.len); g.fillStyle = 'rgba(120,90,60,0.25)'; g.beginPath(); g.ellipse(x + (Math.random() - 0.5) * S * 0.6, y + (Math.random() - 0.5) * S * 0.5, 3, 2, 0, 0, 7); g.fill(); }
    }
    for (const cl of G.cells.flat()) {
      const x = OX + cl.c * S, y = OY + cl.r * S;
      if (cl.t === 'path') continue;
      if (cl.t === 'wall') {
        g.fillStyle = 'rgba(150,140,120,0.85)'; g.fillRect(x + 2, y + 8, S - 4, S - 16);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) Brush.ink(g, Brush.rect(x + 4 + j * 25 + (i % 2) * 12, y + 10 + i * 20, 22, 18, 10), { closed: true, width: 1, jitter: 0.3, color: '#4a3a2a', alpha: 0.5 });
      } else if (cl.t === 'water' || cl.t === 'boat') {
        Brush.watercolor(g, Brush.rect(x, y, S, S, 30), '#7fb0c8', { layers: 8, alpha: 0.32, amp: 0.1, edge: false });
        for (let i = 0; i < 3; i++) Brush.ink(g, [[x + 10, y + 20 + i * 22], [x + 30, y + 16 + i * 22], [x + 50, y + 20 + i * 22], [x + 70, y + 16 + i * 22]], { width: 1, jitter: 0.4, color: '#3f6f88', alpha: 0.35 });
        if (cl.t === 'boat') { g.fillStyle = 'rgba(150,100,60,0.85)'; g.beginPath(); g.moveTo(x + 6, y + 30); g.lineTo(x + S - 6, y + 30); g.lineTo(x + S - 16, y + S - 14); g.lineTo(x + 16, y + S - 14); g.closePath(); g.fill(); Brush.ink(g, [[x + 6, y + 30], [x + S - 6, y + 30], [x + S - 16, y + S - 14], [x + 16, y + S - 14]], { closed: true, width: 1.6, jitter: 0.3, color: '#3a2418' }); }
      } else if (cl.t === 'waste') {
        // 荒地：一块杂草丛生的地，铲开才能放兵
        const p = Brush.deform(Brush.rect(x + 5, y + 5, S - 10, S - 10, 24), 1, 0.03);
        g.fillStyle = 'rgba(122,138,86,0.42)'; Brush.fillPoly(g, p);
        Brush.watercolor(g, p, '#6f8a4a', { layers: 6, alpha: 0.16, amp: 0.18, edge: false });
        for (let i = 0; i < 6; i++) { const gx = x + 12 + ((i * 37) % (S - 24)), gy = y + 18 + ((i * 23) % (S - 30)); Brush.ink(g, [[gx, gy + 12], [gx - 4, gy], [gx, gy + 12], [gx + 5, gy + 1]], { width: 1.1, jitter: 0.3, color: '#4a6a2a', alpha: 0.7 }); }
        Brush.ink(g, p, { closed: true, width: 1, jitter: 0.4, gaps: true, color: '#4a5a2a', alpha: 0.35 });
      } else if (cl.t === 'rock') {
        const p = Brush.deform(Brush.ellipse(x + S / 2, y + S / 2 + 4, S * 0.38, S * 0.3, 14), 2, 0.06);
        g.fillStyle = 'rgba(130,124,112,0.85)'; Brush.fillPoly(g, p);
        Brush.watercolor(g, p, '#8a8478', { layers: 6, alpha: 0.18, amp: 0.15, edge: false });
        Brush.ink(g, p, { closed: true, width: 2, jitter: 0.4, color: '#3a342c', alpha: 0.75 });
        Brush.ink(g, [[x + 28, y + 36], [x + 42, y + 46], [x + 52, y + 40]], { width: 1.2, jitter: 0.3, color: '#3a342c', alpha: 0.5 });
      } else {
        // 空地 / 高台：米黄纸块，四周细墨线
        const p = Brush.deform(Brush.rect(x + 5, y + 5, S - 10, S - 10, 24), 1, 0.015);
        g.fillStyle = 'rgba(252,246,230,0.9)'; Brush.fillPoly(g, p);
        Brush.watercolor(g, p, cl.t === 'high' ? '#e8c07a' : '#f1e2bf', { layers: 6, alpha: 0.16, amp: 0.1, edge: false });
        Brush.ink(g, p, { closed: true, width: 1.4, jitter: 0.3, color: '#5a4030', alpha: 0.6 });
        if (cl.t === 'high') { UI.text(g, '台', x + S - 16, y + 16, 14, { color: '#8a5a1a' }); }
      }
      if (cl.treasure && (cl.t === 'waste' || cl.t === 'rock')) { GK.glow(g, x + S / 2, y + S / 2, S * 0.4, '255,215,120', 0.35); Brush.ink(g, Brush.rect(x + 8, y + 8, S - 16, S - 16, 20), { closed: true, width: 2, jitter: 0.3, gaps: true, color: '#d9a62a', alpha: 0.9 }); }
    }
    // 城门：每条路的终点，一座带门楼的小城门
    for (const p of G.paths) {
      const [x, y] = p.pts[p.pts.length - 1];
      g.fillStyle = 'rgba(150,140,120,0.95)'; g.fillRect(x - 34, y - 46, 50, 92);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) Brush.ink(g, Brush.rect(x - 32 + j * 24 + (i % 2) * 8, y - 44 + i * 22, 22, 20, 10), { closed: true, width: 0.9, jitter: 0.2, color: '#4a3a2a', alpha: 0.45 });
      g.fillStyle = '#7a2a1a'; g.beginPath(); g.moveTo(x - 24, y + 46); g.lineTo(x - 24, y - 4); g.quadraticCurveTo(x - 9, y - 24, x + 6, y - 4); g.lineTo(x + 6, y + 46); g.closePath(); g.fill();
      g.fillStyle = '#5a3a2a'; g.beginPath(); g.moveTo(x - 46, y - 46); g.lineTo(x - 9, y - 70); g.lineTo(x + 28, y - 46); g.closePath(); g.fill();
      Brush.ink(g, [[x - 46, y - 46], [x - 9, y - 70], [x + 28, y - 46]], { width: 2.4, jitter: 0.3, color: '#2a1810' });
      Brush.ink(g, Brush.rect(x - 34, y - 46, 50, 92, 20), { closed: true, width: 2, jitter: 0.3, color: '#2a1810', alpha: 0.8 });
    }
    return board;
  }

  // ---------- 场上 ----------
  function drawBoard(g, G, t) {
    g.drawImage(boardCanvas(G), 0, 0);
    // 选中/拖着卡时：能放的格子亮一下
    if (G.drag) for (const cl of G.cells.flat()) {
      const ok = G.drag.card.t === 'shovel' ? cl.t === 'waste' || cl.t === 'rock' : G.drag.card.t === 'ling' ? !!cl.medal : L.buildable(cl, G.drag.card) && (!cl.card || L.canMerge(cl.card, G.drag.card) || cl.card !== G.drag.card);
      if (ok) { g.fillStyle = 'rgba(233,178,58,0.18)'; g.fillRect(OX + cl.c * S + 4, OY + cl.r * S + 4, S - 8, S - 8); }
    }
    // 范围圈：拖着兵/点中的兵
    const sel = G.sel;
    if (sel && sel.card && (sel.card.t === 'troop' || sel.card.t === 'hero')) ring(g, G, sel, sel.card);
    // 字卡
    for (const cl of G.cells.flat()) {
      const cd = cl.card; if (!cd || (G.drag && G.drag.from === cl)) continue;
      const x = L.cx(cl.c), y = L.cy(cl.r), a = cl.anim / 0.3;
      const wob = Math.sin(a * Math.PI) * 0.12 * (cl.face || 1);
      const shift = cd.t === 'troop' && (cd.ch === '刀' || cd.ch === '骑' || cd.ch === '枪') ? Math.sin(a * Math.PI) * 10 * (cl.face || 1) : 0;
      drawTile(g, cd.ch, cd.lv, kindOf(cd), x + shift, y - Math.sin(a * Math.PI) * 6, { rot: wob, gray: cl.stun > 0 || !!cl.medal });
      if (cl.stun > 0) for (let i = 0; i < 3; i++) UI.icon(g, 'star', x - 20 + i * 20 + Math.sin(t * 6 + i) * 3, y - 40, 0.35);
      if (cl.wound > 0) { g.strokeStyle = '#5a3a20'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 10, y - 30); g.lineTo(x + 28, y - 10); g.stroke(); }
    }
    // 英雄：两半之间的金色连接 + 名字 + 较低那半提醒
    for (const h of G.heroList) {
      const x = h.x, y = h.y;
      GK.glow(g, x, y, S * 0.95, '255,210,120', 0.18 + 0.08 * Math.sin(t * 3));
      g.strokeStyle = '#c9962a'; g.lineWidth = 3; g.beginPath(); g.roundRect(x - S + 3, y - S / 2 + 3, S * 2 - 6, S - 6, 10); g.stroke();
      UI.text(g, h.h.name, x, y + S / 2 - 6, 15, { color: '#7a4a10', stroke: 'rgba(255,248,225,0.95)', strokeW: 4 });
      supportMark(g, h, t);
      if (h.L.card.lv !== h.Rt.card.lv) { const low = h.L.card.lv < h.Rt.card.lv ? h.L : h.Rt; g.globalAlpha = 0.4 + 0.4 * Math.sin(t * 6); g.strokeStyle = UI.RED; g.lineWidth = 3; g.strokeRect(OX + low.c * S + 6, OY + low.r * S + 6, S - 12, S - 12); g.globalAlpha = 1; }
    }
  }
  function ring(g, G, cl, cd) {
    let r = 0, x = L.cx(cl.c), y = L.cy(cl.r);
    if (cd.t === 'troop') r = TROOP[cd.ch].range * S;
    const h = G.heroList.find((hh) => hh.L === cl || hh.Rt === cl);
    if (h) { r = Math.max(h.h.range * S, S * 1.5); x = h.x; }
    if (!r) return;
    g.save(); g.fillStyle = 'rgba(184,57,42,0.08)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.setLineDash([10, 8]); g.strokeStyle = 'rgba(184,57,42,0.7)'; g.lineWidth = 2.5; g.stroke(); g.restore();
  }
  function drawFoes(g, G, t) {
    const list = G.foes.filter((f) => !f.dead && f.x > OX - 10).sort((a, b) => a.y - b.y);
    for (const f of list) {
      const boss = f.k === 'BOSS', elite = !boss && FOES[f.k].elite;
      const bob = Math.abs(Math.sin(t * (f.k === '马' ? 14 : 8) + f.d * 0.05)) * 4;
      if (boss) GK.glow(g, f.x, f.y, 70, f.rage ? '255,90,60' : '255,200,120', 0.4);
      if (f.slowT > 0) { g.fillStyle = 'rgba(120,160,220,0.35)'; g.beginPath(); g.ellipse(f.x, f.y + 26, 26, 8, 0, 0, Math.PI * 2); g.fill(); }
      const sz = boss ? 72 : elite ? 58 : 48;
      if (boss) {
        // boss：头像大圆章 + 底下一块写全名的金边牌子
        const im = SPRITES.yuejia && SPRITES.yuejia[12 + f.bi];
        g.save(); if (f.hurt > 0) g.filter = 'brightness(1.5)';
        if (!(im && GK.fit(g, 'yuejia', 12 + f.bi, f.x, f.y - 14 - bob, 96))) drawTile(g, f.name[0], 1, 'boss', f.x, f.y - bob, { size: sz });
        g.restore();
        UI.drawCard(g, f.x - 40, f.y + 30 - bob, 80, 26, '#f3dfb4');
        UI.text(g, f.name, f.x, f.y + 43 - bob, 18, { color: '#7a2a10' });
      } else {
        g.save(); if (f.hurt > 0) g.filter = 'brightness(1.5)';
        drawTile(g, f.k, 1, elite ? 'elite' : 'foe', f.x, f.y - bob, { size: sz, rot: Math.sin(t * 5 + f.d) * 0.05 });
        g.restore();
      }
      if (f.t && f.t.guardOn > 0) { g.strokeStyle = '#7a8a9a'; g.lineWidth = 6; g.beginPath(); g.arc(f.x + 26, f.y, 34, -1, 1); g.stroke(); }
      if (f.shieldHp > 0) { g.strokeStyle = 'rgba(233,178,58,0.85)'; g.lineWidth = 4; g.beginPath(); g.arc(f.x, f.y, 46, 0, Math.PI * 2); g.stroke(); }
      if (f.burn > 0) for (let i = 0; i < 3; i++) flame(g, f.x - 16 + i * 16, f.y + 16, 0.7 + Math.sin(t * 9 + i) * 0.12, t * 8 + i);
      if (f.weakT > 0) {
        g.save(); g.strokeStyle = '#86549e'; g.lineWidth = 2; g.setLineDash([4, 3]);
        g.beginPath(); g.ellipse(f.x, f.y + 27, 28, 9, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
        line(g, f.x + sz / 2, f.y - 7, f.x + sz / 2, f.y + 7);
        line(g, f.x + sz / 2 - 4, f.y + 2, f.x + sz / 2, f.y + 7);
        line(g, f.x + sz / 2 + 4, f.y + 2, f.x + sz / 2, f.y + 7); g.restore();
      }
      if (f.stun > 0) for (let i = 0; i < 2; i++) UI.icon(g, 'star', f.x - 10 + i * 20, f.y - sz / 2 - 10, 0.3);
      if (!boss) {
        GK.bar(g, f.x - 22, f.y - sz / 2 - 12, 44, 6, Math.max(0, Math.min(1, f.hp / f.max)), elite ? '#b8392a' : '#d8473a');
        // 血量持续变化，直接画整串数字，不缓存数值，也不逐字分配测量数组。
        g.save(); g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const hp = `${Math.max(0, Math.ceil(f.hp))}/${Math.ceil(f.max)}`;
        const w = Math.min(88, Math.max(44, g.measureText(hp).width + 8)), hy = f.y + sz / 2 + 9;
        g.fillStyle = 'rgba(255,248,231,0.94)'; g.beginPath(); g.roundRect(f.x - w / 2, hy - 7, w, 14, 4); g.fill();
        g.fillStyle = '#63392b'; g.fillText(hp, f.x, hy, w - 6); g.restore();
      }
    }
  }
  function drawShots(g, G) {
    for (const s of G.shots) {
      if (s.done || !Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
      g.save(); g.translate(s.x, s.y); g.rotate(s.ang || 0);
      const long = s.k === 'snipe', fire = s.k === 'fire', len = long ? 46 : 28;
      g.lineCap = 'round';
      if (long) {
        for (let i = 0; i < 3; i++) {
          g.strokeStyle = i ? 'rgba(74,153,180,0.35)' : 'rgba(61,125,159,0.65)'; g.lineWidth = i ? 2 : 4;
          line(g, -len - 60 + i * 14, (i - 1) * 4, -12, (i - 1) * 2);
        }
      }
      if (fire) {
        g.fillStyle = '#e76c28'; g.beginPath(); g.moveTo(10, -5); g.lineTo(-48, 0); g.lineTo(10, 5); g.closePath(); g.fill();
        GK.glow(g, 8, 0, 16, '255,145,45', 0.7);
      }
      g.strokeStyle = '#795334'; g.lineWidth = long ? 3 : 2; line(g, -len, 0, 9, 0);
      g.fillStyle = long ? '#a9d7e4' : '#e1e7e7'; g.strokeStyle = '#344f5e'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(16, 0); g.lineTo(5, -5); g.lineTo(7, 0); g.lineTo(5, 5); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = s.k === 'multi' ? '#5f986b' : long ? '#5e9fc1' : '#faf3d8';
      for (let side = -1; side <= 1; side += 2) {
        g.beginPath(); g.moveTo(-len + 1, 0); g.lineTo(-len - 6, side * 7); g.lineTo(-len + 5, side * 6); g.lineTo(-len + 13, 0); g.closePath(); g.fill(); g.stroke();
        line(g, -len + 3, side * 2, -len, side * 5);
      }
      if (fire) { g.rotate(Math.PI / 2); flame(g, 0, -8, 0.65, s.x * 0.1); }
      g.restore();
    }
  }
  const FX_LIFE = { slash: 0.35, thrust: 0.35, charge: 0.55, sweep: 0.5, hammers: 0.55, maces: 0.45, armor: 0.45, quake: 0.5, knife: 0.65, axe: 0.6 };
  const fxLife = (e) => FX_LIFE[e.k] || 0.35;
  function horse(g, stride) {
    g.fillStyle = '#795237'; g.strokeStyle = '#483320'; g.lineWidth = 3; g.lineJoin = 'round';
    g.beginPath(); g.ellipse(-3, -7, 22, 11, -0.12, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(8, -13); g.lineTo(17, -33); g.lineTo(21, -39); g.lineTo(24, -31); g.lineTo(34, -23); g.lineTo(31, -16); g.lineTo(22, -20); g.lineTo(18, -2); g.closePath(); g.fill(); g.stroke();
    line(g, -23, -10, -36, -17); line(g, -36, -17, -41, -9);
    for (let i = 0; i < 4; i++) {
      const x = i < 2 ? -17 : 12, kick = Math.sin(stride + i * 2) * 12;
      line(g, x, 0, x + kick, 13); line(g, x + kick, 13, x + kick + (i % 2 ? 8 : -8), 20);
    }
    g.fillStyle = '#b63e2b'; g.fillRect(-13, -18, 20, 9);
    g.strokeStyle = '#dfc278'; g.lineWidth = 2; line(g, 24, -25, 7, -12);
    g.fillStyle = '#fff3cc'; g.beginPath(); g.arc(25, -27, 1.5, 0, Math.PI * 2); g.fill();
  }
  function drawFx(g, G, dt = 0) {
    const advance = Number.isFinite(dt) && dt > 0;
    for (const e of G.fx) {
      if (advance) e.t += dt;
      const k = Math.max(0, Math.min(1, e.t / fxLife(e)));
      if (k >= 1) continue;
      g.save(); g.globalAlpha *= Math.min(1, (1 - k) * 1.8); g.lineCap = g.lineJoin = 'round';
      if (e.k === 'slash' || e.k === 'sweep') {
        const wide = e.k === 'sweep', r = wide ? e.r * (0.7 + k * 0.3) : 25 + (e.lv || 1) * 3;
        g.translate(e.x, e.y); g.rotate(e.ang || 0);
        g.strokeStyle = wide ? '#a96722' : '#a84230'; g.lineWidth = wide ? 18 : 9;
        g.beginPath(); g.ellipse(0, 0, r, r * (wide ? 0.62 : 1), 0, -1.35 + k * 0.5, 1.2 + k * 0.5); g.stroke();
        g.strokeStyle = '#fff1bd'; g.lineWidth = wide ? 11 : 5; g.stroke();
        g.strokeStyle = '#ffffff'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(0, 0, r + 6, r * (wide ? 0.62 : 1) + 5, 0, -1 + k * 0.5, 0.9 + k * 0.5); g.stroke();
      }
      else if (e.k === 'thrust' || e.k === 'armor') {
        const armor = e.k === 'armor', dx = e.x1 - e.x, dy = e.y1 - e.y, d = Math.hypot(dx, dy), tip = d * Math.min(1, 0.25 + k * 3);
        g.translate(e.x, e.y); g.rotate(Math.atan2(dy, dx));
        g.strokeStyle = armor ? '#c6a343' : '#749aac'; g.lineWidth = armor ? 5 : 2;
        line(g, 0, 0, tip + 16, 0);
        g.strokeStyle = '#62472e'; g.lineWidth = 3; line(g, Math.max(0, tip - 75), 0, tip, 0);
        g.fillStyle = armor ? '#f7dc7e' : '#dbeaf0'; g.strokeStyle = '#3d6072'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(tip + 23, 0); g.lineTo(tip - 2, -5); g.lineTo(tip + 3, 0); g.lineTo(tip - 2, 5); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = armor ? '#b8392a' : '#7397ab'; g.lineWidth = 2;
        line(g, tip - 6, 2, tip - 18, 10); line(g, 8, -7, tip - 20, -7);
        if (armor) for (let i = 0; i < 5; i++) {
          const a = i * 1.25, r = 9 + k * 32;
          g.save(); g.translate(d + Math.cos(a) * r, Math.sin(a) * r); g.rotate(a + k * 2);
          g.fillStyle = '#7d91a4'; g.strokeStyle = '#354d61'; g.fillRect(-4, -7, 8, 14); g.strokeRect(-4, -7, 8, 14); g.restore();
        }
      }
      else if (e.k === 'charge') {
        const dx = e.x1 - e.x, dy = e.y1 - e.y, p = Math.min(1, k * 1.7), face = dx < 0 ? -1 : 1;
        for (let i = 0; i < 6; i++) {
          const q = p * i / 6, px = e.x + dx * q, py = e.y + dy * q + 20;
          g.fillStyle = 'rgba(163,125,79,0.28)'; g.beginPath(); g.ellipse(px, py, 9 + k * 14, 5 + k * 5, 0, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#806040'; g.lineWidth = 2;
          g.beginPath(); g.arc(px, py - (i % 2) * 9, 4, 0, Math.PI); g.stroke();
        }
        g.translate(e.x + dx * p, e.y + dy * p); g.scale(face * 0.85, 0.85); horse(g, k * 20);
      }
      else if (e.k === 'hammers' || e.k === 'maces') {
        const hammer = e.k === 'hammers', impact = Math.min(1, k * 3);
        g.translate(e.x, e.y);
        g.strokeStyle = hammer ? '#a87835' : '#497a92'; g.lineWidth = 3;
        g.beginPath(); g.ellipse(0, 18, (hammer ? 65 : 42) * (0.15 + k), 22 * (0.15 + k), 0, 0, Math.PI * 2); g.stroke();
        for (let side = -1; side <= 1; side += 2) {
          g.save(); g.translate(side * (hammer ? 22 : 12), -26 + impact * 20); g.rotate(side * (0.8 - impact * 1.2));
          g.strokeStyle = '#61442b'; g.lineWidth = 6; line(g, 0, 0, 0, 33);
          g.fillStyle = hammer ? '#e7bc58' : '#718c9d'; g.strokeStyle = hammer ? '#7b542c' : '#354d62'; g.lineWidth = 2;
          g.beginPath(); g.roundRect(hammer ? -15 : -5, -18, hammer ? 30 : 10, hammer ? 24 : 43, hammer ? 5 : 2); g.fill(); g.stroke();
          g.strokeStyle = '#fff0ba'; line(g, hammer ? -9 : -1, -13, hammer ? -9 : -1, hammer ? 1 : 20);
          if (!hammer) for (let j = 0; j < 5; j++) { g.strokeStyle = '#354d62'; line(g, -6, -12 + j * 8, 6, -12 + j * 8); }
          g.restore();
        }
        if (hammer) for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          g.strokeStyle = '#815533'; g.lineWidth = 2;
          line(g, Math.cos(a) * 17, 18 + Math.sin(a) * 8, Math.cos(a) * (30 + k * 35), 18 + Math.sin(a) * (15 + k * 15));
        }
      }
      else if (e.k === 'quake') { g.strokeStyle = '#8a5a2a'; g.lineWidth = 5; g.beginPath(); g.ellipse(e.x, e.y + 20, (e.big ? 170 : 70) * k, (e.big ? 70 : 28) * k, 0, 0, Math.PI * 2); g.stroke(); }
      else if (e.k === 'boom') {
        GK.glow(g, e.x, e.y, 70 * (0.5 + k), '255,140,50', 0.9);
        for (let i = 0; i < 5; i++) flame(g, e.x + Math.cos(i * 1.26) * k * 50, e.y + Math.sin(i * 1.26) * k * 30, 1 - k * 0.5, i + k * 9);
      }
      else if (e.k === 'heal') GK.glow(g, e.x, e.y, 90 * k, '120,220,120', 0.6);
      else if (e.k === 'rock' || e.k === 'bolt') { const px = e.x0 + (e.x1 - e.x0) * Math.min(1, k * 1.4), py = e.y0 + (e.y1 - e.y0) * Math.min(1, k * 1.4) - Math.sin(Math.min(1, k * 1.4) * Math.PI) * (e.k === 'rock' ? 80 : 10); g.fillStyle = e.k === 'rock' ? '#6a6050' : '#3b2a1f'; g.beginPath(); g.arc(px, py, e.k === 'rock' ? 9 : 4, 0, Math.PI * 2); g.fill(); }
      else if (e.k === 'knife' && e.pts.length > 1) {
        const travel = k * (e.pts.length - 1), seg = Math.min(e.pts.length - 2, Math.floor(travel)), p = travel - seg;
        const a = e.pts[seg], b = e.pts[seg + 1], px = a[0] + (b[0] - a[0]) * p, py = a[1] + (b[1] - a[1]) * p;
        g.strokeStyle = '#647d93'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath();
        for (let i = 0; i <= seg; i++) { const pt = e.pts[i]; if (i) g.lineTo(pt[0], pt[1]); else g.moveTo(pt[0], pt[1]); }
        g.lineTo(px, py); g.stroke(); g.setLineDash([]);
        for (let i = 1; i <= seg; i++) { g.beginPath(); g.arc(e.pts[i][0], e.pts[i][1], 9, 0, Math.PI * 2); g.stroke(); }
        g.translate(px, py); g.rotate(k * 28);
        g.strokeStyle = '#58728b'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 20, -2, 2); g.stroke();
        g.fillStyle = '#e2edf1'; g.beginPath(); g.moveTo(-23, -3); g.quadraticCurveTo(10, -17, 25, 0); g.quadraticCurveTo(6, 3, -11, 3); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = '#8a5735'; g.lineWidth = 5; line(g, -17, 0, -5, 0);
      }
      else if (e.k === 'axe') { g.fillStyle = 'rgba(184,57,42,0.35)'; g.fillRect(OX, OY + e.row * S, C * S, S); }
      g.restore();
    }
    if (advance) {
      let n = 0;
      for (const e of G.fx) if (e.t < fxLife(e)) G.fx[n++] = e;
      G.fx.length = n;
    }
    if (G.fog && G.fog.t > 0) { if (advance) G.fog.t = Math.max(0, G.fog.t - dt); for (let i = 0; i < 6; i++) GK.glow(g, G.fog.x + Math.sin(i * 2.1) * 60, G.fog.y + Math.cos(i * 1.7) * 50, 90, '235,235,240', 0.5 * Math.min(1, G.fog.t)); }
  }
  // 金牌：先是红圈+影子预警，落下后是黄封条+红印，数字是还要点几下
  function drawMedals(g, G, t) {
    for (const m of G.medals) {
      const x = L.cx(m.cl.c), y = L.cy(m.cl.r);
      if (m.done) { g.globalAlpha = Math.max(0, 1 - m.fade / 0.6); for (let i = 0; i < 6; i++) { g.fillStyle = '#e9c45a'; g.fillRect(x + Math.cos(i) * m.fade * 120, y + Math.sin(i * 2) * m.fade * 120, 10, 6); } g.globalAlpha = 1; continue; }
      if (m.warn > 0) {
        g.save(); g.setLineDash([8, 6]); g.strokeStyle = UI.RED; g.lineWidth = 3; g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 12);
        g.beginPath(); g.arc(x, y, S * 0.48, 0, Math.PI * 2); g.stroke(); g.restore();
        const fall = 1 - m.warn / (1.5 + (G.mod.warn || 0));
        g.globalAlpha = 0.25 + fall * 0.4; g.fillStyle = '#3b2a1f'; g.beginPath(); g.ellipse(x, y + 20, 26 * fall, 8 * fall, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
        continue;
      }
      const shake = m.crack > 0 ? Math.sin(t * 80) * 3 : 0;
      g.save(); g.translate(x + shake, y);
      g.fillStyle = m.iron ? '#6a6a70' : '#e3b23a'; g.strokeStyle = m.iron ? '#3a3a40' : '#8a5a10'; g.lineWidth = 3;
      g.beginPath(); g.roundRect(-30, -36, 60, 72, 8); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,248,220,0.9)'; g.fillRect(-26, -6, 52, 12);
      UI.seal(g, m.iron ? '铁' : '令', 0, -18, 26, { rot: 0.1 });
      const cracks = m.max - m.tap;
      g.strokeStyle = '#3b2a1f'; g.lineWidth = 1.5;
      for (let i = 0; i < Math.min(6, cracks); i++) { g.beginPath(); g.moveTo(-20 + i * 8, -30); g.lineTo(-14 + i * 8, -6 + (i % 2) * 10); g.lineTo(-18 + i * 8, 30); g.stroke(); }
      UI.text(g, String(m.tap), 0, 18, 26, { color: UI.RED, stroke: '#fff8e0', strokeW: 5 });
      g.restore();
      if (!m.iron) GK.bar(g, x - 30, y + 40, 60, 5, m.left / 8, '#d8473a');
    }
  }
  return { tile, drawTile, drawShovel, kindOf, drawBoard, drawFoes, drawShots, drawFx, drawMedals };
})();
