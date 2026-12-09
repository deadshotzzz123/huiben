// 年的传说 · 赶年兽：年兽从雪堆后探头就点它放爆竹，别吓到小孩子
Games.nian = (() => {
  const { W, H, rnd, ease } = GK;
  const BASE = [[300, 470, 150], [640, 450, 150], [980, 470, 150], [170, 655, 185], [480, 640, 185], [800, 655, 185], [1110, 640, 185]];
  // 挑战：后排 4 个、前排 5 个雪堆，雪堆小一圈才排得下
  const MORE = [[235, 465, 140], [505, 450, 140], [775, 465, 140], [1045, 450, 140], [150, 652, 165], [395, 640, 165], [640, 655, 165], [885, 640, 165], [1130, 652, 165]];
  const GOAL = 12, ESCAPE = 6, CH_GOAL = 20, CH_ESCAPE = 7;
  const mounds = {};
  // 雪堆：年兽和小孩藏在后面
  function snow(SPOTS) {
    const key = SPOTS.length;
    if (mounds[key]) return mounds[key];
    return (mounds[key] = SPOTS.map(([x, y, h], i) => {
      Brush.seed(500 + i);
      const w = h * 1.5, c = Brush.canvas(w + 40, 110), cg = c.getContext('2d');
      // 起伏的雪堆顶：几个包叠在一起，底下压一层蓝灰阴影
      const top = [], ph = Math.random() * 6;
      for (let k = 0; k <= 24; k++) {
        const u = k / 24, bump = 1 + 0.18 * Math.sin(u * 9 + ph) + 0.1 * Math.sin(u * 17 + ph * 2);
        top.push([20 + u * w, 92 - Math.pow(Math.sin(Math.PI * u), 0.7) * 60 * bump]);
      }
      const p = [...top, [w + 20, 100], [20, 100]];
      const gr = cg.createLinearGradient(0, 30, 0, 100);
      gr.addColorStop(0, '#fdfeff'); gr.addColorStop(0.6, '#e8eef5'); gr.addColorStop(1, '#b9c8d8');
      cg.fillStyle = gr; Brush.fillPoly(cg, Brush.deform(p, 2, 0.08));
      Brush.watercolor(cg, top.map(([px, py]) => [px, py + 4]).concat([[w + 10, 60], [30, 60]]), '#ffffff', { layers: 8, alpha: 0.18, amp: 0.2, edge: false });
      Brush.ink(cg, top.slice(2, 23), { width: 1.4, jitter: 0.5, gaps: true, color: '#6a7c90', alpha: 0.45 });
      return c;
    }));
  }

  return {
    challenge: { done: `吓退年兽 ${CH_GOAL} 次啦` },
    create: (o = {}) => {
      const ch = !!o.challenge;
      return { ch, spots: ch ? MORE : BASE, goal: ch ? CH_GOAL : GOAL, escMax: ch ? CH_ESCAPE : ESCAPE, pops: [], nextT: 0.8, score: 0, lives: 3, escaped: 0, bangs: [] };
    },
    update(st, dt, inp, g, t) {
      GK.bg(g, 'nian');
      const SPOTS = st.spots, GOAL = st.goal, ESCAPE = st.escMax;
      const ms = snow(SPOTS);
      st.nextT -= dt;
      const free = SPOTS.map((_, i) => i).filter((i) => !st.pops.some((p) => p.i === i));
      if (st.nextT <= 0 && free.length && st.score < GOAL) {
        const kid = Math.random() < 0.25;
        // 挑战里探头时间缩得更快、最短 0.7 秒
        const stay = st.ch ? Math.max(0.7, 1.4 - st.score * 0.035) : Math.max(0.8, 1.5 - st.score * 0.05);
        st.pops.push({ i: GK.pick(free), kid, k: 0, stay, state: 'up' });
        st.nextT = st.ch ? Math.max(0.3, rnd(0.4, 0.9) - st.score * 0.012) : rnd(0.45, 1.0) - st.score * 0.02;
      }
      // 点击
      if (inp.pressed) {
        for (const p of st.pops) {
          const [x, y, h] = SPOTS[p.i];
          if (p.state !== 'up' || p.k < 0.15) continue;
          if (Math.abs(inp.x - x) < h * 0.55 && inp.y > y - h * 1.05 && inp.y < y + 20) {
            p.state = p.kid ? 'cry' : 'scared'; p.k = 0;
            if (p.kid) { st.lives--; Sound.sfx.bad(); GK.float(st, '别吓到小朋友！', x, y - h - 20, UI.RED); }
            else {
              st.score++; Sound.sfx.bang();
              st.bangs.push({ x: inp.x, y: inp.y, k: 0 });
              GK.addDots(st, inp.x, inp.y, ['#d8473a', '#f9c23a', '#b8392a', '#ffffff'], 26, 1.4);
              GK.float(st, '噼里啪啦！', x, y - h - 20, UI.RED);
            }
            break;
          }
        }
      }
      // 探头的角色：先画后排，再画前排，雪堆盖住下半截
      SPOTS.forEach(([x, y, h], i) => {
        const p = st.pops.find((q) => q.i === i);
        if (p) {
          p.k += dt;
          let up = 0;
          if (p.state === 'up') {
            up = ease(p.k / 0.22);
            if (p.k > p.stay + 0.22) { p.state = 'down'; p.k = 0; if (!p.kid) { st.escaped++; GK.float(st, '溜走了', x, y - h, '#7a5a3a'); } }
          } else if (p.state === 'down') { up = 1 - ease(p.k / 0.22); if (p.k > 0.22) p.dead = true; }
          else { up = 1 - ease((p.k - 0.25) / 0.2); if (p.k > 0.5) p.dead = true; }
          const shake = p.state === 'scared' ? Math.sin(p.k * 60) * 8 : 0;
          g.save(); g.beginPath(); g.rect(x - h, y - h * 1.6, h * 2, h * 1.6 + 30); g.clip();
          Assets.draw(g, 'nian', p.kid ? 1 : 0, x + shake, y + 30 + (1 - up) * h * 1.1, p.kid ? h * 0.85 : h);
          g.restore();
        }
        g.drawImage(ms[i], x - h * 0.75 - 20, y - 50);
      });
      st.pops = st.pops.filter((p) => !p.dead);
      // 爆竹
      for (const b of st.bangs) {
        b.k += dt;
        Assets.draw(g, 'nian', 2, b.x, b.y + 40, 90, { rot: Math.sin(b.k * 30) * 0.3, alpha: 1 - b.k / 0.6 });
        GK.glow(g, b.x, b.y, 90 * (1 + b.k), '255,180,80', Math.max(0, 0.8 - b.k * 1.4));
      }
      st.bangs = st.bangs.filter((b) => b.k < 0.6);
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `${st.ch ? '挑战 · ' : ''}吓跑年兽 ${st.score} / ${GOAL}`);
      GK.stars(g, Math.max(1, 3 - st.escaped), 3, 64, 52);
      GK.hearts(g, st.lives, 3, 64, 96);
      UI.text(g, `溜走 ${st.escaped} / ${ESCAPE}`, W - 345, 52, 22, { color: st.escaped >= ESCAPE - 2 ? UI.RED : '#7a5a3a', stroke: 'rgba(255,250,235,0.9)', strokeW: 5 });
      if (st.score >= GOAL) {
        // 溜走一只少一颗星；吓到小朋友扣掉的心也会影响星数
        st.stars = Math.max(1, Math.min(3 - st.escaped, st.lives));
        return 'win';
      }
      if (st.lives <= 0 || st.escaped >= ESCAPE) return 'lose';
    },
  };
})();
