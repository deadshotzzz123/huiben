// 画面氛围粒子：落叶、花瓣、羽毛、雪、雨、火星、金光、热浪、薄雾、祥云、尘土、星星、水光、闪电
const FX = (() => {
  const B = Brush, W = 1280, H = 720;
  const sprites = {};
  function make(kind) {
    if (sprites[kind]) return sprites[kind];
    const palettes = {
      leaves: ['#c8642e', '#d99a3a', '#a8452a', '#b8a040'],
      petals: ['#f2a6b4', '#f7c6cf', '#ffffff', '#eb8fa3'],
      feathers: ['#d8473a', '#3f7fb8', '#e9b23a', '#4f9a6a', '#ffffff'],
    };
    const list = [];
    B.seed(kind.length * 17);
    if (palettes[kind]) {
      for (const col of palettes[kind]) {
        const c = B.canvas(40, 40), g = c.getContext('2d');
        let p;
        if (kind === 'leaves') p = [[6, 20], [14, 10], [28, 8], [34, 20], [28, 30], [14, 30]];
        else if (kind === 'petals') p = B.ellipse(20, 20, 11, 7, 12);
        else p = [[4, 22], [12, 15], [26, 12], [36, 17], [26, 24], [12, 26]];
        B.watercolor(g, p, col, { layers: 10, alpha: 0.22, amp: 0.25 });
        if (kind !== 'petals') B.ink(g, [[6, 20], [34, 19]], { width: 0.9, jitter: 0.2, color: '#5a3a20', alpha: 0.6 });
        list.push(c);
      }
    } else {
      const c = B.canvas(64, 64), g = c.getContext('2d');
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      const col = { snow: '255,255,255', embers: '255,150,60', sparkle: '255,220,120', heat: '255,200,140', mist: '255,252,245', rain: '220,230,240', clouds: '255,255,255', dust: '200,160,110', stars: '235,240,255', water: '230,245,255' }[kind] || '255,255,255';
      grad.addColorStop(0, `rgba(${col},1)`); grad.addColorStop(0.4, `rgba(${col},0.55)`); grad.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
      list.push(c);
    }
    return (sprites[kind] = list);
  }

  const N = { leaves: 14, petals: 22, feathers: 10, snow: 90, rain: 70, embers: 34, sparkle: 26, heat: 10, mist: 7, clouds: 6, dust: 30, stars: 40, water: 30, lightning: 60 };
  let kind = null, ps = [], flash = 0, nextFlash = 3;
  function spawn(p, first) {
    const r = Math.random;
    p.x = r() * W; p.y = first ? r() * H : -30; p.s = 0.6 + r() * 0.8; p.a = r() * 6; p.va = (r() - 0.5) * 2; p.ph = r() * 6; p.i = (r() * 5) | 0;
    switch (kind) {
      case 'leaves': case 'petals': case 'feathers': p.vx = 20 + r() * 40; p.vy = 30 + r() * 40; break;
      case 'snow': p.vx = -10 + r() * 20; p.vy = 25 + r() * 45; p.s = 0.08 + r() * 0.16; break;
      case 'rain': case 'lightning': p.vx = -80; p.vy = 650 + r() * 300; p.s = 0.6 + r() * 0.6; break;
      case 'embers': p.y = first ? r() * H : H + 20; p.vx = -15 + r() * 30; p.vy = -(40 + r() * 70); p.s = 0.06 + r() * 0.1; break;
      case 'sparkle': p.y = r() * H; p.vx = 0; p.vy = -6; p.s = 0.12 + r() * 0.25; p.life = r(); break;
      case 'stars': p.y = r() * H * 0.6; p.vx = 0; p.vy = 0; p.s = 0.06 + r() * 0.14; break;
      case 'water': p.y = H * 0.55 + r() * H * 0.4; p.vx = 4 + r() * 8; p.vy = 0; p.s = 0.1 + r() * 0.2; break;
      case 'heat': p.y = first ? r() * H : H + 100; p.vx = 0; p.vy = -(18 + r() * 20); p.s = 4 + r() * 4; break;
      case 'mist': p.x = first ? r() * W : -500; p.y = 120 + r() * (H - 200); p.vx = 8 + r() * 12; p.vy = 0; p.s = 8 + r() * 6; break;
      case 'clouds': p.x = first ? r() * W : -500; p.y = 40 + r() * H * 0.45; p.vx = 14 + r() * 14; p.vy = 0; p.s = 6 + r() * 5; break;
      case 'dust': p.x = first ? r() * W : -30; p.y = H * 0.45 + r() * H * 0.55; p.vx = 60 + r() * 80; p.vy = -(5 + r() * 15); p.s = 0.1 + r() * 0.25; break;
    }
  }
  function set(k) {
    if (k === kind) return;
    kind = k; ps = [];
    if (!k || !N[k]) return;
    make(k);
    for (let i = 0; i < N[k]; i++) { const p = {}; spawn(p, true); ps.push(p); }
  }
  // 热浪、薄雾、祥云是几百像素的大块柔光，整屏混合很贵：先画在 1/4 尺寸的层上，再一次放大贴回去，看起来一样
  const SOFT = { heat: 1, mist: 1, clouds: 1 };
  let low = null;
  function draw(main, dt, t, alpha = 1) {
    if (!kind || !Settings.get('fx')) return;
    const list = sprites[kind];
    let g = main;
    if (SOFT[kind]) {
      if (!low) low = B.canvas(W / 4, H / 4);
      g = low.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W / 4, H / 4); g.setTransform(0.25, 0, 0, 0.25, 0, 0);
    }
    g.save();
    for (const p of ps) {
      p.x += (p.vx + Math.sin(t * 1.3 + p.ph) * (kind === 'snow' ? 12 : kind === 'rain' || kind === 'lightning' || kind === 'stars' ? 0 : 25)) * dt;
      p.y += p.vy * dt;
      p.a += p.va * dt;
      if (p.y > H + 40 || p.y < -140 || p.x > W + 520 || p.x < -540) spawn(p, false);
      if (kind === 'rain' || kind === 'lightning') {
        g.globalAlpha = 0.28 * alpha; g.strokeStyle = '#c8d4de'; g.lineWidth = 1.3 * p.s;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - 8, p.y - 34 * p.s); g.stroke();
        continue;
      }
      let a = 1;
      if (kind === 'sparkle') a = Math.max(0, Math.sin(t * 2 + p.ph * 3)) ** 3;
      if (kind === 'stars') a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.5 + p.ph * 5)) ** 2;
      if (kind === 'water') a = 0.5 * Math.max(0, Math.sin(t * 2.5 + p.ph * 4)) ** 4;
      if (kind === 'heat') a = 0.05;
      if (kind === 'mist') a = 0.16;
      if (kind === 'clouds') a = 0.22;
      if (kind === 'dust') a = 0.3;
      if (kind === 'embers') a = 0.5 + 0.5 * Math.sin(t * 6 + p.ph);
      if (kind === 'snow') a = 0.85;
      g.globalAlpha = a * alpha;
      const im = list[p.i % list.length], sz = 64 * p.s;
      if (kind === 'leaves' || kind === 'petals' || kind === 'feathers') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(p.s, p.s * (0.6 + 0.4 * Math.abs(Math.sin(t * 2 + p.ph))));
        g.drawImage(im, -20, -20); g.restore();
      } else {
        if (kind === 'embers' || kind === 'sparkle' || kind === 'stars' || kind === 'water') g.globalCompositeOperation = 'lighter';
        g.drawImage(im, p.x - sz / 2, p.y - sz / 2, sz, sz);
        g.globalCompositeOperation = 'source-over';
      }
    }
    // 电闪雷鸣：隔几秒白光一闪
    if (kind === 'lightning') {
      nextFlash -= dt;
      if (nextFlash <= 0) { flash = 0.35; nextFlash = 3 + Math.random() * 4; }
      if (flash > 0) {
        flash -= dt;
        g.globalAlpha = alpha * Math.max(0, flash / 0.35) * (Math.sin(flash * 60) > -0.3 ? 0.45 : 0.15);
        g.fillStyle = '#f4f6ff'; g.fillRect(0, 0, W, H);
      }
    }
    g.restore();
    if (g !== main) { main.save(); main.globalAlpha = 1; main.drawImage(low, 0, 0, W, H); main.restore(); }
  }
  return { set, draw };
})();
