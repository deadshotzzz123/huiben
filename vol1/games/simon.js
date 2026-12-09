// 女娲补天 · 炼五彩石：记住五彩石亮起的顺序，按同样顺序点一遍，补好天上的窟窿
Games.simon = (() => {
  const { W, H, rnd, ease } = GK;
  const POS = [[390, 500], [515, 410], [640, 375], [765, 410], [890, 500]];
  const RGB = ['230,80,60', '250,210,80', '90,150,230', '250,250,250', '120,90,160'];
  const ROUNDS = 4, ON = 0.55, GAP = 0.22;
  let patches = null;
  // 补天的彩霞，每过一轮补上一块
  function clouds() {
    if (patches) return patches;
    const cols = [['#e8705a', '#f2b45a'], ['#f2d15a', '#9ad07a'], ['#6aa8e0', '#b08ad8'], ['#f7c6cf', '#ffffff']];
    patches = cols.map((cs, i) => {
      Brush.seed(700 + i);
      const c = Brush.canvas(420, 240), cg = c.getContext('2d');
      cs.forEach((col, k) => Brush.watercolor(cg, Brush.ellipse(170 + k * 80, 120 + (k ? 10 : -10), 150, 75, 16), col, { layers: 16, alpha: 0.1, amp: 0.5 }));
      return c;
    });
    return patches;
  }
  const PATCH_AT = [[560, 110], [760, 100], [650, 60], [660, 150]];

  const CH_ROUNDS = 7;
  const rndSeq = (n) => Array.from({ length: n }, rnd0);
  return {
    challenge: { done: `${CH_ROUNDS} 轮全炼成啦` },
    create: (o = {}) => ({ rounds: o.challenge ? CH_ROUNDS : ROUNDS, ch: !!o.challenge, fails: 0, seq: rndSeq(3), phase: 'show', k: -0.8, step: 0, lit: -1, litK: 0, round: 0, lives: 3, patchK: [0, 0, 0, 0] }),
    update(st, dt, inp, g, t) {
      GK.bg(g, 'simon');
      const ps = clouds(), ROUNDS = st.rounds;
      // 四块彩霞按进度补上：普通 4 轮一轮一块，挑战 7 轮按比例补
      const shown = Math.ceil((st.round * 4) / ROUNDS);
      st.patchK = st.patchK.map((v, i) => (i < shown ? Math.min(1, v + dt / 0.8) : v));
      ps.forEach((c, i) => { if (st.patchK[i] > 0) { g.globalAlpha = ease(st.patchK[i]); g.drawImage(c, PATCH_AT[i][0] - 210, PATCH_AT[i][1] - 120); g.globalAlpha = 1; } });
      st.k += dt; st.litK = Math.max(0, st.litK - dt);
      // 演示顺序
      if (st.phase === 'show') {
        const slot = ON + GAP, i = Math.floor(st.k / slot);
        if (st.k >= 0 && i < st.seq.length) {
          if (st.k - i * slot < ON) { if (st.lit !== i) { st.lit = i; Sound.sfx.note(st.seq[i]); } }
        }
        if (st.k >= st.seq.length * slot) { st.phase = 'input'; st.step = 0; st.lit = -1; }
      } else if (st.phase === 'input' && inp.pressed) {
        POS.forEach(([x, y], i) => {
          if (Math.hypot(inp.x - x, inp.y - y) > 62) return;
          st.tap = i; st.litK = 0.35; Sound.sfx.note(i);
          if (st.seq[st.step] === i) {
            st.step++;
            GK.addDots(st, x, y, [`rgb(${RGB[i]})`, '#ffffff'], 10, 0.7);
            if (st.step >= st.seq.length) {
              st.round++; st.phase = 'good'; st.k = 0;
              Sound.sfx.good(); GK.float(st, '补上一块！', 640, 250, '#3f7a3a');
            }
          } else {
            st.lives--; st.fails++; st.phase = 'bad'; st.k = 0; Sound.sfx.bad();
            GK.float(st, '顺序不对，再看一遍', 640, 250, UI.RED);
          }
        });
      } else if ((st.phase === 'good' || st.phase === 'bad') && st.k > 1.2) {
        // 每过一轮重新随机一组，比上一轮多一颗；不再沿用上一轮再加一颗
        if (st.phase === 'good') st.seq = rndSeq(3 + st.round);
        st.phase = 'show'; st.k = -0.3; st.lit = -1;
      }
      // 五彩石
      POS.forEach(([x, y], i) => {
        const showing = st.phase === 'show' && st.lit >= 0 && st.seq[st.lit] === i && st.k - st.lit * (ON + GAP) < ON;
        const tapped = st.tap === i && st.litK > 0;
        const on = showing || tapped;
        const hov = st.phase === 'input' && Math.hypot(inp.x - x, inp.y - y) < 62;
        if (on) GK.glow(g, x, y, 120, RGB[i], 0.9);
        Assets.draw(g, 'simon', i, x, y, on ? 128 : hov ? 116 : 108, { ay: 0.5, alpha: on || st.phase === 'input' ? 1 : 0.75 });
      });
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `${st.ch ? '挑战 · ' : ''}补天 ${st.round} / ${ROUNDS}`);
      GK.starTip(g, st.fails ? `已失败 ${st.fails} 次　一次不错得三星` : '一次不错得三星');
      GK.hearts(g, st.lives, 3);
      const tip = st.phase === 'show' ? '看好啦……' : st.phase === 'input' ? `轮到你了：${st.step} / ${st.seq.length}` : '';
      if (tip) { UI.drawCard(g, W / 2 - 150, 610, 300, 50, '#fbf3df'); UI.text(g, tip, W / 2, 636, 26, { color: UI.INK }); }
      if (st.round >= ROUNDS && st.k > 1) {
        // 三星看失败次数：0 次三星，1 次两星，2 次一星
        st.stars = 3 - st.fails;
        return 'win';
      }
      if (st.lives <= 0 && st.k > 1) return 'lose';
    },
  };
  function rnd0() { return (Math.random() * 5) | 0; }
})();
