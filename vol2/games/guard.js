// 沉香救母 · 守护山道：塔防。点空地请帮手（沉香单体重击 / 宝莲灯一圈都打+减速 / 霹雳大仙闪电连锁），
// 点帮手弹出属性和升级、请走；十波天兵越来越强，最后一波二郎神亲自出马（天眼定住帮手、放哮天犬）
Games.guard = (() => {
  const { W, H, rnd, ease } = GK;
  // 故事地图：山道从左边进来，弯两道，从右边出去
  const PATH = [[-40, 250], [230, 250], [330, 470], [560, 520], [660, 250], [900, 200], [1000, 470], [1300, 470]];
  const SPOTS = [[200, 390], [420, 380], [470, 620], [730, 410], [820, 330], [800, 110], [1120, 360], [1000, 600], [560, 200], [1170, 590]];
  // 无限模式地图：山道从底下进来，蛇形拐三层，最后进右上角的山门；空地都夹在两层路中间或拐弯处，一块地能打到两段路
  const PATH_CH = [[470, 760], [470, 555], [1010, 555], [1090, 470], [1010, 385], [380, 385], [300, 300], [380, 215], [1080, 215], [1140, 245]];
  const SPOTS_CH = [[470, 300], [660, 300], [850, 300], [600, 470], [800, 470], [930, 470], [360, 480], [205, 300], [700, 640], [900, 640]];
  // 无限模式花灵气才能开的空地：也都挨着路（右上进山门前、右边拐弯外、底下入口旁）
  const EXTRA_CH = [[1040, 300], [1180, 500], [560, 650], [1100, 640]];
  // 三种帮手，每种三级；lotus 另有减速比例，bolt 另有连锁个数
  const TOWERS = [
    { name: '沉香', cost: 70, col: '#5a7fb8', feat: '单体重击', up: [70, 110],
      lv: [{ dmg: 9, rate: 0.9, range: 140 }, { dmg: 16, rate: 0.8, range: 150 }, { dmg: 28, rate: 0.66, range: 165 }] },
    { name: '宝莲灯', cost: 90, col: '#e9b23a', feat: '范围伤害·减速', up: [80, 120],
      lv: [{ dmg: 4, rate: 1.3, range: 130, slow: 0.35 }, { dmg: 6, rate: 1.2, range: 140, slow: 0.45 }, { dmg: 10, rate: 1.1, range: 155, slow: 0.55 }] },
    { name: '霹雳大仙', cost: 120, col: '#8a6ac8', feat: '闪电连锁', up: [100, 150],
      lv: [{ dmg: 11, rate: 1.6, range: 170, chain: 3 }, { dmg: 16, rate: 1.4, range: 180, chain: 4 }, { dmg: 26, rate: 1.2, range: 195, chain: 5 }] },
  ];
  // 敌人：0 天兵 1 哮天犬（快）2 巨灵神（血厚、不太怕减速）3 二郎神（boss）；血量每波再乘 1+0.2×波次+0.02×波次²（越往后涨得越快）
  const FOE = [
    { name: '天兵', hp: 16, sp: 60, h: 92, gold: 6, gate: 1, res: 0 },
    { name: '哮天犬', hp: 9, sp: 118, h: 64, gold: 5, gate: 1, res: 0 },
    { name: '巨灵神', hp: 90, sp: 34, h: 150, gold: 22, gate: 3, res: 0.5 },
    { name: '二郎神', hp: 1500, sp: 24, h: 190, gold: 0, gate: 10, res: 0.6 },
  ];
  // 波次：[兵种, 数量, 间隔秒]；故事里守 5 波，第 5 波二郎神
  const WAVES = [
    [[0, 8, 1.1]],
    [[0, 10, 0.9], [1, 4, 0.6]],
    [[0, 12, 0.8], [2, 1, 1]],
    [[2, 2, 2.5], [0, 12, 0.6], [1, 6, 0.4]],
    [[0, 8, 0.7], [3, 1, 3], [1, 6, 0.45]],
  ];
  // 无限模式第 6 波起：这几波轮着来、人数越来越多，每 5 波来一次二郎神（一次比一次血厚）
  const MORE = [
    [[1, 16, 0.4], [0, 6, 0.6]],
    [[2, 3, 2.2], [0, 14, 0.55], [1, 6, 0.4]],
    [[0, 18, 0.45], [1, 10, 0.35], [2, 2, 2]],
    [[2, 5, 2.0], [0, 16, 0.45], [1, 10, 0.35]],
    [[0, 10, 0.6], [3, 1, 3], [1, 8, 0.4], [2, 2, 3]],
  ];
  function waveAt(n) {
    if (n < WAVES.length) return WAVES[n];
    const m = 1 + Math.floor((n - WAVES.length) / MORE.length) * 0.25;
    return MORE[(n - WAVES.length) % MORE.length].map(([k, c, gap]) => [k, k === 3 ? 1 : Math.round(c * m), gap]);
  }
  const isLast = (st) => !st.ch && st.wave >= WAVES.length - 1;
  const BOSS_HP = 370;
  // 无限模式二郎神：起步血量 ×BOSS_BASE_CH，每多来一次血量多加 BOSS_GROW_CH 倍（故事里是 ×1、0.8）
  const BOSS_BASE_CH = 1, BOSS_GROW_CH = 1.4;
  const BREAK = 9, START_QI = 180, GATE = 20;
  // 无限模式：山门只有 5 点血，小兵扣 1、巨灵神扣 2、二郎神一冲就破；
  // 花 500 灵气可以把路边空地开出来，多一块能请帮手的地方（位置在上面的 EXTRA_CH，都挨着路）
  const ENDLESS_GATE = 5, LAND_COST = 500;
  // 无限模式敌人血量倍数：base 起步倍数，grow 第 5 波以后每波再多乘的比例（数值用 tmp/huiben-tmp/vol2/guard_endless_map_sim.cjs 调）
  const CH_HP = { base: 1.5, grow: 0.06 };   // 模拟：贪心混搭守到约 18 波，只请沉香约 14 波
  // 左下角的一次性道具，用完要等冷却：补山门（每买一次贵 40）/ 天雷符（全场雷击）/ 定身符（全场定住）/ 劈山斧（几秒内帮手伤害翻倍）
  const ITEMS = [
    { name: '补山门', cost: 120, cd: 0 },
    { name: '天雷符', cost: 150, cd: 20 },
    { name: '定身符', cost: 100, cd: 25 },
    { name: '劈山斧', cost: 140, cd: 30 },
  ];
  const AXE_T = 8;
  const itemCost = (st, i) => (i === 0 ? ITEMS[0].cost + 40 * st.gateBuys : ITEMS[i].cost);
  // 道具威力跟着波次涨：天雷对小怪的伤害按这一波敌人的血量倍数算，定身时间也慢慢变长
  const hpScale = (st) => {
    const w = Math.max(0, st.wave);
    return (1 + 0.2 * w + 0.02 * w * w) * (st.ch ? CH_HP.base * (1 + CH_HP.grow * Math.max(0, w - 4)) : 1);
  };
  const thunderDmg = (st) => Math.round(30 * hpScale(st));
  const freezeTime = (st) => Math.min(5, 3 + 0.1 * Math.max(0, st.wave));
  const dmgMul = (st) => (st.axeT > 0 ? 2 : 1);
  // 无限模式里二郎神每来一次多一样本领（第 n 次来就有前 n 样）
  const BOSS_SKILLS = ['天眼定身 · 哮天犬', '天眼一次定两个', '发怒时金身护体', '召来天兵', '刀光横扫'];
  // 面板尺寸和左下按钮：必须写在 return 之前，否则 const 永远没初始化
  const BUILD_W = 330, BUILD_H = 120, INFO_W = 300, INFO_H = 176;
  const BTN_SPEED = { x: 40, y: 640, w: 110, h: 52 }, BTN_NEXT = { x: 166, y: 640, w: 170, h: 52 };
  function makeMap(path, spots, extra) {
    const seg = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
    return { path, spots, extra, seg, len: seg.reduce((a, b) => a + b, 0), road: null };
  }
  const MAPS = { story: makeMap(PATH, SPOTS, []), endless: makeMap(PATH_CH, SPOTS_CH, EXTRA_CH) };
  // 当前这一局的地图：每帧 update 开头按 st.ch 切一次（同一时间只有一局在跑）
  let M = MAPS.story;
  function at(d) {
    const { path, seg } = M;
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i]) { const k = d / seg[i], a = path[i], b = path[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, b[0] < a[0]]; }
      d -= seg[i];
    }
    return [...path[path.length - 1], false];
  }
  const stat = (tw) => TOWERS[tw.k].lv[tw.lv];
  const spent = (tw) => TOWERS[tw.k].cost + TOWERS[tw.k].up.slice(0, tw.lv).reduce((a, b) => a + b, 0);
  const refund = (tw) => Math.floor(spent(tw) * 0.7);
  const foeXY = (f) => { const p = at(f.d); return [p[0], p[1] - FOE[f.k].h * 0.45]; };
  const inRange = (st, x, y, r) => st.foes.filter((f) => !f.dead && f.d > 0 && Math.hypot(at(f.d)[0] - x, at(f.d)[1] - y) < r);
  function roadCanvas() {
    if (M.road) return M.road;
    Brush.seed(808);
    const road = (M.road = Brush.canvas(W, H)), PATH = M.path;
    const rg = road.getContext('2d');
    rg.lineCap = rg.lineJoin = 'round';
    rg.strokeStyle = 'rgba(150,110,70,0.55)'; rg.lineWidth = 64;
    rg.beginPath(); PATH.forEach(([x, y], i) => (i ? rg.lineTo(x, y) : rg.moveTo(x, y))); rg.stroke();
    rg.strokeStyle = 'rgba(214,180,130,0.7)'; rg.lineWidth = 50; rg.stroke();
    // 路两边的墨线：故事地图照旧上下偏 30；无限地图有竖着走的路，按每个拐点的法线往两侧偏
    const side = (k) => M === MAPS.story ? PATH.map(([x, y]) => [x, y + 30 * k]) : PATH.map(([x, y], i) => {
      const a = PATH[Math.max(0, i - 1)], b = PATH[Math.min(PATH.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return [x - (dy / l) * 30 * k, y + (dx / l) * 30 * k];
    });
    Brush.ink(rg, side(-1), { width: 1.6, jitter: 0.6, gaps: true, color: '#6a4a30', alpha: 0.5 });
    Brush.ink(rg, side(1), { width: 1.6, jitter: 0.6, gaps: true, color: '#6a4a30', alpha: 0.5 });
    for (const [x, y] of M.spots) {
      Brush.watercolor(rg, Brush.ellipse(x, y + 8, 50, 22, 14), '#9a8a5a', { layers: 8, alpha: 0.14, amp: 0.2 });
      Brush.ink(rg, Brush.ellipse(x, y + 8, 46, 19, 18), { closed: true, width: 1.4, jitter: 0.4, color: '#5a4030', alpha: 0.5 });
    }
    return road;
  }

  return {
    challenge: { endless: true, goal: WAVES.length, score: (st) => st.held, fmt: (n) => `守住了 ${n} 波` },
    _CH_HP: CH_HP,  // 给数值模拟调用
    create: (o = {}) => {
      const ch = !!o.challenge, map = ch ? MAPS.endless : MAPS.story;
      const slots = map.spots.concat(map.extra);
      return { ch, held: 0, bosses: 0, qi: START_QI, gate: ch ? ENDLESS_GATE : GATE, gateMax: ch ? ENDLESS_GATE : GATE, wave: -1, queue: [], spawnT: 0, breakT: 5, foes: [], towers: slots.map(() => null),
        locked: new Set(map.extra.map((_, i) => map.spots.length + i)), slots, itemCd: ITEMS.map(() => 0), axeT: 0, gateBuys: 0,
        build: -1, pick: -1, sel: -1, shots: [], fx: [], kills: 0, speed: 1, boss: null, shake: 0 };
    },
    update(st, dt0, inp, g, t) {
      M = st.ch ? MAPS.endless : MAPS.story;
      const dt = dt0 * st.speed;
      st.itemCd = st.itemCd.map((c) => Math.max(0, c - dt)); st.axeT = Math.max(0, st.axeT - dt);
      if (inp.pressed) click(st, inp.x, inp.y);
      waves(st, dt);
      move(st, dt);
      st.towers.forEach((tw, i) => tw && fire(st, tw, i, dt));
      if (st.boss && !st.boss.dead) bossAct(st, st.boss, dt);
      flyShots(st, dt);
      st.foes = st.foes.filter((f) => !f.dead);
      g.save();
      if (st.shake > 0) { st.shake -= dt0; g.translate(rnd(-5, 5), rnd(-3, 3)); }
      GK.bg(g, 'guard');
      g.drawImage(roadCanvas(), 0, 0);
      drawWorld(g, st, dt, t);
      g.restore();
      drawPanels(g, st, t, inp);
      GK.dots(g, st, dt0);
      GK.drawFloats(g, st, dt0);
      GK.finish(g);
      drawHud(g, st, t);
      if (st.gate <= 0) return 'lose';
      if (isLast(st) && !st.queue.length && !st.foes.length) { st.stars = st.gate >= st.gateMax * 0.9 ? 3 : st.gate >= st.gateMax * 0.5 ? 2 : 1; return 'win'; }
    },
  };

  // ---------- 波次 ----------
  function waves(st, dt) {
    st.spawnT -= dt;
    if (st.queue.length && st.spawnT <= 0) {
      const q = st.queue.shift(), F = FOE[q.k];
      let hp = q.k === 3 ? Math.round(BOSS_HP * (st.ch ? BOSS_BASE_CH : 1) * (1 + (st.ch ? BOSS_GROW_CH : 0.8) * st.bosses)) : Math.round(F.hp * (1 + 0.2 * st.wave + 0.02 * st.wave * st.wave));
      // 无限地图的空地都夹在两层路中间、路也更长，帮手打得久：敌人血量另外加厚，越往后加得越多
      if (st.ch) hp = Math.round(hp * CH_HP.base * (1 + CH_HP.grow * Math.max(0, st.wave - 4)));
      if (q.k === 3) st.bosses++;
      const f = { k: q.k, d: q.d || 0, hp, max: hp, slowT: 0, slowK: 0, hurt: 0, ph: Math.random() * 6 };
      st.foes.push(f); st.spawnT = q.gap;
      if (q.k === 3) {
        const tier = st.ch ? Math.min(BOSS_SKILLS.length, st.bosses) : 1;
        st.boss = Object.assign(f, { eye: 5, dogs: 8, rage: false, tier, shieldT: 0, call: 10, sweep: 9 });
        st.shake = 0.6; Sound.sfx.gong(); GK.float(st, '二郎神亲自来了！', 640, 300, UI.RED);
        if (tier >= 2) GK.float(st, `二郎神学会了新本领：${BOSS_SKILLS[tier - 1]}`, 640, 350, UI.RED);
      }
    }
    if (st.queue.length || st.foes.length || isLast(st)) return;
    if (st.breakT === null) {
      // 一波打完：奖励灵气，进入休整
      if (st.wave >= 0) { st.held = st.wave + 1; const bonus = 20 + st.wave * 6; st.qi += bonus; GK.float(st, `守住第 ${st.wave + 1} 波 +${bonus}`, 640, 330, '#3f7a3a'); Sound.sfx.good(); }
      st.breakT = BREAK;
    }
    st.breakT -= dt;
    if (st.breakT <= 0) nextWave(st);
  }
  function nextWave(st) {
    st.wave++; st.breakT = null; st.spawnT = 0;
    for (const [k, n, gap] of waveAt(st.wave)) for (let i = 0; i < n; i++) st.queue.push({ k, gap });
    GK.float(st, isLast(st) ? '最后一波！' : `第 ${st.wave + 1} 波天兵来了！`, 640, 300, UI.RED); Sound.sfx.gong();
  }

  // ---------- 敌人 ----------
  function move(st, dt) {
    for (const f of st.foes) {
      const F = FOE[f.k];
      f.slowT -= dt; f.hurt -= dt; f.freezeT = (f.freezeT || 0) - dt;
      // 金身护体时不怕减速、不怕定身
      const armored = f.shieldT > 0;
      if (f.freezeT > 0 && !armored) continue;
      const slow = f.slowT > 0 && !armored ? f.slowK * (1 - F.res) : 0;
      f.d += F.sp * (f.rage ? 1.5 : 1) * (1 - slow) * dt;
      if (f.d >= M.len) {
        f.dead = true;
        // 无限模式：天兵、哮天犬扣 1，巨灵神扣 2，二郎神冲进来直接把山门撞破
        const dmg = st.ch ? (f.k === 3 ? st.gate : f.k === 2 ? 2 : 1) : F.gate;
        st.gate -= dmg; st.shake = 0.3; Sound.sfx.bad();
        GK.float(st, f.k === 3 ? '二郎神冲破了山门！' : `山门 -${dmg}`, 1160, 420, UI.RED);
        if (f.k === 3) st.boss = null;
      }
    }
  }
  function hurt(st, f, n) {
    if (f.dead) return;
    if (f.shieldT > 0) n = Math.round(n * 0.5);   // 金身：伤害减半
    f.hp -= n; f.hurt = 0.12;
    if (f.hp > 0) return;
    f.dead = true; st.kills++;
    const [x, y] = foeXY(f), gold = FOE[f.k].gold;
    if (gold) { st.qi += gold; GK.float(st, `+${gold}`, x, y - 50, '#8a5a1a'); }
    GK.addDots(st, x, y, ['#f1d79a', '#ffffff', '#c9a35a'], f.k === 3 ? 60 : 10, f.k === 3 ? 2 : 1);
    if (f.k === 3) { st.boss = null; st.shake = 0.8; st.qi += 200; Sound.sfx.win(); GK.float(st, '二郎神被打退了！', 640, 300, '#3f7a3a'); }
  }
  // 二郎神：天眼定住射程里的一个帮手；隔一阵放出哮天犬；血掉一半发怒加速
  function bossAct(st, b, dt) {
    b.eye -= dt; b.dogs -= dt;
    const [bx, by] = foeXY(b);
    if (b.eye <= 0) {
      b.eye = 7;
      const ts = st.towers.map((tw, i) => ({ tw, i })).filter(({ tw, i }) => tw && !(tw.stun > 0) && Math.hypot(st.slots[i][0] - bx, st.slots[i][1] - by) < 320);
      // 本领 2：天眼一次定住两个最贵的帮手
      ts.sort((a, c) => spent(c.tw) - spent(a.tw)).slice(0, b.tier >= 2 ? 2 : 1).forEach(({ tw, i }) => {
        tw.stun = 3; st.fx.push({ kind: 'beam', x0: bx, y0: by - 50, x1: st.slots[i][0], y1: st.slots[i][1] - 50, k: 0 });
        GK.float(st, '天眼定身！', st.slots[i][0], st.slots[i][1] - 130, UI.RED);
      });
      if (ts.length) Sound.sfx.zap();
    }
    if (b.shieldT > 0) b.shieldT -= dt;
    // 本领 4：每隔一阵召来一队天兵跟在身后
    if (b.tier >= 4 && (b.call -= dt) <= 0) {
      b.call = 12;
      for (let i = 0; i < 4; i++) st.queue.unshift({ k: 0, gap: 0.25, d: Math.max(0, b.d - 40 - i * 30) });
      GK.float(st, '召来天兵！', bx, by - 160, UI.RED);
    }
    // 本领 5：三尖两刃刀横扫，身边的帮手都被震住 2 秒
    if (b.tier >= 5 && (b.sweep -= dt) <= 0) {
      b.sweep = 10;
      st.towers.forEach((tw, i) => { if (tw && Math.hypot(st.slots[i][0] - bx, st.slots[i][1] - by) < 240) tw.stun = Math.max(tw.stun || 0, 2); });
      st.fx.push({ kind: 'ring', x: bx, y: by, r: 240, k: 0 }); st.shake = 0.4;
      Sound.sfx.slash(); GK.float(st, '刀光横扫！', bx, by - 180, UI.RED);
    }
    if (b.dogs <= 0) { b.dogs = 9; for (let i = 0; i < 3; i++) st.queue.unshift({ k: 1, gap: 0.3, d: Math.max(0, b.d - 30 - i * 25) }); GK.float(st, '放哮天犬！', bx, by - 120, UI.RED); }
    if (!b.rage && b.hp < b.max / 2) {
      b.rage = true; st.shake = 0.5; Sound.sfx.gong(); GK.float(st, '二郎神发怒了！', bx, by - 140, UI.RED);
      // 本领 3：发怒时金身护体 6 秒，伤害减半、不怕减速和定身
      if (b.tier >= 3) { b.shieldT = 6; GK.float(st, '金身护体！', bx, by - 190, '#c9a35a'); }
    }
  }

  // ---------- 帮手出手：转身朝向目标 ----------
  function fire(st, tw, i, dt) {
    const S = stat(tw), [x, y] = st.slots[i];
    tw.cd -= dt; tw.anim = Math.max(0, tw.anim - dt); tw.stun = Math.max(0, (tw.stun || 0) - dt);
    if (tw.stun > 0 || tw.cd > 0) return;
    const list = inRange(st, x, y, S.range);
    if (!list.length) return;
    list.sort((a, b) => b.d - a.d);  // 先打跑在最前面的
    const first = list[0], [fx] = foeXY(first);
    tw.flip = fx < x; tw.cd = S.rate; tw.anim = 0.35;
    if (tw.k === 0) {
      st.shots.push({ x: x + (tw.flip ? -20 : 20), y: y - 70, target: first, dmg: Math.round(S.dmg * dmgMul(st)), rot: 0, lv: tw.lv });
      Sound.sfx.slash();
    } else if (tw.k === 1) {
      const dmg = Math.round(S.dmg * dmgMul(st));
      list.forEach((f) => { hurt(st, f, dmg); f.slowT = 1.6; f.slowK = Math.max(f.slowT > 0 ? f.slowK : 0, S.slow); });
      st.fx.push({ kind: 'ring', x, y: y - 10, r: S.range, k: 0 });
      Sound.sfx.drink();
    } else {
      // 闪电从第一个敌人起，一个跳一个，每跳伤害少一成半
      const hit = [first], pts = [[x, y - 95], foeXY(first)];
      let cur = first, dmg = Math.round(S.dmg * dmgMul(st));
      hurt(st, first, dmg);
      while (hit.length < S.chain) {
        const [cx, cy] = foeXY(cur);
        const nx = st.foes.filter((f) => !f.dead && !hit.includes(f)).map((f) => ({ f, d: Math.hypot(foeXY(f)[0] - cx, foeXY(f)[1] - cy) })).filter((o) => o.d < 140).sort((a, b) => a.d - b.d)[0];
        if (!nx) break;
        hit.push(nx.f); pts.push(foeXY(nx.f)); dmg *= 0.85; hurt(st, nx.f, Math.round(dmg)); cur = nx.f;
      }
      st.fx.push({ kind: 'bolt', pts, k: 0, seed: Math.random() * 99 });
      Sound.sfx.zap();
    }
  }
  // 沉香的斧光：追着目标飞，目标没了就飞到原地消失
  function flyShots(st, dt) {
    for (const s of st.shots) {
      const alive = !s.target.dead, [tx, ty] = alive ? foeXY(s.target) : [s.tx, s.ty];
      s.tx = tx; s.ty = ty;
      const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy), step = 760 * dt;
      s.rot += dt * 18;
      if (d <= step + 8) { s.done = true; if (alive) { hurt(st, s.target, s.dmg); GK.addDots(st, tx, ty, ['#fff3c0', '#e9b23a'], 6, 0.6); } }
      else { s.x += (dx / d) * step; s.y += (dy / d) * step; }
    }
    st.shots = st.shots.filter((s) => !s.done);
  }

  // ---------- 点击：先看弹出的面板，再看底部按钮，最后看空地/帮手 ----------
  // 帮手面板放哪：上 / 下 / 右 / 左里挑一个——不出屏幕、不压顶部计分卡、不压左下道具栏，压到的帮手越少越好
  // （这段在 return 之后，只能用函数声明，const 永远初始化不到）
  function overlap(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }
  function panelPos(i, w, h, st) {
    const SHOP_BOX = { x: 40, y: 446, w: 208, h: 186 };
    const [sx, sy] = st.slots[i], clampX = (x) => Math.max(30, Math.min(W - 30 - w, x));
    const cands = [
      { x: clampX(sx - w / 2), y: sy - 110 - h }, { x: clampX(sx - w / 2), y: sy + 40 },
      { x: sx + 62, y: sy - 60 - h / 2 }, { x: sx - 62 - w, y: sy - 60 - h / 2 },
    ];
    let best = null, bestScore = Infinity;
    cands.forEach((c, k) => {
      const box = { ...c, w, h };
      if (box.x < 30 || box.x + w > W - 30 || box.y < 90 || box.y + h > H - 20) return;
      let score = k * 0.1;   // 一样好时按上、下、右、左的顺序
      if (st.ch && overlap(box, SHOP_BOX)) score += 50;
      st.slots.forEach(([x, y], j) => {
        if (j !== i && (st.towers[j] || !st.locked.has(j)) && overlap(box, { x: x - 50, y: y - 120, w: 100, h: 150 })) score += st.towers[j] ? 10 : 1;
      });
      if (score < bestScore) { bestScore = score; best = box; }
    });
    // 四个方向都放不下（几乎不会）：退回老办法，上面放不下就放下面
    return best || { x: clampX(sx - w / 2), y: sy - 110 - h < 90 ? sy + 40 : sy - 110 - h, w, h };
  }
  function buildCards(i, st) {
    const p = panelPos(i, BUILD_W, BUILD_H, st);
    return TOWERS.map((T, k) => ({ x: p.x + 10 + k * 106, y: p.y + 10, w: 100, h: 100, k }));
  }
  function infoButtons(i, st) {
    const p = panelPos(i, INFO_W, INFO_H, st);
    return { p, up: { x: p.x + 14, y: p.y + INFO_H - 54, w: 150, h: 44 }, sell: { x: p.x + 174, y: p.y + INFO_H - 54, w: 112, h: 44 } };
  }
  // 左下角道具栏（触摸和绘制共用这套位置）
  function shopRect(i) {
    return { x: 50 + (i % 2) * 100, y: 482 + Math.floor(i / 2) * 76, w: 88, h: 68 };
  }
  function buyItem(st, i) {
    const it = ITEMS[i], cost = itemCost(st, i);
    if (i === 0 && st.gate >= st.gateMax) { Sound.sfx.bad(); GK.float(st, '山门是好的', 640, 160, '#8a6a4a'); return; }
    if (st.itemCd[i] > 0) { Sound.sfx.bad(); GK.float(st, `${it.name}还要等 ${Math.ceil(st.itemCd[i])} 秒`, 300, 430, UI.RED); return; }
    if (st.qi < cost) { Sound.sfx.bad(); GK.float(st, '灵气不够', 260, 430, UI.RED); return; }
    st.qi -= cost; st.itemCd[i] = it.cd;
    if (i === 0) { st.gateBuys++; st.gate = Math.min(st.gateMax, st.gate + 1); Sound.sfx.good(); GK.float(st, '山门修好 +1', 640, 160, '#3f7a3a'); }
    else if (i === 1) {
      // 小怪吃满伤害（跟着波次涨），二郎神扣总血量的 8%
      const d = thunderDmg(st);
      st.foes.forEach((f) => { if (!f.dead) hurt(st, f, f.k === 3 ? Math.round(f.max * 0.08) : d); });
      st.fx.push({ kind: 'ring', x: 640, y: 340, r: 760, k: 0 }); st.shake = 0.5;
      Sound.sfx.zap(); GK.float(st, `天雷落下！每个敌人 -${d}`, 640, 300, '#8a6ac8');
    } else if (i === 2) {
      // 全场定住（二郎神只定一半时间；金身时定不住）
      const T = freezeTime(st);
      st.foes.forEach((f) => { f.freezeT = f.k === 3 ? T / 2 : T; });
      Sound.sfx.drink(); GK.float(st, `天兵被定住 ${T.toFixed(1)} 秒！`, 640, 300, '#4b8ec0');
    } else { st.axeT = AXE_T; Sound.sfx.slash(); GK.float(st, `劈山斧！${AXE_T} 秒内帮手伤害翻倍`, 640, 300, '#c0502a'); }
  }
  function click(st, x, y) {
    if (st.build >= 0) {
      const c = buildCards(st.build, st).find((b) => UI.hit(b, x, y));
      if (c) {
        const T = TOWERS[c.k];
        if (st.pick !== c.k) { st.pick = c.k; Sound.sfx.click(); return; }  // 第一下：看范围
        if (st.qi < T.cost) { Sound.sfx.bad(); GK.float(st, '灵气不够', c.x + 50, c.y - 10, UI.RED); return; }
        st.qi -= T.cost; st.towers[st.build] = { k: c.k, lv: 0, cd: 0.2, anim: 0, flip: st.slots[st.build][0] > 900 };
        const [sx, sy] = st.slots[st.build];
        Sound.sfx.pop(); GK.addDots(st, sx, sy - 40, [T.col, '#ffffff'], 16);
        st.build = -1; st.pick = -1; return;
      }
      if (UI.hit(panelPos(st.build, BUILD_W, BUILD_H, st), x, y)) return;
      st.build = -1; st.pick = -1;
    } else if (st.sel >= 0) {
      const tw = st.towers[st.sel], b = infoButtons(st.sel, st);
      if (UI.hit(b.up, x, y)) {
        const cost = TOWERS[tw.k].up[tw.lv];
        if (tw.lv >= 2) return;
        if (st.qi < cost) { Sound.sfx.bad(); GK.float(st, '灵气不够', b.up.x + 75, b.up.y - 10, UI.RED); return; }
        st.qi -= cost; tw.lv++; Sound.sfx.good();
        const [sx, sy] = st.slots[st.sel]; GK.addDots(st, sx, sy - 50, ['#f1d79a', '#ffffff', TOWERS[tw.k].col], 18);
        return;
      }
      if (UI.hit(b.sell, x, y)) {
        st.qi += refund(tw); GK.float(st, `+${refund(tw)}`, st.slots[st.sel][0], st.slots[st.sel][1] - 60, '#8a5a1a');
        st.towers[st.sel] = null; st.sel = -1; Sound.sfx.whoosh(); return;
      }
      if (UI.hit(b.p, x, y)) return;
      st.sel = -1;
    }
    // 无限模式左下角的道具
    if (st.ch) {
      const si = ITEMS.findIndex((_, i) => UI.hit(shopRect(i), x, y));
      if (si >= 0) { buyItem(st, si); return; }
    }
    if (UI.hit(BTN_SPEED, x, y)) { st.speed = st.speed === 1 ? 2 : 1; Sound.sfx.click(); return; }
    if (UI.hit(BTN_NEXT, x, y) && st.breakT !== null && !isLast(st)) {
      // 提前出兵：剩下的休整时间折成灵气
      const bonus = Math.round(Math.max(0, st.breakT) * 3); st.qi += bonus;
      if (bonus) GK.float(st, `提前出兵 +${bonus}`, 250, 600, '#8a5a1a');
      nextWave(st); return;
    }
    const i = st.slots.findIndex(([sx, sy]) => Math.abs(x - sx) < 55 && y > sy - 120 && y < sy + 35);
    if (i < 0) return;
    if (st.locked.has(i)) {
      // 无限模式：花 500 灵气把这块空地开出来
      if (st.qi < LAND_COST) { Sound.sfx.bad(); GK.float(st, `要 ${LAND_COST} 灵气`, st.slots[i][0], st.slots[i][1] - 60, UI.RED); return; }
      st.qi -= LAND_COST; st.locked.delete(i); Sound.sfx.good();
      GK.addDots(st, st.slots[i][0], st.slots[i][1] - 30, ['#f1d79a', '#ffffff'], 18);
      GK.float(st, '空地开好啦！', st.slots[i][0], st.slots[i][1] - 80, '#3f7a3a');
      return;
    }
    if (st.towers[i]) { st.sel = i; st.build = -1; } else { st.build = i; st.pick = -1; st.sel = -1; }
    Sound.sfx.click();
  }

  // ---------- 画 ----------
  function rangeCircle(g, x, y, r, col) {
    g.save();
    g.fillStyle = col; g.globalAlpha = 0.13; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.75; g.strokeStyle = col; g.lineWidth = 2.5; g.setLineDash([10, 8]); g.stroke();
    g.restore();
  }
  function drawWorld(g, st, dt, t) {
    // 范围：选中的帮手 / 正在挑的帮手
    if (st.sel >= 0) { const tw = st.towers[st.sel], [x, y] = st.slots[st.sel]; rangeCircle(g, x, y, stat(tw).range, TOWERS[tw.k].col); }
    if (st.build >= 0 && st.pick >= 0) { const [x, y] = st.slots[st.build]; rangeCircle(g, x, y, TOWERS[st.pick].lv[0].range, TOWERS[st.pick].col); }
    const draws = [];
    st.towers.forEach((tw, i) => draws.push({ y: st.slots[i][1], fn: () => drawSpot(g, st, i, t) }));
    st.foes.forEach((f) => { if (f.d > 0) { const [x, y, left] = at(f.d); draws.push({ y, fn: () => drawFoe(g, f, x, y, left, t) }); } });
    draws.sort((a, b) => a.y - b.y).forEach((d) => d.fn());
    for (const s of st.shots) axeLight(g, s);
    for (const e of st.fx) {
      e.k += dt / (e.kind === 'ring' ? 0.5 : 0.3);
      if (e.kind === 'ring') lotusRing(g, e);
      else if (e.kind === 'bolt') bolt(g, e);
      else beam(g, e);
    }
    st.fx = st.fx.filter((e) => e.k < 1);
  }
  function drawSpot(g, st, i, t) {
    const tw = st.towers[i], [x, y] = st.slots[i];
    if (st.locked.has(i)) {
      // 还没开出来的空地：虚线圈 + 价格
      g.save(); g.globalAlpha = 0.8; g.setLineDash([8, 6]); g.lineWidth = 2.5; g.strokeStyle = '#8a6a4a';
      g.beginPath(); g.ellipse(x, y + 8, 48, 20, 0, 0, Math.PI * 2); g.stroke(); g.restore();
      UI.text(g, `空地 ${LAND_COST}`, x, y - 8, 20, { color: st.qi >= LAND_COST ? '#8a5a1a' : '#9a8a7a', stroke: 'rgba(255,250,235,0.9)', strokeW: 5 });
      return;
    }
    if (!tw) {
      // 花灵气开出来的空地：路面画布上没有它的地基，这里补一圈
      if (i >= M.spots.length) { g.fillStyle = 'rgba(154,138,90,0.28)'; g.beginPath(); g.ellipse(x, y + 8, 48, 20, 0, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = st.build === i ? 1 : 0.45 + 0.25 * Math.sin(t * 3 + i);
      UI.text(g, '＋', x, y - 4, 34, { color: st.build === i ? UI.RED : '#5a4030' });
      g.globalAlpha = 1;
      return;
    }
    const T = TOWERS[tw.k], s = 1 + tw.lv * 0.1, a = tw.anim / 0.35, dir = tw.flip ? -1 : 1;
    if (st.axeT > 0) GK.glow(g, x, y - 55, 70, '255,140,70', 0.4);
    if (tw.k === 1) GK.glow(g, x, y - 50, 60 + a * 50, '255,215,120', 0.35 + a * 0.4);
    if (tw.k === 2 && a > 0) GK.glow(g, x, y - 95, 50, '190,160,255', a * 0.8);
    g.save();
    if (tw.stun > 0) g.filter = 'grayscale(1) brightness(0.8)';
    // 沉香出手时往前一冲；霹雳大仙举锤时身子拔高一点
    const lx = tw.k === 0 ? dir * Math.sin(a * Math.PI) * 14 : 0, sy = tw.k === 2 ? 1 + Math.sin(a * Math.PI) * 0.06 : 1;
    if (!GK.fit(g, 'guard', tw.k, x + lx, y - 52 * s, 112 * s, { flip: tw.flip, sy })) GK.stub(g, x, y - 40, 60 * s, T.col, T.name[0]);
    g.restore();
    for (let l = 0; l <= tw.lv; l++) UI.icon(g, 'star', x - tw.lv * 10 + l * 20, y + 24, 0.4);
    if (tw.stun > 0) UI.text(g, '定', x, y - 120, 30, { color: UI.RED, stroke: 'rgba(255,250,235,0.9)', strokeW: 6 });
    if (st.sel === i) { g.strokeStyle = UI.RED; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y + 8, 50, 21, 0, 0, Math.PI * 2); g.stroke(); }
  }
  function drawFoe(g, f, x, y, left, t) {
    const F = FOE[f.k], bob = Math.abs(Math.sin(t * (f.k === 1 ? 14 : 9) + f.ph)) * (f.k === 3 ? 3 : 5);
    if (f.k === 3) GK.glow(g, x, y - F.h / 2, F.h * 0.9, f.rage ? '255,90,60' : '255,220,160', f.rage ? 0.55 : 0.35);
    if (f.slowT > 0) { g.fillStyle = 'rgba(233,178,58,0.35)'; g.beginPath(); g.ellipse(x, y + 4, F.h * 0.3, 9, 0, 0, Math.PI * 2); g.fill(); }
    if (f.shieldT > 0) GK.glow(g, x, y - F.h / 2, F.h * 0.8, '255,210,90', 0.6);
    const frozen = f.freezeT > 0 && !(f.shieldT > 0);
    if (frozen) { g.fillStyle = 'rgba(75,142,192,0.45)'; g.beginPath(); g.ellipse(x, y + 4, F.h * 0.34, 10, 0, 0, Math.PI * 2); g.fill(); }
    g.save();
    if (f.hurt > 0) g.filter = 'brightness(1.6)';
    const idx = f.k === 3 ? 6 : 3 + f.k;
    if (!GK.fit(g, 'guard', idx, x, y - F.h / 2 + 10 - bob, F.h, { flip: left })) GK.stub(g, x, y - 30, F.h * 0.5, '#c9a35a', F.name[0]);
    g.restore();
    if (f.k !== 3) GK.bar(g, x - 26, y - F.h - 2, 52, 7, f.hp / f.max, f.k === 2 ? '#b8392a' : '#d8473a');
    if (frozen) UI.text(g, '定', x, y - F.h - 18, 24, { color: '#2f5f88', stroke: 'rgba(255,250,235,0.9)', strokeW: 5 });
  }
  function axeLight(g, s) {
    g.save(); g.translate(s.x, s.y); g.rotate(s.rot);
    GK.glow(g, 0, 0, 26 + s.lv * 4, '255,220,120', 0.7);
    g.strokeStyle = '#fff3c0'; g.lineWidth = 5 + s.lv; g.lineCap = 'round';
    g.beginPath(); g.arc(0, 0, 14 + s.lv * 2, -0.4, Math.PI * 0.9); g.stroke();
    g.restore();
  }
  function lotusRing(g, e) {
    const r = e.r * ease(e.k);
    g.save(); g.globalAlpha = 1 - e.k;
    g.strokeStyle = '#f5c24a'; g.lineWidth = 6 * (1 - e.k) + 1;
    g.beginPath(); g.ellipse(e.x, e.y, r, r * 0.8, 0, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, px = e.x + Math.cos(a) * r, py = e.y + Math.sin(a) * r * 0.8;
      g.fillStyle = '#f7c6cf'; g.beginPath(); g.ellipse(px, py, 9, 5, a, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  function bolt(g, e) {
    g.save(); g.globalAlpha = 1 - e.k; g.lineCap = g.lineJoin = 'round';
    let s = e.seed;
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280 - 0.5);
    for (const [w, col] of [[9, 'rgba(160,130,255,0.5)'], [3.5, '#fbf6ff']]) {
      s = e.seed; g.strokeStyle = col; g.lineWidth = w;
      g.beginPath(); g.moveTo(...e.pts[0]);
      for (let i = 1; i < e.pts.length; i++) {
        const [x0, y0] = e.pts[i - 1], [x1, y1] = e.pts[i];
        for (let k = 1; k <= 5; k++) g.lineTo(x0 + (x1 - x0) * k / 5 + (k < 5 ? r() * 26 : 0), y0 + (y1 - y0) * k / 5 + (k < 5 ? r() * 26 : 0));
      }
      g.stroke();
    }
    e.pts.slice(1).forEach(([x, y]) => GK.glow(g, x, y, 30, '200,180,255', 0.8));
    g.restore();
  }
  function beam(g, e) {
    g.save(); g.globalAlpha = 1 - e.k; g.strokeStyle = '#ff5a3a'; g.lineWidth = 6; g.shadowColor = '#ff8a5a'; g.shadowBlur = 16;
    g.beginPath(); g.moveTo(e.x0, e.y0); g.lineTo(e.x1, e.y1); g.stroke(); g.restore();
  }

  // ---------- 弹出面板：请帮手（三张卡，第一下看范围、第二下确认）/ 帮手属性 + 升级 + 请走 ----------
  function drawPanels(g, st, t, inp) {
    // 先画左下的道具栏和按钮，再画帮手的面板：面板是点出来的，要盖在最上面
    // 无限模式：左下角用灵气买一次性道具
    if (st.ch) {
      UI.drawCard(g, 40, 446, 208, 186, '#fbf3df');
      UI.text(g, '灵气道具', 144, 462, 18, { color: '#8a5a1a' });
      ITEMS.forEach((it, i) => {
        const b = shopRect(i), full = i === 0 && st.gate >= st.gateMax, cd = st.itemCd[i], cost = itemCost(st, i);
        g.globalAlpha = st.qi >= cost && !full && cd <= 0 ? 1 : 0.45;
        UI.button(g, it.name, b.x + b.w / 2, b.y + 26, b.w, 44, { size: 18, color: '#e8c07a' });
        UI.text(g, full ? '已满' : cd > 0 ? `冷却 ${Math.ceil(cd)} 秒` : `${cost}`, b.x + b.w / 2, b.y + 57, 14, { color: cd > 0 ? '#4b6a8a' : '#8a5a1a' });
        g.globalAlpha = 1;
      });
    }
    // 左下：倍速 / 提前出兵
    UI.button(g, st.speed === 1 ? '▶ 1倍' : '▶▶ 2倍', BTN_SPEED.x + BTN_SPEED.w / 2, BTN_SPEED.y + BTN_SPEED.h / 2, BTN_SPEED.w, BTN_SPEED.h, { size: 20, color: st.speed === 2 ? '#e8c07a' : '#f1d79a' });
    if (st.breakT !== null && !isLast(st)) {
      const label = st.wave < 0 ? `开战 ${Math.ceil(st.breakT)}` : `下一波 ${Math.ceil(st.breakT)}`;
      g.globalAlpha = 0.75 + 0.25 * Math.sin(t * 5);
      UI.button(g, label, BTN_NEXT.x + BTN_NEXT.w / 2, BTN_NEXT.y + BTN_NEXT.h / 2, BTN_NEXT.w, BTN_NEXT.h, { size: 20, color: '#e8c07a', textColor: UI.RED });
      g.globalAlpha = 1;
    }
    if (st.build >= 0) {
      const p = panelPos(st.build, BUILD_W, BUILD_H, st);
      UI.drawCard(g, p.x, p.y, p.w, p.h, '#fbf3df');
      buildCards(st.build, st).forEach((c) => {
        const T = TOWERS[c.k], ok = st.qi >= T.cost, on = st.pick === c.k;
        g.globalAlpha = ok ? 1 : 0.5;
        if (on) { g.strokeStyle = UI.RED; g.lineWidth = 3; g.beginPath(); g.roundRect(c.x, c.y, c.w, c.h, 10); g.stroke(); }
        if (!GK.fit(g, 'guard', c.k, c.x + 50, c.y + 38, 62)) GK.stub(g, c.x + 50, c.y + 38, 40, T.col, T.name[0]);
        UI.text(g, T.name, c.x + 50, c.y + 76, 17, { color: UI.INK });
        UI.text(g, on ? (ok ? '再点确认' : '灵气不够') : `${T.cost} 灵气`, c.x + 50, c.y + 94, 14, { color: on ? UI.RED : '#8a5a1a' });
        g.globalAlpha = 1;
      });
      if (st.pick >= 0) {
        const T = TOWERS[st.pick], S = T.lv[0];
        const tip = `${T.feat}  攻击 ${S.dmg}  每 ${S.rate} 秒一次` + (S.slow ? `  减速 ${Math.round(S.slow * 100)}%` : '') + (S.chain ? `  连锁 ${S.chain} 个` : '');
        UI.drawCard(g, p.x - 40, p.y + p.h + 8, p.w + 80, 36, '#f1e2bf');
        UI.text(g, tip, p.x + p.w / 2, p.y + p.h + 26, 15, { color: UI.INK });
      }
    }
    if (st.sel >= 0) {
      const tw = st.towers[st.sel], T = TOWERS[tw.k], S = stat(tw), b = infoButtons(st.sel, st), N = tw.lv < 2 ? T.lv[tw.lv + 1] : null;
      UI.drawCard(g, b.p.x, b.p.y, b.p.w, b.p.h, '#fbf3df');
      UI.text(g, `${T.name}  ${tw.lv + 1} 级`, b.p.x + 16, b.p.y + 22, 22, { color: UI.RED, align: 'left' });
      UI.text(g, T.feat, b.p.x + b.p.w - 16, b.p.y + 22, 15, { color: '#8a6a4a', align: 'right' });
      const row = (label, cur, nxt, y) => {
        UI.text(g, label, b.p.x + 18, y, 17, { color: '#8a6a4a', align: 'left' });
        UI.text(g, String(cur), b.p.x + 120, y, 18, { color: UI.INK, align: 'left' });
        if (nxt !== undefined && nxt !== cur) UI.text(g, `→ ${nxt}`, b.p.x + 180, y, 18, { color: '#3f7a3a', align: 'left' });
      };
      row('攻击力', S.dmg, N && N.dmg, b.p.y + 54);
      row('攻击间隔', `${S.rate}秒`, N && `${N.rate}秒`, b.p.y + 78);
      if (tw.k === 1) row('减速', `${Math.round(S.slow * 100)}%`, N && `${Math.round(N.slow * 100)}%`, b.p.y + 102);
      else if (tw.k === 2) row('连锁', `${S.chain}个`, N && `${N.chain}个`, b.p.y + 102);
      else row('射程', S.range, N && N.range, b.p.y + 102);
      if (N) {
        const cost = T.up[tw.lv], ok = st.qi >= cost;
        g.globalAlpha = ok ? 1 : 0.55;
        UI.button(g, `升级 ${cost}`, b.up.x + b.up.w / 2, b.up.y + b.up.h / 2, b.up.w, b.up.h, { size: 20, color: '#e8c07a' });
        g.globalAlpha = 1;
      } else UI.text(g, '已满级', b.up.x + b.up.w / 2, b.up.y + b.up.h / 2, 20, { color: '#8a6a4a' });
      UI.button(g, `请走 +${refund(tw)}`, b.sell.x + b.sell.w / 2, b.sell.y + b.sell.h / 2, b.sell.w, b.sell.h, { size: 16, color: '#e6dccb' });
    }
    // 道具说明平时藏着：鼠标停在道具上（手机上手指按住）才在道具栏右边弹出来，数值跟着当前波次
    const hov = st.ch ? ITEMS.findIndex((_, i) => UI.hit(shopRect(i), inp.x, inp.y)) : -1;
    if (hov >= 0) itemTip(g, st, hov);
  }
  function itemTip(g, st, i) {
    const it = ITEMS[i], r = shopRect(i);
    const lines = [
      [`山门 +1 点血（现在 ${st.gateBuys ? `${itemCost(st, 0)} 灵气，` : ''}每买一次贵 40 灵气）`, '没有冷却，山门满血时买不了'],
      [`全场雷击：每个敌人 -${thunderDmg(st)}，二郎神扣总血量 8%`, `伤害跟着波数涨 · 冷却 ${it.cd} 秒`],
      [`把敌人全部定住 ${freezeTime(st).toFixed(1)} 秒（二郎神只定一半）`, `二郎神金身时定不住 · 冷却 ${it.cd} 秒`],
      [`${AXE_T} 秒内所有帮手伤害翻倍`, `帮手身上发橙光时就是生效中 · 冷却 ${it.cd} 秒`],
    ][i];
    const x = 262, w = 450, h = 96, y = Math.min(H - h - 20, r.y - 8);
    UI.drawCard(g, x, y, w, h, '#fbf3df');
    UI.text(g, `${it.name}　${itemCost(st, i)} 灵气`, x + 18, y + 22, 20, { color: UI.RED, align: 'left' });
    UI.text(g, lines[0], x + 18, y + 52, 16, { color: UI.INK, align: 'left' });
    UI.text(g, lines[1], x + 18, y + 77, 15, { color: '#8a6a4a', align: 'left' });
  }
  function drawHud(g, st, t) {
    GK.hud(g, st.ch ? `无限模式 · 第 ${Math.max(1, st.wave + 1)} 波` : `第 ${Math.max(1, st.wave + 1)} / ${WAVES.length} 波`);
    if (st.ch) { const best = Book.rec[Book.story().id]?.chBest || 0; GK.starTip(g, best ? `已守住 ${st.held} 波　纪录 ${best} 波` : `已守住 ${st.held} 波`, st.boss && !st.boss.dead ? 178 : 98); }
    UI.drawCard(g, 40, 28, 190, 50, '#fbf3df');
    UI.text(g, `灵气 ${st.qi}`, 135, 53, 26, { color: '#8a5a1a' });
    UI.drawCard(g, 1000, 100, 210, 50, '#fbf3df');
    UI.text(g, `山门 ${Math.max(0, st.gate)} / ${st.gateMax}`, 1105, 125, 24, { color: st.gate <= st.gateMax * 0.4 ? UI.RED : UI.INK });
    // 二郎神的大血条
    const b = st.boss;
    if (b && !b.dead) {
      UI.drawCard(g, W / 2 - 300, 90, 600, 46, '#fbf3df');
      UI.text(g, b.shieldT > 0 ? '二郎神（金身）' : b.rage ? '二郎神（发怒）' : '二郎神', W / 2 - 220, 113, 22, { color: UI.RED });
      GK.bar(g, W / 2 - 140, 104, 420, 18, b.hp / b.max, b.rage ? '#d8473a' : '#b8392a');
      if (st.ch) UI.text(g, '本领：' + BOSS_SKILLS.slice(0, b.tier).join('、'), W / 2, 150, 17, { color: UI.RED, stroke: 'rgba(251,243,223,0.92)', strokeW: 5 });
    }
  }
})();
