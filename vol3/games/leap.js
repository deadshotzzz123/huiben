// 跳龙门：小鲤鱼在瀑布上的荷叶、河石、漂木间蓄力跳跃。按住越久跳得越远，落在正中有连击；第 15 跳越过龙门化成金龙
Games.leap = (() => {
  const { W, H, rnd, ease } = GK;
  const N = 15, SPD = 260, MAXH = 1.5, KIND = [3, 4, 5];
  let rip = null;
  // 平台下面的一圈水纹（缓存）
  function ripple() {
    if (rip) return rip;
    Brush.seed(1717);
    rip = Brush.canvas(240, 110);
    const g = rip.getContext('2d');
    Brush.watercolor(g, Brush.ellipse(120, 55, 108, 42, 22), '#eef6f4', { layers: 10, alpha: 0.2, amp: 0.12 });
    Brush.ink(g, Brush.ellipse(120, 55, 98, 36, 30), { closed: true, width: 1.5, jitter: 0.4, color: '#4f7f8a', alpha: 0.5, gaps: true });
    return rip;
  }
  // 一条往上的落脚点：越往上越小越远，最后一个是龙门
  function makePlats() {
    const ps = [{ x: 640, y: 0, r: 70, k: 3, bob: 0 }];
    let side = Math.random() < 0.5 ? -1 : 1;
    for (let i = 1; i <= N; i++) {
      const p = ps[i - 1], D = i === N ? 240 : 158 + i * 6 + rnd(-12, 12), a = rnd(0.5, 0.9);
      let x = p.x + Math.sin(a) * D * side;
      if (x < 390 || x > 890) { side = -side; x = p.x + Math.sin(a) * D * side; }
      ps.push({ x, y: p.y - Math.cos(a) * D, r: i === N ? 50 : Math.max(30, 66 - i * 2.4), k: i === N ? 2 : KIND[(Math.random() * 3) | 0], bob: rnd(0, 6) });
      if (Math.random() < 0.7) side = -side;
    }
    return ps;
  }
  const dist2 = (P, Q) => Math.hypot(Q.x - P.x, Q.y - P.y);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 蓄力指示：绿色区就是这一跳能落上的蓄力范围，黄条涨进绿区时松手
  function chargeMeter(g, st) {
    const P = st.ps[st.cur], Q = st.ps[st.cur + 1];
    if (!Q || st.mode === 'fly' || st.mode === 'splash' || st.mode === 'win' || st.mode === 'lost') return;
    const D = dist2(P, Q);
    const lo = clamp((D - Q.r) / SPD, 0, MAXH), hi = clamp((D + Q.r) / SPD, 0, MAXH), need = clamp(D / SPD, 0, MAXH);
    const c = clamp(st.hold / MAXH, 0, 1), ok = st.mode === 'charge' && st.hold >= lo && st.hold <= hi;
    const w = 168, h = 18, x = clamp(P.x - w / 2, 360, 920), y = P.y - st.cam + 52;
    g.save();
    g.fillStyle = 'rgba(251,243,223,0.94)'; g.strokeStyle = 'rgba(70,48,32,0.55)'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(x - 5, y - 5, w + 10, h + 10, 9); g.fill(); g.stroke();
    g.fillStyle = 'rgba(120,96,72,0.18)'; g.fillRect(x, y, w, h);
    // 当前蓄力
    g.fillStyle = st.hold > hi ? '#d0533a' : '#e8a24a';
    g.fillRect(x, y, w * c, h);
    // 目标区：落得上的蓄力范围
    const zx = x + (lo / MAXH) * w, zw = Math.max(4, ((hi - lo) / MAXH) * w);
    g.fillStyle = ok ? 'rgba(74,150,92,0.85)' : 'rgba(96,160,110,0.38)';
    g.fillRect(zx, y, zw, h);
    // 正中刻度
    const ix = x + (need / MAXH) * w;
    g.strokeStyle = ok ? '#fdf6df' : '#2f6a44'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(ix, y - 2); g.lineTo(ix, y + h + 2); g.stroke();
    g.strokeStyle = 'rgba(70,48,32,0.55)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    const tip = st.mode === 'charge' ? (ok ? '松手！' : st.hold > hi ? '太远了' : '再蓄力') : '按住到绿区里再松手';
    UI.text(g, tip, x + w / 2, y - 15, 18, { color: ok ? '#2f6a44' : '#6a4a30', stroke: 'rgba(251,243,223,0.95)', strokeW: 5, bold: ok });
    g.restore();
  }
  function launch(st) {
    const P = st.ps[st.cur], Q = st.ps[st.cur + 1], D = dist2(P, Q), d = st.hold * SPD;
    const ux = (Q.x - P.x) / D, uy = (Q.y - P.y) / D;
    st.fl = { x0: P.x, y0: P.y, x1: P.x + ux * d, y1: P.y + uy * d, k: 0, dur: 0.42 + d / 900, h: 60 + d * 0.35, err: Math.abs(d - D), D, d, flip: ux < 0 };
    st.mode = 'fly'; st.hold = 0; st.jumps++;
    Sound.sfx.jump();
  }
  function land(st) {
    const f = st.fl, P = st.ps[st.cur], Q = st.ps[st.cur + 1];
    if (f.err <= Q.r) {
      st.cur++; st.bounce = 0.35;
      const perfect = f.err <= Math.max(9, Q.r * 0.3);
      if (perfect) {
        st.combo++; st.perfects++;
        GK.float(st, st.combo > 1 ? `正中！连击 ×${st.combo}` : '正中！', Q.x, Q.y - st.cam - 90, UI.RED);
        GK.addDots(st, Q.x, Q.y - st.cam, ['#ffd56a', '#f29a38', '#fff4c0'], 12 + st.combo * 3, 0.8);
        Sound.sfx.good();
      } else { st.combo = 0; Sound.sfx.thunk(); }
      if (Q.k === 2) { st.mode = 'win'; st.wt = 0; Sound.sfx.gong(); } else st.mode = 'idle';
    } else if (f.d <= P.r) {
      st.mode = 'idle'; st.bounce = 0.3;
      GK.float(st, '再按久一点', P.x, P.y - st.cam - 90, '#5a6a8a');
    } else {
      st.mode = 'splash'; st.sp = 0; st.lives--; st.combo = 0;
      GK.addDots(st, f.x1, f.y1 - st.cam, ['#ffffff', '#cfe6ea', '#8fbcc6'], 22, 1.1);
      GK.float(st, f.d < f.D ? '近了一点点！' : '跳过头啦！', f.x1, f.y1 - st.cam - 70, '#3d6470');
      Sound.sfx.splash();
    }
  }
  // 右侧的龙门进度条
  function progress(g, st) {
    UI.drawCard(g, 1150, 130, 74, 490, '#f4ecdb');
    const y = (i) => 590 - i * (400 / N);
    g.strokeStyle = 'rgba(70,48,32,0.5)'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(1187, y(0)); g.lineTo(1187, y(N)); g.stroke();
    for (let i = 1; i < N; i++) {
      g.fillStyle = i <= st.cur ? '#c9a24a' : 'rgba(90,64,48,0.3)';
      g.beginPath(); g.arc(1187, y(i), i <= st.cur ? 5 : 3.5, 0, 7); g.fill();
    }
    GK.fit(g, 'leap', 2, 1187, y(N) - 8, 56) || GK.stub(g, 1187, y(N), 34, '#c0583e', '门');
    const dragon = st.mode === 'win' && st.wt > 0.8;
    GK.fit(g, 'leap', dragon ? 1 : 0, 1187, y(st.cur), 44) || GK.stub(g, 1187, y(st.cur), 26, '#e0803a', '鱼');
  }
  function drawFish(g, x, y, o) {
    GK.glow(g, x, y - 20, 60, '255,200,120', 0.18);
    GK.fit(g, 'leap', 0, x, y, 92, { ay: 0.8, ...o }) || GK.stub(g, x, y - 20, 50, '#e0803a', '鱼');
  }
  function drawPlats(g, st, t) {
    const ps = st.ps;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i], y = p.y - st.cam;
      if (y < -200 || y > H + 120) continue;
      const bob = Math.sin(t * 2 + p.bob) * 2.5, s = p.r * 2.6;
      const press = i === st.cur && st.mode === 'charge' ? (st.hold / MAXH) * 6 : 0;
      g.globalAlpha = i < st.cur ? 0.55 : 1;
      g.drawImage(ripple(), p.x - s * 0.62, y - s * 0.2 + bob + press, s * 1.24, s * 0.46);
      if (p.k === 2) {
        GK.glow(g, p.x, y - 110, 170, '255,210,120', 0.25 + 0.1 * Math.sin(t * 3));
        GK.fit(g, 'leap', 2, p.x, y + 26, 300, { ay: 1 }) || GK.stub(g, p.x, y - 80, 160, '#c0583e', '龙门');
      } else GK.fit(g, 'leap', p.k, p.x, y + bob + press, s) || GK.stub(g, p.x, y, s * 0.7, '#7fae7a', '');
      g.globalAlpha = 1;
    }
  }
  function falls(g, st, t) {
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const x = 330 + ((i * 197) % 640), len = 40 + (i % 5) * 18, y = ((t * (220 + (i % 4) * 40) + i * 131 - st.cam * 0.4) % 860 + 860) % 860 - 70;
      g.strokeStyle = `rgba(255,255,255,${0.18 + (i % 3) * 0.08})`; g.lineWidth = 2 + (i % 3);
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y + len / 2, x, y + len); g.stroke();
    }
  }
  function drawCarp(g, st, t) {
    const P = st.ps[st.cur], sy = (y) => y - st.cam;
    if (st.mode === 'fly') {
      const f = st.fl, k = f.k, x = f.x0 + (f.x1 - f.x0) * k, y = sy(f.y0 + (f.y1 - f.y0) * k) - f.h * 4 * k * (1 - k);
      drawFish(g, x, y, { flip: f.flip, rot: (f.flip ? 1 : -1) * (0.55 - k * 1.1) });
    } else if (st.mode === 'splash') {
      const f = st.fl, y = sy(f.y1);
      if (st.sp < 0.5) drawFish(g, f.x1, y + st.sp * 60, { flip: f.flip, rot: (f.flip ? -1 : 1) * 0.8, alpha: 1 - st.sp * 2 });
      g.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.8 - st.sp * 0.6)})`; g.lineWidth = 3;
      for (const r of [1, 1.7]) { g.beginPath(); g.ellipse(f.x1, y, 20 + st.sp * 60 * r, 7 + st.sp * 20 * r, 0, 0, 7); g.stroke(); }
    } else if (st.mode === 'win') {
      const gx = P.x, gy = sy(P.y), k = Math.max(0, st.wt - 0.7);
      if (st.wt < 0.9) drawFish(g, gx, gy - st.wt * 40, { alpha: Math.max(0, 1 - Math.max(0, st.wt - 0.6) * 3) });
      GK.glow(g, gx, gy - 120, 260 * Math.min(1, st.wt), '255,215,120', 0.6);
      if (st.wt > 0.6) {
        const dy = gy - 150 - ease(k / 1.8) * 170, wob = Math.sin(st.wt * 4) * 18;
        GK.fit(g, 'leap', 1, gx + wob, dy, 330, { alpha: Math.min(1, k * 2) }) || GK.stub(g, gx, dy, 160, '#e0b040', '龙');
        if (Math.random() < 0.4) GK.addDots(st, gx + rnd(-140, 140), dy + rnd(-60, 60), ['#ffd56a', '#fff4c0'], 3, 0.5);
      }
    } else if (st.mode !== 'lost') {
      const c = st.mode === 'charge' ? st.hold / MAXH : 0, b = st.bounce > 0 ? Math.sin(st.bounce * 18) * 0.24 * st.bounce : 0;
      const y = sy(P.y) + Math.sin(t * 2 + P.bob) * 2.5;
      drawFish(g, P.x, y, { flip: st.face < 0, sy: 1 - c * 0.38 + b });
      if (st.mode === 'charge') GK.glow(g, P.x, y - 20, 40 + c * 40, '255,190,90', 0.25 * c);
    }
  }

  return {
    create: () => ({ ps: makePlats(), cur: 0, lives: 3, combo: 0, perfects: 0, mode: 'idle', hold: 0, jumps: 0, cam: -540, bounce: 0, face: 1, wt: 0, sp: 0, lt: 0 }),
    update(st, dt, inp, g, t) {
      const P = st.ps[st.cur], Q = st.ps[st.cur + 1];
      const want = P.y - (st.mode === 'win' ? 540 : st.cur >= N - 1 ? 600 : 540);
      st.cam += (want - st.cam) * Math.min(1, dt * 3.5);
      // 操作：按住屏幕蓄力、松手起跳（键盘：按住空格）
      const K = inp.keys || {}, holding = inp.down || K[' '] || K.Enter;
      if (st.mode === 'idle' && ((inp.pressed && inp.y > 95 && !(inp.x > 1000 && inp.y < 120)) || inp.jump)) { st.mode = 'charge'; st.hold = 0; Sound.sfx.pop(); }
      if (st.mode === 'charge') { st.hold = Math.min(MAXH, st.hold + dt); if (!holding) launch(st); }
      if (st.mode === 'fly' && (st.fl.k += dt / st.fl.dur) >= 1) land(st);
      if (st.mode === 'splash' && (st.sp += dt) > 1.2) st.mode = st.lives > 0 ? 'idle' : 'lost';
      if (st.mode === 'lost') st.lt += dt;
      if (st.mode === 'win') st.wt += dt;
      if (st.bounce > 0) st.bounce -= dt;
      if (Q && st.mode !== 'fly') st.face = Q.x < P.x ? -1 : 1;

      GK.bg(g, 'leap');
      g.fillStyle = 'rgba(244,246,240,0.22)'; g.fillRect(0, 0, W, H);
      falls(g, st, t);
      drawPlats(g, st, t);
      drawCarp(g, st, t);
      chargeMeter(g, st);
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      progress(g, st);
      GK.hearts(g, st.lives, 3, 70, 52);
      if (st.combo > 1) UI.text(g, `连击 ×${st.combo}`, 110, 100, 24, { color: UI.RED, stroke: 'rgba(251,243,223,0.9)', strokeW: 5 });
      GK.hud(g, `跳龙门 · ${st.cur} / ${N}`);
      GK.starTip(g, '一次水都不掉就是三星，每掉一次少一颗星', 128);
      if (st.jumps === 0 && st.mode !== 'fly') {
        UI.drawCard(g, W / 2 - 220, 640, 440, 50, '#fbf3df');
        UI.text(g, '按住屏幕蓄力，松手就跳！', W / 2, 665, 26, { color: UI.INK });
      }
      if (st.mode === 'lost') {
        UI.text(g, '小鲤鱼没力气了……', W / 2, 360, 46, { color: UI.RED, stroke: '#fbf3df', strokeW: 8 });
        if (st.lt > 1.2) return 'lose';
      }
      if (st.mode === 'win') {
        if (st.wt > 1) UI.text(g, '鲤鱼跃龙门，化作金龙！', W / 2, 640, 44, { color: UI.RED, stroke: '#fbf3df', strokeW: 8 });
        if (st.wt > 3) {
          // 只看掉水次数：一次不掉三星，每掉一次少一颗星（正中只算加分表现，不影响星）
          st.stars = Math.max(1, st.lives);
          return 'win';
        }
      }
    },
  };
})();
