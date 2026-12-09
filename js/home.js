// 产品外壳：主页（启动页）、成就页、设置页，以及主页和绘本页右栏共用的成就概要卡
const Home = (() => {
  const { W, H, g, st, btn } = Book;
  const B = Brush;
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const hov = (b) => UI.hit(b, Book.input.x, Book.input.y);
  const keyOf = (ref) => ref.replace('/', '_');
  const ALL = VOLUMES.flatMap((v) => v.stories);
  const readN = () => ALL.filter((r) => Book.rec[keyOf(r)]?.read).length;
  const gameN = () => ALL.filter((r) => Book.rec[keyOf(r)]?.game === 'win').length;

  function backdrop(a, t) {
    const bg = Assets.get(HOME_COVER);
    if (bg) g.drawImage(bg, 0, 0, W, H);
    g.fillStyle = `rgba(248,240,220,${a})`; g.fillRect(0, 0, W, H);
    FX.draw(g, 1 / 60, t, 0.5);
    g.globalCompositeOperation = 'multiply'; g.drawImage(Book.paper, 0, 0); g.globalCompositeOperation = 'source-over';
    g.drawImage(Book.frame, 0, 0);
  }
  // 翻页切到主页 / 绘本页 / 成就页 / 设置页；成就页和设置页记住从哪来，返回时回那里
  function go(mode) {
    const from = st.mode;
    Sound.stopVoice(); st.paused = false; Sound.resumeAll();
    st.ret = null; st.solo = false; st.ask = null; st.drag = null; st.fromEnd = false;
    Book.turnPage(() => {
      if ((mode === 'achv' || mode === 'settings') && from !== mode) st.back = from === 'cover' ? 'cover' : 'home';
      st.mode = mode; st.t = 0; st.achvY = st.achvTo = 0;
      FX.set('feathers'); Sound.playMusic('home');
    });
  }
  const back = () => go(st.back || 'home');
  function backBtn() { btn(UI.button(g, '返回', 88, 52, 110, 44, { size: 22, color: '#e6dccb' }), back); }
  function soundBtn() { btn(UI.roundButton(g, W - 56, 52, 28, (sg) => UI.speaker(sg, Sound.isMuted())), () => Sound.toggleMute()); }
  function bar(x, y, w, h, k, o = {}) {
    g.fillStyle = o.bg || 'rgba(120,90,60,0.16)';
    g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
    if (k > 0) {
      g.fillStyle = o.color || '#d9a548';
      g.beginPath(); g.roundRect(x, y, Math.max(h, w * Math.min(1, k)), h, h / 2); g.fill();
    }
    B.seed(Math.round(w * 3 + h * 7));
    B.ink(g, B.rect(x, y, w, h, 40), { closed: true, width: 1, jitter: 0.15, color: '#5a4030', alpha: 0.5 });
  }
  // 成就印章：没解锁的灰掉，右下角挂一把小锁
  function badge(d, x, y, size) {
    if (d.at) { UI.seal(g, d.seal, x, y, size, { rot: -0.08 }); return; }
    g.save(); g.globalAlpha *= 0.4;
    UI.seal(g, d.seal, x, y, size, { rot: -0.08, grey: true });
    g.restore();
    UI.lock(g, x + size * 0.36, y + size * 0.34, size / 70);
  }

  // ---------- 成就概要卡（主页右侧、绘本页右栏） ----------
  function panel(x, y, w, h, t) {
    const box = { x, y, w, h }, up = !st.ask && hov(box) ? -3 : 0, list = Achv.list(), n = Achv.count();
    y += up;
    UI.drawCard(g, x, y, w, h, '#fbf3df');
    UI.text(g, '成 就', x + 26, y + 38, 30, { color: UI.INK, align: 'left' });
    UI.text(g, `${n} / ${list.length}`, x + w - 26, y + 40, 24, { color: UI.RED, align: 'right' });
    bar(x + 26, y + 66, w - 52, 10, n / list.length);
    const top = y + 92, foot = 44, rows = Math.min(list.length, 5), rh = (h - (top - y) - foot) / rows, wide = rh >= 56;
    // 先放最近解锁的两条，再放最接近完成的（隐藏成就不剧透）
    const recent = list.filter((d) => d.at).sort((a, b) => b.at - a.at).slice(0, 2);
    const next = list.filter((d) => !d.at && !d.hidden).sort((a, b) => b.n / b.total - a.n / a.total);
    [...recent, ...next].slice(0, rows).forEach((d, i) => {
      const cy = top + rh * i + rh / 2, done = !!d.at, tw = w - 80 - (wide && !done && d.total > 1 ? 146 : 26);
      badge(d, x + 46, cy, wide ? 40 : 34);
      UI.text(g, d.title, x + 80, cy - (wide ? 11 : 0), wide ? 24 : 22, { color: done ? UI.INK : '#8a7a68', align: 'left' });
      const sub = done ? '已解锁' : d.total > 1 ? `进度 ${d.n} / ${d.total}` : d.desc;
      if (wide) UI.text(g, sub, x + 80, cy + 16, UI.fit(g, sub, 15, tw, 11), { color: done ? UI.RED : '#9a8974', align: 'left' });
      else UI.text(g, done ? '已解锁' : `${d.n}/${d.total}`, x + w - 26, cy, 17, { color: done ? UI.RED : '#9a8974', align: 'right' });
      if (wide && !done && d.total > 1) bar(x + w - 136, cy - 4, 110, 8, d.n / d.total, { color: '#c9a35a' });
      if (wide && done) UI.text(g, date(d.at), x + w - 26, cy, 15, { color: '#9a8974', align: 'right' });
      if (i < rows - 1) { g.fillStyle = 'rgba(90,64,48,0.12)'; g.fillRect(x + 26, cy + rh / 2, w - 52, 1); }
    });
    UI.text(g, '查看全部成就 →', x + w / 2, y + h - 26, 19, { color: up ? UI.RED : '#8a6a4a' });
    btn(box, () => { Sound.sfx.pop(); go('achv'); });
  }
  const pad = (v) => String(v).padStart(2, '0');
  function date(ts, full) {
    const d = new Date(ts), s = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return full ? `${s} ${pad(d.getHours())}:${pad(d.getMinutes())}` : s;
  }

  // ---------- 主页 ----------
  const ITEMS = [
    { seal: '绘', label: '进入绘本', hint: () => `${VOLUMES.length} 辑总览`, fn: () => Book.toVolumes() },
    { seal: '故', label: '故事库', hint: () => `已读 ${readN()} / ${ALL.length}`, fn: () => Book.openLibrary('stories', 0) },
    { seal: '游', label: '游戏库', hint: () => `已收录 ${gameN()} / ${ALL.length}`, fn: () => Book.openLibrary('games', 0) },
    { seal: '成', label: '成就', hint: () => `${Achv.count()} / ${Achv.DEFS.length}`, fn: () => go('achv') },
    { seal: '设', label: '设置', hint: () => '声音 · 画面 · 存档', fn: () => go('settings') },
  ];
  let lastXY = '';
  function home(t) {
    backdrop(0.58, t);
    const cx = 360;
    let k = ease(t / 0.6);
    g.globalAlpha = k;
    UI.text(g, '中国经典故事绘本', cx - 18, 118 - (1 - k) * 12, 54, { color: UI.INK, stroke: 'rgba(251,243,223,0.8)', strokeW: 8 });
    UI.seal(g, '绘本', cx + 238, 116, 52, { rot: 0.08 });
    UI.text(g, `${VOLUMES.length} 辑 · ${ALL.length} 个故事 · ${ALL.length} 个互动小游戏`, cx, 178, 22, { color: '#7a5a3a' });
    B.seed(7); B.ink(g, [[cx - 170, 208], [cx, 205], [cx + 170, 208]], { width: 2.2, jitter: 0.4, color: '#5a4030', alpha: 0.55 });
    g.globalAlpha = 1;
    // 鼠标动了才让悬停改选中项，免得键盘选的被停着不动的鼠标抢回去
    const xy = `${Book.input.x},${Book.input.y}`, moved = xy !== lastXY; lastXY = xy;
    const sel = st.homeSel || 0;
    ITEMS.forEach((it, i) => {
      const iw = 360, ih = 66, y = 270 + i * 82, box = { x: cx - iw / 2, y: y - ih / 2, w: iw, h: ih };
      if (moved && !st.ask && hov(box)) st.homeSel = i;
      const on = i === sel, a = ease((t - 0.15 - i * 0.07) / 0.4), dx = (1 - a) * -40 + (on ? 12 : 0);
      g.globalAlpha = a;
      UI.drawCard(g, box.x + dx, box.y, iw, ih, on ? '#e8c07a' : '#fbf3df');
      if (on) {
        g.fillStyle = UI.RED;
        g.beginPath(); g.moveTo(box.x + dx - 26, y - 11); g.lineTo(box.x + dx - 10, y); g.lineTo(box.x + dx - 26, y + 11); g.closePath(); g.fill();
      }
      UI.seal(g, it.seal, box.x + dx + 40, y, 40, { rot: -0.06, alpha: on ? 0.95 : 0.62 });
      UI.text(g, it.label, box.x + dx + 78, y + 1, 30, { color: on ? UI.RED : UI.INK, align: 'left' });
      UI.text(g, it.hint(), box.x + dx + iw - 22, y + 2, 16, { color: on ? '#7a3a20' : '#9a8974', align: 'right' });
      g.globalAlpha = 1;
      btn(box, () => { st.homeSel = i; Sound.sfx.pop(); it.fn(); }, on);
    });
    k = ease((t - 0.3) / 0.5);
    g.globalAlpha = k;
    panel(742, 130 + (1 - k) * 20, 450, 450, t);
    UI.text(g, `已读 ${readN()} / ${ALL.length} 个故事 · 已收录 ${gameN()} / ${ALL.length} 个小游戏`, 967, 618, 19, { color: '#7a5a3a' });
    g.globalAlpha = 1;
    UI.text(g, 'v1.0', W - 52, H - 40, 14, { color: '#a08a70', align: 'right' });
    soundBtn();
  }

  // ---------- 成就页：一行一条，从易到难；先“已解锁”再“未解锁”，两组都能点标题折起来；滚轮 / 拖动 / ↑↓ 滚动 ----------
  const TOP = 150, BOT = H - 28, RW = 900, RX = (W - RW) / 2, RH = 84, HH = 54, GAP = 12;
  const fold = { got: false, todo: false };
  const scrollBy = (d) => { st.achvTo = (st.achvTo || 0) + d; };
  let drag = null;
  Book.cv.addEventListener('pointerdown', () => { if (st.mode === 'achv' && Book.input.y > TOP) drag = { y: Book.input.y, to: st.achvTo || 0 }; });
  Book.cv.addEventListener('pointermove', () => { if (drag && st.mode === 'achv') st.achvTo = drag.to - (Book.input.y - drag.y); });
  addEventListener('pointerup', () => { drag = null; });
  Book.cv.addEventListener('wheel', (e) => { if (st.mode !== 'achv') return; e.preventDefault(); scrollBy(e.deltaY); }, { passive: false });
  function achvHead(key, label, n, y) {
    const box = { x: RX, y, w: RW, h: HH }, up = hov(box) ? -2 : 0;
    UI.drawCard(g, RX, y + up, RW, HH, '#e6d3a8');
    g.save(); g.translate(RX + 34, y + HH / 2 + up); if (fold[key]) g.rotate(-Math.PI / 2);
    g.fillStyle = UI.RED; g.beginPath(); g.moveTo(-9, -5); g.lineTo(9, -5); g.lineTo(0, 7); g.closePath(); g.fill();
    g.restore();
    UI.text(g, `${label} · ${n} 个`, RX + 60, y + HH / 2 + up, 26, { color: UI.INK, align: 'left' });
    UI.text(g, fold[key] ? '点击展开' : '点击收起', RX + RW - 28, y + HH / 2 + up, 17, { color: '#8a6a4a', align: 'right' });
    if (y + HH > TOP && y < BOT) btn({ x: RX, y: Math.max(y, TOP), w: RW, h: Math.min(y + HH, BOT) - Math.max(y, TOP) }, () => { fold[key] = !fold[key]; Sound.sfx.turn(); });
  }
  function achvRow(d, y) {
    const done = !!d.at, secret = d.hidden && !done;
    UI.drawCard(g, RX, y, RW, RH, done ? '#f3dca6' : '#ece4d4');
    badge(secret ? { ...d, seal: '秘' } : d, RX + 56, y + RH / 2, 56);
    const title = secret ? '隐藏成就' : d.title, desc = secret ? '继续读故事、玩游戏，解锁后揭晓' : d.desc;
    UI.text(g, title, RX + 112, y + 30, 30, { color: done ? UI.RED : '#6d6257', align: 'left' });
    UI.text(g, desc, RX + 112, y + 60, UI.fit(g, desc, 19, RW - 112 - 270, 13), { color: done ? '#7a5a3a' : '#8a7a68', align: 'left' });
    if (done) {
      UI.text(g, '已解锁', RX + RW - 30, y + 30, 22, { color: UI.RED, align: 'right' });
      UI.text(g, date(d.at, true), RX + RW - 30, y + 58, 16, { color: '#8a6a4a', align: 'right' });
    } else if (d.total > 1 && !secret) {
      UI.text(g, `${d.n} / ${d.total}`, RX + RW - 30, y + 30, 22, { color: '#6d6257', align: 'right' });
      bar(RX + RW - 250, y + 52, 220, 10, d.n / d.total, { color: '#c9a35a' });
    } else UI.text(g, '未解锁', RX + RW - 30, y + RH / 2, 20, { color: '#9a8974', align: 'right' });
  }
  function achv(t) {
    backdrop(0.74, t);
    UI.text(g, '成 就', W / 2, 52, 44, { color: UI.INK });
    UI.seal(g, '成就', W / 2 + 92, 54, 40, { rot: 0.1 });
    backBtn(); soundBtn();
    // DEFS 已按难度从易到难排好，这里只分成已解锁 / 未解锁两组
    const all = Achv.list(), gotL = all.filter((d) => d.at), todo = all.filter((d) => !d.at), n = gotL.length;
    UI.text(g, `已解锁 ${n} / ${all.length} · ${Math.round((n / all.length) * 100)}%`, W / 2, 102, 22, { color: '#7a5a3a' });
    bar(W / 2 - 300, 124, 600, 10, n / all.length);
    const items = [];
    for (const [key, label, arr] of [['got', '已解锁成就', gotL], ['todo', '未解锁成就', todo]]) {
      items.push({ head: key, label, n: arr.length });
      if (!fold[key]) arr.forEach((d) => items.push({ d }));
    }
    const hOf = (it) => (it.head ? HH : RH) + GAP, total = items.reduce((a, it) => a + hOf(it), 0) - GAP, view = BOT - TOP - 10;
    const max = Math.max(0, total - view);
    st.achvTo = Math.max(0, Math.min(max, st.achvTo || 0));
    st.achvY = (st.achvY || 0) + (st.achvTo - (st.achvY || 0)) * 0.25;
    if (Math.abs(st.achvY - st.achvTo) < 0.5) st.achvY = st.achvTo;
    g.save(); g.beginPath(); g.rect(0, TOP - 6, W, BOT - TOP + 6); g.clip();
    g.globalAlpha = ease(t / 0.4);
    let y = TOP + 6 - st.achvY + (1 - ease(t / 0.4)) * 16;
    for (const it of items) {
      const h = hOf(it);
      if (y + h > TOP - 20 && y < BOT + 20) it.head ? achvHead(it.head, it.label, it.n, y) : achvRow(it.d, y);
      y += h;
    }
    g.restore();
    // 右侧滚动条
    if (max > 0) {
      const tx = RX + RW + 26, th = Math.max(40, (view / total) * (BOT - TOP)), ty = TOP + (st.achvY / max) * (BOT - TOP - th);
      g.fillStyle = 'rgba(120,90,60,0.16)'; g.beginPath(); g.roundRect(tx, TOP, 8, BOT - TOP, 4); g.fill();
      g.fillStyle = '#c9a35a'; g.beginPath(); g.roundRect(tx, ty, 8, th, 4); g.fill();
    }
  }

  // ---------- 设置页 ----------
  const SLIDERS = [['musicVol', '背景音乐'], ['voiceVol', '配音朗读'], ['sfxVol', '音效'], ['pageVol', '翻页声']];
  const TOGGLES = [
    ['fx', '背景动效', '飘落的羽毛、花瓣、云雾等'],
    ['autoTurn', '自动翻页', '一页读完后自动翻到下一页'],
    ['fullscreen', '全屏显示', '铺满整个屏幕'],
  ];
  const isFull = () => !!document.fullscreenElement;
  const SX = 520, SEG = 34, STEP = 39;
  function setVol(k) {
    const v = Math.max(0, Math.min(10, Math.floor((Book.input.x - SX) / STEP) + 1));
    if (v === Settings.get(k)) return;
    Settings.set(k, v);
    if (k === 'sfxVol') Sound.sfx.click();
    if (k === 'pageVol') Sound.sfx.page();
  }
  function setToggle(k, v) {
    if (k === 'fullscreen') {
      if (v !== isFull()) (v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {});
    } else Settings.set(k, v);
    Sound.sfx.click();
  }
  function section(label, x, y, w) {
    UI.text(g, label, x, y, 24, { color: UI.RED, align: 'left' });
    B.seed(Math.round(y));
    B.ink(g, [[x + 62, y + 1], [x + w, y + 1]], { width: 1.2, jitter: 0.3, color: '#5a4030', alpha: 0.35 });
  }
  function settings(t) {
    backdrop(0.74, t);
    settingsCard(true);
    backBtn(); soundBtn();
  }
  // 故事 / 小游戏里打开的设置：盖在暂停画面上，不离开当前进度；从右上角齿轮打开的，关掉时顺便继续
  function openSettings() {
    if (st.setOverlay) return;
    if (st.paused) st.setOverlay = 'pause';
    else { Book.togglePause(); if (!st.paused) return; st.setOverlay = 'gear'; }
    Sound.sfx.click();
  }
  function closeSettings() {
    const how = st.setOverlay;
    st.setOverlay = null; st.drag = null;
    if (how === 'gear') Book.togglePause();
  }
  function settingsOverlay() {
    if (!st.setOverlay) return;
    st.btns.length = 0;
    g.fillStyle = 'rgba(35,25,18,0.6)'; g.fillRect(0, 0, W, H);
    settingsCard(false);
    btn(UI.button(g, '返回', 88, 52, 110, 44, { size: 22, color: '#e6dccb' }), closeSettings, true);
    soundBtn();
  }
  // 右上角齿轮（故事页、书名页、结尾页、游戏说明页；暂停卡上也有）
  function gearBtn(x = W - 188, y = 52) {
    btn(UI.roundButton(g, x, y, 28, (sg) => {
      sg.fillStyle = UI.INK;
      sg.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 9 : 13; sg.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      sg.closePath(); sg.fill();
      sg.fillStyle = '#f8f0dc'; sg.beginPath(); sg.arc(0, 0, 4.5, 0, Math.PI * 2); sg.fill();
    }), openSettings);
  }
  // full = 设置页（含存档和制作信息）；否则是游戏中的设置卡，只调声音和画面
  function settingsCard(full) {
    UI.text(g, '设 置', W / 2, 60, 44, { color: full ? UI.INK : '#f8f0dc' });
    UI.seal(g, '设置', W / 2 + 92, 62, 40, { rot: 0.1 });
    const cx = 230, cw = 820, lx = 300;
    UI.drawCard(g, cx, 100, cw, full ? 580 : 476, '#fbf3df');
    section('声音', lx - 30, 140, cw - 110);
    SLIDERS.forEach(([k, label], i) => {
      const y = 184 + i * 46, v = Settings.get(k), box = { x: SX - 24, y: y - 18, w: 10 * STEP + 24, h: 36 };
      if (st.drag === k) setVol(k);
      UI.text(g, label, lx, y, 24, { color: UI.INK, align: 'left' });
      for (let s = 0; s < 10; s++) {
        g.fillStyle = s < v ? (Sound.isMuted() ? '#c9b89a' : '#d9a548') : 'rgba(120,90,60,0.14)';
        g.beginPath(); g.roundRect(SX + s * STEP, y - 11, SEG, 22, 4); g.fill();
        g.strokeStyle = 'rgba(90,64,48,0.35)'; g.lineWidth = 1; g.stroke();
      }
      UI.text(g, v ? String(v) : '静音', SX + 10 * STEP + 14, y + 1, 22, { color: v ? UI.INK : '#9a8974', align: 'left' });
      btn(box, () => { st.drag = k; setVol(k); });
    });
    if (Sound.isMuted()) UI.text(g, '当前已静音，点右上角喇叭恢复声音', SX, 350, 15, { color: '#9a8974', align: 'left' });
    section('画面', lx - 30, 382, cw - 110);
    TOGGLES.forEach(([k, label, hint], i) => {
      const y = 426 + i * 46, on = k === 'fullscreen' ? isFull() : !!Settings.get(k);
      UI.text(g, label, lx, y, 24, { color: UI.INK, align: 'left' });
      [['开', true], ['关', false]].forEach(([txt, val], j) => {
        const sel = on === val, x = SX + j * 84, box = { x, y: y - 20, w: 80, h: 40 };
        UI.drawCard(g, x, y - 20, 80, 40, sel ? '#e8c07a' : '#efe6d2');
        UI.text(g, txt, x + 40, y + 1, 22, { color: sel ? UI.RED : '#9a8974' });
        if (!sel) btn(box, () => setToggle(k, val));
      });
      UI.text(g, hint, SX + 190, y + 1, 17, { color: '#9a8974', align: 'left' });
    });
    if (!full) return;
    section('存档', lx - 30, 562, cw - 110);
    UI.text(g, '游戏进度', lx, 606, 24, { color: UI.INK, align: 'left' });
    btn(UI.button(g, '清除全部进度', SX + 100, 606, 200, 46, { size: 22, color: '#e6dccb', textColor: UI.RED }), () => {
      Sound.sfx.click();
      st.ask = {
        title: '清除全部进度？', sub: '读过的故事、星星、成就都会清空，不能恢复', yesLabel: '确认清除', noLabel: '再想想',
        yes: () => { Book.resetAll(); Achv.reset(); go('home'); },
      };
    });
    UI.text(g, '读过的故事、星星和成就都会清空', SX + 220, 607, 17, { color: '#9a8974', align: 'left' });
    UI.text(g, 'Music: Kevin MacLeod (incompetech.com), CC BY 4.0 · 中国经典故事绘本 v1.0', W / 2, 656, 14, { color: '#a08a70' });
  }

  // 键盘：主页 ↑↓ 换选中项（Enter / 空格由默认按钮处理）；成就页、设置页 Esc 返回
  function key(k) {
    const m = st.mode;
    if (m === 'home' && (k === 'ArrowUp' || k === 'ArrowDown')) {
      st.homeSel = ((st.homeSel || 0) + (k === 'ArrowUp' ? -1 : 1) + ITEMS.length) % ITEMS.length;
      Sound.sfx.turn();
      return true;
    }
    if (st.setOverlay) {
      if (k === 'Escape') closeSettings();
      return k === 'Escape' || k === 'ArrowUp';
    }
    if (m === 'achv') {
      const d = { ArrowUp: -96, ArrowDown: 96, PageUp: -480, PageDown: 480 }[k];
      if (d) { scrollBy(d); return true; }
    }
    if (m === 'achv' || m === 'settings') {
      if (k === 'Escape') { back(); return true; }
      if (k === 'ArrowUp') return true;
    }
    return false;
  }

  return { go, key, panel, home, achv, settings, settingsOverlay, openSettings, gearBtn };
})();
