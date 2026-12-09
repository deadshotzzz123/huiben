// 书法字、纸卡、按钮、印章、小图标、彩点
const UI = (() => {
  const B = Brush;
  const FONT = 'Kai, "KaiTi", "STKaiti", serif', INK = '#3b2a1f', RED = '#b8392a';

  function jit(i) {
    const h = Math.sin((i + 1) * 12.9898) * 43758.5453;
    return h - Math.floor(h);
  }
  // 逐字绘制，每个字固定一点歪斜，像手写；reveal 控制显现的字数（可带小数，最后一个字淡入）
  function text(g, str, x, y, size, o = {}) {
    g.save();
    g.font = `${o.bold ? 'bold ' : ''}${size}px ${FONT}`;
    g.textBaseline = 'middle';
    const chars = [...str];
    const widths = chars.map((c) => g.measureText(c).width + (o.spacing || 0));
    const total = widths.reduce((a, b) => a + b, 0);
    let cx = o.align === 'left' ? x : o.align === 'right' ? x - total : x - total / 2;
    const reveal = o.reveal ?? Infinity;
    chars.forEach((c, i) => {
      const a = Math.max(0, Math.min(1, reveal - i));
      if (a > 0) {
        const r = jit(i + (o.seed || 0));
        g.save();
        g.globalAlpha *= a;
        g.translate(cx + widths[i] / 2, y + (r - 0.5) * size * 0.05 + (1 - a) * 4);
        g.rotate((r - 0.5) * 0.06);
        if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.strokeW || size * 0.16; g.lineJoin = 'round'; g.strokeText(c, -widths[i] / 2, 0); }
        if (o.shadow) { g.fillStyle = o.shadow; g.fillText(c, -widths[i] / 2 + 2, 3); }
        g.fillStyle = o.color || INK;
        g.fillText(c, -widths[i] / 2, 0);
        g.restore();
      }
      cx += widths[i];
    });
    g.restore();
    return total;
  }
  // 竖排
  function vtext(g, str, x, y, size, o = {}) {
    [...str].forEach((c, i) => text(g, c, x, y + i * size * (o.lead || 1.08), size, { ...o, seed: i * 7 }));
  }
  // 中文逐字折行，避免标点出现在行首
  function wrap(g, str, size, maxW) {
    g.save(); g.font = `${size}px ${FONT}`;
    const lines = []; let cur = '';
    for (const c of str) {
      if (g.measureText(cur + c).width > maxW && cur && !'，。！？、；：”）…—'.includes(c)) { lines.push(cur); cur = c; }
      else cur += c;
    }
    if (cur) lines.push(cur);
    g.restore();
    return lines;
  }

  // 字号自适应：从 size 往下缩，直到整行宽不超过 maxW
  function fit(g, str, size, maxW, min = 14) {
    g.save();
    let s = size;
    for (; s > min; s--) { g.font = `${s}px ${FONT}`; if (g.measureText(str).width <= maxW) break; }
    g.restore();
    return s;
  }

  const cache = {};
  // 手撕纸卡：底色 + 一层淡彩 + 毛笔边
  function card(w, h, color = '#fbf3df', o = {}) {
    const key = [w, h, color, o.edge].join();
    if (!cache[key]) {
      B.seed(w * 7 + h * 3 + color.length);
      const c = B.canvas(w + 30, h + 30), g = c.getContext('2d');
      const p = B.deform(B.rect(15, 15, w, h, 50), 2, 0.012);
      g.fillStyle = 'rgba(60,35,15,0.18)';
      B.fillPoly(g, p.map(([x, y]) => [x + 3, y + 5]));
      g.fillStyle = '#f8f0dc';
      B.fillPoly(g, p);
      B.watercolor(g, B.rect(22, 22, w - 14, h - 14, 50), color, { layers: 10, alpha: 0.13, amp: 0.12, edge: false });
      if (o.edge !== false) B.ink(g, p, { closed: true, width: 1.6, jitter: 0.35, gaps: true, color: '#5a4030', alpha: 0.75 });
      cache[key] = c;
    }
    return cache[key];
  }
  function drawCard(g, x, y, w, h, color, o) { g.drawImage(card(w, h, color, o), x - 15, y - 15); }

  let hover = { x: -1, y: -1 };
  const setHover = (x, y) => { hover = { x, y }; };
  const hit = (b, x, y) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  // 按钮：返回命中框；鼠标悬停时微微抬起
  function button(g, label, cx, cy, w, h, o = {}) {
    const b = { x: cx - w / 2, y: cy - h / 2, w, h };
    const up = hit(b, hover.x, hover.y) ? -3 : 0;
    drawCard(g, b.x, b.y + up, w, h, o.color || '#f1d79a');
    text(g, label, cx, cy + up + 1, o.size || 26, { color: o.textColor || INK });
    return b;
  }

  // 朱红印章：方框白字，可一到四字
  function seal(g, str, x, y, size, o = {}) {
    const key = 'seal' + str + size + (o.color || '');
    if (!cache[key]) {
      B.seed(str.length * 13 + size);
      const c = B.canvas(size + 12, size + 12), sg = c.getContext('2d');
      const p = B.deform(B.rect(6, 6, size, size, size / 3), 2, 0.04);
      sg.fillStyle = o.color || '#b8392a';
      B.fillPoly(sg, p);
      sg.globalCompositeOperation = 'destination-out';
      const chars = [...str];
      if (chars.length === 1) text(sg, chars[0], 6 + size / 2, 6 + size / 2, size * 0.72, { color: '#000' });
      else if (chars.length === 2) chars.forEach((ch, i) => text(sg, ch, 6 + size / 2, 6 + size * (0.27 + i * 0.47), size * 0.44, { color: '#000' }));
      else {
        // 竖排右起：右列 0、1，左列 2、3
        chars.forEach((ch, i) => text(sg, ch, 6 + size * (i < 2 ? 0.73 : 0.27), 6 + size * (0.28 + (i % 2) * 0.46), size * 0.42, { color: '#000' }));
      }
      for (let i = 0; i < 40; i++) { sg.globalAlpha = 0.5; sg.fillRect(B.rand(6, size + 6), B.rand(6, size + 6), B.rand(1, 3), B.rand(1, 3)); }
      cache[key] = c;
    }
    // grey：去色的版本也缓存一张，不在主画布上每帧跑 grayscale 滤镜（滤镜每次都要整屏中转，很慢）
    const gk = key + '|grey';
    if (o.grey && !cache[gk]) {
      const s = cache[key], c = B.canvas(s.width, s.height), cg = c.getContext('2d');
      cg.filter = 'grayscale(1)'; cg.drawImage(s, 0, 0);
      cache[gk] = c;
    }
    g.save(); g.translate(x, y); g.rotate(o.rot || 0);
    if (o.scale) g.scale(o.scale, o.scale);
    g.globalAlpha *= o.alpha ?? 0.92;
    g.drawImage(cache[o.grey ? gk : key], -size / 2 - 6, -size / 2 - 6);
    g.restore();
  }

  // 圆形纸钮（声音 / 翻页箭头）
  function roundButton(g, cx, cy, r, draw) {
    const b = { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };
    const up = hit(b, hover.x, hover.y) ? -3 : 0;
    const key = 'round' + r;
    if (!cache[key]) {
      B.seed(r * 5);
      const c = B.canvas(r * 2 + 16, r * 2 + 16), cg = c.getContext('2d');
      const p = B.deform(B.ellipse(r + 8, r + 8, r, r, 20), 2, 0.05);
      cg.fillStyle = 'rgba(60,35,15,0.2)';
      B.fillPoly(cg, p.map(([x, y]) => [x + 2, y + 4]));
      cg.fillStyle = '#f8f0dc';
      B.fillPoly(cg, p);
      B.watercolor(cg, B.ellipse(r + 8, r + 8, r * 0.85, r * 0.85, 16), '#f1d79a', { layers: 8, alpha: 0.12, amp: 0.2, edge: false });
      B.ink(cg, p, { closed: true, width: 1.5, jitter: 0.3, color: '#5a4030' });
      cache[key] = c;
    }
    g.drawImage(cache[key], cx - r - 8, cy - r - 8 + up);
    g.save(); g.translate(cx, cy + up); draw(g); g.restore();
    return b;
  }
  function speaker(g, muted) {
    g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-13, -6); g.lineTo(-6, -6); g.lineTo(3, -14); g.lineTo(3, 14); g.lineTo(-6, 6); g.lineTo(-13, 6); g.closePath(); g.fill();
    if (muted) {
      g.strokeStyle = RED;
      g.beginPath(); g.moveTo(8, -7); g.lineTo(20, 7); g.moveTo(20, -7); g.lineTo(8, 7); g.stroke();
    } else {
      g.beginPath(); g.arc(4, 0, 9, -0.8, 0.8); g.stroke();
      g.beginPath(); g.arc(4, 0, 16, -0.8, 0.8); g.stroke();
    }
  }
  function arrow(g, dir) {
    g.strokeStyle = INK; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-7 * dir, -12); g.lineTo(6 * dir, 0); g.lineTo(-7 * dir, 12); g.stroke();
  }

  // 小图标：heart / heartE（空心）/ star / lock
  function iconPoly(name) {
    const p = [];
    if (name === 'star' || name === 'starE') {
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 8 : 18; p.push([22 + Math.cos(a) * r, 22 + Math.sin(a) * r]); }
    } else {
      for (let i = 0; i < 24; i++) {
        const t = (i / 24) * Math.PI * 2;
        p.push([22 + 15 * Math.pow(Math.sin(t), 3), 21 - (12 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
      }
    }
    return p;
  }
  function icon(g, name, x, y, s = 1) {
    const key = 'icon' + name;
    if (!cache[key]) {
      B.seed(name.length * 31);
      const c = B.canvas(44, 44), cg = c.getContext('2d'), p = iconPoly(name);
      if (name !== 'heartE' && name !== 'starE') B.watercolor(cg, p, name === 'star' ? '#e9a93a' : '#d8473a', { layers: 14, alpha: 0.16, amp: 0.3 });
      B.ink(cg, p, { closed: true, width: 1.6, jitter: 0.3 });
      cache[key] = c;
    }
    g.save(); g.translate(x, y); g.scale(s, s);
    g.drawImage(cache[key], -22, -22);
    g.restore();
  }
  function lock(g, x, y, s = 1) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = INK; g.lineWidth = 3;
    g.beginPath(); g.arc(0, -6, 8, Math.PI, 0); g.stroke();
    g.fillStyle = '#c9a35a'; g.fillRect(-11, -6, 22, 17); g.strokeRect(-11, -6, 22, 17);
    g.restore();
  }

  // 彩点粒子
  function burst(x, y, colors, n = 14, speed = 1) {
    const cs = Array.isArray(colors) ? colors : [colors];
    return Array.from({ length: n }, () => {
      const a = Math.random() * Math.PI * 2, v = (80 + Math.random() * 180) * speed;
      return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 2.5 + Math.random() * 4, color: cs[(Math.random() * cs.length) | 0], life: 1, rot: Math.random() * 6 };
    });
  }
  function drawDots(g, ps, dt, grav = 320) {
    for (const p of ps) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += grav * dt; p.life -= dt * 1.3;
      if (p.life <= 0) continue;
      g.globalAlpha = Math.min(1, p.life * 1.5) * 0.85;
      g.fillStyle = p.color;
      g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * 0.7, p.rot + p.vx * 0.01, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    return ps.filter((p) => p.life > 0);
  }

  // 画框：外圈双墨线
  function frame(W, H) {
    B.seed(99);
    const c = B.canvas(W, H), g = c.getContext('2d');
    for (const [m, w] of [[10, 2.6], [17, 1.1]]) B.ink(g, B.rect(m, m, W - m * 2, H - m * 2, 80), { closed: true, width: w, jitter: 0.5, gaps: true, taper: false, color: '#4a3424', alpha: 0.85 });
    return c;
  }

  return { FONT, INK, RED, text, vtext, wrap, fit, card, drawCard, button, hit, setHover, seal, roundButton, speaker, arrow, icon, lock, burst, drawDots, frame };
})();
