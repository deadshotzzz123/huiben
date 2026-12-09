// 夸父逐日 · 逐日奔跑：点击或空格跳过石头，接水珠解渴，跑到太阳底下
Games.run = (() => {
  const { W, H, rnd } = GK;
  const GROUND = 650, KX = 260, SPEED = 420, LEN = 42;
  let wide = null, drop = null;
  // 背景左右镜像拼接，滚动时没有接缝
  function strip() {
    if (wide) return wide;
    const im = Assets.get(Assets.gameBg('run'));
    if (!im) return null;
    wide = Brush.canvas(W * 2, H);
    const wg = wide.getContext('2d');
    wg.drawImage(im, 0, 0, W, H);
    wg.save(); wg.translate(W * 2, 0); wg.scale(-1, 1); wg.drawImage(im, 0, 0, W, H); wg.restore();
    return wide;
  }
  function water() {
    if (drop) return drop;
    Brush.seed(77);
    drop = Brush.canvas(40, 52);
    const dg = drop.getContext('2d');
    dg.fillStyle = 'rgba(75,142,192,0.85)';
    dg.beginPath(); dg.moveTo(20, 4); dg.bezierCurveTo(26, 16, 34, 26, 34, 34); dg.arc(20, 34, 14, 0, Math.PI); dg.bezierCurveTo(6, 26, 14, 16, 20, 4); dg.fill();
    dg.strokeStyle = 'rgba(40,80,120,0.6)'; dg.lineWidth = 1.5; dg.stroke();
    dg.fillStyle = 'rgba(255,255,255,0.8)'; dg.beginPath(); dg.ellipse(15, 32, 3, 5, 0.3, 0, Math.PI * 2); dg.fill();
    return drop;
  }

  return {
    create: () => ({ y: 0, vy: 0, jumps: 0, dist: 0, thirst: 100, hurt: 0, items: [], nextT: 1.2, hits: 0, animT: 0, frame: 0 }),
    update(st, dt, inp, g, t) {
      const bgc = strip();
      st.dist += dt / LEN;
      const off = (st.dist * LEN * SPEED * 0.35) % (W * 2);
      if (bgc) { g.drawImage(bgc, -off, 0); g.drawImage(bgc, W * 2 - off, 0); }
      // 太阳越追越近
      const p = Math.min(1, st.dist);
      const sx = 1120 - 80 * p, sy = 190 - 40 * p, sr = 50 + 170 * p;
      GK.glow(g, sx, sy, sr * 2.2, '255,190,90', 0.55);
      const sg = g.createRadialGradient(sx - sr * 0.2, sy - sr * 0.2, sr * 0.1, sx, sy, sr);
      sg.addColorStop(0, 'rgba(255,240,190,0.95)'); sg.addColorStop(0.7, 'rgba(250,190,90,0.9)'); sg.addColorStop(1, 'rgba(240,150,70,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
      // 前景小草，滚得快一点
      g.strokeStyle = 'rgba(70,90,40,0.55)'; g.lineWidth = 2;
      for (let i = 0; i < 26; i++) {
        const x = ((i * 97 - st.dist * LEN * SPEED) % (W + 100) + W + 100) % (W + 100) - 50, y = GROUND + 18 + (i % 3) * 14;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y - 10, x + 8, y - 16); g.moveTo(x + 4, y); g.quadraticCurveTo(x + 6, y - 8, x + 12, y - 11); g.stroke();
      }
      // 跳
      // dbl：用了几次二段跳（成就“脚踏实地”看它）
      if ((inp.jump || inp.pressed) && st.jumps < 2) { st.vy = st.jumps ? -680 : -820; if (st.jumps) st.dbl = (st.dbl || 0) + 1; st.jumps++; Sound.sfx.jump(); }
      st.vy += 2000 * dt; st.y = Math.min(0, st.y + st.vy * dt);
      if (st.y === 0) { st.vy = 0; st.jumps = 0; }
      // 石头 / 水珠 / 水葫芦
      st.nextT -= dt;
      if (st.nextT <= 0 && p < 0.97) {
        const r = Math.random();
        if (r < 0.5) st.items.push({ kind: 'rock', x: W + 80, h: rnd(80, 110) });
        else if (r < 0.9) { const y = GROUND - rnd(130, 300); for (let k = 0; k < 3; k++) st.items.push({ kind: 'drop', x: W + 80 + k * 60, y: y - Math.sin(k * 1.5) * 40 }); }
        else st.items.push({ kind: 'gourd', x: W + 80, y: GROUND - rnd(150, 280) });
        st.nextT = rnd(1.0, 1.9);
      }
      const ky = GROUND + st.y, kbox = [KX - 45, ky - 200, KX + 45, ky - 10];
      for (const it of st.items) {
        it.x -= SPEED * dt;
        if (it.kind === 'rock') {
          Assets.draw(g, 'run', 1, it.x, GROUND + 14, it.h);
          if (!it.hit && st.hurt <= 0 && it.x - it.h * 0.5 < kbox[2] && it.x + it.h * 0.5 > kbox[0] && ky > GROUND - it.h * 0.75) {
            it.hit = true; st.hits++; st.hurt = 1.2; st.thirst -= 25; Sound.sfx.bad(); GK.float(st, '绊了一跤！', KX, ky - 230, UI.RED);
          }
        } else if (!it.got) {
          const bob = Math.sin(t * 4 + it.x * 0.02) * 6;
          if (it.kind === 'drop') g.drawImage(water(), it.x - 20, it.y - 26 + bob);
          else Assets.draw(g, 'run', 2, it.x, it.y + 40 + bob, 80);
          if (it.x > kbox[0] - 20 && it.x < kbox[2] + 20 && it.y > kbox[1] - 20 && it.y < kbox[3] + 20) {
            it.got = true; st.thirst = Math.min(100, st.thirst + (it.kind === 'drop' ? 7 : 30)); Sound.sfx.drink();
            GK.addDots(st, it.x, it.y, ['#4b8ec0', '#9ad0f0', '#ffffff'], 8, 0.6);
          }
        }
      }
      st.items = st.items.filter((it) => it.x > -120);
      st.thirst -= dt * 4.5; st.hurt = Math.max(0, st.hurt - dt);
      st.minThirst = Math.min(st.minThirst ?? 100, st.thirst);
      // 夸父：跑起来三帧交替（原地/跨步/换腿），腾空时用空中姿
      const STRIDE = [0, 3, 4];
      if (st.y === 0) { st.animT += dt * 9; st.frame = STRIDE[Math.floor(st.animT) % 3]; }
      else st.frame = 5;
      const bob = st.y === 0 ? Math.abs(Math.sin(st.animT * Math.PI / 3)) * 8 : 0;
      const rot = st.y === 0 ? Math.sin(st.animT * Math.PI / 3) * 0.04 : -0.08;
      if (!(st.hurt > 0 && Math.floor(t * 12) % 2) && !Assets.draw(g, 'run', st.frame, KX, ky + 10 - bob, 240, { rot })) {
        Assets.draw(g, 'run', 0, KX, ky + 10 - bob, 240, { rot });
      }
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      // 进度 + 口渴
      UI.drawCard(g, W / 2 - 230, 24, 460, 54, '#fbf3df');
      UI.text(g, '追太阳', W / 2 - 170, 51, 24, { color: UI.INK });
      GK.bar(g, W / 2 - 120, 42, 320, 18, p, '#e9a93a');
      UI.drawCard(g, 40, 30, 300, 46, '#fbf3df');
      UI.text(g, '口渴', 84, 53, 22, { color: UI.INK });
      GK.bar(g, 120, 45, 200, 16, st.thirst / 100, st.thirst < 30 ? '#d8473a' : '#4b8ec0');
      GK.starTip(g, st.hits ? `已绊倒 ${st.hits} 次　绊倒一次少一颗星` : '绊倒一次少一颗星');
      GK.stars(g, Math.max(1, 3 - st.hits), 3, 64, 96);
      if (p >= 1) {
        // 绊倒一次少一颗星
        st.stars = Math.max(1, 3 - st.hits);
        return 'win';
      }
      if (st.thirst <= 0) return 'lose';
    },
  };
})();
