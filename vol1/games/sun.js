// 后羿射日 · 射太阳：按住瞄准蓄力，松手放箭，射下九个，留一个
Games.sun = (() => {
  const { W, H, rnd, ease } = GK;
  const ORIGIN = [262, 470], ARROWS = 15, GOAL = 9, G = 260;
  const SPEED = (p) => 950 + 650 * p;

  function arrow(g, x, y, ang, a = 1) {
    g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha *= a;
    g.strokeStyle = '#4a3020'; g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-60, 0); g.lineTo(18, 0); g.stroke();
    g.fillStyle = '#3a2a1f'; g.beginPath(); g.moveTo(26, 0); g.lineTo(12, -6); g.lineTo(12, 6); g.closePath(); g.fill();
    g.fillStyle = '#b8392a';
    g.beginPath(); g.moveTo(-60, 0); g.lineTo(-48, -8); g.lineTo(-40, 0); g.lineTo(-48, 8); g.closePath(); g.fill();
    g.restore();
  }

  return {
    create() {
      const suns = [];
      for (let i = 0; i < 10; i++) {
        suns.push({ bx: 500 + (i % 5) * 150 + rnd(-30, 30), by: 110 + Math.floor(i / 5) * 170 + rnd(-30, 30), r: rnd(42, 56), ph: rnd(0, 6), sp: rnd(0.5, 1.1), alive: true, fall: 0 });
      }
      return { suns, arrows: [], left: ARROWS, shot: 0, misses: 0, charge: 0, aiming: false, endT: 0 };
    },
    update(st, dt, inp, g, t) {
      GK.bg(g, 'sun');
      const live = st.suns.filter((s) => s.alive);
      const speedUp = 1 + st.shot * 0.12;
      // 太阳：晃来晃去，剩一个时停下来变温和
      for (const s of st.suns) {
        if (s.alive) {
          if (st.shot >= GOAL) { s.x += (900 - s.x) * dt * 1.5; s.y += (150 - s.y) * dt * 1.5; }
          else { s.x = s.bx + Math.sin(t * s.sp * speedUp + s.ph) * 90; s.y = s.by + Math.cos(t * s.sp * 0.8 * speedUp + s.ph) * 40; }
          GK.glow(g, s.x, s.y, s.r * 2.4, st.shot >= GOAL ? '255,220,150' : '255,170,80', 0.45 + 0.1 * Math.sin(t * 4 + s.ph));
          Assets.draw(g, 'sun', 1, s.x, s.y, s.r * 2.3, { ay: 0.5, rot: Math.sin(t + s.ph) * 0.1 });
        } else if (s.fall < 1.6) {
          s.fall += dt; s.vy += 700 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
          if (Math.random() < 0.6) GK.addDots(st, s.x, s.y, ['#ff8a3a', '#ffd070', '#c9452a'], 1, 0.3);
          Assets.draw(g, 'sun', 1, s.x, s.y, s.r * 2 * (1 - s.fall * 0.4), { ay: 0.5, rot: s.fall * 5, alpha: Math.max(0, 1 - s.fall / 1.6) });
        }
      }
      // 瞄准
      const ang = Math.atan2(inp.y - ORIGIN[1], inp.x - ORIGIN[0]);
      if (st.shot < GOAL && st.left > 0) {
        if (inp.pressed) { st.aiming = true; st.charge = 0; }
        if (st.aiming && inp.down) st.charge = Math.min(1, st.charge + dt / 0.7);
        if (st.aiming) {
          const v = SPEED(st.charge);
          g.fillStyle = 'rgba(80,50,30,0.55)';
          for (let i = 1; i < 16; i++) {
            const k = i * 0.045;
            g.beginPath(); g.arc(ORIGIN[0] + Math.cos(ang) * v * k, ORIGIN[1] + Math.sin(ang) * v * k + 0.5 * G * k * k, 3.5 - i * 0.15, 0, Math.PI * 2); g.fill();
          }
        }
        if (st.aiming && (inp.released || !inp.down)) {
          const v = SPEED(st.charge);
          st.arrows.push({ x: ORIGIN[0], y: ORIGIN[1], vx: Math.cos(ang) * v, vy: Math.sin(ang) * v });
          st.left--; st.aiming = false; Sound.sfx.arrow();
        }
      }
      Assets.draw(g, 'sun', 0, 200, 712, 330);
      if (st.aiming || (st.left > 0 && st.shot < GOAL)) arrow(g, ORIGIN[0] - Math.cos(ang) * 30 * st.charge, ORIGIN[1] - Math.sin(ang) * 30 * st.charge, ang, st.aiming ? 1 : 0.6);
      // 飞行中的箭
      for (const a of st.arrows) {
        a.vy += G * dt; a.x += a.vx * dt; a.y += a.vy * dt;
        arrow(g, a.x, a.y, Math.atan2(a.vy, a.vx));
        if (st.shot >= GOAL) continue;
        for (const s of st.suns) {
          if (s.alive && Math.hypot(a.x - s.x, a.y - s.y) < s.r * 0.95) {
            s.alive = false; s.vx = a.vx * 0.1; s.vy = -120; a.dead = true; st.shot++;
            Sound.sfx.thunk(); GK.addDots(st, s.x, s.y, ['#ff8a3a', '#ffd070', '#ffffff'], 22, 1.3);
            GK.float(st, st.shot >= GOAL ? '留下最后一个！' : '射中！', s.x, s.y - 60, UI.RED);
            break;
          }
        }
      }
      // 飞出场外的箭算漏了一发：每漏一发少一颗星
      for (const a of st.arrows) {
        if (!a.dead && (a.x > W + 60 || a.y > H + 60 || a.x < -60 || a.y < -200)) {
          a.dead = true; st.misses++;
          Sound.sfx.bad(); GK.float(st, '漏了一箭！', 640, 130, UI.RED);
        }
      }
      st.arrows = st.arrows.filter((a) => !a.dead && a.x < W + 80 && a.y < H + 80 && a.x > -80 && a.y > -200);
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `射落 ${st.shot} / ${GOAL}`);
      GK.starTip(g, st.misses ? `已漏 ${st.misses} 箭　漏一箭少一颗星` : '漏一箭少一颗星');
      GK.stars(g, Math.max(1, 3 - st.misses), 3, 64, 96);
      UI.drawCard(g, 40, 30, 150, 46, '#fbf3df');
      UI.text(g, `剩余箭 ${st.left}`, 115, 53, 24, { color: st.left <= 3 ? UI.RED : UI.INK });
      if (st.shot >= GOAL || (st.left === 0 && !st.arrows.length)) st.endT += dt;
      if (st.shot >= GOAL && st.endT > 1.6) {
        // 三星看漏了几发：每漏一发少一颗星
        st.stars = Math.max(1, 3 - st.misses);
        return 'win';
      }
      if (st.shot < GOAL && st.endT > 0.8) return 'lose';
    },
  };
})();
