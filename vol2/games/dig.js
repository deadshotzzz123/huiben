// 愚公移山 · 一担一担搬走山：黄金矿工式绳钩，看准了放钩抓石头，大石重、小石快、美玉最值钱
Games.dig = (() => {
  const { W, H, rnd, ease } = GK;
  const OX = 640, OY = 185, TIME = 60, GOAL = 650;
  // 种类：[精灵, 大小, 分量（拉的慢）, 价值, 名字]
  const KIND = [
    { s: 1, size: 52, w: 1, v: 20, name: '小石头' },
    { s: 2, size: 110, w: 3.4, v: 70, name: '大石头' },
    { s: 3, size: 48, w: 1.2, v: 120, name: '美玉' },
    { s: 4, size: 90, w: 2.2, v: 8, name: '老树根' },
    { s: 5, size: 56, w: 1.4, v: 0, name: '神秘罐子' },
  ];
  const COL = ['#9a9a9a', '#7a7a7a', '#5fae7a', '#8a5a3a', '#a8643a'];
  function field() {
    const out = [], tries = [[1, 4], [0, 8], [2, 3], [3, 3], [4, 2]];
    for (const [k, n] of tries) for (let i = 0; i < n; i++) {
      for (let a = 0; a < 40; a++) {
        const r = KIND[k].size / 2, x = rnd(90 + r, W - 90 - r), y = rnd(310 + r, 680 - r) + (k === 1 || k === 2 ? 40 : 0);
        if (y > 690 - r) continue;
        if (out.every((o) => Math.hypot(o.x - x, o.y - y) > r + KIND[o.k].size / 2 + 14)) { out.push({ k, x, y, rot: rnd(-0.5, 0.5) }); break; }
      }
    }
    return out;
  }

  return {
    create: () => ({ rocks: field(), ang: 0, dir: 1, len: 60, state: 'swing', grab: null, score: 0, time: TIME, power: 0, bursts: [] }),
    update(st, dt, inp, g, t) {
      GK.bg(g, 'dig');
      st.time -= dt;
      // 钩子：左右摆 → 点一下放下去 → 碰到东西或到底就往回收
      if (st.state === 'swing') {
        st.ang += st.dir * dt * 1.5;
        if (Math.abs(st.ang) > 1.25) { st.ang = Math.sign(st.ang) * 1.25; st.dir *= -1; }
        if (inp.pressed || inp.jump) { st.state = 'down'; Sound.sfx.whoosh(); }
      }
      const sx = Math.sin(st.ang), cy = Math.cos(st.ang);
      if (st.state === 'down') {
        st.len += 640 * dt;
        const hx = OX + sx * st.len, hy = OY + cy * st.len;
        const hit = st.rocks.find((r) => Math.hypot(r.x - hx, r.y - hy) < KIND[r.k].size / 2 + 10);
        if (hit) { st.grab = hit; st.rocks = st.rocks.filter((r) => r !== hit); st.state = 'up'; Sound.sfx.thunk(); }
        else if (hx < 30 || hx > W - 30 || hy > H - 20) { st.state = 'up'; }
      }
      if (st.state === 'up') {
        const w = st.grab ? KIND[st.grab.k].w : 0.5;
        st.len -= (560 / w) * (st.power > 0 ? 2.2 : 1) * dt;
        if (st.len <= 60) {
          st.len = 60; st.state = 'swing';
          if (st.grab) {
            const K = KIND[st.grab.k];
            let v = K.v, text = `${K.name} +${v}`;
            // 神秘罐子：要么是乡亲们送来的干粮（力气大增），要么一罐子宝贝
            if (st.grab.k === 4) { if (Math.random() < 0.5) { st.power = 10; v = 10; text = '乡亲送干粮，力气大增！'; } else { v = 160; text = `一罐宝贝 +${v}`; } }
            st.score += v; Sound.sfx[v >= 100 ? 'sparkle' : 'good']();
            GK.float(st, text, OX, OY - 40, v >= 100 ? UI.RED : '#3f7a3a');
            GK.addDots(st, OX, OY + 30, [COL[st.grab.k], '#f1d79a'], 12);
            st.grab = null;
          }
        }
      }
      st.power = Math.max(0, st.power - dt);
      const hx = OX + sx * st.len, hy = OY + cy * st.len;
      // 地里的东西
      for (const r of st.rocks) if (!GK.fit(g, 'dig', KIND[r.k].s, r.x, r.y, KIND[r.k].size, { rot: r.rot })) GK.stub(g, r.x, r.y, KIND[r.k].size * 0.8, COL[r.k], KIND[r.k].name[0]);
      // 绳子 + 钩子 + 抓着的东西
      g.strokeStyle = '#5a3d26'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(OX, OY); g.lineTo(hx, hy); g.stroke();
      if (st.grab) { const K = KIND[st.grab.k]; GK.fit(g, 'dig', K.s, hx + sx * K.size * 0.4, hy + cy * K.size * 0.4, K.size, { rot: st.grab.rot }) || GK.stub(g, hx, hy + 20, K.size * 0.8, COL[st.grab.k], K.name[0]); }
      hook(g, hx, hy, st.ang, st.grab);
      // 愚公在山顶摇绞盘
      const crank = st.state === 'up' ? Math.sin(t * 16) * 4 : 0;
      if (st.power > 0) GK.glow(g, OX, OY - 50, 90, '255,200,90', 0.5);
      if (!Assets.draw(g, 'dig', 0, OX, OY + 6 + crank, 120)) GK.stub(g, OX, OY - 50, 70, '#c9a35a', '愚');
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      // 计分卡放左上，别挡住山顶的愚公
      UI.drawCard(g, 40, 24, 470, 54, '#fbf3df');
      UI.text(g, '搬山', 80, 51, 24, { color: UI.INK });
      GK.bar(g, 115, 42, 210, 18, st.score / GOAL, '#8a6a4a');
      UI.text(g, `${st.score}/${GOAL}`, 385, 51, 22, { color: UI.INK });
      UI.text(g, `${Math.max(0, Math.ceil(st.time))}秒`, 470, 51, 22, { color: st.time < 10 ? UI.RED : UI.INK });
      if (st.score >= GOAL) { st.stars = st.time > 25 ? 3 : st.time > 10 ? 2 : 1; return 'win'; }
      if (st.time <= 0 || (!st.rocks.length && st.state === 'swing')) return 'lose';
    },
  };

  function hook(g, x, y, ang, grab) {
    g.save(); g.translate(x, y); g.rotate(-ang);
    g.strokeStyle = '#4a4a4a'; g.lineWidth = 5; g.lineCap = 'round';
    const open = grab ? 0.25 : 0.6;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-18, 10, -14 - open * 10, 26); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(18, 10, 14 + open * 10, 26); g.stroke();
    g.fillStyle = '#6a5a4a'; g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill();
    g.restore();
  }
})();
