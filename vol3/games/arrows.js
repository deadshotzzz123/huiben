// 草船借箭 · 拖船接箭雨：大雾江面上，曹营一阵阵放箭，江面先亮出落点圈。
// 拖着草船（按住屏幕左右拖，或方向键）开进蓝圈接箭，红圈是火箭要躲开；接箭攒满战鼓，点“擂鼓”引来一阵箭雨。
// 天亮前借满十万支就赢；火箭烧到三次、或天亮雾散还没借够就输。
Games.arrows = (() => {
  const { W, H, rnd, ease } = GK;
  const RED = '#b8392a', BY = 540, SIZE = 340, HALF = 150, GOAL = 100, DAWN = 100;
  const DRUM = { x: 1060, y: 600, w: 170, h: 92 };
  const X0 = 190, X1 = 1090;

  function create() {
    return {
      t: 0, x: 640, tx: 640, vx: 0, caught: 0, shown: 0, hearts: 3, combo: 0, best: 0, drum: 0, storm: 0,
      zones: [], fly: [], stuck: [], fx: [], nextT: 1.6, waves: 0, end: null, endT: 0, shake: 0, burnT: 0, dragging: false, moved: 0,
      floats: [], dots: [],
    };
  }
  // 一阵箭：先在江面画落点圈，warn 秒后箭落下
  function zone(st, fire, x, warn, n) {
    x = Math.max(X0, Math.min(X1, x));
    const z = { x, fire, warn, t: 0, n, r: fire ? 105 : 125 };
    st.zones.push(z);
    for (let i = 0; i < n; i++) {
      const sx = rnd(80, 1200), sy = rnd(200, 250), lx = x + rnd(-z.r, z.r) * 0.85;
      st.fly.push({ sx, sy, tx: lx, ty: BY - rnd(40, 80), t: -warn + 0.9 - i * 0.05, dur: 0.9, fire, z });
    }
    return z;
  }
  function plan(st) {
    st.waves++;
    const p = st.t / DAWN, far = () => (st.x < 640 ? rnd(st.x + 260, X1) : rnd(X0, st.x - 260));
    const warn = 1.6 - p * 0.4;
    // 火箭和普通箭不同时放：另一种箭还在天上就等它落完
    const fireNext = !!st.fireQ;
    if (st.fly.some((a) => a.fire !== fireNext)) { st.waves--; st.nextT = 0.1; return; }
    if (fireNext) {
      // 火箭有时冲着船来，有时压在刚才蓝圈靠船的一边
      const q = st.fireQ; st.fireQ = null; st.waves--;
      zone(st, true, q.edge ? q.gx + Math.sign(st.x - q.gx || 1) * 150 : st.x + rnd(-60, 60), warn + 0.15, 3);
      st.nextT = 0.6; return;
    }
    if (st.storm > 0) { zone(st, false, rnd(X0, X1), 0.8, 4); st.nextT = 0.6; return; }
    // 普通的箭离船远一点，要开过去接；这一阵落完再放火箭
    const good = zone(st, false, st.waves < 3 ? rnd(st.x - 200, st.x + 200) : far(), warn, 5 + Math.floor(p * 3));
    if (st.waves >= 4 && Math.random() < 0.45 + p * 0.4) st.fireQ = { edge: Math.random() < 0.4, gx: good.x };
    if (p > 0.45 && Math.random() < 0.35) zone(st, false, rnd(X0, X1), warn + 0.4, 4);
    st.nextT = st.fireQ ? 0.1 : 2.4 - p * 0.8;
  }
  function land(st, a) {
    const on = Math.abs(a.tx - st.x) < HALF;
    if (a.fire) {
      if (on && !a.z.hit) {
        a.z.hit = true; st.hearts--; st.combo = 0; st.burnT = 1.2; st.shake = 0.5; Sound.sfx.bang();
        const lost = Math.min(st.caught, 3); st.caught -= lost; st.stuck.splice(0, lost * 2);
        GK.float(st, `着火了！烧掉 ${lost * 1000} 支`, st.x, BY - 170, RED);
      } else if (!on) { st.fx.push({ k: 'hiss', x: a.tx, y: BY + 30, t: 0 }); if (!a.z.ok) { a.z.ok = true; Sound.sfx.splash(); } }
      return;
    }
    if (on) {
      st.caught++; st.combo++; st.best = Math.max(st.best, st.combo); st.drum = Math.min(1, st.drum + (st.storm > 0 ? 0 : 0.03));
      if (st.stuck.length < 90) st.stuck.push({ lx: rnd(-150, -26), ly: rnd(-92, -18), a: Math.atan2(a.ty - a.sy, a.tx - a.sx) + rnd(-0.15, 0.15) });
      Sound.sfx.thunk();
      if (st.combo % 10 === 0) { GK.float(st, `连接 ${st.combo} 支！`, st.x, BY - 190, '#3f7a3a'); GK.addDots(st, st.x, BY - 120, ['#f1d79a', '#ffffff'], 14); }
    } else {
      st.combo = 0;
      st.fx.push({ k: 'splash', x: a.tx, y: BY + 34, t: 0 });
    }
  }
  function logic(st, dt, inp) {
    st.t += dt; st.shake = Math.max(0, st.shake - dt); st.burnT = Math.max(0, st.burnT - dt);
    // 擂鼓：鼓满了点一下，接下来 5 秒箭像下雨一样
    if (inp.pressed && UI.hit(DRUM, inp.x, inp.y)) {
      if (st.drum >= 1 && st.storm <= 0) { st.drum = 0; st.storm = 5; st.nextT = 0.2; Sound.sfx.gong(); GK.float(st, '咚咚咚！曹营：快放箭！', 640, 300, RED); st.shake = 0.3; }
      else { Sound.sfx.beat(false); GK.float(st, '接箭攒满战鼓再擂', DRUM.x + 40, DRUM.y - 20, '#8a6a4a'); }
    } else if (inp.pressed) { st.dragging = true; st.tx = inp.x; }
    if (!inp.down) st.dragging = false;
    if (st.dragging && inp.down) st.tx = inp.x;
    const k = inp.keys || {};
    if (k.ArrowLeft || k.a) st.tx = st.x - 200;
    if (k.ArrowRight || k.d) st.tx = st.x + 200;
    st.tx = Math.max(X0, Math.min(X1, st.tx));
    const dx = st.tx - st.x, v = Math.sign(dx) * Math.min(Math.abs(dx) * 7, 820);
    st.vx += (v - st.vx) * Math.min(1, dt * 10);
    st.x = Math.max(X0, Math.min(X1, st.x + st.vx * dt)); st.moved += Math.abs(st.vx * dt);
    st.storm = Math.max(0, st.storm - dt);
    st.nextT -= dt;
    if (st.nextT <= 0 && st.t < DAWN - 1.5) plan(st);
    for (const z of st.zones) z.t += dt;
    for (const a of st.fly) { a.t += dt; if (a.t >= a.dur) { a.done = true; land(st, a); } }
    st.fly = st.fly.filter((a) => !a.done);
    st.zones = st.zones.filter((z) => st.fly.some((a) => a.z === z));
    if (st.caught >= GOAL) { st.end = 'win'; st.stars = st.hearts >= 3 ? 3 : st.hearts === 2 ? 2 : 1; Sound.sfx.sparkle(); }
    else if (st.hearts <= 0) { st.end = 'lose'; st.why = '草船烧着了'; }
    else if (st.t >= DAWN) { st.end = 'lose'; st.why = '天亮雾散，曹操发现上当了'; }
  }

  return {
    create, K: { BY, SIZE, HALF, GOAL, DAWN, DRUM, RED },
    update(st, dt, inp, g, t) {
      if (!st.end && dt > 0) logic(st, dt, inp);
      st.shown += (st.caught - st.shown) * Math.min(1, dt * 8);
      ARF.draw(g, st, dt, t);
      if (st.end) { st.endT += dt; if (st.endT > 1.8) return st.end; }
    },
  };
})();
