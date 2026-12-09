// 草船借箭 · 拖船接箭雨（画面）：雾、落点圈、飞箭、草船和插在草把上的箭、战鼓、天亮进度
const ARF = (() => {
  const { W, H, rnd, ease } = GK;
  const { BY, SIZE, HALF, GOAL, DAWN, DRUM, RED } = Games.arrows.K;

  function arrow(g, x, y, a, fire, alpha = 1) {
    g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha *= alpha;
    if (fire) GK.glow(g, 2, 0, 24, '255,140,50', 0.9);
    g.strokeStyle = '#4a3020'; g.lineWidth = 2.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-44, 0); g.lineTo(0, 0); g.stroke();
    g.fillStyle = '#5a5a60'; g.beginPath(); g.moveTo(6, 0); g.lineTo(-3, -3.5); g.lineTo(-3, 3.5); g.closePath(); g.fill();
    g.fillStyle = fire ? '#f0a040' : '#f6f0e2';
    g.beginPath(); g.moveTo(-44, 0); g.lineTo(-36, -6); g.lineTo(-30, 0); g.lineTo(-36, 6); g.closePath(); g.fill();
    g.restore();
  }
  let fogC = null;
  function fog() {
    if (fogC) return fogC;
    fogC = Brush.canvas(W + 200, H);
    const g = fogC.getContext('2d');
    for (let i = 0; i < 18; i++) GK.glow(g, rnd(0, W + 200), rnd(140, 560), rnd(120, 260), '250,250,245', 0.55);
    return fogC;
  }
  // 江面落点圈：蓝圈=箭雨（开进去接），红圈=火箭（躲开）；越接近落下圈越实
  function zoneMark(g, z, t) {
    const k = Math.min(1, z.t / z.warn), col = z.fire ? '216,70,42' : '60,120,170';
    g.save();
    g.translate(z.x, BY + 34); g.scale(1, 0.28);
    g.fillStyle = `rgba(${col},${0.12 + 0.22 * k})`;
    g.beginPath(); g.arc(0, 0, z.r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = `rgba(${col},${0.6 + 0.4 * Math.sin(t * 12)})`; g.lineWidth = 8;
    g.setLineDash([22, 14]); g.beginPath(); g.arc(0, 0, z.r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.fillStyle = `rgba(${col},0.55)`; g.beginPath(); g.arc(0, 0, z.r * (1 - k), 0, Math.PI * 2); g.fill();
    g.restore();
    if (k < 1) UI.text(g, z.fire ? '火箭！躲开' : '接这里', z.x, BY + 84, 22, { color: z.fire ? RED : '#2f5f8a', stroke: 'rgba(255,250,235,0.9)', strokeW: 5 });
  }
  function drum(g, st, t) {
    const full = st.drum >= 1, on = st.storm > 0, b = DRUM;
    UI.drawCard(g, b.x, b.y, b.w, b.h, full ? '#f1d79a' : '#fbf3df');
    const cx = b.x + 46, cy = b.y + 46, pul = full ? 1 + 0.06 * Math.sin(t * 10) : 1;
    g.save(); g.translate(cx, cy); g.scale(pul, pul);
    // 侧面看的大鼓：红鼓身、两圈铜钉、蒙皮鼓面、两根鼓槌
    g.fillStyle = '#a8402a'; g.strokeStyle = '#5a2a1a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-30, -10); g.quadraticCurveTo(-36, 10, -30, 28); g.lineTo(30, 28); g.quadraticCurveTo(36, 10, 30, -10); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#e0b050';
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(i * 12, -4, 2.2, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(i * 12, 23, 2.2, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#f3e2bf'; g.beginPath(); g.ellipse(0, -10, 30, 10, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = '#6a3a1a'; g.lineWidth = 4; g.lineCap = 'round';
    const hit = st.storm > 0 ? Math.sin(t * 24) * 0.3 : 0;
    g.beginPath(); g.moveTo(-34, -40 + hit * 20); g.lineTo(-8, -14); g.moveTo(34, -40 - hit * 20); g.lineTo(8, -14); g.stroke();
    g.fillStyle = '#d8473a'; g.beginPath(); g.arc(-34, -40 + hit * 20, 5, 0, Math.PI * 2); g.arc(34, -40 - hit * 20, 5, 0, Math.PI * 2); g.fill();
    g.restore();
    UI.text(g, on ? '箭雨中' : '擂鼓', b.x + 118, b.y + 30, 26, { color: full ? RED : UI.INK });
    GK.bar(g, b.x + 82, b.y + 56, 74, 14, on ? st.storm / 5 : st.drum, full || on ? '#d8473a' : '#c9a35a');
    if (full && !on) GK.glow(g, cx, cy, 70, '255,200,90', 0.3 + 0.2 * Math.sin(t * 8));
  }

  function draw(g, st, dt, t) {
    const p = Math.min(1, st.t / DAWN);
    g.save();
    if (st.shake > 0) g.translate(rnd(-6, 6), rnd(-4, 4));
    GK.bg(g, 'arrows');
    // 天越来越亮、雾越来越薄
    g.fillStyle = `rgba(255,214,150,${p * 0.22})`; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.85 - p * 0.55;
    g.drawImage(fog(), -100 + Math.sin(st.t * 0.2) * 60, 0); g.globalAlpha = 1;
    for (const z of st.zones) zoneMark(g, z, t);
    // 草船：船身跟着速度微微倾斜，草把上插满借来的箭
    const tilt = Math.max(-0.08, Math.min(0.08, st.vx / 6000));
    g.save();
    g.translate(st.x, BY + Math.sin(t * 1.6) * 3);
    g.rotate(tilt);
    if (!GK.fit(g, 'arrows', 0, 0, -40, SIZE)) GK.stub(g, 0, -40, 160, '#c9a35a', '船');
    for (const a of st.stuck) arrow(g, a.lx + 30, a.ly - 20, a.a, false);
    if (st.burnT > 0) { GK.glow(g, -60, -70, 110, '255,120,40', st.burnT); }
    g.restore();
    g.fillStyle = 'rgba(150,180,190,0.45)'; g.beginPath(); g.ellipse(st.x, BY + 20, HALF + 40, 18, 0, 0, Math.PI * 2); g.fill();
    // 飞着的箭（抛物线）
    for (const a of st.fly) {
      if (a.t < 0) continue;
      const k = a.t / a.dur, x = a.sx + (a.tx - a.sx) * k, y = a.sy + (a.ty - a.sy) * k - Math.sin(k * Math.PI) * 120;
      const k2 = Math.min(1, k + 0.02), x2 = a.sx + (a.tx - a.sx) * k2, y2 = a.sy + (a.ty - a.sy) * k2 - Math.sin(k2 * Math.PI) * 120;
      arrow(g, x, y, Math.atan2(y2 - y, x2 - x), a.fire);
    }
    for (const e of st.fx) {
      e.t += dt; g.globalAlpha = Math.max(0, 1 - e.t / 0.6);
      g.strokeStyle = e.k === 'hiss' ? '#d8c8b0' : '#eaf4f6'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(e.x, e.y, 10 + e.t * 50, 4 + e.t * 12, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
    }
    st.fx = st.fx.filter((e) => e.t < 0.6);
    g.restore();
    GK.dots(g, st, dt); GK.drawFloats(g, st, dt);
    GK.finish(g);
    // ---------- HUD ----------
    GK.hud(g, `已借 ${Math.round(st.shown) * 1000} 支`);
    UI.drawCard(g, 36, 24, 190, 54, '#fbf3df');
    for (let i = 0; i < 3; i++) UI.icon(g, i < st.hearts ? 'heart' : 'heartE', 74 + i * 42, 51, 0.75);
    // 底部：借箭进度 + 天亮进度
    UI.drawCard(g, 36, 612, 600, 80, '#fbf3df');
    UI.text(g, '箭', 66, 636, 22, { color: '#8a6a4a' });
    GK.bar(g, 92, 626, 380, 18, st.caught / GOAL, '#3f6fa8');
    UI.text(g, `${st.caught} / ${GOAL} 千`, 548, 636, 20, { color: UI.INK });
    UI.text(g, '天亮', 72, 672, 20, { color: '#8a6a4a' });
    GK.bar(g, 112, 662, 360, 16, p, p > 0.8 ? '#e0a030' : '#c9b48a');
    UI.text(g, `${Math.max(0, Math.ceil(DAWN - st.t))} 秒`, 548, 672, 20, { color: p > 0.8 ? RED : UI.INK });
    if (st.combo >= 5) UI.text(g, `连接 ${st.combo}`, 760, 652, 30, { color: '#3f7a3a', stroke: 'rgba(255,250,235,0.9)', strokeW: 6 });
    drum(g, st, t);
    if (st.t < 5 && st.moved < 150) UI.text(g, '按住屏幕左右拖，把草船开进蓝圈接箭', W / 2, 150, 30, { color: RED, stroke: 'rgba(255,250,235,0.95)', strokeW: 7 });
    if (st.storm > 0) UI.text(g, '箭雨来啦！快接！', W / 2, 150, 34, { color: RED, stroke: 'rgba(255,250,235,0.95)', strokeW: 7 });
    if (st.end) {
      g.globalAlpha = Math.min(1, st.endT * 2);
      UI.text(g, st.end === 'win' ? '十万支箭，借到啦！' : st.why, W / 2, 320, 50, { color: st.end === 'win' ? RED : UI.INK, stroke: '#fff8e0', strokeW: 8 });
      g.globalAlpha = 1;
    }
  }
  return { draw };
})();
