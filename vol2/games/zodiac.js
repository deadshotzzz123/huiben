// 十二生肖 · 生肖排排队：羊了个羊式叠牌，点没被压住的牌进木槽，三张一样就消掉；槽满七张就输
Games.zodiac = (() => {
  const { W, H, rnd, ease } = GK;
  const TW = 84, TH = 92, SLOT = 7, SX = 640 - (SLOT * 92) / 2 + 46, SY = 632;
  const NAME = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
  // 三层叠放；每层是网格坐标（以半格为单位，上一层错开半格，就会压住下面的）
  function layout() {
    const spots = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) spots.push({ x: c * 2, y: r * 2, z: 0 });
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) spots.push({ x: c * 2 + 1, y: r * 2 + 1, z: 1 });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) if ((r + c) % 2 === 0 || c === 1 || c === 2) spots.push({ x: c * 2 + 2, y: r * 2 + 2, z: 2 });
    return spots;
  }
  // 挑战：照羊了个羊第二关的堆法，坐标改用四分之一格。中间十一层交错着压得密密的（有几层和下面正好对齐，
  // 下面整张看不见），左右各扣一竖一横共四摞，每摞只翻开最上面一张；十二生肖全上，一共 240 张。
  // 模拟（tmp/huiben-tmp/vol2/zsim5.cjs）：会往前看一步的玩家约 30% 能过（三星约 15%），旧版挑战是 77%
  const PILE = 10, Q = 4;
  // [起点 x, 起点 y, 列, 行]，每格 4 个单位；起点按居中算（中线 x=12、y=6）
  const LAYERS = [[0, 0, 7, 4], [2, 2, 6, 3], [0, 0, 7, 4], [2, 0, 6, 4], [4, 2, 5, 3], [2, 2, 6, 3],
    [2, 0, 6, 4], [0, 2, 7, 3], [4, 2, 5, 3], [6, 4, 4, 2], [12, 6, 1, 1]];
  // 四摞：前面那张的位置和牌背往哪边露（竖摞往上、横摞往外）
  const PILES = [{ x: 110, y: 262, dx: 0, dy: -6 }, { x: 110, y: 452, dx: 6, dy: 0 }, { x: 1170, y: 262, dx: 0, dy: -6 }, { x: 1170, y: 452, dx: -6, dy: 0 }];
  function layoutHard() {
    const spots = [];
    LAYERS.forEach(([x0, y0, cols, rows], z) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) spots.push({ x: x0 + c * Q, y: y0 + r * Q, z }); });
    for (let p = 0; p < PILES.length; p++) for (let i = 0; i < PILE; i++) spots.push({ pile: p, pi: i, x: -100 - p * 10, y: 0, z: i });
    return spots;
  }
  function deal(ch) {
    const spots = ch ? layoutHard() : layout();
    const n = spots.length - (spots.length % 3);
    // 每局随机挑 7 种生肖（挑战十二种全上），免得种类太多凑不齐
    const pool = [...Array(12).keys()].sort(() => Math.random() - 0.5).slice(0, ch ? 12 : 7);
    const kinds = [];
    for (let i = 0; i < n / 3; i++) { const k = pool[i % pool.length]; kinds.push(k, k, k); }
    kinds.sort(() => Math.random() - 0.5);
    return spots.slice(0, n).map((s, i) => {
      const t = { ...s, k: kinds[i], id: i };
      if (s.pile !== undefined) { const P = PILES[s.pile], back = PILE - 1 - s.pi; t.px = P.x + P.dx * back; t.py = P.y + P.dy * back; }
      else if (ch) { t.px = 640 + (s.x - 12) * 22; t.py = 146 + s.y * 24; }
      else { t.px = 640 + (s.x - 5) * (TW / 2 + 2); t.py = 160 + s.y * (TH / 2 + 2); }
      return t;
    });
  }
  // 扣着的一摞：上面还有牌就翻不开；桌面：更高层错开不到一整张就压住（挑战坐标是四分之一格）
  const covered = (st, a) => {
    if (a.pile !== undefined) return st.tiles.some((b) => !b.gone && b.pile === a.pile && b.pi > a.pi);
    const u = st.ch ? Q : 2;
    return st.tiles.some((b) => b !== a && !b.gone && b.pile === undefined && b.z > a.z && Math.abs(b.x - a.x) < u && Math.abs(b.y - a.y) < u);
  };
  // 每种生肖一种底色（色相绕一圈，相邻的生肖颜色差得开）
  const TINT = ['#cfcfd8', '#d6b892', '#f5bd7a', '#f6c6d6', '#96d0b0', '#cfe08e', '#ee9f92', '#a8dcd8', '#f1da7c', '#a9cbef', '#b9b4ec', '#e3b6e6'];
  const cards = {};
  function tileCanvas(k) {
    if (cards[k]) return cards[k];
    Brush.seed(1500 + k);
    const card = Brush.canvas(TW + 12, TH + 12);
    const cg = card.getContext('2d');
    cg.fillStyle = 'rgba(60,35,15,0.25)'; cg.beginPath(); cg.roundRect(8, 10, TW, TH, 12); cg.fill();
    cg.fillStyle = '#fbf3df'; cg.beginPath(); cg.roundRect(4, 4, TW, TH, 12); cg.fill();
    Brush.watercolor(cg, Brush.rect(8, 8, TW - 8, TH - 8, 30), TINT[k], { layers: 10, alpha: 0.26, amp: 0.08, edge: false });
    cg.strokeStyle = '#8a6a4a'; cg.lineWidth = 2; cg.beginPath(); cg.roundRect(4, 4, TW, TH, 12); cg.stroke();
    return (cards[k] = card);
  }
  let back = null;
  function drawBack(g, x, y) {
    if (!back) {
      Brush.seed(1580);
      back = Brush.canvas(TW + 12, TH + 12);
      const cg = back.getContext('2d');
      cg.fillStyle = 'rgba(60,35,15,0.25)'; cg.beginPath(); cg.roundRect(8, 10, TW, TH, 12); cg.fill();
      cg.fillStyle = '#b8563f'; cg.beginPath(); cg.roundRect(4, 4, TW, TH, 12); cg.fill();
      Brush.watercolor(cg, Brush.rect(10, 10, TW - 12, TH - 12, 30), '#8e3424', { layers: 8, alpha: 0.18, amp: 0.1, edge: false });
      cg.strokeStyle = '#f1d79a'; cg.lineWidth = 2; cg.beginPath(); cg.roundRect(12, 12, TW - 16, TH - 16, 8); cg.stroke();
      cg.strokeStyle = '#5a2a1a'; cg.lineWidth = 2; cg.beginPath(); cg.roundRect(4, 4, TW, TH, 12); cg.stroke();
    }
    g.drawImage(back, x - TW / 2 - 4, y - TH / 2 - 4);
  }
  function drawTile(g, k, x, y, dim, s = 1) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.drawImage(tileCanvas(k), -TW / 2 - 4, -TH / 2 - 4);
    if (!GK.fit(g, 'zodiac', k, 0, -6, 66)) UI.text(g, NAME[k], 0, -6, 40, { color: UI.INK });
    UI.text(g, NAME[k], 0, TH / 2 - 14, 18, { color: '#8a5a3a' });
    if (dim) { g.fillStyle = 'rgba(60,40,30,0.45)'; g.beginPath(); g.roundRect(-TW / 2, -TH / 2, TW, TH, 12); g.fill(); }
    g.restore();
  }

  return {
    // 挑战记用时（秒，越短越好）：绘本记最快一次 rec.chTime，结算卡和游戏库显示
    challenge: { done: '桌上的牌全消完啦', time: (st) => st.used, clock: (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}` },
    create: (o = {}) => ({ ch: !!o.challenge, tiles: deal(!!o.challenge), slot: [], moving: [], helps: 2, clears: 0, cleared: [], used: 0 }),
    update(st, dt, inp, g, t) {
      if (st.ch) st.used += dt;
      GK.bg(g, 'zodiac');
      g.fillStyle = 'rgba(248,240,220,0.2)'; g.fillRect(0, 0, W, H);
      const live = st.tiles.filter((a) => !a.gone);
      // 点牌
      if (inp.pressed && st.slot.length + st.moving.length < SLOT) {
        const hit = live.filter((a) => Math.abs(inp.x - a.px) < TW / 2 && Math.abs(inp.y - a.py) < TH / 2).sort((a, b) => b.z - a.z)[0];
        if (hit && !covered(st, hit)) {
          hit.gone = true;
          // 同种的牌插到一起，方便看
          let at = st.slot.length;
          for (let i = st.slot.length - 1; i >= 0; i--) if (st.slot[i].k === hit.k) { at = i + 1; break; }
          const s = { k: hit.k, x: hit.px, y: hit.py, t: 0 };
          st.slot.splice(at, 0, s);
          Sound.sfx.pop();
        } else if (hit) { Sound.sfx.bad(); GK.float(st, '被压住啦', inp.x, inp.y - 50, '#8a6a4a'); }
      }
      // “移出”：把槽里前三张放回桌面左边
      const hb = { x: 1080, y: 600, w: 150, h: 60 };
      if (inp.pressed && UI.hit(hb, inp.x, inp.y) && st.helps > 0 && st.slot.length) {
        st.helps--;
        // 挑战左边是扣着的牌摞，移出的牌排到左下角一行；第二次叠在上一行上面（会压住没拿走的）
        const col = 1 - st.helps;
        st.slot.splice(0, 3).forEach((s, i) => st.tiles.push(st.ch
          ? { x: -40 + i * Q, y: 40, z: 20 + col, k: s.k, px: 90 + i * 76, py: 612 - col * 8, id: 999 + i + col * 100 }
          : { x: -10 - col * 4, y: i * 2, z: 9, k: s.k, px: 120, py: 210 + i * 110, id: 999 + i + col * 100 }));
        Sound.sfx.whoosh();
      }
      // 三张相同就消掉
      for (let k = 0; k < 12; k++) {
        const same = st.slot.filter((s) => s.k === k && s.t >= 1);
        if (same.length >= 3) {
          same.slice(0, 3).forEach((s) => { st.cleared.push({ ...s, f: 0 }); s.dead = true; });
          st.slot = st.slot.filter((s) => !s.dead); st.clears++;
          Sound.sfx.good(); GK.float(st, `${NAME[k]}儿排好队啦`, 640, SY - 90, '#3f7a3a');
        }
      }
      // 桌面上的牌：先低层后高层；压住的牌发暗
      live.filter((a) => a.pile === undefined && !(st.ch && a.id >= 999)).sort((a, b) => a.z - b.z || a.y - b.y).forEach((a) => drawTile(g, a.k, a.px, a.py, covered(st, a)));
      // 扣着的牌摞：只看得见最上面一张，下面是牌背；底下写还剩几张
      for (let p = 0; p < PILES.length; p++) {
        const pile = live.filter((a) => a.pile === p).sort((a, b) => a.pi - b.pi);
        if (!pile.length) continue;
        pile.forEach((a, i) => (i < pile.length - 1 ? drawBack(g, a.px, a.py) : drawTile(g, a.k, a.px, a.py, false)));
        UI.text(g, `还有 ${pile.length} 张`, PILES[p].x + PILES[p].dx * 4, PILES[p].y + TH / 2 + 20, 19, { color: '#6a4a2a', stroke: 'rgba(255,248,230,0.9)', strokeW: 4 });
      }
      // 移出来的牌（在最上面，谁也压不住）
      live.filter((a) => a.id >= 999 && a.pile === undefined && st.ch).sort((a, b) => a.z - b.z).forEach((a) => drawTile(g, a.k, a.px, a.py, covered(st, a)));
      // 木槽
      UI.drawCard(g, SX - 60, SY - 58, SLOT * 92 + 28, 116, '#c9a066');
      for (let i = 0; i < SLOT; i++) { g.fillStyle = 'rgba(90,60,30,0.25)'; g.beginPath(); g.roundRect(SX + i * 92 - 42, SY - 46, 84, 92, 10); g.fill(); }
      st.slot.forEach((s, i) => {
        s.t = Math.min(1, s.t + dt * 4);
        const tx = SX + i * 92, ty = SY, e = ease(s.t);
        s.x += (tx - s.x) * (s.t < 1 ? e : 1); s.y += (ty - s.y) * (s.t < 1 ? e : 1);
        drawTile(g, s.k, s.x, s.y, false, 0.92);
      });
      for (const c of st.cleared) { c.f += dt / 0.4; g.globalAlpha = 1 - c.f; drawTile(g, c.k, c.x, c.y - c.f * 40, false, 0.92 + c.f * 0.3); g.globalAlpha = 1; }
      st.cleared = st.cleared.filter((c) => c.f < 1);
      if (st.slot.length >= SLOT - 1) { g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 10); UI.text(g, '快满啦！', st.ch ? 640 : SX - 120, st.ch ? SY - 84 : SY, 26, { color: UI.RED, stroke: 'rgba(255,248,230,0.9)', strokeW: 5 }); g.globalAlpha = 1; }
      // 帮忙按钮
      g.globalAlpha = st.helps > 0 ? 1 : 0.4;
      UI.button(g, `移出 ×${st.helps}`, hb.x + hb.w / 2, hb.y + hb.h / 2, hb.w, hb.h, { size: 24, color: '#e8c07a' });
      g.globalAlpha = 1;
      GK.dots(g, st, dt);
      GK.drawFloats(g, st, dt);
      GK.finish(g);
      GK.hud(g, `${st.ch ? '挑战 · ' : ''}桌上还有 ${live.length} 张`);
      GK.stars(g, 1 + st.helps, 3, 64, 52);
      GK.starTip(g, '移出一次少一颗星');
      // 挑战用时：计分卡右边一张小卡（下面是“移出一次少一颗星”，别挡住）
      if (st.ch) {
        UI.drawCard(g, W / 2 + 186, 29, 160, 44, '#f1e2bf');
        UI.text(g, `用时 ${Games.zodiac.challenge.clock(st.used)}`, W / 2 + 266, 52, 22, { color: UI.INK });
      }
      const busy = st.slot.some((s) => s.t < 1);
      if (!live.length && !st.slot.length && !st.cleared.length) { st.stars = 1 + st.helps; return 'win'; }
      const triple = NAME.some((_, k) => st.slot.filter((x) => x.k === k).length >= 3);
      if (st.slot.length >= SLOT && !busy && !triple) return 'lose';
    },
  };
})();
