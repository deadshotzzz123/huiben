// 岳家军守城（战斗）：刷怪、敌人行走、兵和英雄出手、boss 技能、朝中金牌、精忠报国大招
const YJF = (() => {
  const { C, R, S, TROOP, LV_DMG, LV_RATE, HEROES, FOES, BOSSES, MAPS, waveList, waveHp } = YJ;
  const L = YJL;

  // ---------- 刷怪 ----------
  function startWave(G) {
    G.wave++;
    G.queue = waveList(G.wave, MAPS[G.map].name).map((k) => ({ k, gap: k === 'BOSS' ? 2.5 : 0.9 - Math.min(0.45, G.wave * 0.012) }));
    // 第 25 波朱仙镇城墙塌了：多出的近路
    const late = MAPS[G.map].late;
    if (late && G.wave === late.wave) { G.cells[late.path === 1 ? 4 : 0].forEach((cl) => { if (cl.t === 'wall') cl.t = 'path'; }); G.say('城墙塌了！金兵从近路杀来！', 1); G.shake = 0.8; }
    G.spawnT = 0.6; G.breakT = null;
    G.say(G.wave % 10 === 0 ? `第 ${G.wave} 波 · 大将来了！` : G.wave % 5 === 0 ? `第 ${G.wave} 波 · 精英来了！` : `第 ${G.wave} 波`, G.wave % 5 === 0);
    Sound.sfx.gong();
    // 金牌：第 11 波起
    if (G.wave >= 11) {
      const n = G.wave < 20 ? (G.wave % 2 ? 1 : 0) : G.wave < 30 ? 1 + (G.wave % 10 === 0 ? 2 : G.wave % 2) : 2 + (G.wave % 2);
      for (let i = 0; i < n; i++) G.medalPlan.push(3 + i * 7 + L.rnd() * 4);
    }
  }
  function spawn(G, k) {
    const lanes = G.paths.length - (MAPS[G.map].late && G.wave < MAPS[G.map].late.wave ? 1 : 0);
    const path = G.spawnLane++ % Math.max(1, lanes);
    const hp0 = waveHp(G.wave);
    if (k === 'BOSS') {
      const bi = Math.floor(G.wave / 10 - 1) % 5, round = Math.floor((G.wave / 10 - 1) / 5), B = BOSSES[bi];
      const hp = Math.round(hp0 * B.hp * (1 + round * 0.4));
      const f = { k: 'BOSS', bi, round, name: B.name, path, d: 0, x: -99, y: -99, hp, max: hp, sp: B.sp, armor: B.armor || 0, slowT: 0, stun: 0, hurt: 0, burn: 0, t: {}, guard: false, shieldHp: 0, shields: [0.5, 0.25] };
      G.foes.push(f); G.boss = f;
      G.bossIntro = { name: B.name, title: B.title, t: 0 };
      G.shake = 0.6;
      G.intro(f, true);
      return;
    }
    const F = FOES[k], hp = Math.round(hp0 * F.hp);
    const f = { k, path, d: 0, x: -99, y: -99, hp, max: hp, sp: F.sp, armor: F.armor || 0, slowT: 0, stun: 0, hurt: 0, burn: 0, t: {} };
    G.foes.push(f);
    G.intro(f, false);
  }

  // ---------- 敌人 ----------
  function moveFoes(G, dt) {
    if (!(dt > 0)) return;
    const horn = G.foes.some((f) => f.k === 'BOSS' && f.t.horn > 0);
    for (const f of G.foes) {
      if (f.dead) continue;
      f.hurt -= dt; f.slowT -= dt; f.stun -= dt;
      f.weakT = Math.max(0, (f.weakT || 0) - dt);
      if (f.burn > 0) { f.burn -= dt; hit(G, f, f.burnDmg * dt, null); }
      if (f.dead) continue;
      if (f.k === '巫') { f.t.heal = (f.t.heal || 5) - dt; if (f.t.heal <= 0) { f.t.heal = 5; G.foes.forEach((o) => { if (!o.dead && Math.hypot(o.x - f.x, o.y - f.y) < S * 1.6) o.hp = Math.min(o.max, o.hp + o.max * 0.1); }); G.fx.push({ k: 'heal', x: f.x, y: f.y, t: 0 }); } }
      if (f.k === '炮') { f.t.rock = (f.t.rock || 4) - dt; if (f.t.rock <= 0) { f.t.rock = 6; const cs = G.cells.flat().filter((cl) => cl.card && cl.card.t !== 'shovel' && Math.hypot(L.cx(cl.c) - f.x, L.cy(cl.r) - f.y) < S * 3.5); if (cs.length) { const cl = L.pick(cs); cl.stun = 2; G.fx.push({ k: 'rock', x0: f.x, y0: f.y, x1: L.cx(cl.c), y1: L.cy(cl.r), t: 0 }); } } }
      if (f.k === '弩') { f.t.shot = (f.t.shot || 3) - dt; if (f.t.shot <= 0) { f.t.shot = 4.5; const cs = G.cells.flat().filter((cl) => cl.card && cl.card.t !== 'shovel' && Math.hypot(L.cx(cl.c) - f.x, L.cy(cl.r) - f.y) < S * 3); if (cs.length) { const cl = L.pick(cs); cl.stun = Math.max(cl.stun, 1.2); G.fx.push({ k: 'bolt', x0: f.x, y0: f.y, x1: L.cx(cl.c), y1: L.cy(cl.r), t: 0 }); } } }
      if (f.stun > 0 || f.duel > 0 || (f.blockT || 0) > 0) { f.blockT = (f.blockT || 0) - dt; f.duel = (f.duel || 0) - dt; [f.x, f.y] = L.pos(G.paths[f.path], f.d); continue; }
      const flag = G.foes.some((o) => !o.dead && o.k === '旗' && o !== f && Math.abs(o.d - f.d) < S * 2 && o.path === f.path);
      let sp = f.sp * S * (f.slowT > 0 ? 0.6 : 1) * (flag ? 1.3 : 1) * (horn ? 1.4 : 1) * (G.mod.foeSpd || 1) * (f.rage ? 1.35 : 1);
      f.d += sp * dt;
      [f.x, f.y] = L.pos(G.paths[f.path], f.d);
      if (f.d >= G.paths[f.path].len) {
        f.dead = true;
        const lost = f.k === 'BOSS' ? (G.wave <= 10 ? 1 : 2) : 1;
        G.hearts -= lost; G.shake = 0.4; Sound.sfx.bad();
        G.fly(f.k === 'BOSS' ? `${f.name}冲进城门！-${lost}` : '冲进城门！', 1040, 120, UI.RED);
        if (f.k === 'BOSS') G.boss = null;
        if (f.k === 'BOSS' && f.bi === 3) G.bun = Math.max(0, G.bun - 30);
      }
    }
  }

  // ---------- 伤害 ----------
  function hit(G, f, dmg, src) {
    if (f.dead) return;
    if (f.k === 'BOSS') {
      // 韩常举盾：从正面（字卡在他前方）打不进
      if (f.t.guardOn > 0 && src && src.front) return;
      if (f.shieldHp > 0) { const a = Math.min(f.shieldHp, dmg); f.shieldHp -= a; dmg -= a; if (dmg <= 0) return; }
      if (f.bi === 0 && G.foes.some((o) => o.guardOf === f && !o.dead)) dmg *= 0.5;
    }
    if (f.armor && !(src && src.pierceArmor)) dmg *= 1 - f.armor;
    if (G.foes.some((w) => w.weak && Math.hypot(w.x - f.x, w.y - f.y) < 1)) dmg *= 1.25;
    if (f.weakT > 0) dmg *= 1.25;
    f.hp -= dmg; f.hurt = 0.12;
    if (f.hp > 0) return;
    f.dead = true;
    const gold = Math.round((f.k === 'BOSS' ? 100 : FOES[f.k].gold) * (G.mod.bunBonus || 1));
    G.bun += gold; G.kills++; G.fly('+' + gold, f.x, f.y - 30, '#8a5a1a', 0.8);
    GK.addDots(G, f.x, f.y, f.k === 'BOSS' ? ['#f1d79a', '#ffffff', '#b8392a'] : ['#c9a35a', '#ffffff'], f.k === 'BOSS' ? 60 : 8, f.k === 'BOSS' ? 2 : 0.8);
    if (f.k === '狼') for (let i = 0; i < 2; i++) G.foes.push({ k: '马', path: f.path, d: Math.max(0, f.d - i * 20), hp: f.max * 0.3, max: f.max * 0.3, sp: 1.8, armor: 0, slowT: 0, stun: 0, hurt: 0, burn: 0, t: {}, x: f.x, y: f.y });
    if (G.mod.freeEvery && G.kills % 10 === 0) G.freeDraw = (G.freeDraw || 0) + 1;
    if (f.k === 'BOSS') {
      G.boss = null; G.shake = 0.9; Sound.sfx.win();
      G.fly(`${f.name}被打退了！`, 640, 260, '#3f7a3a', 1.6);
      if (G.hand.length < G.handMax) L.receiveCard(G, { t: 'hero', ch: L.pick(HEROES).name[L.rnd() < 0.5 ? 0 : 1], lv: 1 });
      G.medals.forEach((m) => { if (f.bi === 2) m.tap = 0; });
      // 击败Boss后仍可能有小兵；整波实际清空时才生成未选过的锦囊。
    }
  }

  // ---------- 我方出手 ----------
  function fogged(G, x, y) { return G.fog && G.fog.t > 0 && Math.abs(x - G.fog.x) < S * 1.5 && Math.abs(y - G.fog.y) < S * 1.5; }
  function troopFire(G, cl, dt) {
    if (!(dt > 0)) return;
    const cd = cl.card, T = TROOP[cd.ch], x = L.cx(cl.c), y = L.cy(cl.r);
    cl.cd -= dt; cl.anim = Math.max(0, cl.anim - dt);
    if (cl.stun > 0 || cl.medal || cl.cd > 0) return;
    let range = T.range * S * (cl.t === 'high' ? 1 + 1 / T.range : 1) * (fogged(G, x, y) ? 0.5 : 1);
    if (cl.t === 'boat') range *= 1.1;
    const list = L.inRange(G, x, y, range).sort((a, b) => b.d - a.d);
    if (!list.length) return;
    const stats = L.stats(G, cd, cl), dmg = stats.dmg;
    cl.cd = stats.rate;
    let tgt = list[0];
    cl.face = tgt.x < x ? -1 : 1; cl.anim = 0.3;
    const front = tgt.k === 'BOSS' && G.isFront(cl, tgt);
    if (cd.ch === '弓') { tgt = L.shieldFor(G, tgt); shoot(G, 'arrow', x, y - 10, tgt, dmg, cd.lv, { front }); Sound.sfx.arrow(); return; }
    if (cd.ch === '刀') { hit(G, tgt, dmg, { front }); G.fx.push({ k: 'slash', x: tgt.x, y: tgt.y, ang: Math.atan2(tgt.y - y, tgt.x - x), t: 0, lv: cd.lv }); Sound.sfx.slash(); return; }
    if (cd.ch === '枪') {
      const n = 2 + (G.mod.枪pierce || 0);
      list.slice(0, n).forEach((f) => hit(G, f, dmg, { pierceArmor: true, front }));
      G.fx.push({ k: 'thrust', x, y, x1: tgt.x, y1: tgt.y, t: 0, lv: cd.lv }); Sound.sfx.whoosh(); return;
    }
    if (cd.ch === '骑') {
      hit(G, tgt, dmg, { front });
      if (!(tgt.k === 'BOSS' && tgt.bi === 1)) tgt.d = Math.max(0, tgt.d - S * 0.35 * (G.mod.骑knock || 1) * (tgt.k === 'BOSS' ? 0.3 : 1));
      G.fx.push({ k: 'charge', x, y, x1: tgt.x, y1: tgt.y, t: 0, lv: cd.lv }); Sound.sfx.thunk();
    }
  }
  function heroFire(G, hs, dt) {
    if (!(dt > 0)) return;
    const h = hs.h, cl = hs.L, x = hs.x, y = hs.y;
    cl.cd -= dt; cl.anim = Math.max(0, cl.anim - dt);
    if (h.name === '李娃') return;
    if (cl.stun > 0 || cl.medal || hs.Rt.medal || hs.Rt.stun > 0 || cl.cd > 0) return;
    if (h.type === '增益') {
      if (h.name === '王佐') G.foes.forEach((f) => { if (!f.dead && Math.hypot(f.x - x, f.y - y) < h.range * S) f.weakT = 0.5; });
      return;
    }
    const range = h.range * S * (fogged(G, x, y) ? 0.5 : 1);
    let list = L.inRange(G, x, y, range).sort((a, b) => b.d - a.d);
    if (!list.length) return;
    const stats = L.stats(G, cl.card, cl, hs), base = stats.dmg;
    cl.cd = stats.rate; cl.anim = 0.4;
    const tgt = list[0]; hs.L.face = tgt.x < x ? -1 : 1;
    const front = tgt.k === 'BOSS' && G.isFront(cl, tgt);
    switch (h.skill) {
      case 'sweep': list.slice(0, 3).forEach((f) => hit(G, f, base, { front })); G.fx.push({ k: 'sweep', x, y, r: range, ang: Math.atan2(tgt.y - y, tgt.x - x), t: 0 }); Sound.sfx.slash(); break;
      case 'stun': {
        const duel = tgt.k === 'BOSS' && tgt.bi === 1;
        list.filter((f) => Math.hypot(f.x - tgt.x, f.y - tgt.y) < S).forEach((f) => { hit(G, f, base * (duel ? 2 : 1), { front }); if (f.k !== 'BOSS') f.stun = 1; });
        if (duel && !tgt.t.duelDone) { tgt.t.duelDone = 1; tgt.duel = 3; G.fly('锤对锤！', tgt.x, tgt.y - 70, UI.RED); }
        G.fx.push({ k: 'hammers', x: tgt.x, y: tgt.y, t: 0 }); G.shake = Math.max(G.shake, 0.15); Sound.sfx.thunk(); break;
      }
      case 'armor': hit(G, tgt, base * (tgt.armor ? 3 : 1), { pierceArmor: true, front }); G.fx.push({ k: 'armor', x, y, x1: tgt.x, y1: tgt.y, t: 0, lv: 4 }); Sound.sfx.whoosh(); break;
      case 'slow': list.slice(0, 2).forEach((f) => { hit(G, f, base, { front }); f.slowT = 1.6; if (f.armor && !f.t.blocked) { f.blockT = 1.5; f.t.blocked = 1; } }); G.fx.push({ k: 'maces', x: tgt.x, y: tgt.y, t: 0 }); Sound.sfx.thunk(); break;
      case 'snipe': { const big = list.slice().sort((a, b) => b.hp - a.hp)[0], crit = L.rnd() < 0.3; shoot(G, 'snipe', x, y - 10, big, base * (crit ? 2 : 1), 5, { front }, crit); Sound.sfx.arrow(); break; }
      case 'multi': list.slice(0, 3).forEach((f, i) => shoot(G, 'multi', x, y - 10 + (i - 1) * 10, L.shieldFor(G, f), base, 3, { front })); Sound.sfx.arrow(); break;
      case 'fire': shoot(G, 'fire', x, y - 10, tgt, base, 4, { front }); Sound.sfx.arrow(); break;
      case 'bounce': {
        let cur = tgt; const hitSet = [cur], pts = [[x, y]];
        for (let n = 0; n < 4 && cur; n++) {
          pts.push([cur.x, cur.y]);
          if (cur.hp < cur.max * 0.15 && cur.k !== 'BOSS') hit(G, cur, 1e9, null); else hit(G, cur, base, { front });
          cur = G.foes.filter((f) => !f.dead && !hitSet.includes(f) && Math.hypot(f.x - cur.x, f.y - cur.y) < S * 2).sort((a, b) => Math.hypot(a.x - cur.x, a.y - cur.y) - Math.hypot(b.x - cur.x, b.y - cur.y))[0];
          if (cur) hitSet.push(cur);
        }
        G.fx.push({ k: 'knife', pts, t: 0 }); Sound.sfx.slash(); break;
      }
    }
  }
  // 发射时保存落点：同一帧别的兵先杀死目标，也能飞完并回收。
  function shoot(G, k, x, y, tgt, dmg, lv, src, crit = false) {
    const tx = tgt.x, ty = tgt.y - 10;
    G.shots.push({ k, x, y, tx, ty, tgt, dmg, lv, src, crit, ang: Math.atan2(ty - y, tx - x) });
  }
  function flyShots(G, dt) {
    if (!(dt > 0)) return;
    for (const s of G.shots) {
      const alive = s.tgt && !s.tgt.dead;
      const tx = alive ? s.tgt.x : (s.tx ?? s.tgt?.x), ty = alive ? s.tgt.y - 10 : (s.ty ?? (s.tgt?.y - 10));
      if (!Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(s.x) || !Number.isFinite(s.y)) { s.done = true; continue; }
      s.tx = tx; s.ty = ty;
      const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy), step = 900 * dt;
      s.ang = Math.atan2(dy, dx);
      if (d <= step + 6) {
        s.done = true;
        if (alive) {
          hit(G, s.tgt, s.dmg, s.src);
          if (s.k === 'fire') { G.foes.forEach((f) => { if (!f.dead && Math.hypot(f.x - tx, f.y - ty) < S * 0.9) { hit(G, f, s.dmg * 0.4, null); f.burn = 3; f.burnDmg = s.dmg * 0.15; } }); G.fx.push({ k: 'boom', x: tx, y: ty, t: 0 }); }
          if (s.crit) G.fly('暴击！', tx, ty - 40, UI.RED, 0.6);
        }
      } else { s.x += (dx / d) * step; s.y += (dy / d) * step; }
    }
    G.shots = G.shots.filter((s) => !s.done);
  }

  // ---------- boss 技能（每个技能先预警 1 秒） ----------
  function bossAct(G, b, dt) {
    if (!(dt > 0)) return;
    const T = b.t, has = (bi) => b.bi === bi || (b.round > 0 && (b.bi + 4) % 5 === bi);
    const warn = (key, sec, fn) => {
      T[key] = (T[key] ?? sec) - dt;
      if (T[key] <= 1 && !T[key + 'W']) { T[key + 'W'] = 1; G.bossWarn = { skill: key, t: 1 }; }
      if (T[key] <= 0) { T[key] = sec; T[key + 'W'] = 0; fn(); }
    };
    if (has(0)) {
      T.guardOn = (T.guardOn || 0) - dt;
      warn('举盾', 8, () => { T.guardOn = 3; G.fly('举盾！', b.x, b.y - 80, UI.RED); });
      if (!T.guards && b.hp < b.max / 2) { T.guards = 1; for (let i = 0; i < 2; i++) { const hp = b.max * 0.12; G.foes.push({ k: '甲', path: b.path, d: Math.max(0, b.d - 30 - i * 30), hp, max: hp, sp: b.sp, armor: 0.5, slowT: 0, stun: 0, hurt: 0, burn: 0, t: {}, guardOf: b }); } G.fly('护卫上前！', b.x, b.y - 90, UI.RED); }
    }
    if (has(1)) warn('震地', 10, () => { G.cells.flat().forEach((cl) => { if (cl.card && Math.hypot(L.cx(cl.c) - b.x, L.cy(cl.r) - b.y) < S * 2.2) cl.stun = 2; }); G.fx.push({ k: 'quake', x: b.x, y: b.y, t: 0, big: true }); G.shake = 0.5; Sound.sfx.thunk(); });
    if (has(2)) {
      warn('召兵', 12, () => { for (let i = 0; i < 4; i++) G.queue.unshift({ k: i % 2 ? '盾' : '兵', gap: 0.25, d: Math.max(0, b.d - 40 - i * 25), path: b.path }); G.fly('召兵！', b.x, b.y - 80, UI.RED); });
      warn('迷雾', 14, () => { const cs = G.cells.flat().filter((cl) => cl.card); const cl = cs.length ? L.pick(cs) : G.cells[2][5]; G.fog = { x: L.cx(cl.c), y: L.cy(cl.r), t: 5 }; });
    }
    if (has(3)) {
      T.horn = (T.horn || 0) - dt;
      warn('号角', 11, () => { T.horn = 5; G.fly('吹号角！金兵加速', b.x, b.y - 80, UI.RED); Sound.sfx.gong(); });
      warn('狼牙箭', 9, () => { const best = G.cells.flat().filter((cl) => cl.card && cl.card.t !== 'shovel').sort((a, c) => c.card.lv - a.card.lv)[0]; if (best) { best.wound = 6; G.fx.push({ k: 'bolt', x0: b.x, y0: b.y, x1: L.cx(best.c), y1: L.cy(best.r), t: 0 }); } });
    }
    if (has(4)) {
      warn('拐子马', 10, () => { for (let p = 0; p < G.paths.length; p++) for (let i = 0; i < 3; i++) G.queue.unshift({ k: '马', gap: 0.2, path: p }); G.fly('拐子马冲锋！', b.x, b.y - 80, UI.RED); });
      warn('开山斧', 13, () => {
        const row = Math.max(0, Math.min(R - 1, Math.round((b.y - YJ.OY - S / 2) / S)));
        G.cells[row].forEach((cl) => { if (cl.card && (cl.card.t === 'troop' || cl.card.t === 'hero') && cl.card.lv > 1) { cl.card.lv--; G.fly('降一级', L.cx(cl.c), L.cy(cl.r) - 30, UI.RED, 0.6); } });
        G.fx.push({ k: 'axe', row, t: 0 }); G.shake = 0.5; Sound.sfx.bang();
      });
      for (let i = 0; i < b.shields.length; i++) if (b.shields[i] && b.hp < b.max * b.shields[i]) { b.shields[i] = 0; b.shieldHp = b.max * 0.15; b.rage = true; G.fly('金盾！', b.x, b.y - 90, '#c9a35a'); }
    }
  }

  // ---------- 朝中金牌 ----------
  function medals(G, dt) {
    if (!(dt > 0)) return;
    const fast = G.foes.some((f) => f.k === 'BOSS' && f.bi === 2 && !f.dead);
    G.medalPlan = G.medalPlan.map((t) => t - dt * (fast ? 2 : 1));
    // 十二道金牌：哈迷蚩那一波每 4 秒一道
    if (fast && G.wave % 30 === 0) { G.twelveT = (G.twelveT ?? 2) - dt; if (G.twelveT <= 0 && (G.twelve || 0) < 12) { G.twelveT = 4; G.twelve = (G.twelve || 0) + 1; G.medalPlan.push(0); } }
    while (G.medalPlan.some((t) => t <= 0)) {
      G.medalPlan.splice(G.medalPlan.findIndex((t) => t <= 0), 1);
      if (G.medals.filter((m) => !m.done).length >= 4) continue;
      if (G.mod.block10 && !G.blockedWave[Math.floor(G.wave / 10)]) { G.blockedWave[Math.floor(G.wave / 10)] = 1; G.fly('挡下一道金牌', 640, 200, '#3f7a3a'); continue; }
      const li = G.hand.findIndex((c) => c && c.t === 'ling');
      if (li >= 0) { G.hand.splice(li, 1); G.fly('“令”挡下了金牌！', 640, 200, '#3f7a3a'); continue; }
      dropMedal(G);
    }
    for (const m of G.medals) {
      m.crack = Math.max(0, (m.crack || 0) - dt);
      if (m.done) { m.fade += dt; continue; }
      m.warn -= dt;
      if (m.warn > 0) continue;
      if (!m.landed) { m.landed = true; m.cl.medal = m; G.shake = 0.25; Sound.sfx.gong(); }
      m.left -= dt;
      // 宗泽在场：每 3 秒帮忙点一下
      if (G.heroList.some((h) => h.h.name === '宗泽')) { m.zz = (m.zz ?? 3) - dt; if (m.zz <= 0) { m.zz = 3; tapMedal(G, m, true); } }
      if (m.left <= 0 && !m.iron) {
        m.iron = true; m.tap *= 2; m.max = m.tap; m.left = 99;
        G.fly('拖太久，变成铁牌了！', L.cx(m.cl.c), L.cy(m.cl.r) - 50, UI.RED);
        const nb = G.cells.flat().filter((cl) => cl.card && !cl.medal && Math.abs(cl.c - m.cl.c) + Math.abs(cl.r - m.cl.r) === 1);
        if (nb.length && G.medals.filter((x) => !x.done).length < 4) dropMedal(G, L.pick(nb));
      }
    }
    G.medals = G.medals.filter((m) => !m.done || m.fade < 0.6);
  }
  function dropMedal(G, at) {
    let cl = at;
    if (!cl) {
      const cand = G.cells.flat().filter((c) => (c.card || c.t === 'free') && !c.medal && !G.aura.safe[c.r][c.c]);
      if (!cand.length) return;
      // 坏官专挑最厉害的：等级高、英雄优先
      cand.sort((a, b) => score(b) - score(a));
      cl = cand[Math.min(cand.length - 1, (L.rnd() * Math.min(3, cand.length)) | 0)];
    }
    const base = Math.min(10, 5 + Math.floor((G.wave - 11) / 10));
    let tap = Math.ceil(base * (cl.card && cl.card.t === 'hero' ? 1.5 : 1) * (G.mod.tap || 1) * (G.aura.half[cl.r][cl.c] ? 0.5 : 1));
    G.medals.push({ cl, warn: 1.5 + (G.mod.warn || 0), tap, max: tap, left: 8, landed: false, done: false, fade: 0, crack: 0 });
    G.introOnce('金牌', { ch: '金', name: '朝中金牌', line: '坏官送来金牌，把你的兵封住了！', tip: '快连点金牌，点够次数就解开' });
  }
  const score = (cl) => (cl.card ? cl.card.lv * 2 + (cl.card.t === 'hero' ? 5 : 0) : 0) + L.rnd();
  function tapMedal(G, m, auto) {
    if (!m.landed || m.done) return;
    m.tap--; m.crack = 0.15;
    if (!auto) Sound.sfx.click();
    if (m.tap <= 0) {
      m.done = true; m.cl.medal = null; Sound.sfx.good();
      GK.addDots(G, L.cx(m.cl.c), L.cy(m.cl.r), ['#f1d79a', '#c9a35a', '#ffffff'], 18, 1.2);
      G.fly('破！', L.cx(m.cl.c), L.cy(m.cl.r) - 40, '#c9a35a', 0.7);
    }
  }

  // ---------- 精忠报国 ----------
  function ultimate(G) {
    const got = L.RED.every((ch) => G.red && G.red[ch]);
    if (!got) return;
    // 先消耗收集状态，再结算伤害；击杀奖励不会重复触发同一组四字。
    G.red = {};
    const k = G.heroList.some((h) => h.h.name === '岳母') ? 2 : 1;
    G.foes.forEach((f) => { if (!f.dead) { hit(G, f, (f.k === 'BOSS' ? f.max * 0.12 : f.max * 0.8) * k, { pierceArmor: true }); f.stun = 3; } });
    G.ult = { t: 0 }; G.shake = 1; Sound.sfx.gong(); Sound.sfx.sparkle();
  }

  return { startWave, spawn, moveFoes, hit, troopFire, heroFire, flyShots, bossAct, medals, tapMedal, ultimate };
})();
