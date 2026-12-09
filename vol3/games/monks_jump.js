// 齐心救火 · 水珠跳一跳：三个和尚化作一座座等距跳台，一路排向山顶的佛殿。
// 按住屏幕蓄力，松手让水珠跳到下一座跳台上；跳到正中间是“完美”，多得分。
// 两关：第 1 关跳满 16 分就算齐心把火救下；第 2 关无限挑战，跳台越来越远、越来越小、还会晃，掉下去结算并记最高分。
// 画面在 monks_jump_draw.js（MKJ）。
Games.monks = (() => {
  const { W, H, rnd } = GK;
  const ANG = -33 * Math.PI / 180;                 // 等距前进方向（屏幕右上）
  const DIR = [Math.cos(ANG), Math.sin(ANG)];
  const PERP = [Math.cos(-ANG), Math.sin(-ANG)];   // 另一条等距轴（屏幕右下），晃动跳台沿它来回
  const SPOT = [430, 505];                          // 当前跳台在屏幕上的锚点
  const BR = 21;                                    // 水珠半径
  const GOAL = 16;                                  // 第 1 关跳满 16 分就赢
  const CHARGE_T = 0.95;                            // 蓄满力所需时间
  const L_MIN = 110, L_MAX = 360;                   // 蓄力对应的跳跃距离
  const JUMP_T = 0.42;                              // 一次跳跃的时长
  const BLK_H = 52;                                 // 跳台侧面高度
  const D_MIN = 188, D_MAX = 305, D_GROW = 7;       // 第 1 关：跳台间距随分数增长
  // 无限挑战的里程碑（分数越过时弹横幅）
  const MILES = [[10, '跳台越来越远了'], [24, '小心！跳台晃起来了'], [40, '跳台越来越小了'], [60, '火势最旺的时候到了']];
  // 三种和尚跳台：小、高、胖，尺寸与配色不同
  const TYPES = [
    { k: 0, name: '小和尚', w: 62, ar: 0.91, top: '#79a49f', left: '#42635f', right: '#57807b', trim: '#f0c953' },
    { k: 1, name: '高和尚', w: 74, ar: 1.0, top: '#7d89a6', left: '#454f68', right: '#5a6884', trim: '#f4d76e' },
    { k: 2, name: '胖和尚', w: 88, ar: 1.0, top: '#9c7a5d', left: '#63493a', right: '#795c48', trim: '#f7d473' },
  ];

  function make(type, x, y, sc = 1) {
    const t = TYPES[type];
    return { type, k: t.k, name: t.name, w: t.w * sc, ar: t.ar, top: t.top, left: t.left, right: t.right, trim: t.trim, x, y, bx: x, by: y, osc: null };
  }
  // 无限挑战的难度：间距 188→330、抖动 ±15→±45、跳台缩到 0.62 倍；24 分起部分跳台沿另一条轴来回晃
  function endlessSpec(s) {
    const j = Math.min(45, 15 + s * 0.8);
    const d = Math.max(160, Math.min(335, Math.min(330, D_MIN + s * 5) + rnd(-j, j)));
    const sc = Math.max(0.62, 1 - s * 0.007);
    const moving = s >= 24 && Math.random() < Math.min(0.65, 0.25 + (s - 24) * 0.015);
    const osc = moving ? { amp: Math.min(64, 26 + (s - 24) * 0.8), spd: 1.3 + Math.min(1.3, (s - 24) * 0.025), ph: rnd(0, Math.PI * 2) } : null;
    return { d, sc, osc };
  }
  // 在当前跳台的前方生成下一座；和当前不同型，让三个和尚交替出现
  function nextPlat(st) {
    const cur = st.plats[st.cur];
    const sp = st.endless ? endlessSpec(st.score) : { d: Math.min(D_MAX, D_MIN + st.score * D_GROW) + rnd(-15, 15), sc: 1, osc: null };
    let type = Math.floor(rnd(0, 3));
    if (type === cur.type) type = (type + 1 + Math.floor(rnd(0, 2))) % 3;
    const p = make(type, cur.x + DIR[0] * sp.d, cur.y + DIR[1] * sp.d, sp.sc);
    p.dist = sp.d; p.osc = sp.osc;
    return p;
  }

  function create(endless = false, best0 = 0) {
    const p0 = make(0, 0, 0);
    const st = {
      t: 0, cam: [p0.x - SPOT[0], p0.y - SPOT[1]], plats: [p0], cur: 0,
      ball: { state: 'idle', power: 0, t: 0, worldX: p0.x, worldY: p0.y - BR, jump: null, fallV: 0 },
      prevDown: true, score: 0, best: 0, perfects: 0, combo: 0, squash: 0,
      toast: null, banner: null, end: null, endT: 0, shake: 0, dots: [], floats: [],
      endless, best0, newBest: false,
    };
    st.plats.push(nextPlat(st));
    return st;
  }

  function startJump(st) {
    const b = st.ball, cur = st.plats[st.cur];
    const L = L_MIN + b.power * (L_MAX - L_MIN);
    b.jump = { sx: cur.x, sy: cur.y - BR, ex: cur.x + DIR[0] * L, ey: cur.y - BR + DIR[1] * L, L };
    b.t = 0; b.state = 'jump'; st.combo = 0;
    Sound.sfx.pop();
  }

  // 无限挑战：越过里程碑、刷新纪录时弹横幅
  function milestones(st, before) {
    for (const [m, text] of MILES) if (before < m && st.score >= m) st.banner = { text, t: 0 };
    if (st.score >= 80 && Math.floor(before / 20) < Math.floor(st.score / 20)) st.banner = { text: `${Math.floor(st.score / 20) * 20} 分！真了不起`, t: 0 };
    if (!st.newBest && st.best0 > 0 && st.score > st.best0) { st.newBest = true; st.banner = { text: '新纪录！', t: 0, gold: true }; Sound.sfx.sparkle(); }
  }

  // 落地：判断水珠落点是否落在下一座跳台的顶面菱形里，越靠中间越是“完美”
  function land(st) {
    const b = st.ball, nx = st.plats[st.cur + 1];
    const dx = b.jump.ex - nx.x, dy = b.jump.ey - (nx.y - BR);
    const u = Math.abs(dx) / nx.w, v = Math.abs(dy) / (nx.w * 0.5);
    if (u + v <= 0.92) {
      const perfect = u + v <= 0.3, before = st.score;
      st.cur++;
      nx.osc = null; nx.bx = nx.x; nx.by = nx.y;   // 站上去就不晃了
      st.score += perfect ? 2 : 1;
      st.best = Math.max(st.best, st.score);
      st.combo = perfect ? st.combo + 1 : 0;
      b.state = 'idle'; b.power = 0; b.worldX = nx.x; b.worldY = nx.y - BR;
      st.squash = 1;
      if (st.cur + 1 >= st.plats.length) st.plats.push(nextPlat(st));
      if (perfect) {
        st.perfects++; Sound.sfx.sparkle();
        st.toast = { text: st.combo > 1 ? `完美 ×${st.combo}！+2` : '完美！+2', col: '#c08010', t: 0 };
      } else {
        Sound.sfx.good(); st.toast = { text: '+1', col: '#3f7a3a', t: 0 };
      }
      st.shake = 0.16;
      if (st.endless) milestones(st, before);
      else if (st.score >= GOAL && !st.end) { st.end = 'win'; Sound.sfx.sparkle(); }
    } else {
      b.state = 'fall'; b.t = 0; b.fallV = 40; st.shake = 0.3;
      Sound.sfx.bad();
    }
  }

  function logic(st, dt, inp) {
    st.t += dt;
    st.shake = Math.max(0, st.shake - dt);
    st.squash = Math.max(0, st.squash - dt * 3.6);
    if (st.toast) { st.toast.t += dt; if (st.toast.t > 1.1) st.toast = null; }
    if (st.banner) { st.banner.t += dt; if (st.banner.t > 2.2) st.banner = null; }
    for (const p of st.plats) if (p.osc) {
      const o = Math.sin(st.t * p.osc.spd + p.osc.ph) * p.osc.amp;
      p.x = p.bx + PERP[0] * o; p.y = p.by + PERP[1] * o;
    }
    const b = st.ball, cur = st.plats[st.cur];
    // 相机平滑跟到当前跳台的锚点
    const k = Math.min(1, dt * 5);
    st.cam[0] += (cur.x - SPOT[0] - st.cam[0]) * k;
    st.cam[1] += (cur.y - SPOT[1] - st.cam[1]) * k;

    const down = !!inp.down || !!inp.pressed;   // 极快的点按也能进入蓄力
    if (b.state === 'idle') {
      b.worldX = cur.x; b.worldY = cur.y - BR;
      // 只认新的一次按下：进关那一下点击、落地时还按着，都不会自己蓄力起跳
      if (down && !st.prevDown) { b.state = 'charge'; b.power = 0; b.ct = 0; }
    } else if (b.state === 'charge') {
      // 蓄满后往回落、再涨上去，来回摆：按过头了等它回来再松手
      b.ct += dt / CHARGE_T;
      b.power = 1 - Math.abs((b.ct % 2) - 1);
      if (!down && st.prevDown) startJump(st);
    } else if (b.state === 'jump') {
      b.t += dt;
      const p = Math.min(1, b.t / JUMP_T);
      b.worldX = b.jump.sx + (b.jump.ex - b.jump.sx) * p;
      b.worldY = b.jump.sy + (b.jump.ey - b.jump.sy) * p - Math.sin(p * Math.PI) * (72 + b.power * 76);
      if (p >= 1) land(st);
    } else if (b.state === 'fall') {
      b.t += dt; b.fallV += 1400 * dt;
      b.worldY += b.fallV * dt; b.worldX += 26 * dt;
      if (b.t > 0.85 && !st.end) st.end = st.endless ? 'over' : 'lose';
    }
    st.prevDown = down;
  }

  function update(st, dt, inp, g, t) {
    if (!st.end && dt > 0) logic(st, dt, inp);
    MKJ.draw(g, st, dt, t);
    if (st.end) {
      st.endT += dt;
      if (st.endT > 1.8) {
        // 无限挑战掉下去就是结算：按分数给星，交给关卡外壳记成绩
        if (st.end === 'over') { st.stars = st.score >= 40 ? 3 : st.score >= 20 ? 2 : 1; return 'win'; }
        if (st.end === 'win') st.stars = st.perfects >= 5 ? 3 : st.perfects >= 2 ? 2 : 1;
        else st.why = '水珠掉下去了，再试一次吧';
        return st.end;
      }
    }
  }

  const bestOf = () => Book.rec[Book.story().id]?.lvStats?.[1]?.best || 0;
  const shell = GL.make({
    id: 'monks', title: '齐心救火', pass: 1,
    levels: [{ name: '救火：跳满 16 分', star: '完美落点 5 次' }, { name: '无限挑战：能跳多远跳多远' }],
    start: (_, i) => create(i === 1, i === 1 ? bestOf() : 0),
    update,
    stats: (ls, old, i) => (i === 1 ? { best: Math.max(old?.best || 0, ls.score) } : old),
    summary: (_, lv) => lv[0] || 1,
    result: (ls, i) => (i === 1 ? [`这次跳了 ${ls.score} 分`, ls.score > ls.best0 ? (ls.best0 ? `新纪录！之前最高 ${ls.best0} 分` : '第一次记录，再来刷新它！') : `最高纪录 ${ls.best0} 分`] : null),
    note: (i, open) => (i === 0 ? '救火' : !open ? '无限挑战 · 过第 1 关开启' : bestOf() ? `无限挑战 · 最高 ${bestOf()} 分` : '无限挑战'),
  });
  return { ...shell, K: { SPOT, BR, BLK_H, TYPES, DIR, PERP, L_MIN, L_MAX, ANG, GOAL } };
})();
