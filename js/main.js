// 每帧绘制 + 启动
(async () => {
  const { W, H, g, st, input, Q } = Book;
  // 字体和首页封面同时下载，不再串行等待
  await Promise.all([
    document.fonts.load('40px Kai').catch(() => {}),
    Assets.loadAll([HOME_COVER, ...VOLUMES.filter((v) => v.cover).map((v) => v.cover)]),
  ]);
  Book.init();
  // 主页一打开就要显示进度和成就，存档在这里先读进来
  Book.loadRec(); Achv.check();
  const loading = document.getElementById('loading');
  if (loading) loading.remove();

  let last = performance.now();
  function frame(now) {
    // 第三辑专项低CPU验证模式；其它辑保持原来的帧循环。
    if (st.vol === 'vol3' && Q.get('lowCPU') === '1' && now - last < 1000 / 24) {
      requestAnimationFrame(frame); return;
    }
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000); last = now;
    const running = !st.paused;
    if (running) {
      st.t += dt;
      st.bloomT += dt;
      Book.tick(dt);
    }
    st.btns = [];
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = Book.BG;
    g.fillRect(0, 0, W, H);
    const m = st.mode;
    // 只清理岳飞专用 DOM 详情，离开游戏或共享暂停时不残留。
    const yuejiaDetail = document.getElementById('yuejia-detail');
    if (yuejiaDetail && (st.gid !== 'yuejia' || m !== 'game' || st.paused)) yuejiaDetail.hidden = true;
    if (st.paused && Book.pauseSnap) g.drawImage(Book.pauseSnap, 0, 0);
    else if (m === 'home') Home.home(st.t);
    else if (m === 'achv') Home.achv(st.t);
    else if (m === 'settings') Home.settings(st.t);
    else if (m === 'wait') Draw.wait(st.t);
    else if (m === 'cover') Draw.volumes(st.t);
    else if (m === 'menu') Draw.menu(st.t);
    else if (m === 'library') Draw.library(st.t);
    else if (m === 'prep') Draw.prep(st.t);
    else if (m === 'title') Draw.title(st.t);
    else if (m === 'page') Draw.page(st.t);
    else if (m === 'gameIntro') Draw.gameIntro(st.t);
    else if (m === 'game') Draw.game(st.t, running ? dt : 0);
    else if (m === 'gameWin' || m === 'gameFail') Draw.gameResult(st.t, dt);
    else if (m === 'end') Draw.end(st.t, dt);
    Draw.pauseOverlay();
    Home.settingsOverlay();
    Draw.askOverlay();
    // 读完一页后停一会儿自动翻页
    if (running && (m === 'page' || m === 'title') && st.lineDone && !st.turn && Settings.get('autoTurn')) {
      st.autoT += dt;
      if (st.autoT > (m === 'title' ? 0.4 : 1)) { st.autoT = -99; Book.nextPage(); }
    }
    if (st.turn) Book.drawTurn(dt);
    Achv.drawToast(g, dt);
    input.pressed = input.released = input.jump = false;
    requestAnimationFrame(frame);
  }

  // 截图调试：?view=menu|cover|achv|settings / ?s=3&p=2 / ?s=3&game=1；默认第一辑，别的辑加 &vol=c2（s 是这一辑目录里的第几个）
  // ?achvtest=1：启动后演示一次成就弹窗（不写存档）
  if (Q.has('s') || Q.get('view') === 'menu') { await Book.openVolume(Q.get('vol') || 'c1'); await Assets.loadSmalls(Volumes.thumbs(SCRIPT)); }
  if (Q.has('s')) {
    st.s = +Q.get('s') - 1; st.vol = Book.story().src;
    st.unlocked = true;
    await Assets.loadAll(Assets.storySrcs(Book.story()));
    if (Q.has('game')) { st.page = Book.gameIndex(); st.gid = Book.curPage().game; Q.get('game') === 'intro' ? Book.enterPage() : Book.startGame(); }
    else if (Q.has('p')) { st.page = +Q.get('p'); Book.enterPage(); }
    else Book.enterTitle();
  } else if (Q.get('view') === 'menu') { st.mode = 'menu'; }
  else {
    const v = Q.get('view');
    st.mode = ['cover', 'achv', 'settings'].includes(v) ? v : 'home'; st.back = 'home';
    FX.set('feathers'); Sound.playMusic('home');
  }
  if (Q.has('achvtest')) Achv.demo(+Q.get('achvtest'));
  requestAnimationFrame(frame);
  // 首屏出来后在后台预加载四辑的数据和缩略图（?noprefetch=1 可关掉，方便测加载页）
  if (!Q.has('noprefetch')) setTimeout(() => Volumes.prefetch(), 1200);
})();
