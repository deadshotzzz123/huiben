// 绘本主流程：总览 → 某一辑的目录 → 书名页 → 故事页（配音+字幕）→ 小游戏（可跳过）→ 解锁后续 → 结尾
const Book = (() => {
  const W = 1280, H = 720, BG = '#f3e9d2';
  const cv = document.getElementById('book'), g = cv.getContext('2d');
  cv.width = W; cv.height = H;
  const Q = new URLSearchParams(location.search);
  const NUM = ['壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖', '拾'];
  // 序号：1~10 用大写，11 以后拼成“拾壹”“贰拾”
  const num = (i) => (i < 10 ? NUM[i] : i < 19 ? '拾' + NUM[i - 10] : NUM[Math.floor((i + 1) / 10) - 1] + '拾' + ((i + 1) % 10 ? NUM[(i + 1) % 10 - 1] : ''));
  // 当前这一辑的故事和读过/星星记录；换辑时原地替换内容，别处拿到的引用不用变
  const stories = [];
  const rec = {};
  let KEY = '';
  const save = () => { localStorage.setItem(KEY, JSON.stringify(rec)); if (typeof Achv !== 'undefined') Achv.check(); };
  const st = { mode: 'loading', s: 0, page: 0, line: -1, t: 0, lineDone: false, autoT: 0, game: null, gid: null, btns: [], turn: null, bloom: null, bloomT: 9, load: 0, unlocked: false, paused: false, stars: 0 };
  const input = { x: -1, y: -1, down: false, pressed: false, released: false, jump: false, keys: {} };
  let paper, frame, deckle, edge, half, hg, snap, pauseSnap;
  // 跟着画面时间走的延时：暂停时不计时，避免暂停期间偷偷开始下一句
  let timers = [];
  function later(sec, fn) { timers.push({ t: sec, fn }); }
  function tick(dt) {
    const due = [];
    timers = timers.filter((tm) => ((tm.t -= dt) > 0 ? true : (due.push(tm.fn), false)));
    due.forEach((fn) => fn());
  }

  const story = () => stories[st.s];
  const curPage = () => story().pages[st.page];
  const gameIndex = () => story().pages.findIndex((p) => p.game);
  const locked = (i) => !st.unlocked && i > gameIndex();

  // ---------- 翻页 ----------
  function turnPage(fn) {
    snap.getContext('2d').drawImage(cv, 0, 0);
    st.turn = { p: 0 };
    Sound.sfx.page();
    fn();
  }
  function drawTurn(dt) {
    const tr = st.turn;
    tr.p += dt / 0.8;
    if (tr.p >= 1) { st.turn = null; return; }
    const e = 1 - Math.pow(1 - tr.p, 2.2), edge = W * (1 - e);
    g.save(); g.beginPath(); g.rect(0, 0, edge, H); g.clip(); g.drawImage(snap, 0, 0); g.restore();
    const sh = g.createLinearGradient(edge - 50, 0, edge + 40, 0);
    sh.addColorStop(0, 'rgba(60,40,20,0)'); sh.addColorStop(0.6, 'rgba(60,40,20,0.3)'); sh.addColorStop(1, 'rgba(60,40,20,0)');
    g.fillStyle = sh; g.fillRect(edge - 50, 0, 90, H);
    const bw = Math.min(110, edge) * Math.sin(e * Math.PI);
    const bk = g.createLinearGradient(edge - bw, 0, edge, 0);
    bk.addColorStop(0, '#e9dcc0'); bk.addColorStop(1, '#f8f0dc');
    g.fillStyle = bk; g.fillRect(edge - bw, 0, bw, H);
  }
  function startBloom() { Brush.seed((st.s + 1) * 100 + st.page * 7 + 1); st.bloom = Brush.bloom(W, H); st.bloomT = 0; }

  // ---------- 流程 ----------
  // 存档：所有辑共用 huiben_books，按“源目录_故事 id”记。第一次打开时把老版本按源目录分开的存档（huiben_vol1…）并进来
  function loadRec() {
    if (KEY) return;
    KEY = 'huiben_books';
    const cur = localStorage.getItem(KEY);
    if (cur) { Object.assign(rec, JSON.parse(cur)); return; }
    for (const src of ['vol1', 'vol2', 'vol3']) {
      const old = JSON.parse(localStorage.getItem('huiben_' + src) || '{}');
      for (const sid in old) rec[`${src}_${sid}`] = old[sid];
    }
    save();
  }
  // 清除全部进度：所有 huiben_ 开头的存档（设置和静音保留）；huiben_books 写成空的，免得下次又把老存档并回来
  function resetAll() {
    for (const k of Object.keys(localStorage)) if (k.startsWith('huiben_') && k !== 'huiben_settings' && k !== 'huiben_muted') localStorage.removeItem(k);
    for (const k in rec) delete rec[k];
    KEY = 'huiben_books';
    localStorage.setItem(KEY, '{}');
  }
  // 换成某一辑的故事（数据没拼好时先拼；要显示的图由调用方先用 prepVolume 下好）
  async function openVolume(dir) {
    await Volumes.load(dir);
    stories.splice(0, stories.length, ...SCRIPT.stories);
    loadRec();
    st.vi = VOLUMES.findIndex((v) => v.dir === dir);
    st.vol = stories[0].src;
    st.menuPage = 0;
  }
  // 只下载不切换：这一辑的数据 + 要显示的图（srcs 从拼好的辑里挑图）
  async function prepVolume(dir, srcs, onP) {
    const V = await Volumes.build(dir);
    onP(0.25);
    await Assets.loadSmalls(srcs(V), (p) => onP(0.25 + 0.75 * p));
  }
  // 要等加载的跳转：先在原画面等一小会儿（后台预加载过的话这时已经好了，直接翻页）；
  // 还没好就先翻到加载页，好了再翻到目标页。加载页至少停 0.7 秒，免得一闪而过
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function loadThen(task, done, msg = '正在翻书') {
    if (st.busy) return;
    st.busy = true; st.loadP = 0;
    const job = task((p) => { st.loadP = p; });
    let shown = false;
    try {
      shown = !(await Promise.race([job.then(() => true), sleep(120).then(() => false)]));
      if (shown) {
        Sound.stopVoice(); st.paused = false; Sound.resumeAll();
        turnPage(() => { st.mode = 'wait'; st.t = 0; st.waitMsg = msg; st.tip = Math.floor(Math.random() * 99); });
        await Promise.all([job, sleep(700)]);
      }
    } catch (e) {
      console.error(e);
      st.busy = false;
      if (shown) Home.go('home');
      return;
    }
    st.busy = false; st.loadP = 1;
    await done();
  }
  const volumeThumbs = (V) => [V.cover, ...V.stories.map((s) => s.cover)];
  function enterVolume(dir) {
    loadThen((p) => prepVolume(dir, volumeThumbs, p), async () => {
      await openVolume(dir);
      st.ret = null;
      toMenu();
    });
  }
  // o.ret：从哪个库点进来的（'stories' / 'games'），“目录”按钮回那里；o.noGame：只看故事，跳过互动小游戏
  function openStory(i, o = {}) {
    Sound.stopVoice();
    st.paused = false;
    Sound.resumeAll();
    st.ret = o.ret || null; st.noGame = !!o.noGame; st.solo = false; st.ask = null; st.fromEnd = false;
    st.s = i; st.page = 0; st.load = 0; st.stars = 0; st.vol = story().src;
    st.unlocked = st.noGame || !!(rec[story().id] && rec[story().id].game);
    st.mode = 'prep'; st.t = 0; st.tip = Math.floor(Math.random() * 99);
    Sound.playMusic(`${story().src}:calm`);
    Assets.loadAll(Assets.storySrcs(story()), (p) => { st.load = p; }).then(() => { st.load = 1; });
  }
  function togglePause() {
    if (['loading', 'wait', 'prep', 'cover', 'menu', 'library', 'home', 'achv', 'settings'].includes(st.mode) || st.ask || st.setOverlay) return;
    st.paused = !st.paused;
    st.pauseExit = null;
    if (st.paused) {
      // 画面定格在暂停前那一帧，游戏逻辑完全不跑
      pauseSnap.getContext('2d').drawImage(cv, 0, 0);
      Sound.pauseAll();
    } else Sound.resumeAll();
  }
  function enterTitle() {
    st.mode = 'title'; st.t = 0; st.lineDone = false; st.autoT = 0;
    startBloom();
    FX.set('mist');
    later(0.9, () => {
      if (st.mode !== 'title') return;
      Sound.duck(true);
      Sound.say(story().titleLine).then(() => { if (st.mode === 'title') { st.lineDone = true; Sound.duck(false); } });
    });
  }
  function enterPage() {
    const p = curPage();
    st.t = 0; st.line = -1; st.lineDone = false; st.autoT = 0; st.challenge = false;
    if (p.game) {
      st.gid = p.game; st.game = null; st.mode = 'gameIntro';
      FX.set(null);
      Sound.playMusic(SCRIPT.games[p.game].music);
      return;
    }
    st.mode = 'page';
    startBloom();
    FX.set(p.fx);
    Sound.playMusic(p.music);
    const my = st.page;
    later(1, () => { if (st.mode === 'page' && st.page === my && st.line < 0) nextLine(); });
  }
  function nextLine() {
    const p = curPage();
    if (st.mode !== 'page' || !p.lines) return;
    st.line++;
    if (st.line >= p.lines.length) { st.lineDone = true; st.line = p.lines.length - 1; Sound.duck(false); return; }
    const myPage = st.page, myLine = st.line;
    Sound.duck(true);
    Sound.say(p.lines[st.line]).then(() => {
      if (st.page === myPage && st.line === myLine && st.mode === 'page') later(0.45, () => { if (st.page === myPage && st.line === myLine && st.mode === 'page') nextLine(); });
    });
  }
  function nextPage() {
    Sound.stopVoice();
    turnPage(() => {
      if (st.mode === 'title') { st.page = 0; enterPage(); return; }
      let i = st.page + 1;
      while (st.noGame && i < story().pages.length && story().pages[i].game) i++;
      if (i < story().pages.length) { st.page = i; enterPage(); } else enterEnd();
    });
  }
  function prevPage() {
    let i = st.page - 1;
    while (i >= 0 && story().pages[i].game) i--;
    Sound.stopVoice();
    if (i < 0) { turnPage(() => enterTitle()); return; }
    turnPage(() => { st.page = i; enterPage(); });
  }
  function enterEnd() {
    const r = (rec[story().id] = rec[story().id] || {}), again = !!r.read;
    r.read = true; save();
    Achv.onRead(again, st.noGame);
    // 结尾页的“挑战模式”书签看的是这个故事的小游戏（只看故事时 st.gid 可能还是上一个故事的）
    const gi = gameIndex();
    st.gid = gi >= 0 ? story().pages[gi].game : null;
    st.mode = 'end'; st.t = 0;
    FX.set('sparkle');
    Sound.playMusic(`${story().src}:happy`);
    later(1.2, () => { if (st.mode === 'end') { Sound.duck(true); Sound.say(story().moralLine).then(() => Sound.duck(false)); } });
  }
  // 从结尾页进的挑战打完回结尾页：不再记一次读完，也不重播寓意
  function backToEnd() {
    Sound.stopVoice(); st.paused = false; Sound.resumeAll();
    st.fromEnd = false; st.challenge = false; st.pauseExit = null;
    input.down = input.pressed = input.released = input.jump = false;
    input.keys = {}; st.btns = [];
    turnPage(() => { st.game = null; st.mode = 'end'; st.t = 0; FX.set('sparkle'); Sound.playMusic(`${story().src}:happy`); });
  }
  function toMenu() {
    if (st.ret) { openLibrary(st.ret, st.vi, st.ret === 'games' ? st.s : -1); return; }
    Sound.stopVoice();
    st.pauseExit = null; st.fromEnd = false;
    st.paused = false;
    Sound.resumeAll();
    turnPage(() => { st.mode = 'menu'; st.t = 0; st.menuPage = Math.floor(st.s / Book.PER) || 0; FX.set('petals'); Sound.playMusic('cover'); });
  }
  function toVolumes() {
    st.ret = null; st.solo = false; st.ask = null; st.fromEnd = false;
    Sound.stopVoice();
    st.paused = false;
    Sound.resumeAll();
    turnPage(() => { st.mode = 'cover'; st.t = 0; FX.set('feathers'); Sound.playMusic('home'); });
  }
  // ch = 挑战模式：只有带 challenge 配置的游戏、且这个故事的游戏已经通关过才进得去
  function startGame(ch = false) {
    Sound.stopVoice();
    st.pauseExit = null;
    st.challenge = !!ch && challengeOpen();
    st.game = Games[st.gid].create({ challenge: st.challenge }); st.game.elapsed = 0; st.stars = 0; st.mode = 'game'; st.t = 0;
    if (st.challenge) Achv.event('challenge');
    Sound.playMusic(SCRIPT.games[st.gid].music);
  }
  const hasChallenge = () => !!(st.gid && Games[st.gid] && Games[st.gid].challenge);
  const challengeOpen = () => hasChallenge() && rec[story().id]?.game === 'win';
  // 通关卡右侧的“挑战模式”书签：先进挑战说明页，再开始
  function enterChallenge() {
    if (!challengeOpen()) return false;
    Sound.stopVoice();
    Sound.sfx.pop();
    st.challenge = true; st.pauseExit = null; st.reading = false;
    st.mode = 'gameIntro'; st.t = 0;
    return true;
  }
  // 通关或跳过都会解锁后面的故事；通关记成 win，目录里会盖“通关”章
  // 星只在真正通关时记；跳过只记状态，不能把上一局残留的星带进来
  function finishGame(result) {
    const r = (rec[story().id] = rec[story().id] || {});
    if (result === 'win') {
      if (r.game !== 'win') r.stars = 0;   // 之前不是真通关，先清掉脏星
      r.game = 'win';
      if (st.stars > (r.stars || 0)) r.stars = st.stars;
    } else if (!r.game) r.game = result;
    save();
    st.unlocked = true;
  }
  // 结算完再交给成就系统看这一局（had：这一局之前这个故事的游戏有没有玩过结果）
  function gameOver(win) {
    const had = !!rec[story().id]?.game;
    settle(win);
    Achv.onGame(win, had);
  }
  function settle(win) {
    st.stars = win ? scoreGame(st.game) : 0;
    st.mode = win ? 'gameWin' : 'gameFail'; st.t = 0;
    // 挑战成绩单独记最好星数，不动故事的通关记录
    if (st.challenge) {
      const C = Games[st.gid].challenge;
      // 无限模式：不分输赢，记这一局的成绩（波数 / 秒数，越大越好）
      if (C.endless) {
        const r = rec[story().id];
        st.chScore = C.score(st.game); st.chRecord = st.chScore > (r.chBest || 0);
        if (st.chRecord) { r.chBest = st.chScore; save(); }
        st.mode = 'gameWin';
        st.chRecord ? Sound.sfx.win() : Sound.sfx.good();
        return;
      }
      const r = rec[story().id];
      // 记用时的挑战（十二生肖）：这一局用了多久，通关了再比最快纪录
      st.chTime = C.time ? C.time(st.game) : 0;
      st.chRecord = !!(win && C.time && (!r.chTime || st.chTime < r.chTime));
      if (st.chRecord) r.chTime = st.chTime;
      if (win) {
        if (st.stars > (r.chStars || 0)) r.chStars = st.stars;
        save();
        Sound.sfx.win();
      } else Sound.sfx.fail();
      return;
    }
    if (win) { finishGame('win'); Sound.sfx.win(); } else Sound.sfx.fail();
  }
  function scoreGame(gs) {
    let stars = 3;
    if (!gs) return 1;
    // 游戏自己算好的星数（第二辑起的小游戏各有各的评分标准）
    if (typeof gs.stars === 'number') return Math.max(1, Math.min(3, gs.stars));
    if (typeof gs.elapsed === 'number') stars = Math.min(stars, gs.elapsed > 38 ? 1 : gs.elapsed > 24 ? 2 : 3);
    if (typeof gs.lives === 'number') stars = gs.lives <= 1 ? 1 : gs.lives < 3 ? 2 : stars;
    if (typeof gs.time === 'number') stars = Math.min(stars, gs.time < 12 ? 1 : gs.time < 25 ? 2 : 3);
    if (typeof gs.left === 'number') stars = Math.min(stars, gs.left <= 3 ? 1 : gs.left <= 6 ? 2 : 3);
    if (typeof gs.moves === 'number') stars = Math.min(stars, gs.moves > 24 ? 1 : gs.moves > 15 ? 2 : 3);
    if (typeof gs.thirst === 'number') stars = Math.min(stars, gs.thirst < 35 ? 1 : gs.thirst < 65 ? 2 : 3);
    return Math.max(1, stars);
  }
  function skipGame() {
    finishGame('skip');
    Achv.event('skip');
    Sound.sfx.click();
    nextPage();
  }
  // 第三辑的游戏就地存档，不触发绘本的通关弹层。
  function recordProgress(stars) {
    if (st.vol !== 'vol3') return;
    st.stars = Math.max(1, Math.min(3, stars || 1));
    finishGame('win');
  }
  function continueStory() {
    if (st.solo) { toLibrary(); return true; }
    if (st.fromEnd) { backToEnd(); return true; }
    if (st.vol !== 'vol3' || rec[story().id]?.game !== 'win') return false;
    st.paused = false; Sound.resumeAll();
    input.down = input.pressed = input.released = input.jump = false;
    input.keys = {}; st.btns = [];
    nextPage();
    return true;
  }

  // ---------- 故事库 / 游戏库 ----------
  // 打开某一辑的库：kind = 'stories' | 'games'；sel = 打开后直接弹出这一项的详情卡（-1 不弹）
  function openLibrary(kind, vi = 0, sel = -1) {
    const dir = VOLUMES[vi].dir;
    // 记住库是从主页还是绘本页进来的（切页签、从故事里回库时不变），左上角按钮据此回去
    if (!st.busy && (st.mode === 'home' || st.mode === 'cover')) st.libFrom = st.mode;
    Achv.event('lib_' + kind);
    loadThen((p) => prepVolume(dir, Volumes.thumbs, p), async () => {
      await openVolume(dir);
      Sound.stopVoice(); st.paused = false; Sound.resumeAll();
      st.solo = false; st.ask = null; st.challenge = false; st.fromEnd = false;
      turnPage(() => {
        st.mode = 'library'; st.t = 0; st.lib = { kind, vi, sel, t: 0 };
        FX.set('petals'); Sound.playMusic('cover');
      });
    });
  }
  const toLibrary = () => openLibrary(st.ret || 'games', st.vi, st.s);
  // 在游戏库里单独玩一个故事的小游戏：ch = 直接进挑战模式
  function playSolo(i, ch) {
    const gid = stories[i].pages.find((p) => p.game).game;
    loadThen((p) => Assets.loadAll([Assets.gameBg(gid), ...(SPRITES[gid] || []).map((m) => m.src)], p), () => {
      st.s = i; st.vol = story().src; st.page = gameIndex(); st.gid = curPage().game;
      Sound.stopVoice(); st.paused = false; Sound.resumeAll();
      st.solo = true; st.ret = 'games'; st.noGame = false; st.unlocked = true; st.ask = null; st.fromEnd = false;
      turnPage(() => {
        st.t = 0; st.game = null; st.reading = false; st.pauseExit = null;
        st.challenge = !!ch && challengeOpen(); st.mode = 'gameIntro';
        FX.set(null); Sound.playMusic(SCRIPT.games[st.gid].music);
      });
    }, '正在摆好小游戏');
  }
  // 游戏结束后“往下走”：故事里是翻到下一页，游戏库里是回游戏库
  // 游戏结束后“往下走”：故事里是翻到下一页，游戏库里是回游戏库，从结尾页进的挑战回结尾页
  const onward = () => (st.solo ? toLibrary() : st.fromEnd ? backToEnd() : nextPage());
  const onwardLabel = () => (st.solo ? '返回游戏库' : st.fromEnd ? '返回故事' : '继续听故事 →');
  const retLabel = () => (st.ret === 'games' ? '游戏库' : st.ret === 'stories' ? '故事库' : '目录');
  // 点“挑战模式”书签：游戏库里就地进挑战说明页；故事讲完那一页也直接进这个故事小游戏的挑战说明页，打完回结尾页
  function gotoChallenge() {
    if (st.solo) { enterChallenge(); return; }
    const gi = gameIndex();
    if (gi < 0 || !challengeOpen()) return;
    const gid = story().pages[gi].game;
    loadThen((p) => Assets.loadAll([Assets.gameBg(gid), ...(SPRITES[gid] || []).map((m) => m.src)], p), () => {
      Sound.stopVoice(); st.paused = false; Sound.resumeAll();
      st.page = gi; st.gid = gid; st.fromEnd = true; st.ask = null;
      turnPage(() => {
        st.t = 0; st.game = null; st.reading = false; st.pauseExit = null;
        st.challenge = true; st.mode = 'gameIntro';
        FX.set(null); Sound.playMusic(SCRIPT.games[gid].music);
      });
    }, '正在摆好小游戏');
  }

  // ---------- 输入 ----------
  function local(e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)];
  }
  cv.addEventListener('pointermove', (e) => { [input.x, input.y] = local(e); UI.setHover(input.x, input.y); });
  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    [input.x, input.y] = local(e);
    Sound.unlock();
    if (click(input.x, input.y)) return;
    input.down = true; input.pressed = true;
  });
  const up = () => { if (input.down) input.released = true; input.down = false; st.drag = null; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  // 字母键统一记成小写，大写锁定 / 按着 Shift 也能用（WASD 才不会失灵，松键时也对得上）
  const keyName = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  addEventListener('keydown', (e) => {
    input.keys[keyName(e)] = true;
    // 主页 / 成就 / 设置：↑↓ 选菜单、Esc 返回
    if (!st.ask && !st.turn && typeof Home !== 'undefined' && Home.key(e.key)) { e.preventDefault(); return; }
    // 游戏里方向键只给游戏用，别让宿主页面跟着滚动
    if (st.mode === 'game' && (e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')) e.preventDefault();
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') {
      e.preventDefault();
      Sound.unlock();
      if (st.paused) togglePause();
      else if (st.mode === 'game') input.jump = true;
      else primary();
    }
    if (st.paused) return;
    if (st.mode === 'page' && e.key === 'ArrowRight') nextPage();
    if (st.mode === 'page' && e.key === 'ArrowLeft') prevPage();
  });
  addEventListener('keyup', (e) => { input.keys[keyName(e)] = false; });

  // 本帧画出来的按钮，后画的在上面，所以倒着找
  function click(x, y) {
    if (st.turn) return true;
    if (st.vol === 'vol3' && st.mode === 'game' && !st.paused &&
      (['result', 'confirm'].includes(st.game?.mode) || st.game?.G?.nav)) return false;
    // 岳飞图鉴拥有输入；即使共享按钮列表尚未刷新，也不能穿透。
    if (st.mode === 'game' && st.gid === 'yuejia' && st.game?.G?.heroBook) return false;
    for (let i = st.btns.length - 1; i >= 0; i--) {
      const b = st.btns[i];
      if (UI.hit(b.box, x, y)) { b.fn(); return true; }
    }
    // 暂停时点空白处不传给游戏，免得游戏里偷偷射箭、转河道
    return st.paused || st.mode !== 'game';
  }
  function primary() {
    if (st.turn) return;
    if (st.vol === 'vol3' && st.mode === 'game' &&
      (['result', 'confirm'].includes(st.game?.mode) || st.game?.G?.nav)) return;
    if (st.gid === 'yuejia' && st.game?.G?.heroBook) return;
    const p = st.btns.find((b) => b.primary);
    if (p) p.fn();
  }
  function btn(box, fn, primaryKey) { st.btns.push({ box, fn, primary: !!primaryKey }); return box; }

  return {
    PER: 12, W, H, g, cv, st, input, rec, Q, NUM, num, stories, story, curPage, gameIndex, locked, save, loadRec, resetAll,
    openVolume, enterVolume, openStory, openLibrary, toLibrary, playSolo, onward, onwardLabel, retLabel, gotoChallenge, enterTitle, enterPage, nextLine, nextPage, prevPage, enterEnd, toMenu, toVolumes, togglePause, startGame, finishGame, gameOver, skipGame, recordProgress, continueStory, turnPage, drawTurn, startBloom, btn, tick,
    hasChallenge, challengeOpen, enterChallenge,
    init() {
      Brush.seed(3); paper = Brush.paper(W, H);
      frame = UI.frame(W, H);
      Brush.seed(5); deckle = Brush.deckle(W, H, 22);
      // edge：毛边以外铺底色、以内透明。插画直接画到画布上再盖这一层，就裁成了毛边形状，不用每帧做整屏遮罩合成
      edge = Brush.canvas(W, H); const eg = edge.getContext('2d');
      eg.fillStyle = BG; eg.fillRect(0, 0, W, H);
      eg.globalCompositeOperation = 'destination-out'; eg.drawImage(deckle, 0, 0);
      // half：插画晕开时的遮罩，用半分辨率算
      half = Brush.canvas(W / 2, H / 2); hg = half.getContext('2d');
      snap = Brush.canvas(W, H); pauseSnap = Brush.canvas(W, H);
    },
    BG,
    get paper() { return paper; }, get frame() { return frame; }, get deckle() { return deckle; }, get edge() { return edge; }, get half() { return half; }, get hg() { return hg; }, get pauseSnap() { return pauseSnap; },
  };
})();
