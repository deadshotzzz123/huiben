// 神农尝百草 · 辨百草：好药草放进左边药篓，红斑点、黑紫叶的毒草丢进右边
Games.herbs = (() => {
  const { W, H, rnd, ease } = GK;
  const GOOD = [0, 1, 2], BAD = [4, 5, 6], SHENNONG = 3;
  const TX = 640, TY = 470, LEFT = 420, RIGHT = 860, GOAL = 15;

  function next(st) {
    const bad = Math.random() < 0.45;
    st.herb = { i: GK.pick(bad ? BAD : GOOD), bad, x: TX, y: TY, k: 0, life: Math.max(3.5, 6 - st.score * 0.18), drag: false, fly: null };
  }
  function judge(st, toBasket) {
    const h = st.herb;
    h.fly = { tx: toBasket ? 190 : 1090, ty: 600, k: 0 };
    if (toBasket && !h.bad) { st.score++; Sound.sfx.good(); GK.float(st, '好药草！', 190, 470, '#3f7a3a'); }
    else if (!toBasket && h.bad) { st.score++; Sound.sfx.pop(); GK.float(st, '扔掉毒草！', 1090, 470, '#3f7a3a'); }
    else if (toBasket && h.bad) { st.lives--; st.poison = 1; Sound.sfx.bad(); GK.float(st, '哎呀，中毒了！', 190, 470, UI.RED); }
    else { Sound.sfx.bad(); GK.float(st, '可惜，这是好药草', 1090, 470, '#8a6a4a'); }
  }

  return {
    create() { const st = { score: 0, lives: 3, poison: 0 }; next(st); return st; },
    update(st, dt, inp, g, t) {
      GK.bg(g, 'herbs');
      // 两边的去处
      for (const [x, label, col] of [[190, '药篓', '#e8c07a'], [1090, '毒草', '#d9b8b8']]) {
        UI.drawCard(g, x - 120, 520, 240, 160, col);
        UI.text(g, label, x, 560, 34, { color: x < W / 2 ? '#3f6a3a' : UI.RED });
        UI.text(g, x < W / 2 ? '← 拖到这里' : '拖到这里 →', x, 620, 22, { color: '#7a5a3a' });
      }
      Assets.draw(g, 'herbs', SHENNONG, 420, 712, 260, { alpha: 0.95 });
      if (st.poison > 0) { st.poison -= dt; g.fillStyle = `rgba(120,40,140,${0.25 * st.poison})`; g.fillRect(0, 0, W, H); }
      const h = st.herb;
      if (h.fly) {
        h.fly.k += dt / 0.35;
        const k = ease(h.fly.k);
        Assets.draw(g, 'herbs', h.i, h.x + (h.fly.tx - h.x) * k, h.y + (h.fly.ty - h.y) * k, 220 * (1 - 0.6 * k), { alpha: 1 - k * 0.5 });
        if (h.fly.k >= 1) next(st);
      } else {
        h.k += dt;
        if (!h.drag) h.life -= dt;
        // 拖动 / 键盘 / 点两边
        const onHerb = Math.abs(inp.x - h.x) < 90 && inp.y > h.y - 240 && inp.y < h.y + 10;
        if (inp.pressed && onHerb) { h.drag = true; h.ox = inp.x - h.x; h.oy = inp.y - h.y; }
        else if (inp.pressed && inp.x < LEFT && inp.y > 500) judge(st, true);
        else if (inp.pressed && inp.x > RIGHT && inp.y > 500) judge(st, false);
        if (inp.keys && (inp.keys.ArrowLeft || inp.keys.ArrowRight)) { judge(st, !!inp.keys.ArrowLeft); inp.keys.ArrowLeft = inp.keys.ArrowRight = false; }
        if (h.drag && !h.fly) {
          if (inp.down) { h.x = inp.x - h.ox; h.y = inp.y - h.oy; }
          else { h.drag = false; if (h.x < LEFT) judge(st, true); else if (h.x > RIGHT) judge(st, false); else { h.x = TX; h.y = TY; } }
        }
        if (!h.fly && h.life <= 0) { GK.float(st, '蔫了……', TX, TY - 260, '#8a6a4a'); h.fly = { tx: TX, ty: TY + 80, k: 0 }; }
        if (!h.fly) {
          const pop = ease(h.k / 0.3);
          Assets.draw(g, 'herbs', h.i, h.x, h.y + Math.sin(t * 2) * 3, 230 * (0.6 + 0.4 * pop) * (h.drag ? 1.05 : 1));
          if (!h.drag) {
            const r = h.life / Math.max(3.5, 6 - st.score * 0.18);
            g.strokeStyle = r < 0.3 ? UI.RED : '#c9a35a'; g.lineWidth = 5; g.lineCap = 'round';
            g.beginPath(); g.arc(TX + 120, TY - 210, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r); g.stroke();
          }
        }
      }
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `认对 ${st.score} / ${GOAL}`);
      GK.hearts(g, st.lives, 3);
      UI.drawCard(g, W / 2 - 230, 92, 460, 46, '#fbf3df');
      UI.text(g, '叶子有红斑点、或者黑紫色的是毒草', W / 2, 115, 22, { color: UI.RED });
      if (st.score >= GOAL) return 'win';
      if (st.lives <= 0) return 'lose';
    },
  };
})();
