// 姜太公钓鱼：六关六条鱼；第 1 关钓上小银鱼后，鱼钩上挂着周文王的请帖（剧情过关），后面五关接着钓。时间仅由 update 的 dt 推进。
Games.fishing = (() => {
  const TOP = 170, BOT = 575, X = 952, HALF = 59;
  // 参照《星露谷物语》钓鱼：每条鱼有自己的游法（swim）和被框住后的挣脱招（esc）。
  //   spd 平时最快速度、esc.spd 挣脱时的速度（像素/秒；竹框上提 190、下沉 150，超过就追不上，只能预判）
  //   esc.hold 被框住多久就开始挣、esc.cd 两次挣脱的间隔；gain 框住时每秒涨多少，loss 跑出框每秒掉多少
  const FISH = [
    { k: 2, name: '小银鱼', tip: '慢慢游的小鱼，先练练手', swim: 'drift', spd: 120, gain: 0.17, loss: 0.10 },
    { k: 2, name: '银鱼伙伴', tip: '它会突然掉头，松一松再跟上', swim: 'wander', spd: 150, gain: 0.16, loss: 0.10,
      esc: { k: 'turn', hold: 1.6, cd: 2.4, spd: 200, dist: [90, 130] } },
    { k: 3, name: '金红鲤鱼', tip: '一被框住就往下钻，提前松手', swim: 'sinker', spd: 180, gain: 0.15, loss: 0.12,
      esc: { k: 'dive', hold: 1.4, cd: 2.2, spd: 230, dist: [110, 150] } },
    { k: 3, name: '跃水鲤鱼', tip: '一被框住就往上跳，提前按住', swim: 'leaper', spd: 190, gain: 0.14, loss: 0.12,
      esc: { k: 'leap', hold: 1.3, cd: 2.0, spd: 245, dist: [120, 170] } },
    { k: 4, name: '大鲶鱼', tip: '先装样子往一边，再猛冲另一边', swim: 'dasher', spd: 200, gain: 0.14, loss: 0.12,
      esc: { k: 'feint', hold: 1.2, cd: 2.0, spd: 255, dist: [130, 180] } },
    { k: 5, name: '金色鱼', tip: '最难缠：你往哪追，它就往反方向逃', swim: 'master', spd: 225, gain: 0.14, loss: 0.13,
      esc: { k: 'read', hold: 0.8, cd: 1.6, spd: 300, dist: [120, 170] } },
  ];
  const LO = TOP + 28, HI = BOT - 28;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const current = (s) => FISH[Math.min(s.caught, 5)];
  function create() {
    return { phase: 'ready', caught: 0, time: 0, pt: 0, fishY: 370, target: 370,
      frameY: 370, frameV: 0, progress: 0.4, vy: 0, spd: 0, mt: 0, held: 0, cd: 0, tug: 0, plan: null, turns: 0, direction: 1,
      tracked: 0, fighting: 0, casts: 0, floats: [], dots: [], end: 0 };
  }
  function cast(s) {
    s.phase = 'cast'; s.pt = 0; s.casts++;
    s.fishY = s.target = s.frameY = 370; s.frameV = 0;
    s.progress = 0.4; s.vy = 0; s.spd = 0; s.mt = 0; s.held = 0; s.cd = 1.2; s.tug = 0; s.plan = null; s.turns = 0;
    Sound.sfx.splash();
  }
  const R = GK.rnd, side = () => (Math.random() < 0.5 ? -1 : 1);
  // 往 dir 方向冲 dist；撞墙就掉头
  function aim(s, dir, dist, spd, mt) {
    let t = s.fishY + dir * dist;
    if (t < LO || t > HI) t = s.fishY - dir * dist;
    s.target = clamp(t, LO, HI); s.spd = spd; s.mt = mt; s.turns++;
  }
  // 平时的游法：一段动作做完（mt 用完）就挑下一段
  function nextMove(s, f) {
    const y = s.fishY, sp = f.spd;
    if (f.swim === 'drift') aim(s, side(), R(50, 100), sp * R(0.6, 1), R(1.0, 1.6));
    else if (f.swim === 'wander') aim(s, side(), R(70, 170), sp * R(0.6, 1), R(0.6, 1.1));
    else if (f.swim === 'sinker') {
      // 快速往下钻，再慢慢浮上来
      if (y < HI - 90 && Math.random() < 0.6) aim(s, 1, R(110, 190), sp, R(0.5, 0.8));
      else aim(s, -1, R(70, 140), sp * 0.4, R(0.9, 1.3));
    } else if (f.swim === 'leaper') {
      // 猛地往上跃，再慢慢落回
      if (y > LO + 90 && Math.random() < 0.6) aim(s, -1, R(120, 200), sp, R(0.45, 0.7));
      else aim(s, 1, R(80, 150), sp * 0.45, R(0.8, 1.2));
    } else if (f.swim === 'dasher') {
      // 停着不动一会儿，然后一口气冲到远处
      if (s.spd > sp * 0.5) { s.target = y; s.spd = 30; s.mt = R(0.5, 0.9); }
      else aim(s, side(), R(150, 260), sp, R(0.5, 0.7));
    } else {
      // 急促之字游 + 不时冲刺
      if (Math.random() < 0.3) aim(s, side(), R(160, 260), sp * 1.2, R(0.4, 0.6));
      else aim(s, -Math.sign(s.vy || 1), R(60, 130), sp, R(0.3, 0.55));
    }
  }
  // 被框住一段时间就挣脱：每条鱼的招不一样，越难的鱼越会针对竹框
  function escape(s, f) {
    const e = f.esc, d = R(e.dist[0], e.dist[1]);
    s.held = 0; s.cd = e.cd; s.tug = 0.7; s.plan = null;
    if (e.k === 'turn') aim(s, -Math.sign(s.vy || side()), d, e.spd, 0.6);
    else if (e.k === 'dive') aim(s, 1, d, e.spd, 0.55);
    else if (e.k === 'leap') aim(s, -1, d, e.spd, 0.5);
    else if (e.k === 'feint') {
      // 先往一边挪一小步骗你跟，再猛冲另一边
      const dir = side(); aim(s, dir, 35, 160, 0.25); s.plan = { dir: -dir, d, spd: e.spd, t: 0.25 };
    } else {
      // 看竹框往哪走就往反方向冲，冲到一半再折返一次
      const dir = s.frameV < 0 ? 1 : s.frameV > 0 ? -1 : (s.frameY < 370 ? 1 : -1);
      aim(s, dir, d, e.spd, 0.4); s.plan = { dir: -dir, d: d * 0.7, spd: e.spd, t: 0.4 };
    }
    Sound.sfx.whoosh();
  }
  function swim(s, f, dt, inside) {
    s.cd = Math.max(0, s.cd - dt); s.tug = Math.max(0, s.tug - dt);
    s.held = inside ? s.held + dt : Math.max(0, s.held - dt * 2);
    if (s.plan) { s.plan.t -= dt; if (s.plan.t <= 0) { const p = s.plan; s.plan = null; aim(s, p.dir, p.d, p.spd, 0.5); s.tug = 0.6; } }
    else if (f.esc && s.cd <= 0 && s.held >= f.esc.hold) escape(s, f);
    else { s.mt -= dt; if (s.mt <= 0) nextMove(s, f); }
    // 追目标：越近越慢，速度不超过这一段的 spd；加速很快，所以变向是“啪”一下的
    const want = clamp((s.target - s.fishY) * 6, -s.spd, s.spd);
    s.vy += (want - s.vy) * Math.min(1, dt * 12);
    s.fishY = clamp(s.fishY + s.vy * dt, LO, HI);
    if (Math.abs(s.vy) > 5) s.direction = s.vy > 0 ? 1 : -1;
  }
  function advance(s, dt, inp) {
    if (!(dt > 0)) return;
    s.time += dt; s.pt += dt;
    if (s.phase === 'cast') {
      if (s.pt > 0.85) { s.phase = 'fight'; s.pt = 0; Sound.sfx.pop(); }
    } else if (s.phase === 'fight') {
      const f = current(s);
      const held = inp.down || (inp.keys && (inp.keys[' '] || inp.keys.ArrowUp || inp.keys.w));
      const fy = s.frameY;
      s.frameY = clamp(s.frameY + (held ? -190 : 150) * dt, TOP + HALF, BOT - HALF);
      s.frameV = (s.frameY - fy) / dt;
      swim(s, f, dt, Math.abs(s.fishY - s.frameY) <= HALF - 12);
      const inside = Math.abs(s.fishY - s.frameY) <= HALF - 12;
      s.fighting += dt; if (inside) s.tracked += dt;
      // 挣脱那一下跑出框，进度掉得更快（×1.5）
      const gain = f.gain, loss = f.loss * (s.tug > 0 ? 1.5 : 1);
      s.progress = clamp(s.progress + (inside ? gain : -loss) * dt, 0, 1);
      if (s.progress >= 1) {
        s.phase = 'caught'; s.pt = 0; Sound.sfx.good();
        GK.addDots(s, 680, 380, ['#f5d36c', '#ffffff', '#80c8c9'], 18, 0.8);
      } else if (s.progress <= 0) {
        s.phase = 'escaped'; s.pt = 0; Sound.sfx.splash();
      }
    } else if (s.phase === 'caught' && s.pt > 1.1) {
      const ratio = s.tracked / Math.max(0.001, s.fighting);
      s.stars = ratio >= 0.85 ? 3 : ratio >= 0.65 ? 2 : 1;
      // 第 1 关：小银鱼上岸后，再提起一钩——是周文王的请帖
      if (s.caught === 0) { s.phase = 'letter'; s.pt = 0; Sound.sfx.sparkle(); } else s.phase = 'win';
    } else if (s.phase === 'letter' && s.pt > 2.2) {
      s.phase = 'win';
    } else if (s.phase === 'escaped' && s.pt > 1.2) s.phase = 'lose';
  }
  let panel;
  function bambooPanel() {
    if (panel) return panel;
    panel = Brush.canvas(1280, 720);
    const g = panel.getContext('2d');
    Brush.seed(3111);
    UI.drawCard(g, 839, 120, 295, 510, '#f2e7c9');
    const water = g.createLinearGradient(0, TOP, 0, BOT);
    water.addColorStop(0, '#b8d4bf'); water.addColorStop(1, '#417d78');
    g.fillStyle = water; g.beginPath(); g.roundRect(X - 68, TOP - 8, 136, BOT - TOP + 16, 30); g.fill();
    for (let side of [-1, 1]) {
      const x = X + side * 74;
      const grad = g.createLinearGradient(x - 8, 0, x + 8, 0);
      grad.addColorStop(0, '#60784a'); grad.addColorStop(0.45, '#bbbd6e'); grad.addColorStop(1, '#6d8245');
      g.strokeStyle = grad; g.lineWidth = 13; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, TOP - 8); g.lineTo(x, BOT + 8); g.stroke();
      for (let y = TOP + 20; y < BOT; y += 65) {
        g.strokeStyle = '#5c7040'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x + 8, y + 1); g.stroke();
      }
    }
    Brush.ink(g, [[1070, TOP], [1070, BOT]], { width: 2, color: '#776840', jitter: 0.4 });
    return panel;
  }
  function draw(s, g, inp) {
    const f = current(s), active = s.phase === 'fight', inside = Math.abs(s.fishY - s.frameY) < HALF - 12;
    GK.bg(g, 'fishing');
    // 太公坐在左岸，精灵自带的竹竿向河面伸出。
    GK.fit(g, 'fishing', 0, 300, 290, 365);
    const bobY = 380 + Math.sin(s.time * 3) * 4;
    g.strokeStyle = 'rgba(71,65,46,0.65)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(467, 244); g.quadraticCurveTo(520, 292, 580, bobY); g.stroke();
    for (let j = 0; j < 3; j++) {
      const p = (s.time * 0.6 + j / 3) % 1;
      g.strokeStyle = `rgba(245,251,225,${(1 - p) * 0.6})`; g.lineWidth = 2;
      g.beginPath(); g.ellipse(580, bobY + 10, 15 + p * 58, 4 + p * 13, 0, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = active ? '#c35438' : '#dcbf6c'; g.beginPath(); g.ellipse(580, bobY, 5, active ? 13 : 9, -0.12, 0, Math.PI * 2); g.fill();
    // 河里的鱼、收获栏。
    if (s.phase !== 'letter') {
      const lift = s.phase === 'caught' ? GK.ease(s.pt / 1.1) : 0;
      GK.fit(g, 'fishing', f.k, 660 + Math.sin(s.time * 1.1) * 45, 425 + (s.fishY - 370) * 0.35 - lift * 120,
        f.k === 4 ? 180 : 140, { flip: s.direction < 0, rot: lift * -0.3, alpha: s.phase === 'escaped' ? Math.max(0, 1 - s.pt) : 0.85 });
    }
    UI.drawCard(g, 90, 488, 670, 116, '#f7edd5');
    UI.text(g, '今日鱼获', 160, 516, 23, { color: UI.INK });
    for (let i = 0; i < 6; i++) {
      const x = 270 + i * 79;
      g.fillStyle = i < s.caught ? 'rgba(177,151,70,0.2)' : 'rgba(102,99,75,0.08)';
      g.beginPath(); g.ellipse(x, 553, 33, 21, 0, 0, Math.PI * 2); g.fill();
      if (i < s.caught) GK.fit(g, 'fishing', FISH[i].k, x, 551, 64);
      else UI.text(g, String(i + 1), x, 553, 20, { color: '#9a987f' });
    }
    g.drawImage(bambooPanel(), 0, 0);
    UI.text(g, active ? f.name : '竹框角力', 982, 144, 23, { color: UI.INK });
    // 竹框作为一段绿色捕获区域，留出足够透明度看见鱼。
    g.fillStyle = inside ? 'rgba(213,228,126,0.42)' : 'rgba(226,183,112,0.3)';
    g.fillRect(X - 58, s.frameY - HALF, 116, HALF * 2);
    g.strokeStyle = inside ? '#d7df93' : '#e0b276'; g.lineWidth = 5;
    g.strokeRect(X - 58, s.frameY - HALF, 116, HALF * 2);
    for (const y of [s.frameY - HALF, s.frameY + HALF]) {
      g.strokeStyle = '#7c8646'; g.lineWidth = 2;
      for (const x of [X - 35, X + 35]) { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.stroke(); }
    }
    const jit = active && s.tug > 0 ? Math.sin(s.time * 70) * 4 : 0;
    if (s.phase !== 'letter') GK.fit(g, 'fishing', f.k, X + jit, s.fishY, 86, { flip: s.direction < 0 });
    if (active && s.tug > 0) UI.text(g, '挣扎！', X - 108, s.fishY, 22, { color: UI.RED, stroke: '#f7eed4', strokeW: 5 });
    g.fillStyle = '#d6d2af'; g.beginPath(); g.roundRect(1058, TOP, 24, BOT - TOP, 12); g.fill();
    const height = (BOT - TOP) * s.progress;
    if (height > 0) { g.fillStyle = s.progress < 0.2 ? '#c56349' : '#bea14b'; g.beginPath(); g.roundRect(1061, BOT - height, 18, height, 8); g.fill(); }
    UI.text(g, `${Math.round(s.progress * 100)}%`, 1070, 603, 19, { color: UI.INK });
    GK.finish(g);
    GK.hud(g, `愿者上钩 · ${s.caught} / 6 条`);
    UI.drawCard(g, 45, 28, 280, 50, '#fbf3df');
    UI.text(g, '稳住鱼线，愿者上钩', 185, 53, 22, { color: UI.INK });
    if (active) {
      UI.text(g, f.tip, 453, 443, 24, { color: '#3c5e50', stroke: '#f7eed4', strokeW: 5 });
      const held = inp.down || (inp.keys && (inp.keys[' '] || inp.keys.ArrowUp || inp.keys.w));
      UI.button(g, held ? '正在上提 ↑　松开下沉' : '按住上提 ↑　松开下沉 ↓', 640, 657, 430, 54,
        { size: 24, color: held ? '#d7dfaa' : '#f1dfae', textColor: '#4b6041' });
    } else if (s.phase === 'ready') {
      UI.text(g, '按住让竹框上移，松开下沉，把鱼框住', 465, 443, 22, { color: '#3c5e50', stroke: '#f7eed4', strokeW: 5 });
      const box = UI.button(g, s.caught ? '继续抛竿' : '抛竿试试', 640, 657, 270, 54,
        { size: 26, color: '#e6c37f', textColor: UI.RED });
      return box;
    } else if (s.phase === 'cast') UI.text(g, '静候咬钩……', 610, 650, 28, { color: UI.INK, stroke: '#f7eed4', strokeW: 6 });
    else if (s.phase === 'caught') UI.text(g, `${f.name}钓上来了！`, 500, 650, 30, { color: '#426b45', stroke: '#f7eed4', strokeW: 6 });
    else if (s.phase === 'escaped' || s.phase === 'lose') UI.text(g, '鱼游走了，下次跟紧一点', 540, 650, 30, { color: UI.RED, stroke: '#f7eed4', strokeW: 6 });
    if (s.phase === 'letter') {
      g.fillStyle = 'rgba(45,65,49,0.34)'; g.fillRect(0, 100, 1280, 525);
      UI.drawCard(g, 350, 175, 580, 385, '#fcf0ce');
      GK.fit(g, 'fishing', 1, 640, 345 - 20 * GK.ease(s.pt), 320);
      UI.text(g, '周文王的请帖', 640, 455, 38, { color: UI.RED });
      UI.text(g, '愿者上钩，等来的还有知音', 640, 509, 25, { color: UI.INK });
    }
    return null;
  }
  const game = {
    create,
    update(s, dt, inp, g) {
      advance(s, dt, inp);
      const box = draw(s, g, inp);
      if (dt > 0 && s.phase === 'ready' && ((inp.pressed && box && UI.hit(box, inp.x, inp.y)) || inp.jump)) cast(s);
      GK.dots(g, s, dt, 80);
      if (s.phase === 'win') return 'win';
      if (s.phase === 'lose') return 'lose';
    },
  };
  return GL.make({
    // 第 1 关就是故事关（带请帖），打通就能继续听故事；第 2~6 关是越来越难缠的鱼
    id: 'fishing', title: '愿者上钩', direct: true, pass: 1,
    levels: FISH.map((f, i) => (i === 0 ? { ...f, name: '小银鱼 · 周文王的请帖' } : f)),
    start(_, i) { const s = create(); s.caught = i; return s; },
    update: game.update,
    stats(s, old) {
      const ratio = s.tracked / Math.max(0.001, s.fighting);
      return old && old.ratio >= ratio ? old : { ratio, tracked: s.tracked, fighting: s.fighting };
    },
    summary(stats) {
      // 已钓上的鱼按实际角力时长加权。
      const fish = stats.slice(0, 6);
      const ratio = fish.reduce((n, s) => n + (s?.tracked || 0), 0) /
        Math.max(0.001, fish.reduce((n, s) => n + (s?.fighting || 0), 0));
      return ratio >= 0.85 ? 3 : ratio >= 0.65 ? 2 : 1;
    },
  });
})();
