// 齐心救火 · 水珠跳一跳（画面）：等距方块跳台（顶面坐着三个和尚）、水珠、蓄力条、HUD
const MKJ = (() => {
  const { W, H, rnd } = GK;
  const { SPOT, BR, BLK_H, TYPES, DIR, PERP, L_MIN, L_MAX, GOAL } = Games.monks.K;
  const RED = '#b8392a';

  // 淡米黄背景 + 几笔淡墨远山，衬出等距跳台
  let bgCache = null;
  function scene(g, t) {
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#fceccb'); grd.addColorStop(0.55, '#f8ddaa'); grd.addColorStop(1, '#f0cb90');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    if (!bgCache) {
      const c = Brush.canvas(W, H), b = c.getContext('2d');
      b.fillStyle = 'rgba(150,118,76,0.10)';
      b.beginPath();
      b.moveTo(-40, 340); b.bezierCurveTo(200, 210, 420, 360, 680, 268);
      b.bezierCurveTo(900, 190, 1080, 330, 1320, 236);
      b.lineTo(1320, 760); b.lineTo(-40, 760); b.closePath(); b.fill();
      b.fillStyle = 'rgba(150,118,76,0.07)';
      b.beginPath();
      b.moveTo(-40, 430); b.bezierCurveTo(260, 360, 520, 470, 760, 392);
      b.bezierCurveTo(980, 322, 1120, 430, 1320, 372);
      b.lineTo(1320, 760); b.lineTo(-40, 760); b.closePath(); b.fill();
      bgCache = c;
    }
    g.drawImage(bgCache, 0, 0);
    // 顶部暖光（佛殿方向）
    g.fillStyle = 'rgba(255,210,130,0.35)';
    g.beginPath(); g.ellipse(W / 2, 40, 540, 190, 0, 0, Math.PI * 2); g.fill();
  }

  // 等距方块：顶面是菱形，左右两个侧面，侧面上有黄色条纹
  function block(g, p, cx, cy, t, isNext) {
    const w = p.w, hw = w * 0.5, hh = BLK_H;
    // 落地阴影
    g.fillStyle = 'rgba(110,80,45,0.15)';
    g.beginPath(); g.ellipse(cx + 6, cy + hh + 12, w * 1.06, hw * 0.66, 0, 0, Math.PI * 2); g.fill();
    // 左面
    g.beginPath();
    g.moveTo(cx - w, cy); g.lineTo(cx, cy + hw); g.lineTo(cx, cy + hw + hh); g.lineTo(cx - w, cy + hh); g.closePath();
    g.fillStyle = p.left; g.fill();
    // 右面
    g.beginPath();
    g.moveTo(cx + w, cy); g.lineTo(cx, cy + hw); g.lineTo(cx, cy + hw + hh); g.lineTo(cx + w, cy + hh); g.closePath();
    g.fillStyle = p.right; g.fill();
    // 侧面黄色条纹（裁在面内）
    g.save();
    g.beginPath();
    g.moveTo(cx - w, cy); g.lineTo(cx, cy + hw); g.lineTo(cx, cy + hw + hh); g.lineTo(cx - w, cy + hh); g.closePath();
    g.clip();
    g.fillStyle = p.trim;
    for (let i = 0; i < 2; i++) g.fillRect(cx - w, cy + hw * 0.55 + i * 17, w * 1.1, 6);
    g.restore();
    g.save();
    g.beginPath();
    g.moveTo(cx + w, cy); g.lineTo(cx, cy + hw); g.lineTo(cx, cy + hw + hh); g.lineTo(cx + w, cy + hh); g.closePath();
    g.clip();
    g.fillStyle = p.trim;
    for (let i = 0; i < 2; i++) g.fillRect(cx, cy + hw * 0.55 + i * 17, w, 6);
    g.restore();
    // 侧面暗边
    g.strokeStyle = 'rgba(30,20,12,0.18)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx - w, cy); g.lineTo(cx, cy + hw); g.lineTo(cx + w, cy); g.stroke();
    // 顶面
    g.beginPath();
    g.moveTo(cx, cy - hw); g.lineTo(cx + w, cy); g.lineTo(cx, cy + hw); g.lineTo(cx - w, cy); g.closePath();
    const tg = g.createLinearGradient(cx - w * 0.4, cy - hw, cx + w * 0.5, cy + hw);
    tg.addColorStop(0, p.top); tg.addColorStop(1, shade(p.top, -22));
    g.fillStyle = tg; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 2; g.stroke();
    // 顶面法阵纹样（同心椭圆 + 刻度），只在顶面内裁切
    g.save();
    g.beginPath();
    g.moveTo(cx, cy - hw); g.lineTo(cx + w, cy); g.lineTo(cx, cy + hw); g.lineTo(cx - w, cy); g.closePath();
    g.clip();
    g.strokeStyle = 'rgba(25,18,12,0.2)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(cx, cy, w * 0.68, hw * 0.68, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(cx, cy, w * 0.42, hw * 0.42, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(25,18,12,0.14)'; g.lineWidth = 1.5;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      const x0 = cx + Math.cos(a) * w * 0.42, y0 = cy + Math.sin(a) * hw * 0.42;
      const x1 = cx + Math.cos(a) * w * 0.66, y1 = cy + Math.sin(a) * hw * 0.66;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.restore();
    // 下一个跳台的引导光圈
    if (isNext) {
      g.strokeStyle = `rgba(233,178,58,${0.35 + 0.3 * Math.sin(t * 5)})`; g.lineWidth = 3;
      g.beginPath(); g.ellipse(cx, cy, w * 0.96, hw * 0.96, 0, 0, Math.PI * 2); g.stroke();
    }
    // 和尚：站在顶面中心偏后，脚踩在菱形上，像一座会走的跳台
    const size = w * 1.62;
    const drawnH = size * p.ar;
    const mx = cx - w * 0.06, my = cy + hw * 0.3 - w * 0.1;
    // 顶面投影
    g.fillStyle = 'rgba(25,18,12,0.16)';
    g.beginPath(); g.ellipse(mx + w * 0.08, my, w * 0.42, hw * 0.26, 0, 0, Math.PI * 2); g.fill();
    if (!GK.fit(g, 'monks', p.k, mx, my - drawnH / 2, size, { alpha: 0.97 }))
      GK.stub(g, mx, my - drawnH / 2, w * 0.9, p.top, p.name[0]);
  }

  // 水珠：青蓝球体 + 高光，蓄力/落地时压扁
  function ball(g, x, y, r, squash) {
    g.save(); g.translate(x, y);
    g.scale(1 + squash * 0.22, 1 - squash * 0.26);
    const grd = g.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r);
    grd.addColorStop(0, '#f4feff'); grd.addColorStop(0.3, '#a6e0f4'); grd.addColorStop(0.72, '#3f9fc4'); grd.addColorStop(1, '#1f6384');
    g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(20,70,95,0.35)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.ellipse(-r * 0.34, -r * 0.4, r * 0.26, r * 0.15, -0.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.beginPath(); g.arc(r * 0.3, r * 0.34, r * 0.18, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  function shade(hex, d) {
    const n = parseInt(hex.slice(1), 16);
    const c = (v) => Math.max(0, Math.min(255, v + d));
    return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
  }

  function draw(g, st, dt, t) {
    g.save();
    if (st.shake > 0) g.translate(rnd(-3, 3), rnd(-2, 2));
    scene(g, t);
    const cam = st.cam, b = st.ball;
    // 远处先画：按世界 y 升序；已经跳过的跳台滑出画面时渐隐
    const order = st.plats.map((p, i) => i).sort((a, c) => st.plats[a].y - st.plats[c].y);
    for (const i of order) {
      const p = st.plats[i];
      const cx = p.x - cam[0], cy = p.y - cam[1];
      if (cx < -300 || cx > W + 300 || cy < -340) continue;
      const fade = i < st.cur ? Math.max(0, Math.min(1, (H + 20 - cy) / 150)) : 1;
      if (fade <= 0.03) continue;
      g.globalAlpha = fade;
      if (p.osc) track(g, p, cam);
      block(g, p, cx, cy, t, i === st.cur + 1);
      g.globalAlpha = 1;
    }
    // 水珠在地面上的影子
    const bx = b.worldX - cam[0], by = b.worldY - cam[1];
    if (b.state !== 'fall') {
      const cur = st.plats[st.cur];
      g.fillStyle = 'rgba(40,30,20,0.18)';
      g.beginPath();
      g.ellipse(bx, Math.max(by + BR * 1.5, cur.y - cam[1] + 4), BR * 1.15, BR * 0.42, 0, 0, Math.PI * 2);
      g.fill();
    }
    // 水珠
    const squash = b.state === 'charge' ? b.power * 0.8 : st.squash * 0.6;
    ball(g, bx, by, BR, squash);
    // 蓄力时：球心下的弧光 + 一闪一闪的落点涟漪（给孩子一个可视引导）
    if (b.state === 'charge') {
      g.strokeStyle = 'rgba(60,150,180,0.5)'; g.lineWidth = 3;
      g.beginPath(); g.arc(bx, by, BR + 10, -Math.PI * 0.5 - 0.6, -Math.PI * 0.5 + 0.6 * (b.power * 2 - 1)); g.stroke();
      const cur = st.plats[st.cur];
      const L = L_MIN + b.power * (L_MAX - L_MIN);
      const mx = cur.x + DIR[0] * L - cam[0], my = cur.y + DIR[1] * L - cam[1];
      g.strokeStyle = `rgba(58,140,190,${0.5 + 0.3 * Math.sin(t * 12)})`; g.lineWidth = 3;
      g.beginPath(); g.ellipse(mx, my - 4, 34, 15, 0, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(120,190,225,0.22)';
      g.beginPath(); g.ellipse(mx, my - 4, 30, 13, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();

    GK.finish(g);
    // HUD 画在纸张纹理之上，字才清楚
    hud(g, st, t);
    if (st.end) {
      const k = Math.min(1, st.endT * 2.2);
      g.globalAlpha = k;
      const msg = st.end === 'win' ? '火全扑灭啦！三个和尚齐心协力！' : st.end === 'over' ? `水珠掉下去了！这次 ${st.score} 分` : '水珠掉下去了……再来一次吧';
      UI.text(g, msg, W / 2, 340, 44, { color: st.end === 'win' ? '#3f7a3a' : RED, stroke: '#fff8e0', strokeW: 8 });
      g.globalAlpha = 1;
    }
  }

  // 晃动跳台脚下的一道淡墨虚线：告诉孩子它会沿这条线来回
  function track(g, p, cam) {
    const a = p.osc.amp + p.w * 0.6, cx = p.bx - cam[0], cy = p.by - cam[1] + BLK_H + 10;
    g.save(); g.strokeStyle = 'rgba(110,80,45,0.32)'; g.lineWidth = 2.5; g.lineCap = 'round'; g.setLineDash([3, 10]);
    g.beginPath(); g.moveTo(cx - PERP[0] * a, cy - PERP[1] * a); g.lineTo(cx + PERP[0] * a, cy + PERP[1] * a); g.stroke();
    g.restore();
  }

  // 无限挑战的横幅：纸卡从上方落下，停一会儿再淡出
  function banner(g, b) {
    const k = GK.ease(b.t / 0.35), a = Math.min(1, (2.2 - b.t) / 0.4), y = 168 - (1 - k) * 30;
    g.globalAlpha = Math.max(0, a) * k;
    UI.drawCard(g, W / 2 - 200, y - 32, 400, 64, b.gold ? '#f6dc8e' : '#fbf3df');
    if (b.gold) UI.seal(g, '纪录', W / 2 - 160, y, 44, { rot: -0.12 });
    UI.text(g, b.text, W / 2 + (b.gold ? 18 : 0), y + 1, 30, { color: b.gold ? '#9a4a10' : RED });
    g.globalAlpha = 1;
  }

  function hud(g, st, t) {
    if (st.endless) {
      // 左上：当前分数 + 最高纪录（破纪录后最高分跟着涨，变金色）
      UI.drawCard(g, 36, 24, 268, 86, st.newBest ? '#f6e2a6' : '#fbf3df');
      UI.text(g, String(st.score), 92, 64, 46, { color: RED });
      UI.text(g, '分', 136, 74, 20, { color: '#8a6a4a', align: 'left' });
      UI.text(g, st.newBest ? '新纪录！' : `最高 ${st.best0}`, 270, 50, 20, { color: st.newBest ? '#b06a10' : '#8a6a4a', align: 'right' });
      if (st.perfects > 0) UI.text(g, `完美 ${st.perfects}`, 270, 84, 18, { color: '#c08010', align: 'right' });
    } else {
      // 左上：传水进度
      UI.drawCard(g, 36, 24, 268, 86, '#fbf3df');
      UI.text(g, `传水 ${st.score} / ${GOAL}`, 74, 44, 22, { color: '#8a6a4a' });
      GK.bar(g, 74, 62, 196, 16, Math.min(1, st.score / GOAL), st.score >= GOAL * 0.75 ? '#5f9a4a' : '#e0a030');
      if (st.perfects > 0) UI.text(g, `完美 ${st.perfects}`, 74, 96, 18, { color: '#c08010' });
    }
    if (st.banner) banner(g, st.banner);
    // 右上：连击
    if (st.combo > 1) UI.text(g, `完美连击 ×${st.combo}`, 170, 138, 24, { color: '#c08010', stroke: 'rgba(255,250,235,0.9)', strokeW: 5 });
    // 落地提示
    if (st.toast) {
      const a = 1 - Math.max(0, st.toast.t - 0.6) / 0.5;
      g.globalAlpha = Math.max(0, a);
      UI.text(g, st.toast.text, SPOT[0], SPOT[1] - 190 - st.toast.t * 34, 34, { color: st.toast.col, stroke: 'rgba(255,250,235,0.95)', strokeW: 6 });
      g.globalAlpha = 1;
    }
    // 蓄力条
    const b = st.ball;
    if (b.state === 'charge') {
      const bw = 360, bx = W / 2 - bw / 2, by = H - 66;
      UI.drawCard(g, bx - 14, by - 14, bw + 28, 44, '#fbf3df');
      GK.bar(g, bx, by, bw, 18, b.power, b.power > 0.82 ? '#d07030' : '#4f9a6a');
      UI.text(g, '松手跳！', W / 2, H - 96, 20, { color: '#8a6a4a' });
    } else if (b.state === 'idle' && st.score === 0 && st.t < 6) {
      g.globalAlpha = 0.6 + 0.35 * Math.sin(t * 4);
      UI.text(g, '按住蓄力，松手跳到下一座跳台', W / 2, H - 60, 24, { color: '#3f7a3a', stroke: 'rgba(255,250,235,0.9)', strokeW: 6 });
      g.globalAlpha = 1;
    }
  }

  return { draw };
})();
