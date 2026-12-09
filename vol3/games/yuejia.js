// 岳母刺字 · 岳家军守城（主循环）：随机战场 → 开局三选一 → 征兵/拖放/合成/铲地。
// 故事里守五波就过关（带新手指引，按城门丢的心给星）；挑战是无尽波次，记守住的波数
Games.yuejia = (() => {
  const { C, R, S, OX, OY, HEROES, FOES, BOSSES, SKILL_DESC, MAPS, BUFFS } = YJ;
  const L = YJL, F = YJF, D = YJD, W = 1280, H = 720;
  const HAND_Y = 650, HAND_X = 250, SLOT = 78;
  const BTN_DRAW = { x: 24, y: 610, w: 200, h: 84 }, CAMP = { x: 232 - 0, y: 618, w: 0, h: 0 };
  const BTN_SHOVEL = YJUI.shovelButton;
  const PANEL_X = OX + C * S + 14;
  const STORY_WAVES = 5;
  const best = () => JSON.parse(localStorage.getItem('huiben_yuejia_best') || '{}');
  const seen = () => JSON.parse(localStorage.getItem('huiben_yuejia_seen') || '{}');

  function randomMap(previous) {
    let last = previous;
    if (last === undefined) {
      try { const value = localStorage.getItem('huiben_yuejia_last_map'); last = value === null ? -1 : Number(value); } catch (_) { last = -1; }
    }
    const mi = L.pick(MAPS.map((m, i) => i).filter((i) => i !== last));
    try { localStorage.setItem('huiben_yuejia_last_map', String(mi)); } catch (_) {}
    return mi;
  }
  function newGame(mi = randomMap(), ch = false) {
    const m = MAPS[mi];
    const G = {
      map: mi, cells: L.newBoard(mi), paths: L.buildPaths(m), foes: [], shots: [], fx: [], medals: [], medalPlan: [], blockedWave: {},
      hand: [], handMax: 5, red: {}, newCards: [], heroBook: false, heroBookPage: 0, bun: 40, cost: 8, costStep: 2, hearts: 3, maxHearts: 3, wave: 0, queue: [], spawnT: 0, breakT: 6, spawnLane: 0,
      ch, guide: ch ? null : { step: 0, t: 0, done: {} }, merges: 0, digs: 0,
      kills: 0, clearedWave: 0, passed: false, mod: {}, giveCards: [], heroList: [], aura: null, shake: 0, popups: [], floats: [], dots: [], boss: null, bossIntro: null, buffPick: true, buffs: [], first: true,
    };
    G.say = (txt, big) => { G.banner = { txt, t: 0, big }; };
    G.fly = (txt, x, y, col, s = 1) => G.floats.push({ txt, x, y, col: col || UI.INK, t: 0, s });
    G.intro = (f, boss) => {
      const key = boss ? 'b' + f.bi + '_' + f.round : f.k, sn = seen();
      if (sn[key]) return;
      sn[key] = 1; localStorage.setItem('huiben_yuejia_seen', JSON.stringify(sn));
      if (boss) { const B = BOSSES[f.bi]; G.popups.push({ ch: B.name.slice(-1), kind: 'boss', name: `${B.name} · ${B.title}`, line: B.skills.map((s) => `${s}：${SKILL_DESC[s]}`), tip: '克制：' + B.tip, t: 0, life: 6, delay: 2.2 }); }
      else { const E = FOES[f.k]; G.popups.push({ ch: f.k, kind: E.elite ? 'elite' : 'foe', name: E.intro.split('：')[0], line: [E.intro.split('：')[1]], tip: E.tip, t: 0, life: 4 }); }
    };
    G.introOnce = (key, p) => { const sn = seen(); if (sn[key]) return; sn[key] = 1; localStorage.setItem('huiben_yuejia_seen', JSON.stringify(sn)); G.popups.push({ ...p, kind: 'foe', line: [p.line], t: 0, life: 4 }); if (key === '金牌') G.pauseTip = '朝中发来金牌！快点金牌，把格子解开！'; };
    G.isFront = (cl, b) => { const p = G.paths[b.path], [x2, y2] = L.pos(p, b.d + 20); return (x2 - b.x) * (L.cx(cl.c) - b.x) + (y2 - b.y) * (L.cy(cl.r) - b.y) > 0; };
    G.offer = shuffle(BUFFS.map((b, i) => i)).slice(0, 3);
    return G;
  }
  const shuffle = (a) => a.sort(() => Math.random() - 0.5);

  // ---------- 输入 ----------
  function cellAt(x, y) { const c = Math.floor((x - OX) / S), r = Math.floor((y - OY) / S); return c >= 0 && c < C && r >= 0 && r < R ? { c, r } : null; }
  const handBox = (i) => ({ x: HAND_X + i * SLOT, y: HAND_Y - 36, w: SLOT - 6, h: 72 });
  function press(G, x, y) {
    if (G.heroBook || G.buffPick || G.pauseTip) return;
    // 金牌：点就裂
    const at = cellAt(x, y);
    if (at) { const m = G.medals.find((mm) => !mm.done && mm.landed && mm.cl.c === at.c && mm.cl.r === at.r); if (m) { F.tapMedal(G, m); return; } }
    // 右上弹窗：点开看详情
    const p = G.popups[0];
    if (p && !p.open && !(p.delay > 0) && UI.hit({ x: PANEL_X - 2, y: G.boss ? 440 : 196, w: W - PANEL_X - 22, h: 128 }, x, y)) { p.open = true; return; }
    if (UI.hit(BTN_DRAW, x, y)) { draw(G); return; }
    if (UI.hit(BTN_SHOVEL, x, y)) { buyShovel(G); return; }
    for (let i = 0; i < G.handMax; i++) if (G.hand[i] && UI.hit(handBox(i), x, y)) { G.drag = { card: G.hand[i], from: 'hand', i, x, y, x0: x, y0: y, moved: false }; G.detail = null; G.sel = null; return; }
    if (at) {
      const cl = G.cells[at.r][at.c];
      if (cl.card && !cl.medal) { G.drag = { card: cl.card, from: cl, x, y, moved: false, x0: x, y0: y }; G.detail = null; G.sel = cl; return; }
      G.sel = null;
    }
  }
  function draw(G) {
    L.claimGifts(G);
    const plan = L.recruitPlan(G);
    if (!plan.count) { G.fly(G.hand.filter(Boolean).length >= G.handMax ? '手牌满了，先放到场上' : '馒头不够', 120, 590, UI.RED); Sound.sfx.bad(); return; }
    G.newCards = [];
    for (let i = 0; i < plan.count; i++) {
      if (G.freeDraw > 0) G.freeDraw--;
      else { G.bun -= G.cost; if (G.freeze > 0) G.freeze--; else G.cost += G.costStep; }
      const cd = L.drawCard(G);
      // 本次张数已锁定；中途大招击杀 Boss 的赠牌不能吞掉已付费的抽牌。
      L.receiveCard(G, cd, true);
      if (cd.t === 'ling') G.introOnce('令', { ch: '令', name: '令 · 岳家军将令', line: '拖到金牌上直接解开；放在手里会自动挡一道金牌', tip: '留着防朝中金牌' });
    }
    Sound.sfx.pop();
  }
  // 直接买铲子：比当前征兵单价贵，每买一把再涨一点；不推高征兵价格
  function buyShovel(G) {
    const price = L.shovelPrice(G);
    if (G.hand.filter(Boolean).length >= G.handMax) { G.fly('手牌满了，先放到场上', 950, 590, UI.RED); Sound.sfx.bad(); return; }
    if (G.bun < price) { G.fly(`馒头不够，铲子要 ${price}`, 950, 590, UI.RED); Sound.sfx.bad(); return; }
    G.bun -= price; G.shovelBuys = (G.shovelBuys || 0) + 1;
    G.newCards = [];
    L.receiveCard(G, { t: 'shovel', ch: '铲', lv: 1 });
    G.fly(`-${price} 买到一把铲子`, 950, 590, '#8a5a1a', 0.8);
    Sound.sfx.pop();
  }
  function release(G, x, y) {
    const dg = G.drag; G.drag = null;
    if (!dg || G.heroBook) return;
    // 金牌/大招会在拖动期间改变牌的位置，必须重新核对源对象。
    if (dg.from === 'hand') {
      dg.i = G.hand.indexOf(dg.card);
      if (dg.i < 0) return;
    } else if (G.cells[dg.from.r]?.[dg.from.c] !== dg.from || dg.from.card !== dg.card || dg.from.medal) return;
    if (!dg.moved && Math.hypot(x - dg.x0, y - dg.y0) < 8) {
      G.detail = { card: dg.card, cl: dg.from === 'hand' ? null : dg.from };
      return;
    }
    try { drop(G, dg, x, y); }
    finally { L.claimGifts(G); G.heroList = L.heroes(G); L.auras(G); }
  }
  function drop(G, dg, x, y) {
    const at = cellAt(x, y), to = at && G.cells[at.r][at.c];
    // 拖回营里：卖掉
    if (UI.hit({ x: 0, y: 600, w: 236, h: 120 }, x, y) && dg.from === 'hand') { G.bun += Math.floor(L.sellValue(dg.card) / 2) + 2; G.hand.splice(dg.i, 1); Sound.sfx.whoosh(); return; }
    // 拖到另一张手牌上：手里也能叠
    for (let i = 0; i < G.handMax; i++) if (UI.hit(handBox(i), x, y)) {
      const target = G.hand[i];
      if (target === dg.card) return;
      if (target && L.canMerge(target, dg.card)) {
        merge(G, target, null, x, y);
        if (dg.from === 'hand') G.hand.splice(G.hand.indexOf(dg.card), 1); else dg.from.card = null;
      } else if (dg.from === 'hand') {
        G.hand[i] = dg.card; G.hand[dg.i] = target || null; Sound.sfx.turn();
      } else if (!target || L.buildable(dg.from, target)) {
        G.hand[i] = dg.card; dg.from.card = target || null; dg.from.cd = 0.3;
        G.sel = null; Sound.sfx.turn();
      } else {
        G.fly('交换后这张牌不能放在原格', x, y - 30, UI.RED); Sound.sfx.bad();
      }
      return;
    }
    if (!to) { if (dg.from !== 'hand' && Math.hypot(x - dg.x0, y - dg.y0) < 8) G.sel = dg.from; return; }
    if (dg.from !== 'hand' && to === dg.from) { G.sel = to; return; }
    const cd = dg.card;
    if (cd.t === 'shovel') {
      if (to.t === 'waste' || to.t === 'rock') {
        to.dig++; G.digs++; Sound.sfx.thunk(); GK.addDots(G, L.cx(to.c), L.cy(to.r), ['#8a6a4a', '#c9a35a'], 10);
        if (to.t === 'waste' || to.dig >= 2) { to.t = 'free'; if (to.treasure) { to.treasure = false; if (Math.random() < 0.5) { G.bun += 30; G.fly('+30 馒头', L.cx(to.c), L.cy(to.r) - 30, '#8a5a1a'); } else { L.receiveCard(G, { t: 'troop', ch: L.pick(['刀', '枪', '弓', '骑']), lv: 1 }, true); G.fly('挖到一张兵字', L.cx(to.c), L.cy(to.r) - 30, '#3f7a3a'); } } }
        else G.fly('山石，再铲一下', L.cx(to.c), L.cy(to.r) - 30, '#8a6a4a');
        G.hand.splice(dg.i, 1);
      } else G.fly('铲子要拖到荒地上', x, y - 30, UI.RED);
      return;
    }
    if (cd.t === 'ling') { if (to.medal) { const m = to.medal; m.tap = 1; F.tapMedal(G, m); G.hand.splice(dg.i, 1); } else G.fly('拖到金牌上用', x, y - 30, UI.RED); return; }
    if (cd.t === 'red') { G.fly('红字自动收集，集齐四字自动放大招', x, y - 30, UI.RED); return; }
    if (to.medal) { G.fly('被金牌封住了', x, y - 30, UI.RED); return; }
    if (to.card && L.canMerge(to.card, cd) && L.buildable(to, cd)) {
      merge(G, to.card, to, x, y);
      if (dg.from === 'hand') G.hand.splice(dg.i, 1); else dg.from.card = null;
      return;
    }
    if (!L.buildable(to, cd)) { G.fly(to.t === 'boat' ? '船上只能放弓和远程英雄' : to.t === 'free' ? '不能放这里' : '先用铲子铲开荒地', x, y - 30, UI.RED); Sound.sfx.bad(); return; }
    if (to.card) {
      // 先验证交换两端，再原子提交；手牌可接收任意牌，场格仍遵守地形/金牌。
      if (dg.from !== 'hand' && !L.buildable(dg.from, to.card)) { G.fly('交换后这张牌不能放在原格', x, y - 30, UI.RED); Sound.sfx.bad(); return; }
      const tmp = to.card; to.card = cd; to.cd = 0.3;
      if (dg.from === 'hand') G.hand[dg.i] = tmp;
      else { dg.from.card = tmp; dg.from.cd = 0.3; }
      Sound.sfx.turn(); return;
    }
    to.card = cd; to.cd = 0.3;
    if (dg.from === 'hand') G.hand.splice(dg.i, 1); else dg.from.card = null;
    Sound.sfx.pop();
    G.sel = to;
  }
  function merge(G, card, cl, x, y) {
    card.lv = Math.min(YJ.MAX_LV, card.lv + (Math.random() < (G.mod.double || 0) ? 2 : 1)); G.merges++;
    Sound.sfx.good(); G.fly(`升级！${card.lv} 级`, x, y - 40, '#3f7a3a', 0.8);
    GK.addDots(G, x, y, [YJ.LV_COL[card.lv - 1], '#ffffff', '#c9962a'], 16, 1);
  }

  // ---------- 波次 ----------
  function tickWaves(G, dt) {
    if (G.breakT !== null) {
      // 新手指引：先征兵、放好兵，金兵才出发
      if (G.guide && YJG.hold(G)) return;
      G.breakT -= dt;
      if (G.breakT <= 0) F.startWave(G);
      return;
    }
    G.spawnT -= dt;
    if (G.queue.length && G.spawnT <= 0) {
      const q = G.queue.shift();
      F.spawn(G, q.k);
      const f = G.foes[G.foes.length - 1];
      if (q.path !== undefined) f.path = q.path;
      if (q.d) f.d = q.d;
      G.spawnT = q.gap;
    }
  }
  function waveCleared(G) {
    if (G.hearts <= 0 || G.wave <= G.clearedWave) return;
    G.clearedWave = G.wave;
    let bonus = 15 + G.wave * 3;
    const liwa = G.heroList.find((h) => h.h.name === '李娃');
    if (liwa) bonus += 10 * liwa.lv;
    if (G.mod.interest) bonus += Math.min(30, Math.floor(G.bun * G.mod.interest));
    if (liwa && G.wave % 10 === 0 && G.hearts < G.maxHearts) { G.hearts++; G.fly('李娃送来一颗心', 1100, 150, '#3f7a3a'); }
    G.bun += bonus; G.fly(`守住第 ${G.wave} 波 +${bonus}`, 640, 300, '#3f7a3a');
    G.breakT = G.wave % 5 === 0 ? 6 : 4;
    G.medalPlan = []; G.twelve = 0;
    if (G.wave % 5 === 0) {
      G.offer = shuffle(BUFFS.map((b, i) => i).filter((i) => !G.buffs.includes(i))).slice(0, 3);
      G.buffPick = G.offer.length > 0;
    }
    const b = best(); const k = MAPS[G.map].name;
    if (G.wave > (b[k] || 0)) { b[k] = G.wave; b.max = Math.max(b.max || 0, G.wave); localStorage.setItem('huiben_yuejia_best', JSON.stringify(b)); }
    // 故事：守住第五波就过关；城门一颗心没丢三星，丢一颗两星，再多一星
    if (!G.ch && G.clearedWave >= STORY_WAVES) {
      const lost = G.maxHearts - G.hearts;
      if (Book.st.game?.G === G) Book.st.game.stars = lost <= 0 ? 3 : lost <= 1 ? 2 : 1;
      G.win = true; G.endT = 0; G.detail = G.drag = null; G.buffPick = false;
      G.say('守住城门啦！', 1); Sound.sfx.sparkle();
    }
  }

  return {
    _test: { draw, buyShovel, release, newGame, waveCleared },
    challenge: { endless: true, goal: STORY_WAVES, score: (st) => st.G.clearedWave, fmt: (n) => `守住了 ${n} 波` },
    create: (o = {}) => ({ phase: 'play', G: newGame(undefined, !!o.challenge), t: 0 }),
    update(st, dt, inp, g, t) {
      const G = st.G;
      // 过关 / 城门破了：停一会儿让人看清，再交给绘本的结算卡
      if (G.win || G.over) {
        G.endT = (G.endT || 0) + dt;
        YJUI.render(g, st, G, { x: -1, y: -1, keys: {} }, t, dt, 0);
        if (G.endT > 1.4) return G.win ? 'win' : 'lose';
        return;
      }
      if (G.buffPick && !G.offer.length) G.buffPick = false;
      const hit = (box) => box && UI.hit(box, inp.x, inp.y);
      // 图鉴先于增益/结束弹层处理，开关所在帧也不向底层传递点击。
      if (G.heroBook || (inp.pressed && hit(YJUI.heroButton))) {
        G.drag = null;
        if (!G.heroBook) { G.heroBook = true; G.heroBookPage = 0; }
        else if (inp.pressed) {
          if (hit(YJUI.heroCloseBox)) G.heroBook = false;
          else if (hit(YJUI.heroPrevBox)) G.heroBookPage = Math.max(0, G.heroBookPage - 1);
          else if (hit(YJUI.heroNextBox)) G.heroBookPage = Math.min(Math.ceil(HEROES.length / 6) - 1, G.heroBookPage + 1);
        }
        // 兼容 UI 中仍按帧递增的横幅/预警计时，图鉴期间同样冻结。
        const timers = [G.banner, G.bossWarn].filter(Boolean).map((item) => [item, item.t]);
        YJUI.render(g, st, G, { ...inp, pressed: false, released: false, down: false }, t, 0, 0);
        timers.forEach(([item, value]) => { item.t = value; });
        return;
      }
      st.t += dt;
      if (G.pauseTip) dt = 0;
      const live = !G.buffPick && !G.over && !G.pauseTip;
      if (inp.pressed) {
        if (G.pauseTip) { G.pauseTip = null; }
        else if (G.popups[0] && G.popups[0].open) G.popups[0].open = false, G.popups.shift();
        else if (G.buffPick) pickBuff(G, inp);
        else press(G, inp.x, inp.y);
      }
      if (G.drag && inp.down) {
        G.drag.x = inp.x; G.drag.y = inp.y;
        if (Math.hypot(inp.x - G.drag.x0, inp.y - G.drag.y0) >= 8) { G.drag.moved = true; G.detail = null; }
      }
      if (G.drag && inp.released) release(G, inp.x, inp.y);
      const popOpen = G.popups[0] && G.popups[0].open;
      const sdt = live && !popOpen ? dt : 0;
      if (sdt) {
        G.heroList = L.heroes(G); L.auras(G);
        tickWaves(G, sdt);
        F.moveFoes(G, sdt);
        G.cells.flat().forEach((cl) => { cl.stun = Math.max(0, cl.stun - sdt); cl.wound = Math.max(0, cl.wound - sdt); if (cl.card && cl.card.t === 'troop' && !G.heroList.some((h) => h.L === cl || h.Rt === cl)) F.troopFire(G, cl, sdt); });
        G.heroList.forEach((h) => F.heroFire(G, h, sdt));
        if (G.boss && !G.boss.dead) F.bossAct(G, G.boss, sdt);
        F.flyShots(G, sdt);
        F.medals(G, sdt);
        G.foes = G.foes.filter((f) => !f.dead);
        if (G.hearts <= 0 && !G.over) { G.over = true; G.endT = 0; G.detail = G.drag = null; G.say('城门被攻破了', 1); }
        else if (G.breakT === null && !G.queue.length && !G.foes.length) waveCleared(G);
      } else if (!G.heroList.length) { G.heroList = L.heroes(G); L.auras(G); }
      L.claimGifts(G);
      if (G.guide) YJG.tick(G, dt);
      YJUI.render(g, st, G, inp, t, dt, sdt);
      if (G.guide) YJG.draw(g, G, t);
    },
  };

  // ---------- 选增益 / 结束 ----------
  function pickBuff(G, inp) {
    G.offer.forEach((bi, k) => {
      const box = { x: 250 + k * 270, y: 280, w: 240, h: 200 };
      if (UI.hit(box, inp.x, inp.y)) { BUFFS[bi][1](G); L.claimGifts(G); G.buffs.push(bi); G.buffPick = false; Sound.sfx.good(); if (G.first) { G.first = false; G.breakT = 5; } }
    });
  }
})();
