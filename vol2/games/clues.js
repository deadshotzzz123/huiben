// 田螺姑娘 · 提灯找线索：屋里黑乎乎，拖着油灯照一照，找出田螺姑娘留下的六样东西
Games.clues = (() => {
  const { W, H, rnd, ease } = GK;
  const NAME = ['田螺壳', '玉簪子', '绿丝带', '绣花帕', '水草', '木饭勺', '珍珠'];
  // 藏东西的位置（尽量放在背景里的角落、桌下、架子上）；每局随机挑六处、摆六样
  const HIDE = [[900, 228], [1000, 300], [1020, 126], [95, 420], [262, 296], [392, 432], [512, 346], [560, 262], [720, 256], [1150, 362], [1040, 528], [640, 505], [60, 520], [150, 122]];
  const TIME = 75;
  let dark = null, dg = null;

  return {
    create() {
      const spots = HIDE.slice().sort(() => Math.random() - 0.5).slice(0, 6);
      const kinds = [0, 1, 2, 3, 4, 5, 6].sort(() => Math.random() - 0.5).slice(0, 6);
      return { items: kinds.map((k, i) => ({ k, x: spots[i][0], y: spots[i][1], rot: rnd(-0.6, 0.6), size: rnd(56, 70), found: 0 })), lx: 640, ly: 360, time: TIME, wrong: 0, hint: 0 };
    },
    update(st, dt, inp, g, t) {
      if (!dark) { dark = Brush.canvas(W, H); dg = dark.getContext('2d'); }
      GK.bg(g, 'clues');
      // 东西画在背景上，淡一点，像本来就在屋里
      for (const it of st.items) {
        if (it.found >= 1) continue;
        g.globalAlpha = 0.92;
        if (!GK.fit(g, 'clues', it.k, it.x, it.y, it.size, { rot: it.rot })) GK.stub(g, it.x, it.y, it.size * 0.7, '#c9a35a', NAME[it.k][0]);
        g.globalAlpha = 1;
      }
      // 油灯跟着手指走
      if (inp.x >= 0 && dt > 0) { st.lx += (inp.x - st.lx) * Math.min(1, dt * 10); st.ly += (inp.y - st.ly) * Math.min(1, dt * 10); }
      const R = 170 + Math.sin(t * 7) * 4 + Math.sin(t * 13) * 2;
      // 黑夜遮罩：挖出一个暖光圈
      dg.globalCompositeOperation = 'source-over';
      dg.clearRect(0, 0, W, H);
      dg.fillStyle = 'rgba(18,14,28,0.86)'; dg.fillRect(0, 0, W, H);
      dg.globalCompositeOperation = 'destination-out';
      const gr = dg.createRadialGradient(st.lx, st.ly, R * 0.35, st.lx, st.ly, R);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      dg.fillStyle = gr; dg.fillRect(0, 0, W, H);
      // 已经找到的东西那里留一点余光
      for (const it of st.items) if (it.found >= 1) { const g2 = dg.createRadialGradient(it.x, it.y, 0, it.x, it.y, 60); g2.addColorStop(0, 'rgba(0,0,0,0.5)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = g2; dg.fillRect(it.x - 60, it.y - 60, 120, 120); }
      g.drawImage(dark, 0, 0);
      GK.glow(g, st.lx, st.ly, R * 1.1, '255,190,110', 0.18);
      // 点击：点中没找到的东西
      if (inp.pressed && inp.y < 560) {
        const hit = st.items.find((it) => !it.found && Math.hypot(inp.x - it.x, inp.y - it.y) < it.size * 0.6);
        if (hit) { hit.found = 0.01; Sound.sfx.sparkle(); GK.addDots(st, hit.x, hit.y, ['#f1d79a', '#ffffff', '#8fc79a'], 14); GK.float(st, `找到${NAME[hit.k]}！`, hit.x, hit.y - 60, '#3f7a3a'); }
        else { st.wrong++; st.time = Math.max(0, st.time - 2); Sound.sfx.bad(); GK.float(st, '不是这个…', inp.x, inp.y - 40, '#c9a0a0'); }
      }
      // 找到的东西飞进下面的格子
      st.items.forEach((it, i) => {
        if (!it.found || it.found >= 1) return;
        it.found = Math.min(1, it.found + dt / 0.7);
      });
      // 提示：快没时间时，最近一件东西闪一下
      st.hint -= dt;
      if (st.time < 20 && st.hint <= 0) { const it = st.items.find((x) => !x.found); if (it) { GK.addDots(st, it.x, it.y, ['#fff6c8'], 6, 0.3); st.hint = 4; } }
      // 小油灯
      lamp(g, st.lx, st.ly + 10, t);
      // 底部：要找的东西
      const bx = 640 - 6 * 60;
      UI.drawCard(g, bx - 10, 590, 6 * 120 + 20, 110, '#fbf3df');
      st.items.forEach((it, i) => {
        const x = bx + 60 + i * 120, y = 632;
        const e = ease(it.found), fly = it.found > 0 && it.found < 1;
        if (fly) { const fx = it.x + (x - it.x) * e, fy = it.y + (y - it.y) * e; GK.fit(g, 'clues', it.k, fx, fy, it.size * (1 - e * 0.3)); }
        g.globalAlpha = it.found >= 1 ? 1 : 0.35;
        if (!GK.fit(g, 'clues', it.k, x, y, 50)) GK.stub(g, x, y, 34, '#c9a35a', NAME[it.k][0]);
        g.globalAlpha = 1;
        UI.text(g, NAME[it.k], x, 676, 18, { color: it.found >= 1 ? '#3f7a3a' : UI.INK });
        if (it.found >= 1) UI.text(g, '✓', x + 34, 612, 26, { color: '#3f7a3a' });
      });
      st.time -= dt;
      GK.dots(g, st, dt, 40);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      const n = st.items.filter((it) => it.found >= 1).length;
      UI.drawCard(g, W / 2 - 230, 24, 460, 54, '#fbf3df');
      UI.text(g, `线索 ${n} / 6`, W / 2 - 140, 51, 24, { color: UI.INK });
      GK.bar(g, W / 2 - 50, 42, 250, 18, st.time / TIME, st.time < 15 ? '#d8473a' : '#e9a93a');
      if (n >= 6) { st.stars = st.time > 40 && st.wrong <= 3 ? 3 : st.time > 18 ? 2 : 1; return 'win'; }
      if (st.time <= 0) return 'lose';
    },
  };

  function lamp(g, x, y, t) {
    g.save(); g.translate(x, y);
    g.fillStyle = '#8a5a2a'; g.beginPath(); g.ellipse(0, 10, 22, 8, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#a8743a'; g.beginPath(); g.moveTo(-18, 8); g.quadraticCurveTo(0, -6, 18, 8); g.fill();
    const fl = 1 + Math.sin(t * 17) * 0.1;
    GK.glow(g, 0, -10, 40, '255,200,100', 0.8);
    g.fillStyle = '#ffd27a'; g.beginPath(); g.ellipse(0, -8, 5 * fl, 11 * fl, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff4d0'; g.beginPath(); g.ellipse(0, -5, 2.5, 5, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
})();
