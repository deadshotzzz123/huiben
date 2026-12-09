// 三个和尚 · 齐心救火（画面）：佛殿火焰、传水队、水桶、泼水、老鼠、顶部佛殿完好度和倒计时
const MKF = (() => {
  const { W, H, rnd } = GK;
  const { POST, HANDS, STASH, SPOTS, WELL, GOAL_T, STASH_MAX } = Games.monks.K;
  const RED = '#b8392a';

  // 一团火：三层水滴形火舌抖动，外面一圈暖光
  function flame(g, x, y, lv, t, seed) {
    const s = 0.55 + lv * 0.32;
    GK.glow(g, x, y - 20 * s, 70 * s, '255,140,40', 0.75);
    const layers = [['#d8452a', 1], ['#f08a2a', 0.72], ['#ffd860', 0.45]];
    g.save(); g.shadowColor = 'rgba(255,150,60,0.8)'; g.shadowBlur = 14; g.globalAlpha *= 0.92;
    for (let k = 0; k < 3; k++) {
      const dx = (k - 1) * 18 * s;
      for (const [col, sc] of layers) {
        const h = (62 + 16 * Math.sin(t * 9 + seed + k * 2)) * s * sc * (k === 1 ? 1.2 : 0.85);
        const w = 22 * s * sc;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(x + dx - w, y);
        g.quadraticCurveTo(x + dx - w * 1.1, y - h * 0.5, x + dx + Math.sin(t * 7 + seed + k) * 6 * s, y - h);
        g.quadraticCurveTo(x + dx + w * 1.1, y - h * 0.5, x + dx + w, y);
        g.closePath(); g.fill();
      }
    }
    g.restore();
  }
  function smoke(g, x, y, lv, t, seed) {
    for (let i = 0; i < 2 + lv; i++) {
      const k = ((t * 0.5 + i / (2 + lv) + seed) % 1);
      g.globalAlpha = 0.35 * (1 - k);
      g.fillStyle = '#5a5048';
      g.beginPath(); g.arc(x + Math.sin(seed + i * 2 + t) * 14, y - 60 - k * 110, 14 + k * 30, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  function bucket(g, x, y, size = 46) {
    if (!GK.fit(g, 'monks', 7, x, y, size)) GK.stub(g, x, y, size, '#8a5a2a', '桶');
    g.fillStyle = 'rgba(120,180,220,0.85)';
    g.beginPath(); g.ellipse(x, y - size * 0.28, size * 0.3, size * 0.07, 0, 0, Math.PI * 2); g.fill();
  }
  function bubble(g, x, y, text, col) {
    UI.drawCard(g, x - 68, y - 24, 136, 46, '#fffaf0');
    UI.text(g, text, x, y, 22, { color: col });
  }
  // 传水路线：井口到三个和尚手上，一条虚线串起来
  let ropeC = null;
  function rope() {
    if (ropeC) return ropeC;
    Brush.seed(515);
    ropeC = Brush.canvas(W, H);
    const cg = ropeC.getContext('2d');
    Brush.ink(cg, HANDS.concat([STASH]).map(([x, y]) => [x, y + 30]), { width: 3, jitter: 0.6, gaps: true, color: '#7a5a3a', alpha: 0.35 });
    return ropeC;
  }
  const segPos = (b) => {
    const a = HANDS[b.seg], c = b.seg < 3 ? HANDS[b.seg + 1] : [STASH[0], STASH[1] - 30], p = b.p;
    return [a[0] + (c[0] - a[0]) * p, a[1] + (c[1] - a[1]) * p - Math.sin(p * Math.PI) * 46];
  };

  function draw(g, st, dt, t) {
    g.save();
    if (st.shake > 0) g.translate(rnd(-4, 4), rnd(-3, 3));
    GK.bg(g, 'monks');
    g.fillStyle = 'rgba(248,240,220,0.18)'; g.fillRect(0, 0, W, H);
    // 着火越大，天越红
    const heat = st.fires.reduce((a, f) => a + f.lv, 0);
    if (heat) { g.fillStyle = `rgba(200,80,30,${Math.min(0.22, heat * 0.03)})`; g.fillRect(0, 0, W, 330); }
    for (const f of st.fires) smoke(g, SPOTS[f.i][0], SPOTS[f.i][1], f.lv, t, f.seed);
    for (const f of st.fires) flame(g, SPOTS[f.i][0], SPOTS[f.i][1], f.lv, t, f.seed);
    for (const s of st.steam) { g.globalAlpha = Math.max(0, 0.7 - s.t * 0.6); g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(s.x, s.y - s.t * 70, 20 + s.t * 30, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    // 老鼠
    for (const m of st.mice) {
      if (!GK.fit(g, 'monks', 6, m.x, m.y - 18, 84, { flip: m.vx < 0 && !m.flee ? true : m.flee && m.vx < 0 })) GK.stub(g, m.x, m.y - 18, 50, '#888', '鼠');
      if (!m.flee && st.scared < 2) { g.strokeStyle = RED; g.lineWidth = 3; g.globalAlpha = 0.5 + 0.4 * Math.sin(t * 8); g.beginPath(); g.arc(m.x, m.y - 18, 48, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
    }
    g.drawImage(rope(), 0, 0);
    if (!GK.fit(g, 'monks', 3, WELL[0], WELL[1] - 64, 150)) GK.stub(g, WELL[0], WELL[1] - 64, 120, '#8a8a8a', '井');
    // 水桶堆
    for (let i = 0; i < st.stash; i++) bucket(g, STASH[0] + (i % 3) * 34 - 20, STASH[1] - Math.floor(i / 3) * 34, 44);
    UI.text(g, `${st.stash} / ${STASH_MAX}`, STASH[0] + 14, STASH[1] + 40, 22, { color: st.stash ? '#2f6a8a' : '#8a6a4a', stroke: 'rgba(255,250,235,0.9)', strokeW: 5 });
    // 三个和尚
    POST.forEach((p, i) => {
      const m = st.monks[i], sleep = m.lazy === 'sleep', argue = m.lazy === 'argue';
      const jx = argue ? Math.sin(t * 30) * 3 : m.wob > 0 ? Math.sin(m.wob * 40) * 4 : 0;
      const bob = m.lazy ? 0 : Math.abs(Math.sin(t * 6 + i)) * 4 + (m.hand > 0 ? 6 : 0);
      g.fillStyle = 'rgba(60,40,25,0.22)'; g.beginPath(); g.ellipse(p.x, p.y, p.size * 0.32, 10, 0, 0, Math.PI * 2); g.fill();
      if (!GK.fit(g, 'monks', p.k, p.x + jx, p.y - p.size / 2 - bob, p.size, { rot: sleep ? -0.14 : 0, alpha: sleep ? 0.85 : 1 })) GK.stub(g, p.x, p.y - p.size / 2, 90, '#e8a040', '僧');
      if (m.lazy) {
        bubble(g, p.x + 6, p.y - p.size - 30, m.say, sleep ? '#5a6a8a' : RED);
        g.strokeStyle = '#e9b23a'; g.lineWidth = 4; g.globalAlpha = 0.45 + 0.4 * Math.sin(t * 7);
        g.beginPath(); g.ellipse(p.x, p.y - 4, p.size * 0.46, 18, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
        if (st.woke < 4) UI.text(g, '点我叫醒', i ? p.x : p.x + 120, i ? p.y + 30 : p.y - 30, 22, { color: '#a86a10', stroke: 'rgba(255,250,235,0.95)', strokeW: 5 });
      }
    });
    // 正在传的水桶
    for (const b of st.buckets) { const [x, y] = segPos(b); bucket(g, x, y, 40); }
    // 泼出去的水
    for (const w of st.throws) {
      const k = Math.min(1, w.t / 0.38), x = w.x0 + (w.x1 - w.x0) * k, y = w.y0 + (w.y1 - w.y0) * k - Math.sin(k * Math.PI) * 120;
      for (let j = 0; j < 5; j++) { g.fillStyle = j % 2 ? 'rgba(140,196,228,0.9)' : 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x - j * 9 * (w.x1 > w.x0 ? 1 : -1), y + j * 5, 12 - j * 2, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
    GK.dots(g, st, dt); GK.drawFloats(g, st, dt);
    GK.finish(g);
    hud(g, st, t);
    if (st.end) {
      const k = Math.min(1, st.endT * 2);
      g.globalAlpha = k;
      UI.text(g, st.end === 'win' ? '火扑灭啦！三个和尚齐心协力！' : '佛殿烧坏了……再来一次吧', W / 2, 360, 46, { color: st.end === 'win' ? '#3f7a3a' : RED, stroke: '#fff8e0', strokeW: 8 });
      g.globalAlpha = 1;
    }
  }
  // 左上：佛殿完好度 + 风停倒计时（顶部正中是佛殿屋顶，不放 HUD）
  function hud(g, st, t) {
    UI.drawCard(g, 36, 24, 330, 104, '#fbf3df');
    UI.text(g, '佛殿', 74, 52, 22, { color: '#8a6a4a' });
    const hp = Math.max(0, 1 - st.dmg / 100);
    GK.bar(g, 106, 42, 236, 20, hp, hp > 0.6 ? '#5f9a4a' : hp > 0.3 ? '#e0a030' : RED);
    const left = Math.max(0, Math.ceil(GOAL_T - st.t));
    UI.text(g, left > 0 ? `坚持 ${left} 秒，风就停了` : st.fires.length ? '风停了！把剩下的火扑灭' : '', 200, 98, 21, { color: left > 0 ? UI.INK : '#3f7a3a' });
    // 头几秒的操作提示
    let tip = '';
    if (st.monks.some((m) => m.lazy) && st.woke < 3) tip = '和尚在偷懒！点他叫醒，水才能传上来';
    else if (st.stash > 0 && st.thrown < 2) tip = '水桶传上来了！点着火的地方泼水';
    else if (st.mice.some((m) => !m.flee) && st.scared < 1) tip = '老鼠要去碰油灯！点它吓跑';
    if (tip) UI.text(g, tip, W / 2, 690, 28, { color: RED, stroke: 'rgba(255,250,235,0.95)', strokeW: 7 });
    if (st.wind > 0) UI.text(g, '起风了！', 470, 52, 26, { color: RED, stroke: 'rgba(255,250,235,0.9)', strokeW: 6 });
  }
  return { draw };
})();
