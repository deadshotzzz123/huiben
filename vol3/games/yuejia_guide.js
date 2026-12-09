// 岳家军守城（新手指引）：只在故事里出现。“征兵”“放兵”两步做完之前金兵不来；
// 之后第一次能合成、抽到铲子、抽到英雄字、点亮红字时，各提示一次（做到了或过一会儿就收起）
const YJG = (() => {
  const L = YJL;
  const HAND_X = 250, HAND_Y = 650, SLOT = 78;
  const slotX = (i) => HAND_X + i * SLOT + SLOT / 2 - 3;
  const TEXT = {
    draw: '先点左下角的“征兵”，花馒头抽字牌',
    place: '按住一张兵字，拖到白色空地上，它就会打金兵',
    merge: '两张一样的字、一样的等级，拖到一起就升一级！',
    shovel: '把铲子拖到深色荒地上，铲出一块新空地',
    hero: '金字是英雄名字的一半：两个字按顺序左右挨着放，就能请出英雄',
    red: '红字会自动收集，凑齐“精忠报国”四个字就放大招！',
  };
  const LATER = ['merge', 'shovel', 'hero', 'red'];

  const handIndex = (G, fn) => G.hand.findIndex((cd) => cd && fn(cd));
  const cells = (G) => G.cells.flat();
  const pathNear = (G, cl) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dc, dr]) => G.cells[cl.r + dr]?.[cl.c + dc]?.t === 'path').length;
  // 能合成的一对：先找“手里一张 + 场上一张”，再找手里两张、场上两张
  function mergePair(G) {
    const hand = G.hand.map((cd, i) => cd && { cd, xy: [slotX(i), HAND_Y], hand: true }).filter(Boolean);
    const board = cells(G).filter((cl) => cl.card && !cl.medal).map((cl) => ({ cd: cl.card, xy: [L.cx(cl.c), L.cy(cl.r)] }));
    for (const a of hand) for (const b of board) if (L.canMerge(a.cd, b.cd)) return [a.xy, b.xy];
    const all = hand.concat(board);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (L.canMerge(all[i].cd, all[j].cd)) return [all[i].xy, all[j].xy];
    return null;
  }
  function bestCell(G, fn) {
    const cand = cells(G).filter(fn);
    if (!cand.length) return null;
    cand.sort((a, b) => pathNear(G, b) - pathNear(G, a) || a.c - b.c);
    return [L.cx(cand[0].c), L.cy(cand[0].r)];
  }
  const triggers = {
    merge: (G) => !!mergePair(G),
    shovel: (G) => handIndex(G, (cd) => cd.t === 'shovel') >= 0,
    hero: (G) => handIndex(G, (cd) => cd.t === 'hero') >= 0,
    red: (G) => Object.keys(G.red || {}).length > 0,
  };
  const finished = {
    merge: (G, s) => G.merges > s.m0 || s.t > 12,
    shovel: (G, s) => G.digs > s.d0 || !triggers.shovel(G) || s.t > 12,
    hero: (G, s) => G.heroList.length > 0 || s.t > 8,
    red: (G, s) => s.t > 6,
  };

  const hold = (G) => !!G.guide && !G.guide.done.place;
  function tick(G, dt) {
    const s = G.guide;
    if (G.buffPick || G.heroBook || G.pauseTip || G.win || G.over) return;
    s.t += dt;
    if (!s.done.draw) { s.cur = 'draw'; if ((G.draws || 0) > 0) { s.done.draw = true; s.t = 0; } return; }
    if (!s.done.place) { s.cur = 'place'; if (cells(G).some((cl) => cl.card && cl.card.t === 'troop')) { s.done.place = true; s.cur = null; G.fly('金兵要来了！', 640, 300, UI.RED, 1.2); } return; }
    if (s.cur && finished[s.cur](G, s)) { s.done[s.cur] = true; s.cur = null; }
    if (!s.cur) {
      const k = LATER.find((key) => !s.done[key] && triggers[key](G));
      if (k) { s.cur = k; s.t = 0; s.m0 = G.merges; s.d0 = G.digs; }
    }
  }
  // 指向哪里：{ at } 点一个位置，{ from, to } 画一条拖动的路线
  function target(G, k) {
    if (k === 'draw') return { at: [124, 652] };
    if (k === 'place') {
      const i = handIndex(G, (cd) => cd.t === 'troop');
      const to = bestCell(G, (cl) => cl.t === 'free' && !cl.card);
      return i >= 0 && to ? { from: [slotX(i), HAND_Y], to } : i >= 0 ? { at: [slotX(i), HAND_Y] } : { at: [124, 652] };
    }
    if (k === 'merge') { const p = mergePair(G); return p && { from: p[0], to: p[1] }; }
    if (k === 'shovel') {
      const i = handIndex(G, (cd) => cd.t === 'shovel');
      const to = bestCell(G, (cl) => cl.t === 'waste' || cl.t === 'rock');
      return i >= 0 && to ? { from: [slotX(i), HAND_Y], to } : null;
    }
    if (k === 'hero') { const i = handIndex(G, (cd) => cd.t === 'hero'); return i >= 0 ? { at: [slotX(i), HAND_Y] } : null; }
    if (k === 'red') return { at: [HAND_X + G.handMax * SLOT + 30 + 51, HAND_Y] };
    return null;
  }

  function ring(g, x, y, t) {
    const k = (t * 1.4) % 1;
    g.save();
    g.strokeStyle = `rgba(192,57,43,${0.9 * (1 - k)})`; g.lineWidth = 4;
    g.beginPath(); g.arc(x, y, 30 + k * 26, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(192,57,43,0.85)'; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, 30, 0, Math.PI * 2); g.stroke();
    g.restore();
  }
  // 朝下的箭头，上下轻轻跳；太靠上时改成从下往上指
  function arrow(g, x, y, t) {
    const up = y < 200, b = Math.abs(Math.sin(t * 5)) * 10, d = up ? 1 : -1, tip = y + d * (40 + b);
    g.save(); g.fillStyle = UI.RED; g.strokeStyle = '#fff8e6'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, tip); g.lineTo(x - 18, tip + d * 26); g.lineTo(x - 7, tip + d * 26); g.lineTo(x - 7, tip + d * 52);
    g.lineTo(x + 7, tip + d * 52); g.lineTo(x + 7, tip + d * 26); g.lineTo(x + 18, tip + d * 26); g.closePath();
    g.stroke(); g.fill(); g.restore();
  }
  // 拖动路线：虚线 + 一个“手指圆点”从起点滑到终点
  function drag(g, [x0, y0], [x1, y1], t) {
    g.save();
    g.setLineDash([10, 9]); g.lineDashOffset = -t * 40; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,248,230,0.9)'; g.lineWidth = 8;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = UI.RED; g.lineWidth = 4; g.stroke();
    g.setLineDash([]);
    const k = Math.min(1, ((t * 0.7) % 1.25) / 1), e = 1 - Math.pow(1 - k, 2);
    const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
    g.globalAlpha = k >= 1 ? 0.4 : 0.9;
    g.fillStyle = '#fff3d2'; g.strokeStyle = UI.RED; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
    ring(g, x1, y1, t);
  }
  function draw(g, G, t) {
    const s = G.guide;
    if (!s.cur || G.buffPick || G.heroBook || G.pauseTip || G.win || G.over || (G.popups[0] && G.popups[0].open)) return;
    const tg = target(G, s.cur);
    if (tg && tg.at) { ring(g, tg.at[0], tg.at[1], t); arrow(g, tg.at[0], tg.at[1], t); }
    else if (tg) drag(g, tg.from, tg.to, t);
    // 顶上的提示条，盖住波次那一行
    const txt = TEXT[s.cur], fs = [...txt].length > 26 ? 22 : 25;
    UI.drawCard(g, 300, 18, 680, 66, '#fff6dc');
    UI.seal(g, '指引', 344, 51, 40, { rot: -0.12 });
    UI.text(g, txt, 668, 52, fs, { color: UI.INK });
  }
  return { hold, tick, draw };
})();
