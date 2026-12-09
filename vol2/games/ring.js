// 哪吒闹海 · 乾坤圈：按住往后拉、松手扔出乾坤圈（抛物线），把海面上的虾兵蟹将打下水；龙太子要打两下
Games.ring = (() => {
  const { W, H, rnd, ease } = GK;
  const NX = 190, NY = 470, SEA = 560, G = 900, MAXP = 170;
  // 每关：[x, y, 种类]；种类 0 虾兵 1 蟹将 2 龙太子；y 是脚下（礁石/浪头）的位置
  const LEVEL = [[640, 560, 0], [780, 520, 1], [920, 560, 0], [1050, 470, 2], [860, 380, 0], [1160, 560, 1], [700, 410, 1]];
  const ROCKS = [[780, 520, 70], [1050, 470, 80], [860, 380, 60], [700, 410, 55]];
  const SIZE = [96, 92, 140];
  let rocks = null;
  function rockCanvas() {
    if (rocks) return rocks;
    Brush.seed(1301);
    rocks = Brush.canvas(W, H);
    const rg = rocks.getContext('2d');
    // 礁石：上亮下暗的墨色块 + 皴笔 + 水线处一圈浪花
    const rock = (poly, top, bot, light) => {
      const p = Brush.deform(poly, 2, 0.06), ys = poly.map((q) => q[1]);
      const gr = rg.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
      gr.addColorStop(0, top); gr.addColorStop(1, bot);
      rg.fillStyle = gr; Brush.fillPoly(rg, p);
      Brush.watercolor(rg, p, light, { layers: 6, alpha: 0.12, amp: 0.25, edge: false });
      Brush.ink(rg, p.slice(0, -Math.floor(p.length / 4)), { width: 2.2, jitter: 0.5, color: '#2a3030', alpha: 0.75 });
      const [x0] = poly[0], [x1] = poly[poly.length - 1], cx = (x0 + x1) / 2;
      for (let i = 0; i < 3; i++) { const x = cx + Brush.rand(-0.3, 0.3) * (x1 - x0); Brush.ink(rg, [[x, Math.min(...ys) + 20], [x + Brush.rand(-14, 14), Math.min(...ys) + 50]], { width: 1.2, jitter: 0.6, color: '#2a3030', alpha: 0.4 }); }
    };
    for (const [x, y, w] of ROCKS) rock([[x - w * 1.5, SEA + 30], [x - w * 1.1, y + (SEA - y) * 0.55], [x - w * 0.75, y + 14], [x - w * 0.35, y + 2], [x + w * 0.1, y - 4], [x + w * 0.5, y + 4], [x + w * 0.85, y + 22], [x + w * 1.15, y + (SEA - y) * 0.5], [x + w * 1.55, SEA + 30]], '#8f9a86', '#3c4844', '#d0d6c0');
    // 哪吒脚下的岸石
    rock([[20, 720], [40, 560], [90, 490], [170, 468], [250, 476], [310, 520], [360, 600], [400, 720]], '#a89470', '#5a4a34', '#e0d0a8');
    return rocks;
  }
  function ringImg(g, x, y, r, rot) {
    if (GK.fit(g, 'ring', 1, x, y, r * 2.4, { rot })) return;
    g.save(); g.translate(x, y); g.rotate(rot);
    g.strokeStyle = '#e9b23a'; g.lineWidth = r * 0.45; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#a8741e'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r + r * 0.22, 0, Math.PI * 2); g.stroke();
    g.restore();
  }

  return {
    create: () => ({ foes: LEVEL.map(([x, y, k]) => ({ x, y, k, hp: k === 2 ? 2 : 1, fall: 0, hurt: 0, ph: Math.random() * 6 })), rings: 7, used: 0, ball: null, drag: null, splash: [] }),
    update(st, dt, inp, g, t) {
      GK.bg(g, 'ring');
      g.drawImage(rockCanvas(), 0, 0);
      // 拉弓：在哪吒附近按下、拖动，松手发射
      if (!st.ball && st.rings > 0) {
        if (inp.pressed && Math.hypot(inp.x - NX, inp.y - (NY - 60)) < 200) st.drag = { x: inp.x, y: inp.y };
        if (st.drag && inp.down) { st.drag.x = inp.x; st.drag.y = inp.y; }
        if (st.drag && (inp.released || !inp.down)) {
          const [vx, vy, pw] = aim(st.drag);
          if (pw > 20) { st.ball = { x: NX + 30, y: NY - 90, vx, vy, rot: 0, hits: 0, life: 0 }; st.rings--; st.used++; Sound.sfx.whoosh(); }
          st.drag = null;
        }
      }
      // 轨迹预览：一串小金点
      if (st.drag) {
        const [vx, vy, pw] = aim(st.drag);
        g.fillStyle = 'rgba(233,178,58,0.85)';
        for (let i = 1; i < 16; i++) { const tt = i * 0.06, x = NX + 30 + vx * tt, y = NY - 90 + vy * tt + 0.5 * G * tt * tt; g.globalAlpha = 1 - i / 16; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
        g.globalAlpha = 1;
        g.strokeStyle = '#c0392b'; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(NX + 30, NY - 90); g.lineTo(NX + 30 - (vx / 6.2) * 0.35, NY - 90 - (vy / 6.2) * 0.35); g.stroke();
        UI.text(g, `力气 ${Math.round(pw / MAXP * 100)}`, NX + 30, NY - 170, 22, { color: UI.RED, stroke: 'rgba(255,250,235,0.9)', strokeW: 5 });
      }
      // 乾坤圈飞行 + 碰撞
      const b = st.ball;
      if (b) {
        b.life += dt; b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += dt * 14;
        for (const f of st.foes) {
          if (f.fall || f.hurt > 0) continue;
          const fy = f.y - SIZE[f.k] * 0.45;
          if (Math.hypot(b.x - f.x, b.y - fy) < SIZE[f.k] * 0.45 + 16) {
            f.hp--; f.hurt = 0.4; b.hits++; st.bestMulti = Math.max(st.bestMulti || 0, b.hits);
            b.vx *= 0.75; b.vy = -Math.abs(b.vy) * 0.5 - 120;
            Sound.sfx.bang(); GK.addDots(st, f.x, fy, ['#f1d79a', '#ffffff', '#e9b23a'], 14, 1.2);
            if (f.hp <= 0) { f.fall = 0.01; GK.float(st, b.hits > 1 ? `一圈打${b.hits}个！` : '扑通！', f.x, fy - 70, UI.RED); }
            else GK.float(st, '再来一下！', f.x, fy - 80, '#8a6a4a');
          }
        }
        if (b.y > SEA + 30 || b.x > W + 60 || b.x < -60 || b.life > 4) {
          if (b.y > SEA + 30) splash(st, b.x);
          st.ball = null;
        }
      }
      // 敌人：被打中的翻个跟头掉进海里
      for (const f of st.foes) {
        f.hurt -= dt;
        const s = SIZE[f.k];
        let x = f.x, y = f.y - s / 2 + Math.sin(t * 2 + f.ph) * 3, rot = 0, a = 1;
        if (f.fall) {
          f.fall += dt;
          x += f.fall * 160; y += f.fall * f.fall * 900 - f.fall * 300; rot = f.fall * 8; a = Math.max(0, 1 - f.fall);
          if (!f.splashed && y > SEA) { f.splashed = true; splash(st, x); }
        }
        if (a <= 0) continue;
        g.globalAlpha = a * (f.hurt > 0 && Math.floor(t * 16) % 2 ? 0.5 : 1);
        if (!GK.fit(g, 'ring', 2 + f.k, x, y, s, { rot })) GK.stub(g, x, y, s * 0.6, ['#e99a7a', '#d8473a', '#5f8fb8'][f.k], ['虾', '蟹', '龙'][f.k]);
        g.globalAlpha = 1;
        if (f.k === 2 && !f.fall) for (let i = 0; i < 2; i++) UI.icon(g, i < f.hp ? 'heart' : 'heartE', f.x - 16 + i * 32, f.y - s - 14, 0.55);
      }
      // 水花
      for (const sp of st.splash) {
        sp.k += dt / 0.7;
        g.strokeStyle = `rgba(240,250,255,${1 - sp.k})`; g.lineWidth = 3;
        g.beginPath(); g.ellipse(sp.x, SEA + 20, 20 + sp.k * 60, 6 + sp.k * 12, 0, 0, Math.PI * 2); g.stroke();
      }
      st.splash = st.splash.filter((sp) => sp.k < 1);
      // 哪吒 + 手上的乾坤圈
      const pull = st.drag ? Math.min(1, aim(st.drag)[2] / MAXP) : 0;
      if (!GK.fit(g, 'ring', 0, NX - pull * 14, NY - 75, 170, { rot: -pull * 0.15 })) GK.stub(g, NX, NY - 70, 80, '#d8473a', '吒');
      if (!st.ball && st.rings > 0) ringImg(g, NX + 30 - pull * 30, NY - 90 + pull * 10, 16, t * 2);
      if (b) { GK.glow(g, b.x, b.y, 40, '255,210,100', 0.6); ringImg(g, b.x, b.y, 18, b.rot); }
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      const left = st.foes.filter((f) => !f.fall).length;
      GK.hud(g, `还剩 ${left} 个虾兵蟹将`);
      UI.drawCard(g, 40, 28, 250, 50, '#fbf3df');
      UI.text(g, '乾坤圈', 95, 53, 22, { color: UI.INK });
      for (let i = 0; i < 7; i++) { g.globalAlpha = i < st.rings ? 1 : 0.2; ringImg(g, 150 + i * 19, 53, 7, 0); }
      g.globalAlpha = 1;
      if (st.used === 0 && !st.drag) UI.text(g, '按住哪吒往左下拉，松手！', 330, 300, 28, { color: UI.RED, stroke: 'rgba(255,250,235,0.9)', strokeW: 6 });
      const busy = st.foes.some((f) => f.fall && f.fall < 1);
      if (!left && !busy) { st.stars = st.rings >= 2 ? 3 : st.rings >= 1 ? 2 : 1; return 'win'; }
      if (st.rings <= 0 && !st.ball && !busy && left) return 'lose';
    },
  };

  // 往后拉多少，就往反方向扔多远
  function aim(d) {
    let dx = NX + 30 - d.x, dy = NY - 90 - d.y;
    const len = Math.hypot(dx, dy), pw = Math.min(MAXP, len);
    if (len < 1) return [0, 0, 0];
    dx = (dx / len) * pw; dy = (dy / len) * pw;
    return [dx * 6.2, dy * 6.2, pw];
  }
  function splash(st, x) { st.splash.push({ x, k: 0 }); Sound.sfx.splash(); GK.addDots(st, x, SEA + 10, ['#ffffff', '#bfe0f0', '#7fb0d8'], 12, 0.8); }
})();
