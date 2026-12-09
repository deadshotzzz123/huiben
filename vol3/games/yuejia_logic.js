// 岳家军守城（规则）：棋盘、征兵抽牌、拖放合成、英雄配对、兵和英雄出手、敌人行走
const YJL = (() => {
  const { C, R, S, OX, OY, TROOP, LV_DMG, LV_RATE, MAX_LV, HEROES, FOES, MAPS } = YJ;
  const FIRST = {}, SECOND = {};
  HEROES.forEach((h, i) => { (FIRST[h.name[0]] = FIRST[h.name[0]] || []).push(i); SECOND[h.name[1]] = i; });
  const cx = (c) => OX + c * S + S / 2, cy = (r) => OY + r * S + S / 2;
  const rnd = Math.random, pick = (a) => a[(rnd() * a.length) | 0];
  const RED = ['精', '忠', '报', '国'];

  // ---------- 地图 ----------
  function buildPaths(m) {
    const main = m.paths[0];
    return m.paths.map((corners, k) => {
      let cs = corners.slice();
      if (k > 0) {
        // 支路的终点落在主路上：接上主路后面的拐点，一起走到城门
        const [lx, ly] = cs[cs.length - 1];
        for (let i = 1; i < main.length; i++) {
          const [a, b] = main[i - 1], [c, d] = main[i];
          if ((a === c && lx === a && ly >= Math.min(b, d) && ly <= Math.max(b, d)) || (b === d && ly === b && lx >= Math.min(a, c) && lx <= Math.max(a, c))) {
            cs = cs.concat(main.slice(i)); break;
          }
        }
      }
      cs = cs.filter((p, i) => !i || p[0] !== cs[i - 1][0] || p[1] !== cs[i - 1][1]);
      const pts = cs.map(([c, r]) => [cx(c), cy(r)]);
      const [x1, y1] = pts[pts.length - 1], [x0, y0] = pts[pts.length - 2], L = Math.hypot(x1 - x0, y1 - y0);
      pts.push([x1 + ((x1 - x0) / L) * S * 0.5, y1 + ((y1 - y0) / L) * S * 0.5]);
      const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
      return { pts, seg, len: seg.reduce((a, b) => a + b, 0) };
    });
  }
  function pos(path, d) {
    for (let i = 0; i < path.seg.length; i++) {
      if (d <= path.seg[i]) { const k = d / path.seg[i], a = path.pts[i], b = path.pts[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
      d -= path.seg[i];
    }
    return path.pts[path.pts.length - 1].slice();
  }
  function newBoard(mi) {
    const m = MAPS[mi], cells = [];
    const cand = [];
    for (let r = 0; r < R; r++) {
      cells.push([]);
      for (let c = 0; c < C; c++) {
        const ch = m.grid[r][c] || '#';
        const t = { '=': 'path', '#': 'waste', X: 'rock', o: 'waste', '^': 'high', '~': 'water', W: 'wall' }[ch] || 'waste';
        cells[r].push({ c, r, t, card: null, cd: 0, anim: 0, stun: 0, wound: 0, treasure: false, dig: 0 });
        if (ch === 'o') cand.push(cells[r][c]);
      }
    }
    // 每条初始活跃路径旁至少一块空地，其余也从活跃路旁补足四块。
    const active = m.paths.filter((p, i) => !m.late || i !== m.late.path || m.late.wave <= 1);
    const beside = (cl, path) => path.slice(1).some(([x, y], i) => {
      const [a, b] = path[i];
      const dx = Math.max(Math.min(a, x) - cl.c, 0, cl.c - Math.max(a, x));
      const dy = Math.max(Math.min(b, y) - cl.r, 0, cl.r - Math.max(b, y));
      return dx + dy === 1;
    });
    const chosen = new Set();
    active.forEach((path) => {
      const near = cand.filter((cl) => beside(cl, path));
      if (!near.some((cl) => chosen.has(cl)) && near.length) chosen.add(pick(near));
    });
    const rest = cand.filter((cl) => !chosen.has(cl) && active.some((path) => beside(cl, path)));
    while (chosen.size < 4 && rest.length) chosen.add(rest.splice((rnd() * rest.length) | 0, 1)[0]);
    chosen.forEach((cl) => { cl.t = 'free'; });
    // 荒地里藏 2~3 块宝箱荒地
    const waste = cells.flat().filter((cl) => cl.t === 'waste');
    waste.sort(() => rnd() - 0.5).slice(0, 2 + (rnd() < 0.5 ? 1 : 0)).forEach((cl) => { cl.treasure = true; });
    // 黄天荡：三条船停在水格上
    const water = cells.flat().filter((cl) => cl.t === 'water');
    water.sort(() => rnd() - 0.5).slice(0, 3).forEach((cl) => { cl.t = 'boat'; });
    return cells;
  }

  // ---------- 卡 ----------
  const isHeroCh = (ch) => !!(FIRST[ch] || SECOND[ch] !== undefined);
  const buildable = (cl, card) => {
    if (cl.medal || !card || !(card.t === 'troop' || card.t === 'hero')) return false;
    if (cl.t === 'free' || cl.t === 'high') return true;
    if (cl.t === 'boat') return card.ch === '弓' || (card.t === 'hero' && heroOfCh(card.ch).some((i) => HEROES[i].type === '远程'));
    return false;
  };
  const heroOfCh = (ch) => HEROES.map((h, i) => h.name.includes(ch) ? i : -1).filter((i) => i >= 0);
  // 场上配好的英雄：左字右字挨着
  function heroes(G) {
    const out = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C - 1; c++) {
      const a = G.cells[r][c].card, b = G.cells[r][c + 1].card;
      if (!a || !b || a.t !== 'hero' || b.t !== 'hero' || !FIRST[a.ch]) continue;
      const i = FIRST[a.ch].find((k) => HEROES[k].name[1] === b.ch);
      if (i === undefined) continue;
      out.push({ i, h: HEROES[i], c, r, L: G.cells[r][c], Rt: G.cells[r][c + 1], lv: Math.min(a.lv, b.lv), x: cx(c) + S / 2, y: cy(r) });
    }
    return out;
  }
  function partnerFor(G) {
    // 场上或手里落单的英雄字：给它配上另一半
    const paired = new Set();
    G.heroList.forEach((h) => { paired.add(h.L); paired.add(h.Rt); });
    const lone = [];
    G.cells.flat().forEach((cl) => { if (cl.card && cl.card.t === 'hero' && !paired.has(cl)) lone.push(cl.card.ch); });
    G.hand.forEach((cd) => { if (cd && cd.t === 'hero') lone.push(cd.ch); });
    if (!lone.length) return null;
    const ch = pick(lone);
    if (FIRST[ch]) return HEROES[pick(FIRST[ch])].name[1];
    return HEROES[SECOND[ch]].name[0];
  }
  function drawCard(G) {
    if (G.forceHero) { G.forceHero = 0; const h = pick(HEROES); return { t: 'hero', ch: h.name[rnd() < 0.5 ? 0 : 1], lv: 1 }; }
    // 开局前三抽一定是兵（刀、弓、枪各一张起步），新手不会一开局就没兵可放
    G.draws = (G.draws || 0) + 1;
    if (G.draws <= 3) return { t: 'troop', ch: ['刀', '弓', '枪'][G.draws - 1], lv: 1 };
    const r = rnd();
    if (G.wave >= 11 && r < 0.03) return { t: 'ling', ch: '令', lv: 1 };
    if (r < 0.05) return { t: 'red', ch: pick(RED), lv: 1 };
    if (r < 0.15 || (G.wave === 4 && !G.gotShovel4)) { G.gotShovel4 = G.wave === 4 || G.gotShovel4; return { t: 'shovel', ch: '铲', lv: 1 }; }
    if (r < 0.35) {
      const p = rnd() < 0.7 && partnerFor(G);
      if (p) return { t: 'hero', ch: p, lv: 1 };
      const h = pick(HEROES);
      return { t: 'hero', ch: h.name[rnd() < 0.5 ? 0 : 1], lv: 1 };
    }
    return { t: 'troop', ch: pick(['刀', '枪', '弓', '骑']), lv: 1 };
  }
  // 铲子单买价：当前征兵单价 + 10，每买过一把再 +5（总比抽一张字贵）
  const shovelPrice = (G) => G.cost + 10 + 5 * (G.shovelBuys || 0);
  const sellValue = (cd) => (cd.t === 'shovel' ? 3 : cd.t === 'ling' ? 5 : 4 * Math.pow(2, cd.lv - 1));
  const canMerge = (a, b) => a && b && a !== b && a.t === b.t && a.ch === b.ch && a.lv === b.lv && a.lv < MAX_LV && (a.t === 'troop' || a.t === 'hero');
  // 只报价当前空位；红字不占槽/大招中途腾位也不扩大本次征兵数量。免费不消耗冻结次数。
  function recruitPlan(G, limit = 3) {
    let bun = G.bun, cost = G.cost, free = G.freeDraw || 0, freeze = G.freeze || 0;
    let count = 0, paid = 0;
    const slots = Math.max(0, Math.min(Math.floor(limit), G.handMax - G.hand.filter(Boolean).length));
    while (count < slots) {
      if (free > 0) free--;
      else {
        if (bun < cost) break;
        bun -= cost; paid += cost;
        if (freeze > 0) freeze--; else cost += G.costStep;
      }
      count++;
    }
    return { count, paid };
  }

  // 所有给牌入口共用：红字立即收集，本轮重复字消失，不退款/补抽。
  // 宝箱在消耗铲子之前给牌，允许暂时超槽以保留原先消耗顺序。
  function receiveCard(G, card, allowOverflow = false) {
    if (card.t === 'red') {
      G.red = G.red || {};
      const duplicate = !!G.red[card.ch];
      G.red[card.ch] = true;
      G.fly(duplicate ? `“${card.ch}”已点亮 · 重复字消失` : `收集“${card.ch}”`, OX + C * S, 600, UI.RED);
      YJF.ultimate(G);
      return true;
    }
    if (!allowOverflow && G.hand.filter(Boolean).length >= G.handMax) return false;
    let i = G.hand.findIndex((cd) => !cd);
    if (i < 0) i = G.hand.length;
    G.hand[i] = card; G.newCards.push({ card, t: 0 });
    return true;
  }

  // 锦囊赠牌独立于征兵；普通牌满手暂存，红字即使满手也不排队。
  const giftCard = (gift) => typeof gift === 'string'
    ? { t: RED.includes(gift) ? 'red' : 'shovel', ch: gift, lv: 1 } : gift;
  function claimGifts(G) {
    let count = 0;
    while (G.giveCards.length) {
      const hasSlot = G.hand.filter(Boolean).length < G.handMax;
      const i = G.giveCards.findIndex((gift) => hasSlot || giftCard(gift).t === 'red');
      if (i < 0) break;
      const card = giftCard(G.giveCards.splice(i, 1)[0]);
      receiveCard(G, card); count++;
    }
    return count;
  }

  // 与战斗出手同源的基础攻击/间隔；不包含对敌特定护甲、暴击等结算。
  function stats(G, card, cl = null, hero = null) {
    const lv = hero ? hero.lv : card.lv, base = hero ? hero.h : TROOP[card.ch];
    if (!base || base.dmg === 0) return { lv, dmg: 0, rate: null };
    const a = G.aura;
    const atk = cl && a ? (hero ? Math.max(a.atk[hero.r][hero.c], a.atk[hero.r][hero.c + 1]) : a.atk[cl.r][cl.c]) : 1;
    const spd = cl && a ? (hero ? Math.max(a.spd[hero.r][hero.c], a.spd[hero.r][hero.c + 1]) : a.spd[cl.r][cl.c]) : 1;
    const wound = hero ? hero.L.wound : cl && cl.wound;
    return {
      lv,
      dmg: base.dmg * Math.pow(hero ? 1.6 : LV_DMG, lv - 1) * atk * (G.mod[hero ? 'hero' : card.ch + 'dmg'] || 1) * (wound > 0 ? 0.5 : 1),
      rate: base.rate * Math.pow(hero ? 0.9 : LV_RATE, lv - 1) / spd * (hero ? 1 : G.mod[card.ch + 'rate'] || 1),
    };
  }

  // ---------- 敌人 ----------
  function foeXY(G, f) { return pos(G.paths[f.path], f.d); }
  function inRange(G, x, y, rad) {
    return G.foes.filter((f) => !f.dead && f.d > 2 && Math.hypot(f.x - x, f.y - y) <= rad);
  }
  // 远程打人：目标前面挨着盾兵，箭被盾兵挡下
  function shieldFor(G, f) {
    if (f.k === '盾') return f;
    const s = G.foes.find((o) => !o.dead && o.k === '盾' && o.path === f.path && o.d > f.d && o.d - f.d < S * 1.3);
    return s || f;
  }

  // 出手：兵按字决定打法；数值受等级、增益光环、迷雾、受伤影响
  function auras(G) {
    const atk = G.cells.map((row) => row.map(() => 1)), spd = G.cells.map((row) => row.map(() => 1)), safe = G.cells.map((row) => row.map(() => false));
    const half = G.cells.map((row) => row.map(() => false));
    const near = (h, fn) => {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 2; dc++) {
        const r = h.r + dr, c = h.c + dc;
        if (r >= 0 && r < R && c >= 0 && c < C) fn(r, c);
      }
    };
    const has = (n) => G.heroList.some((h) => h.h.name === n);
    for (const h of G.heroList) {
      const lvK = 1 + (h.lv - 1) * 0.15;
      if (h.h.name === '岳飞') near(h, (r, c) => { atk[r][c] *= 1 + 0.15 * lvK; });
      if (h.h.name === '岳母') near(h, (r, c) => { atk[r][c] *= 1 + 0.3 * lvK; half[r][c] = true; });
      if (h.h.name === '宗泽') near(h, (r, c) => { spd[r][c] *= 1 + 0.35 * lvK; safe[r][c] = true; });
      if ((h.h.name === '岳云' || h.h.name === '岳飞') && has('岳飞') && has('岳云')) { spd[h.r][h.c] *= 1.25; spd[h.r][h.c + 1] *= 1.25; }
    }
    G.aura = { atk, spd, safe, half };
  }

  return { FIRST, SECOND, RED, cx, cy, rnd, pick, buildPaths, pos, newBoard, isHeroCh, buildable, heroOfCh, heroes, drawCard, shovelPrice, recruitPlan, receiveCard, claimGifts, stats, sellValue, canMerge, foeXY, inRange, shieldFor, auras };
})();
