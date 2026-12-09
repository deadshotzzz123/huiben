// 各场景绘制
const Draw = (() => {
  const { W, H, g, st, NUM, stories, story, curPage, gameIndex, btn } = Book;
  const B = Brush;
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

  function soundBtn() { btn(UI.roundButton(g, W - 56, 52, 28, (sg) => UI.speaker(sg, Sound.isMuted())), () => Sound.toggleMute()); }
  function pauseBtn() {
    if (['menu', 'cover', 'library', 'home', 'achv', 'settings', 'wait'].includes(st.mode)) return;
    // 齿轮只放在故事页这类没有游戏界面的画面上，免得挡住小游戏右上角的信息；游戏里从暂停卡进设置
    if (st.paused || ['title', 'page', 'end', 'gameIntro'].includes(st.mode)) Home.gearBtn();
    btn(UI.roundButton(g, W - 122, 52, 28, (sg) => {
      sg.fillStyle = UI.INK;
      if (st.paused) { sg.beginPath(); sg.moveTo(-5, -12); sg.lineTo(10, 0); sg.lineTo(-5, 12); sg.closePath(); sg.fill(); }
      else { sg.fillRect(-10, -12, 6, 24); sg.fillRect(4, -12, 6, 24); }
    }), () => Book.togglePause());
  }
  // 暂停时底下是定格画面（没有可点的按钮），只有这张卡上的按钮能点
  function pauseOverlay() {
    if (!st.paused) return;
    if (st.vol === 'vol3' && st.mode === 'game') {
      g.fillStyle = 'rgba(35,25,18,0.48)'; g.fillRect(0, 0, W, H);
      UI.drawCard(g, 340, 180, 600, 380, '#fbf3df');
      Home.gearBtn(900, 222);
      if (st.pauseExit) {
        UI.text(g, '结束当前局？', 640, 240, 42, { color: UI.INK });
        UI.text(g, '未完成的本局不会保存，已获成绩保留', 640, 305, 25, { color: UI.INK });
        btn(UI.button(g, '确认结束', 500, 430, 230, 58, { size: 27, color: '#e8c07a' }), () => {
          const action = st.pauseExit; st.pauseExit = null; action();
        });
        btn(UI.button(g, '取消，继续', 780, 430, 230, 58, { size: 27 }), () => {
          st.pauseExit = null; Book.togglePause();
        }, true);
        return;
      }
      UI.text(g, '游戏暂停了', 640, 240, 42, { color: UI.INK });
      btn(UI.button(g, '继续当前局', 500, 350, 230, 58, { size: 27, color: '#e8c07a' }), () => Book.togglePause(), true);
      const gm = Games[st.gid];
      // 多关卡游戏只有挑战模式里有选关；故事里只玩第 1 关，暂停时给“重新挑战”
      if (gm.navigate && !st.game?.story) {
        btn(UI.button(g, gm.stage ? '选阶段' : '选关',
          780, 350, 230, 58, { size: 27 }), () => { Book.togglePause(); gm.navigate(st.game); });
      } else {
        btn(UI.button(g, '重新挑战', 780, 350, 230, 58, { size: 27 }), () => {
          st.pauseExit = () => { Book.togglePause(); Book.startGame(st.challenge); };
        });
      }
      btn(UI.button(g, `返回${Book.retLabel()}`, 500, 450, 230, 58, { size: 27 }), () => {
        st.pauseExit = () => Book.toMenu();
      });
      if (!st.solo && Book.rec[story().id]?.game === 'win') btn(UI.button(g, '看故事', 780, 450, 230, 58, { size: 27 }), () => {
        st.pauseExit = () => Book.continueStory();
      });
      return;
    }
    g.fillStyle = 'rgba(35,25,18,0.48)'; g.fillRect(0, 0, W, H);
    UI.drawCard(g, W / 2 - 300, H / 2 - 115, 600, 230, '#fbf3df');
    UI.text(g, st.mode.startsWith('game') ? '游戏暂停了' : '故事暂停了', W / 2, H / 2 - 45, 42, { color: UI.INK });
    btn(UI.button(g, `返回${Book.retLabel()}`, W / 2 - 185, H / 2 + 55, 170, 54, { size: 24, color: '#e6dccb' }), () => Book.toMenu());
    btn(UI.button(g, '设置', W / 2, H / 2 + 55, 150, 54, { size: 26, color: '#e6dccb' }), () => Home.openSettings());
    btn(UI.button(g, '继续', W / 2 + 185, H / 2 + 55, 170, 54, { size: 28, color: '#e8c07a' }), () => Book.togglePause(), true);
    pauseBtn(); soundBtn();
  }
  function menuBtn() { const l = Book.retLabel(); btn(UI.button(g, l, 92 + (l.length - 2) * 11, 52, 96 + (l.length - 2) * 22, 44, { size: 22 }), () => Book.toMenu()); }
  function homeBtn() { btn(UI.button(g, '主页', 88, 52, 110, 44, { size: 22, color: '#e6dccb' }), () => Home.go('home')); }
  function volumesBtn() { btn(UI.button(g, '绘本总览', 108, 52, 150, 44, { size: 22, color: '#e6dccb' }), () => Book.toVolumes()); }
  function overlay(a) { g.fillStyle = `rgba(248,240,220,${a})`; g.fillRect(0, 0, W, H); }
  function finish() {
    g.globalCompositeOperation = 'multiply'; g.drawImage(Book.paper, 0, 0); g.globalCompositeOperation = 'source-over';
    g.drawImage(Book.frame, 0, 0);
  }
  // 插画：毛边纸 + 水彩晕开 + 缓慢推镜
  // 插画直接画到底色上，再盖“晕开范围以外”和“毛边以外”两层底色，效果等同于用遮罩裁切
  function illustration(src, t) {
    const im = Assets.get(src);
    if (im) {
      const z = 1.02 + 0.05 * ease(t / 14), dir = st.page % 2 ? 1 : -1;
      const w = W * z, h = H * z;
      g.drawImage(im, (W - w) / 2 + dir * 18 * ease(t / 14), (H - h) / 2, w, h);
    }
    if (st.bloomT < 2) {
      const hg = Book.hg;
      hg.globalCompositeOperation = 'source-over';
      hg.fillStyle = Book.BG; hg.fillRect(0, 0, W / 2, H / 2);
      hg.globalCompositeOperation = 'destination-out';
      hg.save(); hg.scale(0.5, 0.5); B.drawBloom(hg, st.bloom, st.bloomT, 1.1); hg.restore();
      hg.globalCompositeOperation = 'source-over';
      g.drawImage(Book.half, 0, 0, W, H);
    }
    g.drawImage(Book.edge, 0, 0);
  }

  // ---------- 绘本总览（唯一入口页） ----------
  function volumes(t) {
    const bg = Assets.get(HOME_COVER);
    if (bg) g.drawImage(bg, 0, 0, W, H);
    overlay(0.68); FX.draw(g, 1 / 60, t, 0.5); finish();
    // 左边四辑卡片，右边一栏放成就和两个库的入口
    const cw = 410, ch = 220, gapX = 28, gapY = 24, ox = 56, oy = 150;
    UI.text(g, '中国经典故事绘本', ox + cw + gapX / 2, 72, 48, { color: UI.INK });
    homeBtn();
    VOLUMES.forEach((v, i) => {
      const x = ox + (i % 2) * (cw + gapX), y0 = oy + Math.floor(i / 2) * (ch + gapY);
      const box = { x, y: y0, w: cw, h: ch }, open = !!v.dir;
      const y = y0 - (open && UI.hit(box, Book.input.x, Book.input.y) ? 4 : 0);
      UI.drawCard(g, x, y, cw, ch, open ? '#f1d79a' : '#e6dccb');
      // 已做好的辑：封面铺满整张卡，文字放在中间一块半透明纸片上；没做的先用印章占位
      let tx = x + cw / 2;
      const cover = open && Assets.get(v.cover);
      if (cover) {
        const s = Math.max((cw - 20) / cover.naturalWidth, (ch - 20) / cover.naturalHeight);
        const iw = cover.naturalWidth * s, ih = cover.naturalHeight * s;
        g.save(); g.beginPath(); g.rect(x + 10, y + 10, cw - 20, ch - 20); g.clip();
        g.drawImage(cover, x + (cw - iw) / 2, y + (ch - ih) / 2, iw, ih);
        g.restore();
        g.fillStyle = 'rgba(251,243,223,0.82)';
        g.beginPath(); g.roundRect(tx - 135, y + 22, 270, 130, 10); g.fill();
      } else if (!open) {
        UI.seal(g, v.title.slice(1), x + 80, y + ch / 2, 66, { color: '#9a8974' });
        tx = x + 255;
      }
      UI.text(g, v.title, tx, y + 52, 34, { color: open ? UI.RED : '#6d6257' });
      UI.text(g, v.sub, tx, y + 94, 22, { color: UI.INK });
      UI.text(g, v.names, tx, y + 128, 20, { color: '#8a6a4a' });
      if (open) UI.button(g, '点击进入', tx, y + 180, 150, 40, { size: 22, color: '#e8c07a', textColor: UI.RED });
      else UI.text(g, '敬请期待', tx, y + 180, 22, { color: '#9a8974' });
      if (open) btn(box, () => { Sound.sfx.pop(); Book.enterVolume(v.dir); }, true);
    });
    const rx = ox + 2 * cw + gapX + 30, rw = W - 52 - rx, bottom = oy + 2 * ch + gapY;
    Home.panel(rx, oy, rw, bottom - oy - 74, t);
    libEntry('stories', '故', '故事库', rx + rw / 4 - 2, bottom - 25, (rw - 16) / 2);
    libEntry('games', '游', '游戏库', rx + rw * 3 / 4 + 2, bottom - 25, (rw - 16) / 2);
    soundBtn();
  }
  // 总览页上去两个库的入口：一张小纸卡，左边一枚朱印，右边写字
  function libEntry(kind, ch, label, cx, cy, w = 132) {
    const h = 50, box = { x: cx - w / 2, y: cy - h / 2, w, h }, up = UI.hit(box, Book.input.x, Book.input.y) ? -3 : 0;
    UI.drawCard(g, box.x, box.y + up, w, h, '#f1d79a');
    UI.seal(g, ch, box.x + 28, cy + up, 30, { rot: -0.08 });
    UI.text(g, label, box.x + 86, cy + up + 1, 24, { color: UI.RED });
    btn(box, () => { Sound.sfx.pop(); Book.openLibrary(kind, 0); });
  }

  // ---------- 故事库 / 游戏库 ----------
  const libKey = (ref) => ref.replace('/', '_');
  const gidOf = (s) => s.pages.find((p) => p.game).game;
  const collected = (s) => Book.rec[s.id]?.game === 'win';
  // 图片居中裁切铺满一个框，外面描一圈墨线
  // 缩略图第一次画时裁切缩小（灰的顺便去色）存成小画布，之后每帧直接贴，库里十几张卡片不再每帧缩放大图、跑滤镜
  const thumbCache = new Map();
  function thumbOf(im, w, h, grey) {
    const sm = Assets.small(im), key = `${im.src}|${w}|${h}|${grey ? 1 : 0}|${sm === im ? 0 : 1}`;
    if (!thumbCache.has(key)) {
      const c = B.canvas(w, h), cg = c.getContext('2d'), iw = sm.width, ih = sm.height;
      const k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k;
      if (grey) cg.filter = 'grayscale(1)';
      cg.drawImage(sm, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w, h);
      thumbCache.set(key, c);
    }
    return thumbCache.get(key);
  }
  function thumb(im, x, y, w, h, o = {}) {
    if (im) {
      g.save(); if (o.grey) g.globalAlpha *= 0.45;
      g.drawImage(thumbOf(im, w, h, o.grey), x, y);
      g.restore();
    } else { g.fillStyle = 'rgba(200,180,150,0.35)'; g.fillRect(x, y, w, h); }
    B.seed(w * 7 + h);   // 墨框的抖动固定下来，不然每帧都在微微颤
    B.ink(g, B.rect(x, y, w, h, 60), { closed: true, width: 1.2, jitter: 0.25, color: '#5a4030', alpha: 0.6 });
  }
  // 完美通关：故事关三星，挑战也拿满——多关卡的每关三星；单局挑战三星；
  // 无限模式没有星，成绩超过故事关的目标（challenge.goal，比如龙身 10 节、守住 5 波）就算满；没有挑战的游戏故事关三星即完美
  function perfect(s) {
    const G = Games[gidOf(s)], C = G && G.challenge, r = Book.rec[s.id] || {};
    if (r.game !== 'win') return false;
    if (G && G.levels) return G.levels.every((_, i) => ((r.lv || [])[i] || 0) >= 3);
    if ((r.stars || 0) < 3) return false;
    if (!C) return true;
    if (C.endless) return (r.chBest || 0) > (C.goal || 0);
    return (r.chStars || 0) >= 3;
  }
  // “完美”小红签：金边红底、一颗星 + 两个字，(x, y) 是签的右上角
  function perfectTag(x, y, s = 1) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = 'rgba(60,20,10,0.28)'; g.beginPath(); g.roundRect(-82, 3, 80, 32, 6); g.fill();
    const gr = g.createLinearGradient(0, 0, 0, 32);
    gr.addColorStop(0, '#d24a34'); gr.addColorStop(1, '#a3301e');
    g.fillStyle = gr; g.beginPath(); g.roundRect(-84, 0, 80, 32, 6); g.fill();
    g.strokeStyle = 'rgba(241,215,154,0.9)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(-81, 3, 74, 26, 4); g.stroke();
    UI.icon(g, 'star', -64, 16, 0.42);
    UI.text(g, '完美', -32, 17, 20, { color: '#fff3d6' });
    g.restore();
  }
  function starRow(n, cx, y, s = 0.48, gap = 27) { for (let i = 0; i < 3; i++) UI.icon(g, i < n ? 'star' : 'starE', cx + (i - 1) * gap, y, s); }
  // 挑战成绩一句话：无限模式写纪录，其它写最好星数
  function chText(s) {
    const G = Games[gidOf(s)], C = G?.challenge, r = Book.rec[s.id] || {};
    if (!C) return null;
    // 多关卡游戏的挑战成绩记在每关的 lv 里（第 1 关就是故事关）
    if (G.levels) {
      const lv = r.lv || [], n = G.levels.filter((_, i) => lv[i] > 0).length, sum = G.levels.reduce((a, _, i) => a + (lv[i] || 0), 0);
      return n > 1 ? `挑战：已通 ${n} / ${G.levels.length} 关 · ${sum} / ${G.levels.length * 3} 星` : '挑战模式：还没挑战过';
    }
    if (C.endless) return r.chBest ? `挑战纪录：${C.fmt(r.chBest)}` : '挑战模式：还没挑战过';
    return r.chStars ? `挑战最好：${r.chStars} 星${C.time && r.chTime ? ` · 最快 ${C.clock(r.chTime)}` : ''}` : '挑战模式：还没挑战过';
  }
  function library(t) {
    const L = st.lib, games = L.kind === 'games', V = VOLUMES[L.vi], modal = L.sel >= 0 && stories[L.sel];
    const bg = Assets.get(HOME_COVER);
    if (bg) g.drawImage(bg, 0, 0, W, H);
    overlay(0.74); FX.draw(g, 1 / 60, t, 0.5); finish();
    UI.text(g, games ? '游 戏 库' : '故 事 库', W / 2, 60, 44, { color: UI.INK });
    UI.seal(g, games ? '游戏' : '故事', W / 2 + 120, 62, 40, { rot: 0.1 });
    // 从绘本页进来的回绘本页，从主页进来的回主页
    if (st.libFrom === 'cover') btn(UI.button(g, '返回', 88, 52, 110, 44, { size: 22, color: '#e6dccb' }), () => Home.go('cover'));
    else homeBtn();
    btn(UI.button(g, games ? '去故事库' : '去游戏库', W - 200, 52, 130, 44, { size: 22, color: '#e6dccb' }), () => Book.openLibrary(games ? 'stories' : 'games', L.vi));
    // 四辑分页签：每个签上写这一辑读了 / 收了几个（直接看存档，不用先打开那一辑）
    const tw = 262, tgap = 12, tx0 = (W - 4 * tw - 3 * tgap) / 2;
    VOLUMES.forEach((v, i) => {
      const on = i === L.vi, x = tx0 + i * (tw + tgap), box = { x, y: 98, w: tw, h: 52 }, up = !on && UI.hit(box, Book.input.x, Book.input.y) ? -3 : 0;
      const n = v.stories.filter((ref) => { const r = Book.rec[libKey(ref)] || {}; return games ? r.game === 'win' : r.read; }).length;
      UI.drawCard(g, x, 98 + up + (on ? 0 : 4), tw, on ? 56 : 48, on ? '#e8c07a' : '#efe6d2');
      UI.text(g, `${v.title} · ${v.short}`, x + tw / 2 - 26, 122 + up + (on ? 0 : 2), 22, { color: on ? UI.RED : '#6d5a48' });
      UI.text(g, `${n}/${v.stories.length}`, x + tw - 34, 123 + up + (on ? 0 : 2), 17, { color: on ? '#7a3a20' : '#9a8974' });
      if (!on && !modal) btn(box, () => { Sound.sfx.page(); Book.openLibrary(L.kind, i); });
    });
    // 卡片：一排六个、两排，十二个以内一页放下
    const COLS = 6, cw = 182, ch = 228, gx = 18, gy = 18, ox = (W - COLS * cw - (COLS - 1) * gx) / 2, oy = 172;
    let have = 0, nPerfect = 0;
    stories.forEach((s, i) => {
      const x = ox + (i % COLS) * (cw + gx), y0 = oy + Math.floor(i / COLS) * (ch + gy), box = { x, y: y0, w: cw, h: ch };
      const hov = !modal && UI.hit(box, Book.input.x, Book.input.y), k = ease((t - i * 0.04) / 0.45);
      const y = y0 + (1 - k) * 24 - (hov ? 4 : 0), r = Book.rec[s.id] || {};
      g.globalAlpha = k;
      if (games) {
        const gid = gidOf(s), got = collected(s), gm = SCRIPT.games[gid], best = got && perfect(s);
        if (got) have++;
        if (best) nPerfect++;
        UI.drawCard(g, x, y, cw, ch, best ? '#f6e1a8' : got ? '#fbf3df' : '#eee5d3');
        thumb(Assets.get(Assets.gameBg(gid)), x + 10, y + 10, cw - 20, 112, { grey: !got });
        if (!got) UI.lock(g, x + cw / 2, y + 66, 1);
        if (best) perfectTag(x + cw - 6, y + 14);
        else if (got && Games[gid]?.challenge) UI.seal(g, '挑战', x + cw - 32, y + 30, 34, { rot: -0.15, alpha: r.chStars || r.chBest || (r.lv || [])[1] ? 0.92 : 0.5 });
        UI.text(g, gm.title, x + cw / 2, y + 148, UI.fit(g, gm.title, 24, cw - 24), { color: got ? UI.INK : '#9a8974' });
        UI.text(g, `《${s.title}》`, x + cw / 2, y + 178, [...s.title].length > 5 ? 15 : 17, { color: got ? '#8a6a4a' : '#a89a88' });
        if (got) starRow(r.stars || 0, x + cw / 2, y + 206);
      } else {
        // 读完的彩色盖章；没读完的和游戏库一样灰着、挂一把锁，点开看详情
        if (r.read) have++;
        UI.drawCard(g, x, y, cw, ch, r.read ? '#fbf3df' : '#eee5d3');
        thumb(Assets.get(s.cover), x + 10, y + 10, cw - 20, 122, { grey: !r.read });
        if (r.read) UI.seal(g, '读完', x + cw - 30, y + 32, 38, { rot: -0.2 });
        else UI.lock(g, x + cw / 2, y + 71, 1);
        UI.text(g, Book.num(i), x + cw / 2, y + 160, 17, { color: r.read ? '#9a7a5a' : '#a89a88' });
        UI.text(g, s.title, x + cw / 2, y + 192, UI.fit(g, s.title, 27, cw - 24), { color: r.read ? UI.INK : '#9a8974' });
      }
      g.globalAlpha = 1;
      if (!modal) btn(box, () => { Sound.sfx.pop(); L.sel = i; L.mt = t; });
    });
    UI.text(g, st.busy ? '翻书中……' : games ? `${V.title}已收录 ${have} / ${stories.length} 个小游戏${nPerfect ? ` · 完美通关 ${nPerfect} 个` : ''} · 点卡片看成绩、玩挑战` : `${V.title}已读 ${have} / ${stories.length} 个故事 · 读过的可以选带不带互动小游戏`,
      W / 2, 676, 20, { color: '#8a6a4a' });
    soundBtn();
    if (modal) (games ? gameModal : storyModal)(t, modal, L.sel);
  }
  // 详情卡：盖在库上面，点卡外面或右上角 × 关掉
  function modalFrame(t) {
    const L = st.lib, k = ease((t - (L.mt ?? -1)) / 0.25);
    g.fillStyle = `rgba(35,25,18,${0.5 * k})`; g.fillRect(0, 0, W, H);
    btn({ x: 0, y: 0, w: W, h: H }, () => { L.sel = -1; });
    g.globalAlpha = k;
    const x = 290, y = 150 + (1 - k) * 16, w = 700, h = 420;
    UI.drawCard(g, x, y, w, h, '#fbf3df');
    btn({ x, y, w, h }, () => {});
    btn(UI.roundButton(g, x + w - 18, y + 18, 22, (sg) => {
      sg.strokeStyle = UI.INK; sg.lineWidth = 4; sg.lineCap = 'round';
      sg.beginPath(); sg.moveTo(-7, -7); sg.lineTo(7, 7); sg.moveTo(7, -7); sg.lineTo(-7, 7); sg.stroke();
    }), () => { L.sel = -1; });
    return { x, y, w, h };
  }
  function gameModal(t, s, i) {
    const { x, y } = modalFrame(t), gid = gidOf(s), gm = SCRIPT.games[gid], got = collected(s), r = Book.rec[s.id] || {}, V = VOLUMES[st.lib.vi];
    thumb(Assets.get(Assets.gameBg(gid)), x + 36, y + 56, 320, 180, { grey: !got });
    if (!got) UI.lock(g, x + 196, y + 146, 1.4);
    else if (perfect(s)) perfectTag(x + 352, y + 66, 1.15);
    const cx = x + 528;
    UI.text(g, gm.title, cx, y + 80, UI.fit(g, gm.title, 40, 300, 28), { color: got ? UI.RED : '#8a7a68' });
    UI.text(g, `出自《${s.title}》 · ${V.title}`, cx, y + 128, 20, { color: '#8a6a4a' });
    if (got) {
      UI.text(g, '故事关', cx - 70, y + 178, 22, { color: UI.INK });
      starRow(r.stars || 0, cx + 40, y + 178, 0.62, 34);
      const c = chText(s);
      UI.text(g, c || '这个小游戏没有挑战模式', cx, y + 226, 22, { color: c ? UI.INK : '#9a8974' });
      g.globalAlpha = 1;
      if (Games[gid]?.challenge) {
        btn(UI.button(g, '重玩故事关', x + 230, y + 340, 220, 58, { size: 26, color: '#e6dccb' }), () => Book.playSolo(i, false));
        btn(UI.button(g, '挑战模式', x + 470, y + 340, 220, 58, { size: 28, color: '#e8c07a', textColor: UI.RED }), () => Book.playSolo(i, true), true);
      } else btn(UI.button(g, '再玩一次', x + 350, y + 340, 240, 58, { size: 28, color: '#e8c07a' }), () => Book.playSolo(i, false), true);
    } else {
      UI.wrap(g, r.game === 'skip' ? '上次在故事里跳过了这个小游戏。回到故事里通关，就能收进游戏库，还能玩挑战模式。' : '在故事里通关这个小游戏，就能收进游戏库，还能玩挑战模式。', 22, 300)
        .forEach((row, k) => UI.text(g, row, cx, y + 182 + k * 34, 22, { color: UI.INK }));
      g.globalAlpha = 1;
      btn(UI.button(g, `去看《${s.title}》`, x + 350, y + 340, 300, 58, { size: 26, color: '#e8c07a', textColor: UI.RED }),
        () => Book.turnPage(() => Book.openStory(i, { ret: 'games' })), true);
    }
    g.globalAlpha = 1;
  }
  function storyModal(t, s, i) {
    const { x, y } = modalFrame(t), r = Book.rec[s.id] || {}, V = VOLUMES[st.lib.vi];
    thumb(Assets.get(s.cover), x + 36, y + 56, 320, 180, { grey: !r.read });
    if (r.read) UI.seal(g, '读完', x + 326, y + 82, 44, { rot: -0.2 });
    else UI.lock(g, x + 196, y + 146, 1.4);
    const cx = x + 528;
    UI.text(g, s.title, cx, y + 80, UI.fit(g, s.title, 42, 300, 30), { color: r.read ? UI.RED : '#8a7a68' });
    UI.text(g, `${V.title} · ${V.short} · ${Book.num(i)}`, cx, y + 128, 20, { color: '#8a6a4a' });
    if (!r.read) {
      UI.wrap(g, '还没读过这个故事。读完之后，就能在这里选择带不带互动小游戏再看一遍。', 22, 300)
        .forEach((row, k) => UI.text(g, row, cx, y + 182 + k * 34, 22, { color: UI.INK }));
      g.globalAlpha = 1;
      btn(UI.button(g, '开始阅读', x + 350, y + 340, 260, 58, { size: 28, color: '#e8c07a', textColor: UI.RED }),
        () => Book.turnPage(() => Book.openStory(i, { ret: 'stories' })), true);
      return;
    }
    UI.wrap(g, s.moral, 21, 300).slice(0, 3).forEach((row, k) => UI.text(g, row, cx, y + 178 + k * 32, 21, { color: UI.INK }));
    UI.text(g, '这一次怎么看？', x + 350, y + 280, 20, { color: '#8a6a4a' });
    g.globalAlpha = 1;
    const go = (noGame) => Book.turnPage(() => Book.openStory(i, { ret: 'stories', noGame }));
    btn(UI.button(g, '带互动小游戏', x + 230, y + 340, 220, 58, { size: 26, color: '#e8c07a', textColor: UI.RED }), () => go(false), true);
    btn(UI.button(g, '只看故事', x + 470, y + 340, 220, 58, { size: 26, color: '#e6dccb' }), () => go(true));
  }
  // 通用确认卡（比如故事里点“挑战模式”书签）：盖住一切，只有这两个按钮能点
  function askOverlay() {
    const a = st.ask;
    if (!a) return;
    st.btns.length = 0;
    g.fillStyle = 'rgba(35,25,18,0.5)'; g.fillRect(0, 0, W, H);
    UI.drawCard(g, 340, 200, 600, 300, '#fbf3df');
    UI.text(g, a.title, 640, 272, 32, { color: UI.INK });
    UI.text(g, a.sub, 640, 330, 22, { color: '#8a6a4a' });
    btn(UI.button(g, a.yesLabel || '确认跳转', 500, 420, 220, 58, { size: 27, color: '#e8c07a' }), () => { st.ask = null; a.yes(); });
    btn(UI.button(g, a.noLabel || '留在故事里', 780, 420, 220, 58, { size: 27 }), () => { st.ask = null; }, true);
  }

  // ---------- 目录 ----------
  function menu(t) {
    const im = Assets.get(SCRIPT.cover);
    if (im) g.drawImage(im, 0, 0, W, H);
    overlay(0.72);
    FX.draw(g, 1 / 60, t, 0.6);
    finish();
    UI.text(g, '目  录', W / 2, 62, 44, { color: UI.INK });
    UI.seal(g, SCRIPT.volume.slice(1), W / 2 + 92, 64, 40, { rot: 0.1 });
    volumesBtn();
    // 一页两排、每排六个；超过十二个故事时分页，左右箭头翻
    const PER = Book.PER, COLS = PER / 2, cw = 182, ch = 252, gx = 18, gy = 26, ox = (W - COLS * cw - (COLS - 1) * gx) / 2, oy = 112;
    const pages = Math.ceil(stories.length / PER), mp = Math.min(st.menuPage || 0, pages - 1);
    stories.forEach((s, i) => {
      if (Math.floor(i / PER) !== mp) return;
      const k = i % PER;
      const x = ox + (k % COLS) * (cw + gx), y0 = oy + Math.floor(k / COLS) * (ch + gy);
      const box = { x, y: y0, w: cw, h: ch }, hov = UI.hit(box, Book.input.x, Book.input.y);
      const y = y0 + (1 - ease((t - k * 0.06) / 0.5)) * 30 - (hov ? 4 : 0);
      g.globalAlpha = ease((t - k * 0.06) / 0.5);
      UI.drawCard(g, x, y, cw, ch, '#fbf3df');
      thumb(Assets.get(s.cover), x + 10, y + 10, cw - 20, 150);
      UI.text(g, Book.num(i), x + cw / 2, y + 186, 20, { color: '#9a7a5a' });
      UI.text(g, s.title, x + cw / 2, y + 220, s.title.length > 5 ? 25 : s.title.length > 4 ? 28 : 30, { color: UI.INK });
      const r = Book.rec[s.id] || {};
      if (r.read) UI.seal(g, '读完', x + cw - 30, y + 34, 40, { rot: -0.2 });
      const stars = r.game === 'win' ? Math.max(0, Math.min(3, r.stars || 0)) : 0;
      for (let si = 0; si < 3; si++) UI.icon(g, si < stars ? 'star' : 'starE', x + 30 + si * 27, y + 32, 0.48);
      g.globalAlpha = 1;
      btn(box, () => { Sound.sfx.pop(); Book.turnPage(() => Book.openStory(i)); });
    });
    if (pages > 1) {
      const flip = (d) => { st.menuPage = (mp + d + pages) % pages; st.t = 0; Sound.sfx.page(); };
      btn(UI.roundButton(g, 34, H / 2 + 40, 26, (sg) => UI.arrow(sg, -1)), () => flip(-1));
      btn(UI.roundButton(g, W - 34, H / 2 + 40, 26, (sg) => UI.arrow(sg, 1)), () => flip(1));
      UI.text(g, `${mp + 1} / ${pages}`, W / 2, H - 30, 20, { color: '#8a6a4a' });
    }
    soundBtn();
  }

  // ---------- 加载 ----------
  const TIPS = [
    '读过的故事，在故事库里可以选「只看故事」，跳过互动小游戏',
    '在故事里通关的小游戏会收进游戏库，还能玩更难的挑战模式',
    '读完一整辑的故事，就能解锁一个成就',
    '设置里可以分别调背景音乐、配音、音效和翻页声的大小',
    '看故事时按键盘 ← → 也能翻页',
  ];
  // 加载动画：一笔墨圈绕着朱印转，下面是进度条和小贴士
  function loader(t, p, msg, title) {
    const cx = W / 2, cy = title ? H / 2 + 10 : H / 2 - 20;
    if (title) UI.text(g, title, cx, cy - 130, 52, { color: UI.INK });
    const a0 = t * 2.4, len = Math.PI * (1.1 + 0.55 * Math.sin(t * 1.7));
    g.save(); g.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const k = i / 24, a = a0 + len * k;
      g.strokeStyle = `rgba(59,42,31,${0.12 + 0.7 * k})`; g.lineWidth = 2 + 6 * Math.sin(Math.PI * k);
      g.beginPath(); g.arc(cx, cy, 54, a, a + len / 24 + 0.03); g.stroke();
    }
    g.restore();
    UI.seal(g, '绘', cx, cy, 44, { rot: -0.06 });
    UI.text(g, msg + '……', cx, cy + 96, 24, { color: '#7a5a3a' });
    const bw = 280, bx = cx - bw / 2, by = cy + 128;
    g.fillStyle = 'rgba(120,90,60,0.16)'; g.beginPath(); g.roundRect(bx, by, bw, 8, 4); g.fill();
    g.fillStyle = '#d9a548'; g.beginPath(); g.roundRect(bx, by, Math.max(8, bw * Math.min(1, p || 0)), 8, 4); g.fill();
    UI.text(g, '小贴士：' + TIPS[((st.tip || 0) + Math.floor(t / 4)) % TIPS.length], cx, H - 68, 18, { color: '#9a8974' });
  }
  // 切辑、进库、开小游戏时还没下好资源就停在这一页
  function wait(t) {
    const bg = Assets.get(HOME_COVER);
    if (bg) g.drawImage(bg, 0, 0, W, H);
    overlay(0.84); FX.draw(g, 1 / 60, t, 0.4); finish();
    loader(t, st.loadP, st.waitMsg || '正在翻书');
  }
  function prep(t) {
    finish();
    loader(t, st.load, '正在铺开画纸', story().title);
    if (st.load >= 1 && t > 0.6) Book.enterTitle();
  }

  // ---------- 书名页 ----------
  function title(t) {
    illustration(story().cover, t);
    FX.draw(g, 1 / 60, t, 0.5);
    finish();
    const s = story(), n = [...s.title].length, h = n * 66 + 60;
    g.globalAlpha = ease((t - 0.5) / 0.6);
    UI.drawCard(g, W - 190, 90, 110, h, '#fbf3df');
    UI.vtext(g, s.title, W - 135, 140, 58, { color: UI.INK, lead: 1.12 });
    UI.seal(g, Book.num(st.s).slice(-2), W - 135, 90 + h + 46, 52, { rot: 0.08 });
    g.globalAlpha = 1;
    menuBtn(); pauseBtn(); soundBtn();
    btn(UI.roundButton(g, W - 56, H - 60, 30, (sg) => UI.arrow(sg, 1)), () => Book.nextPage(), true);
  }

  // ---------- 故事页 ----------
  function dots() {
    const ps = story().pages, gi = gameIndex(), x0 = W / 2 - (ps.length - 1) * 15;
    ps.forEach((p, i) => {
      const x = x0 + i * 30, y = 46;
      if (Book.locked(i)) { UI.lock(g, x, y, 0.7); return; }
      if (st.noGame && p.game) return;
      g.fillStyle = i === st.page ? UI.RED : i === gi ? '#c9a35a' : 'rgba(90,64,48,0.35)';
      g.beginPath(); g.arc(x, y, i === st.page ? 7 : 5, 0, Math.PI * 2); g.fill();
    });
  }
  function page(t) {
    const p = curPage();
    illustration(p.img, t);
    FX.draw(g, 1 / 60, t, 0.7);
    finish();
    if (p.lines && st.line >= 0) {
      const line = p.lines[st.line];
      const prog = st.lineDone ? Infinity : Sound.progress() * [...line.text].length * 1.15 + 1;
      const rows = UI.wrap(g, line.text, 30, 900), lh = 44, bh = rows.length * lh + 34;
      const y = H - 28 - bh;
      UI.drawCard(g, W / 2 - 490, y, 980, bh, '#fbf3df');
      if (line.who !== '旁白') {
        UI.drawCard(g, W / 2 - 470, y - 34, 30 + line.who.length * 28, 42, '#e8c07a');
        UI.text(g, line.who, W / 2 - 455 + line.who.length * 14, y - 13, 24, { color: UI.RED });
      }
      let used = 0;
      rows.forEach((r, i) => { UI.text(g, r, W / 2, y + 17 + lh / 2 + i * lh, 30, { color: UI.INK, reveal: prog - used }); used += [...r].length; });
    }
    dots(); menuBtn(); pauseBtn(); soundBtn();
    btn(UI.roundButton(g, 56, H / 2, 30, (sg) => UI.arrow(sg, -1)), () => Book.prevPage());
    g.globalAlpha = st.lineDone ? 0.7 + 0.3 * Math.sin(t * 5) : 1;
    btn(UI.roundButton(g, W - 56, H / 2, 30, (sg) => UI.arrow(sg, 1)), () => Book.nextPage(), true);
    g.globalAlpha = 1;
  }

  // ---------- 游戏入口 ----------
  function gameBg() {
    const im = Assets.get(Assets.gameBg(st.gid));
    if (im) g.drawImage(im, 0, 0, W, H);
  }
  function gameIntro(t) {
    gameBg(); overlay(0.35); finish();
    const gm = SCRIPT.games[st.gid];
    if (st.challenge) { challengeIntro(t, gm); return; }
    const { top, ch } = ruleCard(t, gm.title, gm.tipLine, st.solo ? '游 戏 库' : '小 游 戏', '#8a6a4a');
    const by = top + ch - 66;
    if (!st.solo) {
      UI.lock(g, W / 2 - 132, by - 76, 0.8);
      UI.text(g, '通关就能解锁后面的故事', W / 2 + 14, by - 76, 22, { color: '#8a6a4a' });
    }
    g.globalAlpha = 1;
    btn(UI.button(g, '开始游戏', W / 2 - 110, by, 180, 56, { size: 28, color: '#e8c07a' }), () => { Sound.sfx.pop(); Book.startGame(); }, true);
    if (st.solo) btn(UI.button(g, '返回游戏库', W / 2 + 110, by, 180, 56, { size: 26, color: '#e6dccb' }), () => Book.toLibrary());
    else btn(UI.button(g, '跳过游戏', W / 2 + 110, by, 180, 56, { size: 26, color: '#e6dccb' }), () => Book.skipGame());
    menuBtn(); pauseBtn(); soundBtn();
  }

  // 规则卡：小标题 + 游戏名 + “读规则”按钮 + 规则正文。规则长短不一：字号从 26 往下缩，卡片跟着字的行数长高
  function ruleCard(t, title, line, label, labelColor) {
    const tip = line.text;
    let fs = 26, rows = UI.wrap(g, tip, fs, 540);
    while (rows.length > 6 && fs > 19) { fs -= 1; rows = UI.wrap(g, tip, fs, rows.length > 8 ? 680 : 600); }
    const tw = rows.length > 6 ? 700 : 640, lh = fs * 1.45, ch = Math.max(450, 175 + rows.length * lh + 170), top = Math.max(70, (H - ch) / 2 + 10);
    g.globalAlpha = ease(t / 0.5);
    UI.drawCard(g, W / 2 - tw / 2, top, tw, ch, '#fbf3df');
    UI.text(g, label, W / 2, top + 48, 24, { color: labelColor });
    // 游戏名居中，“读规则”紧跟在右边；名字长了先缩字号，保证两样都留在卡片里
    const ts = UI.fit(g, title, 56, tw - 2 * (132 + 40), 34);
    g.save(); g.font = `${ts}px ${UI.FONT}`; const titleW = g.measureText(title).width; g.restore();
    UI.text(g, title, W / 2, top + 108, ts, { color: UI.RED });
    // 读规则：点了才读，读的时候再点一下停
    const rx = Math.min(W / 2 + titleW / 2 + 24 + 66, W / 2 + tw / 2 - 30 - 66), ry = top + 108;
    const rb = { x: rx - 66, y: ry - 25, w: 132, h: 50 }, up = UI.hit(rb, Book.input.x, Book.input.y) ? -3 : 0;
    UI.drawCard(g, rb.x, rb.y + up, rb.w, rb.h, st.reading ? '#e8c07a' : '#f1d79a');
    g.save(); g.translate(rx - 42, ry + up); g.scale(0.7, 0.7);
    if (st.reading) g.globalAlpha *= 0.6 + 0.4 * Math.sin(t * 8);
    UI.speaker(g, false); g.restore();
    UI.text(g, st.reading ? '停一停' : '读规则', rx + 20, ry + up + 1, 24, { color: UI.INK });
    btn(rb, () => readRules(line));
    rows.forEach((r, i) => UI.text(g, r, W / 2, top + 175 + i * lh, fs, { color: UI.INK }));
    return { top, ch, tw };
  }

  // 挑战说明页：和普通规则卡同一个样子，规则换成挑战的（script.json 的 chTip，带配音），左上角盖一枚“挑战”印
  function challengeIntro(t, gm) {
    const C = Games[st.gid].challenge, best = Book.rec[story().id]?.chStars || 0, rec = Book.rec[story().id]?.chBest || 0;
    const { top, ch, tw } = ruleCard(t, gm.title, gm.chTipLine, '挑 战 模 式', UI.RED);
    UI.seal(g, '挑战', W / 2 - tw / 2 + 70, top + 60, 56, { rot: -0.18, alpha: 0.9 * g.globalAlpha });
    const by = top + ch - 66;
    if (C.endless) { if (rec) UI.text(g, `最好纪录：${C.fmt(rec)}`, W / 2, by - 70, 22, { color: '#8a6a4a' }); }
    else if (best) {
      // 记用时的挑战：星星右边再写最快用时
      const fast = C.time && Book.rec[story().id]?.chTime, ox = fast ? -80 : 0;
      UI.text(g, '最好成绩', W / 2 - 70 + ox, by - 70, 22, { color: '#8a6a4a' });
      for (let i = 0; i < 3; i++) UI.icon(g, i < best ? 'star' : 'starE', W / 2 + 20 + ox + i * 34, by - 70, 0.6);
      if (fast) UI.text(g, `最快 ${C.clock(fast)}`, W / 2 + 60, by - 70, 22, { color: '#8a6a4a', align: 'left' });
    }
    g.globalAlpha = 1;
    btn(UI.button(g, '开始挑战', W / 2 - 120, by, 190, 56, { size: 28, color: '#e8c07a' }), () => { Sound.sfx.pop(); Book.startGame(true); }, true);
    btn(UI.button(g, Book.onwardLabel(), W / 2 + 115, by, 210, 56, { size: 26, color: '#e6dccb' }), () => Book.onward());
    menuBtn(); pauseBtn(); soundBtn();
  }

  // 通关卡右侧的书签：朱红纸条 + 竖排“挑战模式” + 燕尾 + 流苏，像夹在书里一样从卡片后面抽出来
  const TAB_W = 92, TAB_H = 206, TAB_HIDE = 26;
  const tabCache = {};
  function tabCanvas(open) {
    const key = open ? 'on' : 'off';
    if (tabCache[key]) return tabCache[key];
    B.seed(open ? 61 : 67);
    const c = B.canvas(TAB_W + 20, TAB_H + 20), cg = c.getContext('2d');
    const mid = TAB_HIDE + (TAB_W - TAB_HIDE) / 2;
    const p = B.deform([[10, 10], [TAB_W + 10, 10], [TAB_W + 10, TAB_H + 10], [mid + 10, TAB_H - 16], [TAB_HIDE + 10, TAB_H + 10], [10, TAB_H + 10]], 3, 0.02);
    cg.fillStyle = 'rgba(60,35,15,0.2)';
    B.fillPoly(cg, p.map(([x, y]) => [x + 3, y + 4]));
    cg.fillStyle = open ? '#c2503a' : '#b3a693';
    B.fillPoly(cg, p);
    B.watercolor(cg, B.rect(16, 16, TAB_W - 12, TAB_H - 30, 40), open ? '#9c2f22' : '#8f8372', { layers: 8, alpha: 0.1, amp: 0.2, edge: false });
    B.ink(cg, p, { closed: true, width: 1.5, jitter: 0.3, gaps: true, color: '#4a3020', alpha: 0.7 });
    // 一道细金线框住竖排字
    B.ink(cg, B.rect(TAB_HIDE + 18, 22, TAB_W - TAB_HIDE - 16, TAB_H - 58, 30), { closed: true, width: 1.1, jitter: 0.25, taper: false, color: open ? '#f1d79a' : '#e6dccb', alpha: 0.8 });
    return (tabCache[key] = c);
  }
  // x0 = 卡片右边缘，y0 = 书签顶；open=false 时是灰的、带锁，点了晃一晃
  function challengeTab(t, dt, x0, y0, open) {
    const out = ease((t - 0.35) / 0.55);
    const box = { x: x0, y: y0, w: TAB_W - TAB_HIDE, h: TAB_H };
    const hov = UI.hit(box, Book.input.x, Book.input.y);
    st.tabShake = Math.max(0, (st.tabShake || 0) - dt);
    const dx = -TAB_HIDE - (1 - out) * (TAB_W - TAB_HIDE) + (hov && open ? 6 : 0) + Math.sin(st.tabShake * 40) * st.tabShake * 14;
    const x = x0 + dx, cx = x + TAB_HIDE + (TAB_W - TAB_HIDE) / 2;
    g.save();
    g.drawImage(tabCanvas(open), x - 10, y0 - 10);
    // 流苏：从燕尾尖垂下来，轻轻晃
    const sw = Math.sin(t * 2.2) * 4, ty = y0 + TAB_H - 16;
    g.strokeStyle = open ? '#9c2f22' : '#7a6e60'; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, ty); g.quadraticCurveTo(cx + sw * 0.5, ty + 14, cx + sw, ty + 28); g.stroke();
    g.fillStyle = open ? '#e9a93a' : '#a89a88';
    g.beginPath(); g.arc(cx + sw, ty + 30, 5, 0, Math.PI * 2); g.fill();
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(cx + sw + i * 1.6, ty + 33); g.lineTo(cx + sw * 1.3 + i * 3, ty + 52); g.stroke(); }
    const col = open ? '#fbf3df' : '#efe7da';
    if (open) UI.vtext(g, '挑战模式', cx, y0 + 40, 30, { color: col, lead: 1.12 });
    else {
      UI.lock(g, cx, y0 + 32, 0.85);
      UI.vtext(g, '挑战模式', cx, y0 + 62, 24, { color: col, lead: 1.08 });
    }
    g.restore();
    if (out > 0.9) btn(box, () => {
      if (open) Book.gotoChallenge();
      else { st.tabShake = 0.45; Sound.sfx.bad(); }
    });
  }

  function readRules(line) {
    if (st.reading) { Sound.stopVoice(); return; }
    st.reading = true; Sound.duck(true);
    Sound.say(line).then(() => { st.reading = false; Sound.duck(false); });
  }

  // ---------- 游戏中 ----------
  function game(t, dt) {
    if (Book.st.game) Book.st.game.elapsed = (Book.st.game.elapsed || 0) + dt;
    const r = Games[st.gid].update(st.game, dt, Book.input, g, t);
    if (r === 'win' || r === 'lose') Book.gameOver(r === 'win');
    if (st.vol === 'vol3' && (st.mode !== 'game' || ['result', 'confirm'].includes(st.game?.mode) || st.game?.G?.nav)) return;
    if (st.gid === 'yuejia' && st.game?.G?.heroBook) return;
    if (st.mode !== 'game') { pauseBtn(); soundBtn(); return; }
    // 挑战里：无限模式随时“结束”并记成绩；其它挑战“退出”回挑战说明页
    if (st.challenge && Games[st.gid].challenge.endless) btn(UI.button(g, '结束', W - 205, 52, 90, 44, { size: 22, color: '#e8c07a' }), () => Book.gameOver(true));
    else if (st.challenge) btn(UI.button(g, '退出', W - 205, 52, 90, 44, { size: 22, color: '#e6dccb' }), () => Book.enterChallenge());
    else if (st.solo) btn(UI.button(g, '退出', W - 205, 52, 90, 44, { size: 22, color: '#e6dccb' }), () => Book.toLibrary());
    else btn(UI.button(g, '跳过', W - 205, 52, 90, 44, { size: 22, color: '#e6dccb' }), () => Book.skipGame());
    pauseBtn(); soundBtn();
  }
  function gameResult(t, dt) {
    const win = st.mode === 'gameWin';
    Games[st.gid].update(st.game, 0, { x: -1, y: -1, keys: {} }, g, t);
    overlay(0.45);
    g.globalAlpha = ease(t / 0.4);
    if (st.challenge) { challengeResult(t, win); return; }
    // 游戏库里玩、有挑战模式的游戏：卡片右边夹一张书签，通关过才点得开（先画书签，卡片盖住它的根部）；
    // 故事里的挑战书签夹在故事讲完那一页
    const tab = st.solo && Book.hasChallenge();
    if (tab) challengeTab(t, dt, W / 2 + 260, 214, Book.challengeOpen());
    UI.drawCard(g, W / 2 - 260, 190, 520, 320, '#fbf3df');
    UI.text(g, win ? '通关啦！' : '差一点点！', W / 2, 260, 56, { color: win ? '#3f7a3a' : UI.RED });
    UI.text(g, win ? (st.solo ? '成绩记进游戏库了' : '后面的故事解锁了') : '别灰心，再来一次吧', W / 2, 330, 28, { color: UI.INK });
    if (win) for (let i = 0; i < 3; i++) UI.icon(g, i < st.stars ? 'star' : 'starE', W / 2 - 70 + i * 70, 385 + Math.sin(t * 4 + i) * 5, 1.1);
    else if (tab && !Book.challengeOpen()) UI.text(g, '通关后就能解锁右边的挑战模式', W / 2, 382, 22, { color: '#8a6a4a' });
    g.globalAlpha = 1;
    if (st.vol === 'vol3') {
      btn(UI.button(g, '重玩本局', 500, 455, 230, 58, { size: 27, color: '#e8c07a' }), () => Book.startGame(), !win);
      if (st.solo) {
        btn(UI.button(g, '返回游戏库', 780, 455, 230, 58, { size: 27 }), () => Book.toLibrary(), win);
      } else if (win) {
        btn(UI.button(g, '看故事', 780, 455, 230, 58, { size: 27 }), () => Book.continueStory(), true);
      } else {
        btn(UI.button(g, '跳过', 780, 455, 230, 58, { size: 27 }), () => Book.skipGame());
        if (Book.rec[story().id]?.game === 'win') {
          btn(UI.button(g, '看故事', 640, 560, 230, 58, { size: 27 }), () => Book.continueStory());
        }
      }
      pauseBtn(); soundBtn(); return;
    }
    if (win) {
      btn(UI.button(g, '重玩一次', W / 2 - 140, 455, 180, 56, { size: 26, color: '#e6dccb' }), () => Book.startGame());
      btn(UI.button(g, Book.onwardLabel(), W / 2 + 125, 455, 210, 56, { size: 26, color: '#e8c07a' }), () => Book.onward(), true);
    } else {
      btn(UI.button(g, '重玩一次', W / 2 - 110, 440, 180, 56, { size: 28, color: '#e8c07a' }), () => Book.startGame(), true);
      if (st.solo) btn(UI.button(g, '返回游戏库', W / 2 + 110, 440, 180, 56, { size: 26, color: '#e6dccb' }), () => Book.toLibrary());
      else btn(UI.button(g, '跳过游戏', W / 2 + 110, 440, 180, 56, { size: 26, color: '#e6dccb' }), () => Book.skipGame());
    }
    pauseBtn(); soundBtn();
  }
  // 挑战打完：成功给星（记最好成绩），失败可以马上再挑战；两种都能直接回故事
  function challengeResult(t, win) {
    const C = Games[st.gid].challenge, best = Book.rec[story().id]?.chStars || 0;
    UI.drawCard(g, W / 2 - 260, 190, 520, 320, '#fbf3df');
    UI.seal(g, '挑战', W / 2 + 205, 222, 52, { rot: 0.16, alpha: 0.88 * g.globalAlpha });
    if (C.endless) {
      UI.text(g, '挑战结束', W / 2, 260, 56, { color: '#3f7a3a' });
      UI.text(g, C.fmt(st.chScore), W / 2, 330, 30, { color: UI.INK });
      UI.text(g, `最好纪录：${C.fmt(Book.rec[story().id]?.chBest || 0)}`, W / 2, 385, 22, { color: '#8a6a4a' });
      const k = ease((t - 0.4) / 0.35);
      if (st.chRecord && k > 0) UI.seal(g, '新高', W / 2 - 205, 228, 60, { rot: -0.18, alpha: k, scale: 2 - k });
      g.globalAlpha = 1;
      btn(UI.button(g, '再挑战', W / 2 - 140, 455, 180, 56, { size: 26, color: '#e8c07a' }), () => Book.startGame(true), true);
      btn(UI.button(g, Book.onwardLabel(), W / 2 + 125, 455, 210, 56, { size: 26, color: '#e6dccb' }), () => Book.onward());
      pauseBtn(); soundBtn(); return;
    }
    UI.text(g, win ? '挑战成功！' : '挑战失败', W / 2, 260, 56, { color: win ? '#3f7a3a' : UI.RED });
    // 记用时的挑战：通关写这一局用时和最快纪录（破纪录盖“最快”章），没通关写已经用了多久
    const fast = C.time && Book.rec[story().id]?.chTime;
    const line = !C.time ? (win ? C.done || '挑战完成啦' : '别灰心，再挑战一次吧')
      : win ? `用时 ${C.clock(st.chTime)}　最快 ${C.clock(fast)}` : `用了 ${C.clock(st.chTime)}，别灰心，再挑战一次吧`;
    UI.text(g, line, W / 2, 330, 28, { color: UI.INK });
    const k = ease((t - 0.4) / 0.35);
    if (win && st.chRecord && k > 0) UI.seal(g, '最快', W / 2 - 205, 228, 60, { rot: -0.18, alpha: k, scale: 2 - k });
    if (win) for (let i = 0; i < 3; i++) UI.icon(g, i < st.stars ? 'star' : 'starE', W / 2 - 70 + i * 70, 385 + Math.sin(t * 4 + i) * 5, 1.1);
    else if (best) UI.text(g, `最好成绩 ${best} 星${fast ? ` · 最快 ${C.clock(fast)}` : ''}`, W / 2, 382, 22, { color: '#8a6a4a' });
    g.globalAlpha = 1;
    btn(UI.button(g, '再挑战', W / 2 - 140, 455, 180, 56, { size: 26, color: win ? '#e6dccb' : '#e8c07a' }), () => Book.startGame(true), !win);
    btn(UI.button(g, Book.onwardLabel(), W / 2 + 125, 455, 210, 56, { size: 26, color: win ? '#e8c07a' : '#e6dccb' }), () => Book.onward(), win);
    pauseBtn(); soundBtn();
  }

  // ---------- 结尾 ----------
  function end(t, dt) {
    const last = story().pages.filter((p) => p.img).pop();
    const im = Assets.get(last.img);
    if (im) g.drawImage(im, 0, 0, W, H);
    overlay(0.55);
    FX.draw(g, 1 / 60, t, 0.7);
    finish();
    g.globalAlpha = ease(t / 0.8);
    // 这个故事的小游戏有挑战模式：卡片右边夹“挑战模式”书签，点开直接进挑战说明页（小游戏通关过才点得开）
    const tab = Book.hasChallenge();
    if (tab) challengeTab(t, dt, W / 2 + 320, 180, Book.challengeOpen());
    UI.drawCard(g, W / 2 - 320, 150, 640, 360, '#fbf3df');
    UI.text(g, '故事讲完啦', W / 2, 200, 26, { color: '#8a6a4a' });
    UI.text(g, story().title, W / 2, 262, 58, { color: UI.RED });
    UI.wrap(g, story().moral, 30, 520).forEach((r, i) => UI.text(g, r, W / 2, 340 + i * 44, 30, { color: UI.INK }));
    g.globalAlpha = 1;
    const k = ease((t - 0.4) / 0.35);
    if (k > 0) UI.seal(g, '读完', W / 2 + 250, 190, 64, { rot: -0.2, alpha: k, scale: 2 - k });
    const n = st.s + 1 < stories.length, how = { ret: st.ret, noGame: st.noGame };
    btn(UI.button(g, '再听一遍', W / 2 - 200, 455, 150, 52, { size: 24, color: '#e6dccb' }), () => Book.turnPage(() => Book.openStory(st.s, how)));
    btn(UI.button(g, Book.retLabel(), W / 2, 455, 120, 52, { size: 24, color: '#e6dccb' }), () => Book.toMenu(), !n);
    if (n) btn(UI.button(g, '下一个故事 →', W / 2 + 210, 455, 200, 52, { size: 24, color: '#e8c07a' }), () => Book.turnPage(() => Book.openStory(st.s + 1, how)), true);
    pauseBtn(); soundBtn();
  }

  return { volumes, menu, library, wait, prep, title, page, gameIntro, game, gameResult, end, pauseOverlay, askOverlay };
})();
