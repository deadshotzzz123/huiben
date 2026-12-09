// 多关卡小游戏的公共外壳，分两种玩法：
//   故事里（create() / create({ challenge: false })）只玩第 1 关：不选关、不写第几关，打完直接给绘本报 'win' / 'lose'，
//     绘本弹统一的“通关啦”卡，故事讲完那一页的“挑战模式”书签解锁；
//   挑战模式（create({ challenge: true })）是完整的选关山路 → 一关 → 这一关的结算（星星、下一关）→ 回选关，第 1 关故事里打过就直接开第 2 关。
// 用法：Games.xxx = GL.make({ id, title, levels: [...], start(lv, i), update(ls, dt, inp, g, t), hint?(ls), hintCost? })
//   start 返回这一关的状态；update 画这一关，返回 'win'（ls.stars 写 1~3）或 'lose'；hint 返回一句提示或做一次提示动画。
//   hintCost: true 时这一关每用一次提示，结算星数减 1（最低 1 星）。
//   free: true 只有选关山路、没有故事关（疏河闯关这种挂在别的游戏挑战里的外壳）。
// 星星存在 Book.rec[故事].lv（每关最好成绩），故事关和挑战里的第 1 关记在同一格。
const GL = (() => {
  const { W, H, ease } = GK;
  const NODE_R = 34;
  const IDLE = { x: -1, y: -1, down: false, pressed: false, released: false, keys: {} };

  function saved() {
    const r = (Book.rec[Book.story().id] = Book.rec[Book.story().id] || {});
    return (r.lv = r.lv || []);
  }
  // 选关山路：一条弯弯的墨线串起每一关
  function nodes(n) {
    const out = [], rows = n > 6 ? 2 : 1, perRow = Math.ceil(n / rows);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / perRow), k = i % perRow, dir = row % 2 ? -1 : 1;
      const span = 860 / Math.max(1, perRow - 1);
      const x = dir > 0 ? 210 + k * span : 1070 - k * span;
      out.push([x, (rows === 1 ? 390 : 300 + row * 190) + Math.sin(k * 1.3) * 26]);
    }
    return out;
  }
  const paths = {};
  function pathCanvas(n) {
    if (paths[n]) return paths[n];
    Brush.seed(77 + n);
    const c = Brush.canvas(W, H), cg = c.getContext('2d'), ps = nodes(n);
    Brush.ink(cg, ps, { width: 5, jitter: 0.8, gaps: true, color: '#6a4a30', alpha: 0.45 });
    return (paths[n] = c);
  }

  function make(o) {
    const N = o.levels.length;
    const vol3 = () => Book.st.vol === 'vol3';
    const noun = o.stage ? '阶段' : '关';
    const passed = () => Book.rec[Book.story().id]?.game === 'win';
    const open = (i) => Number.isInteger(i) && i >= 0 && i < N &&
      (i === 0 || saved()[i - 1] > 0 || saved()[i] > 0);
    function enter(st, i) {
      if (vol3() && !open(i)) return false;
      st.mode = 'play'; st.i = i; st.ls = o.start(o.levels[i], i); st.t = 0; st.hintMsg = null;
      st.res = null; st.got = 0;
      Sound.sfx.pop();
      return true;
    }
    // 打赢一关：记这一关的最好星数（第三辑还记每关的成绩明细，给无限关的最高纪录等用）
    function record(st) {
      st.got = Math.max(1, Math.min(3, st.ls.stars || 1) - (o.hintCost ? st.ls.hints || 0 : 0));
      const lv = saved();
      lv[st.i] = Math.max(lv[st.i] || 0, st.got);
      if (vol3() && o.stats) {
        const rec = Book.rec[Book.story().id];
        rec.lvStats = rec.lvStats || [];
        rec.lvStats[st.i] = o.stats(st.ls, rec.lvStats[st.i], st.i);
      }
      Book.save();
      return st.got;
    }
    function drawMap(g, st, inp, t) {
      GK.bg(g, o.bgId || o.id);
      g.fillStyle = 'rgba(248,240,220,0.62)'; g.fillRect(0, 0, W, H);
      g.drawImage(pathCanvas(N), 0, 0);
      GK.finish(g);
      const lv = saved(), cleared = lv.filter((s) => s > 0).length;
      GK.hud(g, `${o.title} · 选${noun}`);
      UI.text(g, (o.mapTip || `一${noun}比一${noun}难，打通一${noun}开下一${noun}　已通 {n} / ${N} ${noun}`).replace('{n}', cleared),
        W / 2, 120, 22, { color: '#8a6a4a' });
      nodes(N).forEach(([x, y], i) => {
        const open = i === 0 || lv[i - 1] > 0 || lv[i] > 0, stars = lv[i] || 0;
        const box = { x: x - NODE_R, y: y - NODE_R, w: NODE_R * 2, h: NODE_R * 2 };
        const hov = open && UI.hit(box, inp.x, inp.y), up = hov ? -4 : 0;
        const k = ease((st.t - i * 0.05) / 0.4);
        g.globalAlpha = k;
        UI.drawCard(g, x - NODE_R, y - NODE_R + up, NODE_R * 2, NODE_R * 2, !open ? '#d9cfbf' : stars ? '#f1d79a' : '#fbf3df');
        if (open) UI.text(g, String(i + 1), x, y + up, 30, { color: UI.INK });
        else UI.lock(g, x, y + up, 0.9);
        for (let s = 0; s < 3; s++) UI.icon(g, s < stars ? 'star' : 'starE', x - 22 + s * 22, y + NODE_R + 16, 0.42);
        const note = o.note && o.note(i, open);   // 节点下方的小字（比如无限模式的最高分）
        if (note) UI.text(g, note, x, y + NODE_R + 44, 19, { color: '#8a5a2a' });
        // 第 1 关就是故事里玩过的那一关
        if (i === 0 && !o.free) UI.seal(g, '故事', x + NODE_R + 6, y - NODE_R - 4, 34, { rot: 0.15, alpha: 0.85 * k });
        if (o.levels[i].name && hov) {
          UI.drawCard(g, x - 150, y - NODE_R - 62, 300, 44, '#fbf3df');
          UI.text(g, o.levels[i].name, x, y - NODE_R - 40, 20, { color: UI.INK });
        }
        g.globalAlpha = 1;
        if (open && inp.pressed && UI.hit(box, inp.x, inp.y)) enter(st, i);
      });
      // 游戏库里单独玩时回游戏库；从故事结尾页进来的回结尾页；故事里接着看故事
      const solo = Book.st.solo || Book.st.fromEnd, b = UI.button(g, solo ? Book.onwardLabel() : vol3() ? '看故事' : '继续听故事 →', W / 2, 640, 220, 54, { size: 24, color: '#e8c07a', textColor: UI.RED });
      if (inp.pressed && UI.hit(b, inp.x, inp.y)) solo ? Book.onward() : vol3() ? Book.continueStory() : Book.nextPage();
    }
    // 这一关打完：盖在关卡画面上的小结算卡
    function drawResult(g, st, inp, t) {
      if (vol3()) { drawNavigation(g, st, inp); return; }
      const win = st.res === 'win', k = ease(st.t / 0.35);
      g.fillStyle = `rgba(35,25,18,${0.38 * k})`; g.fillRect(0, 0, W, H);
      g.globalAlpha = k;
      UI.drawCard(g, W / 2 - 250, 190, 500, 330, '#fbf3df');
      UI.text(g, win ? `第 ${st.i + 1} 关 过关！` : '差一点点！', W / 2, 252, 46, { color: win ? '#3f7a3a' : UI.RED });
      if (win) for (let s = 0; s < 3; s++) UI.icon(g, s < st.got ? 'star' : 'starE', W / 2 - 70 + s * 70, 330 + Math.sin(t * 4 + s) * 4, 1.1);
      else UI.text(g, st.ls && st.ls.why ? st.ls.why : '再想一想，换个办法试试', W / 2, 330, 26, { color: UI.INK });
      // detail：这一关的成绩（比如用时、步数），写在星星下面
      const det = win && o.detail ? o.detail(st.ls) : '';
      if (det) UI.text(g, det, W / 2, 382, 21, { color: UI.INK });
      if (win && o.levels[st.i].star) UI.text(g, '三星：' + o.levels[st.i].star, W / 2, det ? 412 : 392, 19, { color: '#8a6a4a' });
      g.globalAlpha = 1;
      const bs = [['选关', '#e6dccb', () => { st.mode = 'map'; st.t = 0; }], ['重玩', '#e6dccb', () => enter(st, st.i)]];
      if (win && st.i + 1 < N) bs.push(['下一关', '#e8c07a', () => enter(st, st.i + 1)]);
      const w = 150, gap = 20, x0 = W / 2 - (bs.length * w + (bs.length - 1) * gap) / 2 + w / 2;
      bs.forEach(([label, col, fn], j) => {
        const b = UI.button(g, label, x0 + j * (w + gap), 460, w, 52, { size: 24, color: col });
        if (st.t > 0.3 && inp.pressed && UI.hit(b, inp.x, inp.y)) fn();
      });
    }
    function freeze(st, source = Book.cv) {
      st.frozen = Brush.canvas(W, H); st.frozen.getContext('2d').drawImage(source, 0, 0);
    }
    function requestMap(st, paused = false) {
      if (st.story || (vol3() && st.mode === 'map')) return;
      st.confirmFrom = st.mode;
      if (vol3()) freeze(st, paused ? Book.pauseSnap : Book.cv);
      st.mode = 'confirm'; st.t = 0;
      Book.input.down = Book.input.pressed = Book.input.released = Book.input.jump = false;
      Book.input.keys = {};
    }
    function drawNavigation(g, st, inp) {
      const confirm = st.mode === 'confirm', win = st.res === 'win';
      g.fillStyle = 'rgba(35,25,18,0.48)'; g.fillRect(0, 0, W, H);
      UI.drawCard(g, 340, 180, 600, 380, '#fbf3df');
      // o.result(ls, i) 可以换掉结算卡的标题和副标题（比如无限模式显示分数和纪录）
      const custom = !confirm && st.ls && o.result && o.result(st.ls, st.i);
      UI.text(g, custom ? custom[0] : confirm ? '结束当前局，去选择？' : win ? `第 ${st.i + 1} ${noun}成功！` : '差一点点！',
        640, 240, 38, { color: win && !confirm ? '#3f7a3a' : UI.RED });
      UI.text(g, custom ? custom[1] : confirm ? '未完成的本局不会保存，取消可继续' : win ? `本次 ${st.got} 星 · 历史最好 ${saved()[st.i]} 星` :
        st.ls?.why || '再想一想，换个办法试试', 640, 300, 24, { color: custom ? UI.RED : UI.INK });
      const bs = [];
      if (confirm) {
        bs.push(['确认结束', () => { st.mode = 'map'; st.t = 0; st.ls = null; }],
          ['取消，继续', () => { st.mode = st.confirmFrom || 'play'; st.t = 0; }]);
      } else {
        if (win && st.i + 1 < N && open(st.i + 1)) bs.push([`下一${noun}`, () => enter(st, st.i + 1)]);
        bs.push([`重玩本${noun}`, () => enter(st, st.i)]);
        if (passed()) bs.push([Book.st.solo || Book.st.fromEnd ? Book.onwardLabel() : '看故事', () => Book.continueStory()]);
        bs.push([`选${noun}`, () => { st.mode = 'map'; st.t = 0; }]);
      }
      for (let j = 0; j < bs.length; j++) {
        const x = bs.length === 1 ? 640 : 500 + (j % 2) * 280, y = 390 + Math.floor(j / 2) * 80;
        const b = UI.button(g, bs[j][0], x, y, 240, 58, { size: 27, color: '#e8c07a' });
        if (st.t > 0.3 && inp.pressed && UI.hit(b, inp.x, inp.y)) {
          inp.pressed = inp.down = inp.released = inp.jump = false;
          bs[j][1](); return;
        }
      }
    }
    // 关卡里的小按钮：左下角“选关”（故事里没有）“重来”“提示”
    function drawLevelBtns(g, st, inp) {
      const bs = st.story ? [] : [[`选${noun}`, () => { if (vol3()) requestMap(st); else { st.mode = 'map'; st.t = 0; } }]];
      if (!o.stage) bs.push(['重来', () => enter(st, st.i)]);
      // hint 返回字符串算一次提示；返回 { text, free: true } 只是说明（如“等狼走完”），不计数
      if (o.hint) bs.push(['提示', () => {
        const m = o.hint(st.ls), text = m && (m.text ?? m), paid = !!m && !m.free;
        if (paid) st.ls.hints = (st.ls.hints || 0) + 1;
        if (text) { st.hintMsg = paid && o.hintCost ? `${text} · 扣 1 星` : text; st.hintT = 3.5; }
      }]);
      bs.forEach(([label, fn], j) => {
        const b = UI.button(g, label, 86 + j * 112, H - 46, 100, 44, { size: 21, color: '#e6dccb' });
        if (inp.pressed && UI.hit(b, inp.x, inp.y)) { inp.pressed = false; Sound.sfx.click(); fn(); }
      });
      if (st.hintMsg && st.hintT > 0) {
        g.globalAlpha = Math.min(1, st.hintT);
        // o.hintAt = [x, y] 可以把提示卡挪到不挡关卡的位置（默认底部居中）
        const [hx, hy] = o.hintAt || [W / 2, H - 116];
        UI.drawCard(g, hx - 300, hy - 26, 600, 52, '#f1e2bf');
        UI.text(g, st.hintMsg, hx, hy, 22, { color: UI.INK });
        g.globalAlpha = 1;
      }
    }
    // 画一关：关卡画面 + 顶部标题 + 左下按钮；返回这一帧关卡报的 'win' / 'lose'（换局了就不算）
    function playLevel(st, dt, inp, g, t, busy) {
      if (!st.ls) st.ls = o.start(o.levels[st.i], st.i);
      const li = busy ? IDLE : inp;
      // 先让左下按钮吃掉点击，免得点按钮时关卡里也收到一下
      const btnHit = !busy && inp.pressed && inp.y > H - 70 && inp.x < 86 + 3 * 112;
      const oldLS = st.ls, oldI = st.i;
      const r = o.update(st.ls, busy ? 0 : dt, btnHit ? { ...li, pressed: false, down: false } : li, g, t, st.i);
      // 故事里不写第几关、不写关名（关名像“第一浪”“教学”这类是给选关看的）
      GK.hud(g, st.story ? o.title : `${o.title} · 第 ${st.i + 1} 关`);
      if (!st.story && o.levels[st.i].name) UI.text(g, o.levels[st.i].name, W / 2, 96, 20, { color: '#8a6a4a', stroke: 'rgba(251,243,223,0.9)', strokeW: 5 });
      if (!busy) drawLevelBtns(g, st, inp);
      // 导航/重来已换局：不能拿旧局本帧的 win/lose 结算新局。
      if (st.ls !== oldLS || st.i !== oldI || (!busy && st.mode !== 'play')) return null;
      return busy ? null : r;
    }

    return {
      navigate: (st) => requestMap(st, true),
      enter,
      levels: o.levels,
      stage: !!o.stage,
      // 挑战说明（读规则配音）在 script.json 的 chTip
      ...(o.free ? {} : { challenge: {} }),
      create: (opt = {}) => (!o.free && !opt.challenge
        ? { story: true, mode: 'play', i: 0, ls: null, t: 0, res: null, got: 0 }
        : { mode: 'map', i: 0, ls: null, t: 0, res: null, got: 0 }),
      update(st, dt, inp, g, t) {
        st.t += dt;
        if (st.hintT > 0) st.hintT -= dt;
        // 故事关：输赢直接交给绘本（之后绘本的结算卡盖在上面，这里只照画）
        if (st.story) {
          const r = playLevel(st, dt, inp, g, t, !!st.res);
          if (r === 'win') { st.res = r; st.stars = record(st); Achv.onLevel(st, true); return r; }
          if (r === 'lose') { st.res = r; Achv.onLevel(st, false); return r; }
          return;
        }
        if (st.mode === 'map') { drawMap(g, st, inp, t); return; }
        if (vol3() && ['result', 'confirm'].includes(st.mode)) {
          if (st.frozen) g.drawImage(st.frozen, 0, 0);
          drawNavigation(g, st, inp); return;
        }
        const busy = st.mode === 'result' || st.mode === 'confirm';
        const r = playLevel(st, dt, inp, g, t, busy);
        if (r === 'win' || r === 'lose') {
          if (vol3()) freeze(st);
          st.mode = 'result'; st.res = r; st.t = 0;
          if (r === 'win') { record(st); Sound.sfx.win(); } else Sound.sfx.fail();
          Achv.onLevel(st, r === 'win');
        }
        if (st.mode === 'result') drawResult(g, st, inp, t);
        if (st.mode === 'confirm') drawNavigation(g, st, inp);
      },
    };
  }
  return { make };
})();
