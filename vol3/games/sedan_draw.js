// 花轿出门 · 画面部分（木地板、各种物件、老鼠洞、嫁妆、动静条、大猫），由 sedan.js 用到；sedan.js 会自动加载本文件
(() => {
  const SD = (window.SEDAN = window.SEDAN || {});
  const { ease } = GK;
  let OX, OY, BW, CS, pos, NAME, DW;
  const bind = () => ({ OX, OY, BW, CS, pos, NAME, DW } = SD.core);
  const TINT = { X: '#b07a45', L: '#8a5a32', B: '#dcb46a', P: '#9fb6c4', J: '#d8b98e', S: '#d0614c', M: '#efe0c0' };
  const cache = {};
  // 木地板（离屏缓存）：一行一块长木板，错缝、木纹、墨框
  function boardImg(n) {
    if (cache['b' + n]) return cache['b' + n];
    Brush.seed(1800 + n);
    const cs = CS(n), o = 30, c = Brush.canvas(BW + 60, BW + 60), g = c.getContext('2d');
    g.fillStyle = 'rgba(60,35,15,0.25)'; g.fillRect(o + 8, o + 10, BW, BW);
    Brush.watercolor(g, Brush.rect(o, o, BW, BW, 40), '#c99a62', { layers: 12, alpha: 0.16, amp: 0.03, edge: false });
    g.fillStyle = 'rgba(214,170,112,0.6)'; g.fillRect(o, o, BW, BW);
    for (let r = 0; r < n; r++) {
      g.fillStyle = r % 2 ? 'rgba(120,80,40,0.08)' : 'rgba(255,235,200,0.12)'; g.fillRect(o, o + r * cs, BW, cs);
      for (let k = 0; k < 3; k++) {
        const y = o + r * cs + cs * (0.25 + k * 0.25);
        g.strokeStyle = 'rgba(110,70,35,0.13)'; g.lineWidth = 1; g.beginPath(); g.moveTo(o + 3, y);
        for (let x = 0; x <= BW; x += 24) g.lineTo(o + x, y + Math.sin(x * 0.04 + r * 2 + k) * 2.5);
        g.stroke();
      }
      if (r) Brush.ink(g, [[o, o + r * cs], [o + BW, o + r * cs]], { width: 1.6, jitter: 0.4, color: '#6a4426', alpha: 0.45 });
      for (let x = ((r * 53) % 90) + cs; x < BW - 10; x += cs * 2.4) Brush.ink(g, [[o + x, o + r * cs + 3], [o + x, o + (r + 1) * cs - 3]], { width: 1.2, jitter: 0.3, color: '#6a4426', alpha: 0.35 });
    }
    Brush.ink(g, Brush.rect(o - 2, o - 2, BW + 4, BW + 4, 30), { closed: true, width: 4, jitter: 0.6, color: '#4a3020', alpha: 0.85 });
    return (cache['b' + n] = c);
  }
  // 每种块的底板：木箱有交叉撑，板凳有凳腿，竹筐/锅碗/米缸是浅色垫子
  function blockImg(k, w, h, cs) {
    const key = k + w + h + cs;
    if (cache[key]) return cache[key];
    Brush.seed(k.charCodeAt(0) * 7 + w * 3 + h);
    const pw = w * cs, ph = h * cs, m = 6, c = Brush.canvas(pw + 12, ph + 12), g = c.getContext('2d');
    const p = Brush.rect(m + 4, m + 4, pw - 8, ph - 8, 14), line = (a, b, wd, al) => Brush.ink(g, [a, b], { width: wd, jitter: 0.35, color: '#5a3a20', alpha: al });
    g.fillStyle = 'rgba(50,30,15,0.28)'; Brush.fillPoly(g, p.map(([x, y]) => [x + 3, y + 5]));
    Brush.watercolor(g, p, TINT[k], { layers: 9, alpha: 0.2, amp: 0.05, edge: false });
    g.fillStyle = TINT[k]; g.globalAlpha = k === 'X' || k === 'L' ? 0.62 : 0.32; Brush.fillPoly(g, p); g.globalAlpha = 1;
    if (k === 'X') for (let u = 0; u < w; u++) for (let v = 0; v < h; v++) {
      const x0 = m + u * cs + 10, y0 = m + v * cs + 10, s = cs - 20;
      line([x0, y0], [x0 + s, y0 + s], 2.6, 0.6); line([x0 + s, y0], [x0, y0 + s], 2.6, 0.6);
      Brush.ink(g, Brush.rect(x0 - 2, y0 - 2, s + 4, s + 4, 8), { closed: true, width: 1.3, jitter: 0.3, color: '#5a3a20', alpha: 0.45 });
    }
    if (k === 'L') {
      const hz = w > h, n = 3;
      for (let i = 1; i < n; i++) hz ? line([m + 8, m + 4 + (ph - 8) * i / n], [m + pw - 8, m + 4 + (ph - 8) * i / n], 1.3, 0.45) : line([m + 4 + (pw - 8) * i / n, m + 8], [m + 4 + (pw - 8) * i / n, m + ph - 8], 1.3, 0.45);
      g.fillStyle = 'rgba(60,35,20,0.75)';
      for (const [x, y] of hz ? [[m + 14, m + 12], [m + 14, m + ph - 12], [m + pw - 14, m + 12], [m + pw - 14, m + ph - 12]] : [[m + 12, m + 14], [m + pw - 12, m + 14], [m + 12, m + ph - 14], [m + pw - 12, m + ph - 14]]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
    }
    Brush.ink(g, p, { closed: true, width: 2, jitter: 0.35, color: '#3b2a1f', alpha: 0.8 });
    return (cache[key] = c);
  }
  function drawBlock(g, L, i, x, y, cs, a = 1) {
    const b = L.b[i], k = b.k, pw = b.w * cs, ph = b.h * cs, cx = x + pw / 2, cy = y + ph / 2;
    g.globalAlpha = a;
    if (k !== 'S' && k !== 'M') g.drawImage(blockImg(k, b.w, b.h, cs), x - 6, y - 6);
    if (k === 'S') {
      GK.glow(g, cx, cy, pw * 0.55, '255,120,90', 0.18);
      GK.fit(g, 'sedan', 0, cx, cy - 6, Math.min(pw * 0.95, ph * 1.55)) || GK.stub(g, cx, cy, ph, '#c0473a', '轿');
    } else if (k === 'M') GK.fit(g, 'sedan', 1, cx, cy, pw * 0.98) || GK.stub(g, cx, cy, pw * 0.8, '#e0b080', '猫');
    else if (k === 'B' || k === 'P' || k === 'J') {
      for (let u = 0; u < b.w; u++) for (let v = 0; v < b.h; v++) {
        const sx = x + u * cs + cs / 2, sy = y + v * cs + cs / 2;
        GK.fit(g, 'sedan', { B: 3, P: 4, J: 2 }[k], sx, sy, cs * 0.84) || GK.stub(g, sx, sy, cs * 0.6, TINT[k], NAME[k][0]);
      }
      if (k === 'J') { // 米缸的方向箭头
        const dx = b.ax === 'x' ? b.d : 0, dy = b.ax === 'y' ? b.d : 0, ax = cx + dx * cs * 0.36, ay = cy + dy * cs * 0.36;
        g.fillStyle = UI.RED; g.beginPath();
        g.moveTo(ax + dx * 12, ay + dy * 12); g.lineTo(ax - dy * 10 - dx * 4, ay + dx * 10 - dy * 4); g.lineTo(ax + dy * 10 - dx * 4, ay - dx * 10 - dy * 4); g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  function drawBoard(g, ls, t) {
    bind();
    const L = ls.L, s = ls.s, n = L.n, cs = CS(n), hy = OY + (L.row + 0.5) * cs;
    g.drawImage(boardImg(n), OX - 30, OY - 30);
    // 右墙上的老鼠洞 + 囍字
    g.fillStyle = '#2a1a10'; g.beginPath(); g.ellipse(OX + BW + 2, hy, 20, cs * 0.44, 0, 0, 7); g.fill();
    Brush.ink(g, Brush.ellipse(OX + BW + 2, hy, 22, cs * 0.46, 20), { closed: true, width: 2.5, jitter: 0.5, color: '#3b2a1f', alpha: 0.8 });
    UI.seal(g, '囍', OX + BW + 24, hy - cs * 0.72, 30, { rot: 0.12 });
    // 嫁妆
    L.dw.forEach((c, j) => {
      if ((s.d >> j) & 1) return;
      const x = OX + (c + 0.5) * cs, y = OY + (L.row + 0.5) * cs + Math.sin(t * 3 + j) * 3;
      GK.glow(g, x, y, cs * 0.55, '255,170,90', 0.35);
      GK.fit(g, 'sedan', 5 + (j % 3), x, y, cs * 0.66) || GK.stub(g, x, y, cs * 0.5, '#e0553a', DW[j % 3][0]);
    });
    // 大猫下一次翻到哪：一直画出虚线框和淡淡的猫影，框里有东西挡着就标红
    const nx = L.cat.length > 1 && !ls.exit ? SD.core.catNext(L, s) : null;
    if (nx) {
      const [x, y] = nx.at, x0 = OX + x * cs, y0 = OY + y * cs, cx = x0 + cs, cy = y0 + cs, soon = nx.left <= 2;
      for (const [u, v] of nx.blocked) { g.fillStyle = `rgba(200,60,40,${0.18 + 0.12 * Math.sin(t * 6)})`; g.fillRect(OX + u * cs + 3, OY + v * cs + 3, cs - 6, cs - 6); }
      g.save(); g.setLineDash([10, 7]); g.lineDashOffset = -t * 20;
      g.strokeStyle = nx.blocked.length ? UI.RED : soon ? '#c0582e' : 'rgba(90,64,48,0.7)'; g.lineWidth = soon ? 3.5 : 2.5;
      g.strokeRect(x0 + 5, y0 + 5, cs * 2 - 10, cs * 2 - 10); g.restore();
      GK.fit(g, 'sedan', 1, cx, cy, cs * 1.7, { alpha: soon ? 0.38 : 0.22 });
      UI.text(g, nx.blocked.length ? '被挡住了' : `${nx.left} 步后翻到这`, cx, y0 + 18, 17,
        { color: nx.blocked.length || soon ? UI.RED : '#6a4a30', stroke: 'rgba(251,243,223,0.92)', strokeW: 5 });
    }
    const order = L.b.map((_, i) => i).filter((i) => !ls.drag || i !== ls.drag.i);
    if (ls.drag) order.push(ls.drag.i);
    for (const i of order) {
      const b = L.b[i];
      let [x, y] = pos(L, s, i), a = 1, ox = 0, oy = 0;
      if (ls.drag && ls.drag.i === i) { if (b.ax === 'x') x = ls.drag.f; else y = ls.drag.f; }
      if (b.k === 'S' && ls.exit) { x += ease(ls.exit / 1.1) * 2.4; a = Math.max(0, 1 - Math.max(0, ls.exit - 0.5) * 1.6); }
      if (ls.shake && ls.shake.i === i) ox = Math.sin(ls.shake.t * 60) * 5 * ls.shake.t;
      if (b.k === 'M' && (ls.yawn > 0 || ls.wake)) { oy = -Math.abs(Math.sin(t * (ls.wake ? 18 : 8))) * (ls.wake ? 14 : 5); ox += ls.wake ? Math.sin(t * 40) * 4 : 0; }
      if (ls.hintI === i) GK.glow(g, OX + (x + b.w / 2) * cs, OY + (y + b.h / 2) * cs, cs * 1.1, '255,220,120', 0.5 + 0.3 * Math.sin(t * 6));
      if (ls.drag && ls.drag.i === i) { g.save(); g.shadowColor = 'rgba(40,20,10,0.35)'; g.shadowBlur = 14; }
      drawBlock(g, L, i, OX + x * cs + ox, OY + y * cs + oy, cs, a);
      if (ls.drag && ls.drag.i === i) g.restore();
      // 猫身上挂一个倒数牌：还有几步翻身
      if (b.k === 'M' && nx) {
        const bx = OX + (x + 2) * cs - 16, by = OY + y * cs + 16, soon = nx.left <= 2;
        g.fillStyle = soon ? UI.RED : '#fbf3df'; g.beginPath(); g.arc(bx, by, 15, 0, 7); g.fill();
        g.strokeStyle = '#5a3a20'; g.lineWidth = 2; g.stroke();
        UI.text(g, String(nx.left), bx, by + 1, 20, { color: soon ? '#fff6e8' : UI.INK, bold: true });
      }
    }
  }
  // 左边：大猫和动静条；右边：步数、嫁妆清单
  function drawPanels(g, ls, t) {
    bind();
    const L = ls.L, s = ls.s, z = Math.min(8, s.z);
    UI.drawCard(g, 70, 130, 230, 360, '#fbf3df');
    UI.text(g, '动静', 185, 160, 26, { color: '#8a6a4a' });
    const lvl = ls.wake ? 2 : z >= 6 ? 1 : 0, bob = Math.sin(t * (lvl ? 10 : 2)) * (lvl ? 4 : 1.5);
    {
      GK.glow(g, 185, 240, 70, lvl === 2 ? '255,120,80' : '255,220,170', 0.25 + lvl * 0.15);
      GK.fit(g, 'sedan', 1, 185, 232 + bob, 132, { sy: lvl ? 1.06 : 1 }) || GK.stub(g, 185, 240, 100, '#e0b080', '猫');
      UI.text(g, ['大猫睡得正香', '大猫打哈欠了！', '大猫醒啦！'][lvl], 185, 304, 20, { color: lvl ? UI.RED : '#6a4a30' });
      if (!lvl) for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; g.globalAlpha = Math.sin(k * Math.PI) * 0.8; UI.text(g, 'z', 232 + k * 26 + i * 4, 200 - k * 40, 16 + i * 4, { color: '#6a7a9a' }); }
      g.globalAlpha = 1;
    }
    // 八格动静条：竖着的八颗小铃铛，6 黄 8 红
    for (let i = 0; i < 8; i++) {
      const x = 105 + i * 23, y = 345, on = i < z, col = i >= 6 ? '#d0533a' : i >= 4 ? '#e8a24a' : '#9db58a';
      g.fillStyle = on ? col : 'rgba(90,64,48,0.15)';
      g.beginPath(); g.ellipse(x, y, 9, 13, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(60,40,25,0.6)'; g.lineWidth = 1.5; g.stroke();
    }
    g.strokeStyle = UI.RED; g.lineWidth = 2; g.beginPath(); g.moveTo(105 + 5.5 * 23, 326); g.lineTo(105 + 5.5 * 23, 364); g.stroke();
    UI.text(g, `${z} / 8`, 185, 384, 22, { color: z >= 6 ? UI.RED : UI.INK });
    UI.text(g, '竹筐+1  锅碗+2', 185, 420, 18, { color: '#8a6a4a' });
    UI.text(g, '推木箱 −1', 185, 446, 18, { color: '#3d6470' });
    if (L.cat.length > 1) {
      const nx = SD.core.catNext(L, s);
      UI.text(g, nx.blocked.length ? '虚线框被挡住，猫翻不过去' : nx.left === 1 ? '下一步大猫翻进虚线框！' : `再 ${nx.left} 步翻进虚线框`, 185, 474, 17,
        { color: nx.blocked.length || nx.left === 1 ? UI.RED : '#6a4a30' });
    }
    // 右栏
    UI.drawCard(g, 905, 130, 230, 360, '#fbf3df');
    UI.text(g, '步数', 1020, 160, 26, { color: '#8a6a4a' });
    UI.text(g, String(s.m), 1020, 205, 46, { color: s.m <= L.T ? UI.INK : UI.RED });
    UI.text(g, `目标 ${L.T} 步以内`, 1020, 248, 19, { color: '#8a6a4a' });
    if (L.dw.length) {
      UI.text(g, '嫁妆', 1020, 292, 24, { color: '#8a6a4a' });
      L.dw.forEach((_, j) => {
        const x = 1020 + (j - (L.dw.length - 1) / 2) * 76, got = (s.d >> j) & 1;
        g.globalAlpha = got ? 1 : 0.35;
        GK.fit(g, 'sedan', 5 + (j % 3), x, 345, 58) || GK.stub(g, x, 345, 40, '#e0553a', DW[j % 3][0]);
        g.globalAlpha = 1;
        UI.text(g, DW[j % 3], x, 390, 17, { color: got ? UI.RED : '#9a8a78' });
        if (got) UI.seal(g, '得', x + 22, 322, 22, { rot: 0.2 });
      });
    }
    UI.text(g, '拖动物件，让花轿', 1020, 430, 18, { color: '#8a6a4a' });
    UI.text(g, '钻进右边老鼠洞', 1020, 456, 18, { color: '#8a6a4a' });
  }
  SD.drawBoard = drawBoard; SD.drawPanels = drawPanels;
})();
