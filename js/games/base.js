// 小游戏公共部分：背景、纸纹、HUD、飘字
const Games = {};
const GK = (() => {
  const W = 1280, H = 720;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

  function bg(g, gid) {
    const im = Assets.get(Assets.gameBg(gid));
    if (im) g.drawImage(im, 0, 0, W, H);
  }
  function finish(g) {
    g.globalCompositeOperation = 'multiply'; g.drawImage(Book.paper, 0, 0); g.globalCompositeOperation = 'source-over';
    g.drawImage(Book.frame, 0, 0);
  }
  // 顶部居中的计分卡
  function hud(g, text) {
    UI.drawCard(g, W / 2 - 170, 24, 340, 54, '#fbf3df');
    UI.text(g, text, W / 2, 51, 28, { color: UI.INK });
  }
  function hearts(g, n, max, x = 64, y = 52) {
    for (let i = 0; i < max; i++) UI.icon(g, i < n ? 'heart' : 'heartE', x + i * 40, y, 0.8);
  }
  // 剩下的星：漏掉 / 绊倒 / 溜走一次少一颗
  function stars(g, n, max = 3, x = 64, y = 52) {
    for (let i = 0; i < max; i++) UI.icon(g, i < n ? 'star' : 'starE', x + i * 40, y, 0.8);
  }
  // 水彩进度条
  function bar(g, x, y, w, h, p, color) {
    g.fillStyle = 'rgba(90,64,48,0.18)';
    g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
    g.fillStyle = color;
    g.globalAlpha *= 0.85;
    g.beginPath(); g.roundRect(x, y, Math.max(h, w * Math.min(1, Math.max(0, p))), h, h / 2); g.fill();
    g.globalAlpha /= 0.85;
    g.strokeStyle = 'rgba(70,48,32,0.6)'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.stroke();
  }
  function glow(g, x, y, r, rgb, a = 1) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  }
  // 飘字：对 / 错 / 提示
  function float(st, text, x, y, color = UI.INK) { (st.floats = st.floats || []).push({ text, x, y, color, t: 0 }); }
  function drawFloats(g, st, dt) {
    if (!st.floats) return;
    for (const f of st.floats) {
      f.t += dt;
      g.globalAlpha = Math.max(0, 1 - f.t / 1.1);
      UI.text(g, f.text, f.x, f.y - f.t * 50, 30, { color: f.color, stroke: 'rgba(255,250,235,0.9)', strokeW: 6 });
    }
    g.globalAlpha = 1;
    st.floats = st.floats.filter((f) => f.t < 1.1);
  }
  // 精灵居中绘制，长边缩到 size；没有这张精灵时返回 false，由游戏自己画个替身
  function fit(g, gid, i, x, y, size, o = {}) {
    const m = (SPRITES[gid] || [])[i];
    if (!m) return false;
    return Assets.draw(g, gid, i, x, y, (size * m.h) / Math.max(m.w, m.h), { ay: 0.5, ...o });
  }
  // 替身：一团水彩 + 一个字
  const stubs = {};
  function stub(g, x, y, size, color, label) {
    const k = color + size;
    if (!stubs[k]) {
      Brush.seed(size * 3 + color.length);
      const c = Brush.canvas(size + 20, size + 20);
      Brush.watercolor(c.getContext('2d'), Brush.ellipse(size / 2 + 10, size / 2 + 10, size / 2, size / 2, 16), color, { layers: 12, alpha: 0.2, amp: 0.25 });
      stubs[k] = c;
    }
    g.drawImage(stubs[k], x - size / 2 - 10, y - size / 2 - 10);
    if (label) UI.text(g, label, x, y, size * 0.42, { color: UI.INK });
  }
  // 计分卡下面一行小字：三星条件
  function starTip(g, text, y = 98) {
    UI.icon(g, 'star', W / 2 - [...text].length * 10 - 22, y, 0.5);
    UI.text(g, text, W / 2 + 6, y, 20, { color: '#6a4a30', stroke: 'rgba(251,243,223,0.92)', strokeW: 5 });
  }
  function dots(g, st, dt, grav) { st.dots = UI.drawDots(g, st.dots || [], dt, grav); }
  function addDots(st, x, y, colors, n, speed) { st.dots = (st.dots || []).concat(UI.burst(x, y, colors, n, speed)); }

  return { W, H, rnd, pick, ease, bg, finish, hud, hearts, stars, bar, glow, float, drawFloats, fit, stub, starTip, dots, addDots };
})();
