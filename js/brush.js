// 绘本笔触工具：宣纸纹理、水彩晕染、墨线、毛边纸、晕开式显现
const Brush = (() => {
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let R = rng(1);
  const seed = (s) => { R = rng(s); };
  const rand = (a = 0, b = 1) => a + (b - a) * R();
  const gauss = () => (R() + R() + R() - 1.5) / 1.5;

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w); c.height = Math.ceil(h);
    return c;
  }

  function ellipse(cx, cy, rx, ry, n = 18, rot = 0) {
    const p = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      p.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    return p;
  }
  function rect(x, y, w, h, step = 40) {
    const p = [];
    const edge = (x0, y0, x1, y1) => {
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
      for (let i = 0; i < n; i++) p.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
    };
    edge(x, y, x + w, y); edge(x + w, y, x + w, y + h); edge(x + w, y + h, x, y + h); edge(x, y + h, x, y);
    return p;
  }

  // 中点位移：水彩边缘的不规则感
  function deform(poly, depth, amp) {
    let p = poly;
    for (let d = 0; d < depth; d++) {
      const q = [];
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
        const k = gauss() * amp * len * 0.5;
        q.push(a, [(a[0] + b[0]) / 2 - (dy / len) * k, (a[1] + b[1]) / 2 + (dx / len) * k]);
      }
      p = q;
    }
    return p;
  }

  function path(ctx, p) {
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
    ctx.closePath();
  }
  function fillPoly(ctx, p) { path(ctx, p); ctx.fill(); }

  // 水彩：基础形先变形，再叠多层低透明度的二次变形，边缘留一圈颜料沉积
  function watercolor(ctx, poly, color, o = {}) {
    const layers = o.layers || 20, amp = o.amp ?? 0.8, alpha = o.alpha || 0.06;
    const base = deform(poly, 2, amp * 0.6);
    ctx.save();
    ctx.globalCompositeOperation = o.blend || 'source-over';
    ctx.fillStyle = color;
    for (let i = 0; i < layers; i++) {
      ctx.globalAlpha = alpha * rand(0.7, 1.3);
      fillPoly(ctx, deform(base, 3, amp));
    }
    if (o.edge !== false) {
      ctx.globalAlpha = o.edgeAlpha || 0.22;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      path(ctx, deform(base, 2, amp * 0.4));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 毛笔墨线：起收笔变细、轻微抖动，静态（不抖帧）
  function ink(ctx, pts, o = {}) {
    const w = o.width || 2.4, jit = o.jitter ?? 0.8, color = o.color || '#3a2a20', closed = !!o.closed;
    const src = closed ? [...pts, pts[0]] : pts;
    const dense = [];
    for (let i = 0; i < src.length - 1; i++) {
      const a = src[i], b = src[i + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
      for (let s = 0; s < steps; s++) dense.push([a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps]);
    }
    dense.push(src[src.length - 1]);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      let ox = 0, oy = 0;
      ctx.globalAlpha = (o.alpha || 1) * (pass === 0 ? 0.9 : 0.3);
      for (let i = 0; i < dense.length - 1; i++) {
        ox = ox * 0.7 + gauss() * jit;
        oy = oy * 0.7 + gauss() * jit;
        if (o.gaps && R() < 0.025) continue;
        const t = i / Math.max(1, dense.length - 1);
        const taper = o.taper === false ? 1 : Math.min(1, Math.sin(Math.PI * t) * 2.4 + 0.2);
        ctx.lineWidth = w * taper * rand(0.8, 1.1) * (pass ? 0.55 : 1);
        ctx.beginPath();
        ctx.moveTo(dense[i][0] + ox, dense[i][1] + oy);
        ctx.lineTo(dense[i + 1][0] + ox * 0.8, dense[i + 1][1] + oy * 0.8);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 宣纸：颗粒 + 纤维 + 淡色斑 + 暗角（multiply 叠在最上层）
  function paper(w, h) {
    const c = canvas(w, h), g = c.getContext('2d');
    const img = g.createImageData(w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = 255 - Math.abs(gauss()) * 13;
      d[i] = v; d[i + 1] = v - 1; d[i + 2] = v - 6; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 46; i++) {
      g.globalAlpha = 0.03;
      g.fillStyle = R() < 0.5 ? '#c9b48a' : '#e4d6b8';
      fillPoly(g, deform(ellipse(rand(0, w), rand(0, h), rand(80, 260), rand(50, 180), 10), 3, 1));
    }
    g.globalAlpha = 0.07;
    g.strokeStyle = '#8a7a60';
    g.lineWidth = 0.6;
    for (let i = 0; i < 900; i++) {
      const x = rand(0, w), y = rand(0, h), a = rand(0, Math.PI), l = rand(3, 14);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l + rand(-3, 3), x + Math.cos(a) * l * 2, y + Math.sin(a) * l * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    const vg = g.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, h * 1.05);
    vg.addColorStop(0, 'rgba(255,255,255,0)');
    vg.addColorStop(1, 'rgba(150,115,75,0.32)');
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);
    return c;
  }

  // 毛边纸遮罩：插画放进去，边缘像水彩洇开
  function deckle(w, h, m) {
    const c = canvas(w, h), g = c.getContext('2d');
    const base = rect(m, m, w - m * 2, h - m * 2, 60);
    g.fillStyle = '#fff';
    for (let i = 0; i < 7; i++) {
      g.globalAlpha = 0.16;
      fillPoly(g, deform(base, 4, 0.05 + i * 0.01));
    }
    g.globalAlpha = 1;
    fillPoly(g, deform(rect(m + 9, m + 9, w - m * 2 - 18, h - m * 2 - 18, 60), 4, 0.035));
    return c;
  }

  // 晕开式显现：一组随机水彩团，按各自延迟长大，直到铺满
  function bloom(w, h, n = 24) {
    const blobs = [];
    for (let i = 0; i < n; i++) {
      const unit = deform(ellipse(0, 0, 1, rand(0.7, 1), 14, rand(0, 3)), 3, 0.35);
      blobs.push({ x: rand(0, w), y: rand(0, h), r: rand(0.35, 0.6) * w, delay: rand(0, 0.55), unit });
    }
    blobs.push({ x: w / 2, y: h / 2, r: w * 0.75, delay: 0.5, unit: deform(ellipse(0, 0, 1, 0.8, 16), 3, 0.3) });
    return blobs;
  }
  function drawBloom(ctx, blobs, t, dur = 1.1) {
    ctx.fillStyle = '#fff';
    for (const b of blobs) {
      const p = Math.max(0, Math.min(1, (t - b.delay) / dur));
      if (p <= 0) continue;
      const e = 1 - Math.pow(1 - p, 3), r = b.r * e;
      ctx.globalAlpha = Math.min(1, p * 2.5);
      ctx.beginPath();
      ctx.moveTo(b.x + b.unit[0][0] * r, b.y + b.unit[0][1] * r);
      for (const q of b.unit) ctx.lineTo(b.x + q[0] * r, b.y + q[1] * r);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return { seed, rand, gauss, canvas, ellipse, rect, deform, path, fillPoly, watercolor, ink, paper, deckle, bloom, drawBloom };
})();
