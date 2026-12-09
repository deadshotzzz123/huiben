// 三个和尚 · 齐心救火：佛殿着火了！三个和尚从水井到佛殿排成一条传水队。
// 谁偷懒（打瞌睡/吵架），水桶就卡在他那儿 —— 点他叫醒；桶传到最前面，点着火的地方泼水；点跑向油灯的老鼠把它吓跑。
// 一局约 50 秒：坚持到风停、把火全扑灭就赢；佛殿烧得越少星越多。画面在 monks_draw.js（MKF）。
Games.monks = (() => {
  const { rnd, pick } = GK;
  const RED = '#b8392a';
  const WELL = [500, 640];
  // 传水队：小和尚在井边，高和尚在中间，胖和尚在佛殿台阶前（x,y 是脚底）
  const POST = [
    { k: 0, x: 640, y: 640, size: 120 },
    { k: 1, x: 780, y: 520, size: 150 },
    { k: 2, x: 910, y: 404, size: 128 },
  ];
  const HANDS = [[504, 560], [650, 572], [786, 446], [916, 338]]; // 井口 → 三个和尚手上
  const STASH = [1010, 392];                                        // 传到前面的水桶堆在这里
  const SPOTS = [[650, 172], [712, 96], [792, 64], [872, 96], [930, 172], [790, 176]];
  const SEG = 0.5, GOAL_T = 50, STASH_MAX = 5;
  const LAZY = [['Zzz…', 'sleep'], ['你去挑！', 'argue'], ['凭什么是我？', 'argue'], ['歇一会儿…', 'sleep']];
  // 时间轴：开场就着火；之后老鼠、起风、火星一波波来
  const EVENTS = [
    { t: 0, fire: 0, lv: 2 }, { t: 8, mouse: -1 }, { t: 12, fire: 4, lv: 1 }, { t: 15, mouse: 1 }, { t: 19, fire: 1, lv: 1 },
    { t: 21, wind: 1 }, { t: 23, mouse: -1, to: 5 }, { t: 26, fire: 3, lv: 2 }, { t: 29, mouse: 1 }, { t: 31, fire: 0, lv: 1 },
    { t: 34, mouse: -1 }, { t: 36, fire: 2, lv: 2 }, { t: 39, mouse: 1, to: 4 }, { t: 41, fire: 5, lv: 1 }, { t: 43, mouse: -1 },
    { t: 45, fire: 1, lv: 2 },
  ];

  function create() {
    return {
      // 开场三个人都在偷懒：第一件事就是把他们一个个叫醒
      t: 0, monks: POST.map((p, i) => ({ lazy: i === 1 ? 'argue' : 'sleep', say: i === 1 ? '你去挑！' : 'Zzz…', lazyT: 0, nextLazy: rnd(9, 13) + i * 2, wob: 0, hand: 0 })),
      buckets: [], spawnT: 0, stash: 0, throws: [], fires: [], mice: [], ev: 0, wind: 0, dmg: 0, boost: 0,
      woke: 0, thrown: 0, scared: 0, end: null, endT: 0, shake: 0, steam: [], floats: [], dots: [],
    };
  }
  function fireAt(st, i, lv) {
    const f = st.fires.find((o) => o.i === i);
    if (f) { f.lv = Math.min(3, f.lv + lv); f.grow = 0; } else st.fires.push({ i, lv, grow: 0, spread: 0, seed: rnd(0, 9) });
  }
  function addMouse(st, from, to) {
    st.mice.push({ x: from < 0 ? 380 : 1140, y: 262, vx: from < 0 ? 1 : -1, to: to ?? pick([0, 4, 5]), flee: false, t: 0 });
    if (!st.scared) GK.float(st, '老鼠来了！点它吓跑它', from < 0 ? 500 : 1020, 226, RED);
  }
  const awake = (st, i) => !st.monks[i].lazy;
  // 第 s 段：井→小和尚、小→高、高→胖、胖→水桶堆；两头的人都醒着桶才走
  const canMove = (st, s) => (s === 0 ? awake(st, 0) : s === 3 ? awake(st, 2) : awake(st, s - 1) && awake(st, s));

  function wake(st, i) {
    const m = st.monks[i];
    m.lazy = null; m.wob = 0.35; m.nextLazy = rnd(6, 9) - Math.min(2.5, st.t / 18); st.woke++;
    Sound.sfx.good();
    GK.addDots(st, POST[i].x, POST[i].y - POST[i].size, ['#f1d79a', '#ffffff', '#e8a040'], 12);
    GK.float(st, m.say === 'Zzz…' || m.say === '歇一会儿…' ? '醒醒！' : '别吵啦，快干活！', POST[i].x, POST[i].y - POST[i].size - 30, '#3f7a3a');
    if (st.monks.every((o) => !o.lazy) && st.boost <= 0) { st.boost = 4; GK.float(st, '三人齐心，水传得更快！', 760, 290, '#3f7a3a'); Sound.sfx.sparkle(); }
  }
  function tap(st, x, y) {
    const m = st.mice.find((o) => !o.flee && Math.hypot(o.x - x, o.y - y) < 70);
    if (m) { m.flee = true; m.vx = m.x < 790 ? -1 : 1; st.scared++; Sound.sfx.pop(); GK.float(st, '吓跑啦！', m.x, m.y - 44, '#3f7a3a'); return; }
    const near = (o) => Math.hypot(SPOTS[o.i][0] - x, SPOTS[o.i][1] - 24 - y);
    const f = st.fires.filter((o) => near(o) < 62 + o.lv * 10).sort((a, b) => near(a) - near(b))[0];
    if (f) {
      if (st.stash > 0) {
        st.stash--; st.thrown++;
        st.throws.push({ x0: STASH[0], y0: STASH[1] - 40, x1: SPOTS[f.i][0], y1: SPOTS[f.i][1] - 22, t: 0, i: f.i });
        Sound.sfx.whoosh();
      } else { GK.float(st, '水还没传上来！', x, y - 40, RED); Sound.sfx.bad(); }
      return;
    }
    for (let i = 0; i < 3; i++) {
      const p = POST[i];
      if (x > p.x - 66 && x < p.x + 66 && y > p.y - p.size - 40 && y < p.y + 16) { if (st.monks[i].lazy) wake(st, i); else st.monks[i].wob = 0.2; return; }
    }
  }

  function logic(st, dt, inp) {
    st.t += dt;
    while (st.ev < EVENTS.length && st.t >= EVENTS[st.ev].t) {
      const e = EVENTS[st.ev++];
      if (e.fire !== undefined) { fireAt(st, e.fire, e.lv); if (st.t > 1) GK.float(st, '风把火星吹过来了！', SPOTS[e.fire][0], SPOTS[e.fire][1] + 60, RED); }
      if (e.mouse) addMouse(st, e.mouse, e.to);
      if (e.wind) { st.wind = 10; GK.float(st, '起风了！火烧得更快', 640, 320, RED); Sound.sfx.whoosh(); }
    }
    st.wind = Math.max(0, st.wind - dt); st.boost = Math.max(0, st.boost - dt); st.shake = Math.max(0, st.shake - dt);
    if (inp.pressed) tap(st, inp.x, inp.y);
    // 和尚偷懒：同时最多两个；开局叫醒后先专心干 6 秒
    st.monks.forEach((m) => {
      m.wob = Math.max(0, m.wob - dt); m.hand = Math.max(0, m.hand - dt);
      if (m.lazy) { m.lazyT += dt; return; }
      if (st.t > 6) m.nextLazy -= dt;
      if (m.nextLazy <= 0 && st.monks.filter((o) => o.lazy).length < 2) { [m.say, m.lazy] = pick(LAZY); m.lazyT = 0; Sound.sfx.turn(); }
    });
    // 水桶：一段一段往前传，前面卡住就排队
    const sp = st.boost > 0 ? 1.4 : 1;
    st.spawnT -= dt * sp;
    if (canMove(st, 0) && st.spawnT <= 0 && !st.buckets.some((o) => o.seg === 0 && o.p < 0.6)) { st.buckets.push({ seg: 0, p: 0 }); st.spawnT = 0.7; }
    st.buckets.sort((a, b) => b.seg - a.seg || b.p - a.p);
    for (const b of st.buckets) {
      if (!canMove(st, b.seg)) continue;
      const ahead = st.buckets.filter((o) => o !== b && o.seg === b.seg && o.p >= b.p);
      const lim = ahead.length ? Math.min(...ahead.map((o) => o.p)) - 0.5 : 1;
      b.p = Math.max(b.p, Math.min(lim, b.p + (dt * sp) / SEG));
      if (b.p < 1) continue;
      if (b.seg === 3) { if (st.stash < STASH_MAX) { st.stash++; b.done = true; Sound.sfx.drink(); } }
      else if (canMove(st, b.seg + 1) && !st.buckets.some((o) => o.seg === b.seg + 1 && o.p < 0.5)) { b.seg++; b.p = 0; st.monks[b.seg - 1].hand = 0.3; }
    }
    st.buckets = st.buckets.filter((b) => !b.done);
    // 泼水：落到火上降一级
    for (const w of st.throws) {
      w.t += dt;
      if (w.t < 0.38) continue;
      w.done = true;
      const f = st.fires.find((o) => o.i === w.i);
      st.steam.push({ x: w.x1, y: w.y1, t: 0 });
      GK.addDots(st, w.x1, w.y1, ['#8cc4e4', '#ffffff', '#5b9cc4'], 16, 1.2); Sound.sfx.splash();
      if (f) { f.lv--; f.grow = 0; if (f.lv <= 0) { st.fires = st.fires.filter((o) => o !== f); GK.float(st, '灭了！', w.x1, w.y1 - 50, '#3f7a3a'); } }
    }
    st.throws = st.throws.filter((w) => !w.done);
    // 火：慢慢变大，到三级后往旁边烧
    for (const f of [...st.fires]) {
      const k = st.wind > 0 ? 1.7 : 1;
      f.grow += dt * k;
      if (f.lv < 3 && f.grow > 6) { f.lv++; f.grow = 0; }
      if (f.lv >= 3) {
        f.spread += dt * k;
        if (f.spread > 4.5) {
          f.spread = 0;
          const nb = SPOTS.map((p, i) => i).filter((i) => !st.fires.some((o) => o.i === i) && Math.hypot(SPOTS[i][0] - SPOTS[f.i][0], SPOTS[i][1] - SPOTS[f.i][1]) < 150);
          if (nb.length) { const i = pick(nb); fireAt(st, i, 1); GK.float(st, '火烧过去了！', SPOTS[i][0], SPOTS[i][1] + 60, RED); st.shake = 0.3; }
        }
      } else f.spread = 0;
      st.dmg += f.lv * 0.75 * dt;
    }
    // 老鼠：沿佛殿台基跑，到了油灯下就往上窜
    for (const m of st.mice) {
      m.t += dt;
      if (m.flee) { m.x += m.vx * 420 * dt; if (m.x < 300 || m.x > 1220) m.done = true; continue; }
      const [tx, ty] = SPOTS[m.to];
      if (Math.abs(m.x - tx) > 4) m.x += Math.sign(tx - m.x) * Math.min(Math.abs(tx - m.x), 105 * dt);
      else { m.y -= 70 * dt; if (m.y <= ty + 6) { m.done = true; fireAt(st, m.to, 1); GK.float(st, '老鼠碰倒了油灯！', tx, ty + 60, RED); Sound.sfx.bang(); st.shake = 0.3; } }
    }
    st.mice = st.mice.filter((m) => !m.done);
    st.steam.forEach((s) => (s.t += dt)); st.steam = st.steam.filter((s) => s.t < 1.2);
    if (st.dmg >= 100) { st.dmg = 100; st.end = 'lose'; Sound.sfx.bad(); }
    else if (st.t >= GOAL_T && st.ev >= EVENTS.length && !st.fires.length && !st.mice.length) {
      st.end = 'win'; st.stars = st.dmg < 12 ? 3 : st.dmg < 40 ? 2 : 1; Sound.sfx.sparkle();
    }
  }

  return {
    create, K: { POST, HANDS, STASH, SPOTS, WELL, GOAL_T, STASH_MAX, canMove },
    update(st, dt, inp, g, t) {
      if (!st.end && dt > 0) logic(st, dt, inp);
      MKF.draw(g, st, dt, t);
      if (st.end) { st.endT += dt; if (st.endT > 1.8) return st.end; }
    },
  };
})();
