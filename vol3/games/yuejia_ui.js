// 岳家军守城（界面）：右侧信息栏、手牌栏、征兵按钮、敌人介绍弹窗、boss 出场、增益三选一、结束卡
const YJUI = (() => {
  const { C, R, S, OX, OY, HEROES, BOSSES, SKILL_DESC, MAPS, BUFFS } = YJ;
  const L = YJL, D = YJD, W = 1280, H = 720;
  const HAND_Y = 650, HAND_X = 250, SLOT = 78, PX = OX + C * S + 12;
  const heroButton = { x: 1040, y: 608, w: 176, h: 50 };
  const shovelButton = { x: 876, y: 612, w: 156, h: 82 };
  const heroCloseBox = { x: 1096, y: 54, w: 112, h: 44 };
  const heroPrevBox = { x: 392, y: 632, w: 144, h: 44 };
  const heroNextBox = { x: 744, y: 632, w: 144, h: 44 };
  const renderTimes = new WeakMap();
  // 岳飞专用本地中文子集，正文/数字/标点统一且不逐字歪斜。
  const FONT = '"Yuejia Sans", "Noto Sans CJK SC", sans-serif';
  const font = new FontFace('Yuejia Sans', 'url(vol3/assets/yuejia-ui.woff)');
  document.fonts.add(font);
  font.load().catch((error) => console.error('岳飞图鉴字体加载失败', error));
  const bookUI = {
    ...UI,
    text(g, str, x, y, size, o = {}) {
      g.save(); g.font = `${size}px ${FONT}`; g.textBaseline = 'middle';
      g.textAlign = o.align || 'center'; g.fillStyle = o.color || UI.INK;
      g.fillText(str, x, y); g.restore();
    },
    wrap(g, str, size, width) {
      g.save(); g.font = `${size}px ${FONT}`;
      const lines = []; let row = '';
      for (const ch of str.match(/[+×]?\d+(?:\.\d+)?%?|./gu) || []) {
        if (row && g.measureText(row + ch).width > width) { lines.push(row); row = ''; }
        row += ch;
      }
      if (row) lines.push(row); g.restore(); return lines;
    },
  };
  let detailEl, detailBody, detailG;
  function detail(G) {
    if (!detailEl) {
      detailEl = document.createElement('aside');
      detailEl.id = 'yuejia-detail';
      const style = document.createElement('style');
      style.textContent = '#yuejia-detail{position:absolute;right:2%;top:15%;width:19%;height:66%;box-sizing:border-box;overflow:auto;padding:14px;padding-top:44px;background:#fbf3df;border:1px solid #b59665;color:#3b2a1f;white-space:pre-wrap;overflow-wrap:anywhere;font:clamp(12px,1.45vw,20px)/1.5 "Yuejia Sans","Noto Sans CJK SC",sans-serif;pointer-events:auto;z-index:2}#yuejia-detail[hidden]{display:none}#yuejia-detail .yj-close{position:absolute;right:6px;top:6px;padding:0 12px;height:32px;border:1px solid #a98337;border-radius:6px;background:#ecd3a0;color:#70451f;font:inherit;line-height:1;cursor:pointer}@media(max-width:600px){#yuejia-detail{position:fixed;right:8px;top:12px;width:46vw;height:auto;max-height:45vh;padding:8px;padding-top:44px;font-size:13px}}';
      document.head.append(style);
      // 关闭按钮：点了只关弹窗，不把点击传给下面的棋盘
      const close = document.createElement('button');
      close.className = 'yj-close'; close.textContent = '关闭 ×';
      close.addEventListener('pointerdown', (e) => e.stopPropagation());
      close.addEventListener('click', () => { if (detailG) { detailG.detail = null; detailG.sel = null; } detailEl.hidden = true; Sound.sfx.click(); });
      detailBody = document.createElement('div');
      detailEl.append(close, detailBody);
      document.getElementById('book').parentElement.append(detailEl);
    }
    detailG = G;
    const d = G.detail, active = Book.st.gid === 'yuejia' && Book.st.mode === 'game' && !G.heroBook && !G.buffPick && !G.over && !G.drag && !G.nav;
    const valid = d && (d.cl ? d.cl.card === d.card : G.hand.includes(d.card));
    detailEl.hidden = !active || !valid;
    if (detailEl.hidden) return;
    const cd = d.card, h = d.cl && G.heroList.find((hero) => hero.L === d.cl || hero.Rt === d.cl);
    const lines = [];
    const attrs = (s) => {
      lines.push(`等级：${s.lv}`);
      lines.push(s.rate === null ? '不直接攻击' : `当前攻击力：${Number(s.dmg.toFixed(2))}\n攻击间隔：${s.rate.toFixed(2)} 秒`);
    };
    if (h) {
      lines.push(`${h.h.name} · ${h.h.type}`); attrs(L.stats(G, cd, d.cl, h)); lines.push(`技能：${h.h.desc}`);
    } else if (cd.t === 'troop') {
      lines.push(`${cd.ch} · 基础兵`); attrs(L.stats(G, cd, d.cl)); lines.push(YJ.TROOP[cd.ch].desc);
      if (d.cl && (d.cl.medal || d.cl.stun > 0)) lines.push('当前被封锁/眩晕，暂不能出手');
    } else if (cd.t === 'hero') {
      lines.push(`“${cd.ch}” · 英雄单字`, `等级：${cd.lv}`, '未组成英雄，不直接攻击', '所有匹配（左 → 右）：');
      L.heroOfCh(cd.ch).forEach((i) => { const hero = HEROES[i]; lines.push(`${hero.name}（${hero.type}）\n左“${hero.name[0]}” → 右“${hero.name[1]}”`); });
    } else {
      lines.push(`${cd.ch} · ${cd.t === 'shovel' ? '铲子' : cd.t === 'ling' ? '将令' : '红字'}`, '不直接攻击', cd.t === 'shovel' ? '拖到荒地铲一次；山石需两次。' : cd.t === 'ling' ? '拖到金牌上解封。' : '红字自动点亮，不占手牌；集齐四字自动释放并消耗。');
    }
    if (G.giveCards.length || G.buffs.includes(2)) lines.push(`赠铲待领取：${G.giveCards.length}`);
    const text = lines.join('\n');
    if (detailBody.textContent !== text) detailBody.textContent = text;
  }

  function render(g, st, G, inp, t, dt, sdt) {
    if (G.heroBook) { dt = 0; sdt = 0; }
    if (dt > 0 || !renderTimes.has(G)) renderTimes.set(G, t);
    t = renderTimes.get(G);
    g.save();
    if (G.shake > 0 && dt > 0) { G.shake -= dt; g.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 5); }
    GK.bg(g, 'yuejia');
    g.fillStyle = 'rgba(246,236,214,0.22)'; g.fillRect(0, 0, W, H);
    D.drawBoard(g, G, t);
    D.drawFoes(g, G, t);
    D.drawShots(g, G);
    D.drawFx(g, G, sdt);
    D.drawMedals(g, G, t);
    GK.dots(g, G, dt);
    g.restore();
    GK.finish(g);
    topBar(g, G, dt);
    panel(g, G, dt);
    hand(g, G, inp, t, dt);
    floats(g, G, dt);
    popups(g, G, dt);
    bossBanner(g, G, dt);
    if (G.ult) { G.ult.t += dt; const k = G.ult.t; g.globalAlpha = Math.max(0, 1 - k / 1.6); g.fillStyle = 'rgba(255,230,150,0.55)'; g.fillRect(0, 0, W, H); UI.text(g, '精 忠 报 国', W / 2, H / 2, 96, { color: UI.RED, stroke: '#fff8e0', strokeW: 10 }); g.globalAlpha = 1; if (dt > 0 && k > 1.6) G.ult = null; }
    if (G.drag) drawHandCard(g, G.drag.card, G.drag.x, G.drag.y, { size: 68, sc: 1.08, alpha: 0.9 });
    if (G.buffPick && !G.nav) buffCard(g, G, inp, t);
    if (G.pauseTip && !G.nav) { g.fillStyle = 'rgba(35,25,18,0.45)'; g.fillRect(0, 0, W, H); UI.drawCard(g, W / 2 - 300, H / 2 - 70, 600, 140, '#fbf3df'); UI.text(g, G.pauseTip, W / 2, H / 2 - 12, 28, { color: UI.RED }); UI.text(g, '点一下继续', W / 2, H / 2 + 36, 20, { color: '#8a6a4a' }); }
    bookButton(g, '英雄图鉴', heroButton);
    if (G.heroBook) heroBook(g, G);
    detail(G);
  }

  function topBar(g, G, dt) {
    UI.drawCard(g, 24, 24, 200, 56, '#fbf3df');
    drawBun(g, 54, 52);
    UI.text(g, String(G.bun), 130, 53, 30, { color: '#8a5a1a' });
    // 故事守五波，波数写成“第 2 / 5 波”；挑战是无尽的，前面标“挑战”
    const of = G.ch ? '' : ' / 5', pre = G.ch ? '挑战 · ' : '';
    GK.hud(g, G.win ? '五波金兵都守住啦！' : G.breakT !== null && G.wave > 0 ? `${pre}第 ${G.wave}${of} 波守住了 · ${Math.ceil(G.breakT)} 秒后下一波` : G.wave ? `${pre}${MAPS[G.map].name} · 第 ${G.wave}${of} 波` : `${pre}${MAPS[G.map].name} · 准备`);
    if (G.banner) { G.banner.t += dt; const k = G.banner.t; if (k < 2) { g.globalAlpha = Math.min(1, (2 - k) * 2); UI.text(g, G.banner.txt, W / 2 - 100, 300, G.banner.big ? 52 : 40, { color: UI.RED, stroke: 'rgba(255,248,225,0.95)', strokeW: 8 }); g.globalAlpha = 1; } }
  }
  function drawBun(g, x, y) {
    g.fillStyle = '#fbf6ea'; g.strokeStyle = '#8a6a4a'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y + 4, 22, 15, 0, Math.PI, 0); g.lineTo(x + 22, y + 8); g.lineTo(x - 22, y + 8); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - 6, y - 8); g.quadraticCurveTo(x, y - 2, x + 6, y - 8); g.stroke();
  }
  // 右侧：城门心、boss 血条、已组好的英雄
  function panel(g, G, dt) {
    UI.drawCard(g, PX, 108, W - PX - 24, 480, '#fbf3df');
    UI.text(g, '城门', PX + 64, 136, 22, { color: '#8a6a4a' });
    if (G.maxHearts <= 5) for (let i = 0; i < G.maxHearts; i++) UI.icon(g, i < G.hearts ? 'heart' : 'heartE', PX + 30 + i * 34, 172, 0.7);
    else { UI.icon(g, 'heart', PX + 30, 172, 0.8); UI.text(g, `${Math.max(0, G.hearts)} / ${G.maxHearts}`, PX + 60, 173, 24, { color: G.hearts <= 2 ? UI.RED : UI.INK, align: 'left' }); }
    const b = G.boss;
    let y = 230;
    if (b && !b.dead) {
      UI.text(g, `${b.name} · ${BOSSES[b.bi].title}`, PX + 120, y, 20, { color: UI.RED });
      GK.bar(g, PX + 14, y + 18, W - PX - 52, 14, b.hp / b.max, b.rage ? '#d8473a' : '#b8392a');
      UI.text(g, `${Math.max(0, Math.ceil(b.hp))} / ${Math.ceil(b.max)}`, PX + 128, y + 25, 14, { color: '#fff8e0', stroke: '#653a24', strokeW: 3 });
      if (b.shieldHp > 0) GK.bar(g, PX + 14, y + 36, (W - PX - 52) * Math.min(1, b.shieldHp / (b.max * 0.15)), 6, 1, '#e9b23a');
      BOSSES[b.bi].skills.forEach((s, i) => { const warn = G.bossWarn && G.bossWarn.skill === s && G.bossWarn.t > 0; UI.drawCard(g, PX + 10 + i * 46, y + 50, 40, 32, warn ? '#f2b8a8' : '#efe4cf'); UI.text(g, s[0], PX + 30 + i * 46, y + 66, 18, { color: warn ? UI.RED : UI.INK }); });
      if (G.bossWarn) G.bossWarn.t -= dt;
      y += 104;
    }
    UI.text(g, '英雄', PX + 64, y, 22, { color: '#8a6a4a' }); y += 28;
    if (!G.heroList.length) UI.wrap(g, '两个金字按顺序左右挨着放，就能请出英雄', 16, W - PX - 50).forEach((r, i) => UI.text(g, r, PX + 18, y + i * 22, 16, { color: '#9a8a7a', align: 'left' }));
    G.heroList.slice(0, 5).forEach((h, i) => {
      const yy = y + i * 46;
      if (!GK.fit(g, 'yuejia', h.i, PX + 26, yy + 8, 38)) D.drawTile(g, h.h.name[0], 1, 'hero', PX + 26, yy + 8, { size: 34, noLv: true });
      UI.text(g, `${h.h.name} ${h.lv}级`, PX + 52, yy, 18, { color: '#7a4a10', align: 'left' });
      UI.text(g, h.h.type, PX + 52, yy + 20, 14, { color: '#8a6a4a', align: 'left' });
    });
    UI.text(g, `第 ${Math.max(1, G.wave)} 波普通兵血量 ${Math.ceil(YJ.waveHp(Math.max(1, G.wave)))}`, PX + 130, 678, 15, { color: '#704c2e' });
    UI.text(g, '每波 +12%', PX + 130, 700, 15, { color: '#8a6a4a' });
    if (G.giveCards.length || G.buffs.includes(2)) UI.text(g, `赠铲待领取：${G.giveCards.length}`, PX + 130, 578, 19, { color: UI.RED });
  }
  // 底部：征兵按钮、营（卖牌）、手牌格
  function hand(g, G, inp, t, dt) {
    const plan = L.recruitPlan(G), can = plan.count > 0;
    const slots = G.handMax - G.hand.filter(Boolean).length;
    g.globalAlpha = can ? 1 : 0.6;
    UI.drawCard(g, 24, 612, 200, 82, can ? '#e8b878' : '#e6dccb');
    UI.text(g, `征兵 ×${plan.count}`, 124, 636, 28, { color: UI.INK });
    UI.text(g, can ? `合计 ${plan.paid} 馒头${plan.paid === 0 ? ' · 免费' : ''}` : slots <= 0 ? '手牌已满，先放到场上' : `馒头不足，下张需 ${G.cost}`, 124, 662, 16, { color: '#8a5a1a' });
    UI.text(g, can ? (plan.count < 3 ? (slots < 3 && plan.count === slots ? '空位有限，本次招满空位' : '馒头有限，本次量力征兵') : '逐张计费，本次最多三张') : '征兵暂不可用', 124, 683, 13, { color: '#806548' });
    g.globalAlpha = 1;
    // 手牌托盘：一条木托板，左头是“营”
    tray(g, G);
    // 按卡对象找动画，手牌重排后仍跟随原卡；每个计时每帧只推进一次。
    const arrivals = G.newCards || [];
    const animations = new Map();
    for (const entry of new Set(arrivals)) { entry.t += dt; animations.set(entry.card, entry); }
    if (G.newCard && !arrivals.includes(G.newCard)) G.newCard.t += dt;
    for (let i = 0; i < G.handMax; i++) {
      const x = HAND_X + i * SLOT + SLOT / 2 - 3;
      const cd = G.hand[i];
      const returnSlot = !cd && G.drag && G.drag.from !== 'hand';
      g.fillStyle = returnSlot ? 'rgba(244,220,142,0.85)' : 'rgba(70,45,25,0.22)'; g.beginPath(); g.roundRect(x - 34, HAND_Y - 35, 68, 70, 8); g.fill();
      if (returnSlot) { g.strokeStyle = '#7d6128'; g.lineWidth = 2; g.stroke(); UI.text(g, '拖回', x, HAND_Y - 10, 17, { color: '#60441e' }); UI.text(g, '手牌', x, HAND_Y + 13, 17, { color: '#60441e' }); }
      if (!cd || (G.drag && G.drag.from === 'hand' && G.drag.i === i)) continue;
      const entry = animations.get(cd) || (G.newCard && (G.newCard.card ? G.newCard.card === cd : G.newCard.i === i) ? G.newCard : null);
      const pop = entry ? Math.max(0, 1 - entry.t / 0.3) : 0;
      drawHandCard(g, cd, x, HAND_Y - pop * 30, { size: 60, sc: 1, alpha: 1 });
    }
    if (dt > 0 && G.newCards) G.newCards = arrivals.filter((entry) => entry.t < 0.3 && G.hand.includes(entry.card));
    // 红字收集：精忠报国四格
    L.RED.forEach((ch, i) => { const has = G.red && G.red[ch]; UI.text(g, ch, HAND_X + G.handMax * SLOT + 30 + i * 34, HAND_Y, 26, { color: has ? UI.RED : 'rgba(90,64,48,0.25)' }); });
    if (G.drag && G.drag.from === 'hand') UI.text(g, '拖回这里卖掉', 124, 600, 16, { color: '#8a6a4a' });
    shovelBtn(g, G);
  }
  // 买铲子：总比征兵贵，买不起/手满时变灰
  function shovelBtn(g, G) {
    const b = shovelButton, price = L.shovelPrice(G), ok = G.bun >= price && G.hand.filter(Boolean).length < G.handMax;
    g.globalAlpha = ok ? 1 : 0.6;
    UI.drawCard(g, b.x, b.y, b.w, b.h, ok ? '#d9c39a' : '#e6dccb');
    D.drawShovel(g, b.x + 36, b.y + 41, { size: 50 });
    UI.text(g, '买铲子', b.x + 104, b.y + 28, 24, { color: UI.INK });
    UI.text(g, `${price} 馒头`, b.x + 104, b.y + 56, 17, { color: '#8a5a1a' });
    g.globalAlpha = 1;
  }
  function drawHandCard(g, cd, x, y, o) {
    if (cd.t === 'shovel' && D.drawShovel) D.drawShovel(g, x, y, o);
    else D.drawTile(g, cd.ch, cd.lv, cd.t === 'shovel' ? 'troop' : cd.t === 'ling' ? 'red' : D.kindOf(cd), x, y, o);
  }
  function bookButton(g, label, box, enabled = true) {
    bookUI.drawCard(g, box.x, box.y, box.w, box.h, enabled ? '#ecd3a0' : '#e6dccb');
    bookUI.text(g, label, box.x + box.w / 2, box.y + box.h / 2, 22, { color: enabled ? '#70451f' : '#9a8a7a' });
  }
  function heroBook(g, G) {
    const UI = bookUI;
    const page = G.heroBookPage === 1 ? 1 : 0;
    g.save();
    g.fillStyle = 'rgba(35,25,18,0.74)'; g.fillRect(0, 0, W, H);
    UI.drawCard(g, 56, 32, 1168, 660, '#fbf3df');
    UI.text(g, '岳家军 · 英雄图鉴', W / 2, 78, 34, { color: UI.RED });
    UI.text(g, '战斗已暂停 · 两个金字按左、右顺序相邻摆放即可召唤', W / 2, 122, 20, { color: '#806044' });
    bookButton(g, '关闭', heroCloseBox);
    HEROES.slice(page * 6, page * 6 + 6).forEach((h, k) => {
      const index = page * 6 + k, x = 92 + (k % 3) * 370, y = 154 + Math.floor(k / 3) * 234;
      const active = G.heroList.filter((hero) => hero.i === index || hero.h.name === h.name);
      UI.drawCard(g, x, y, 356, 220, active.length ? '#f3e5bf' : '#f7edda');
      g.strokeStyle = active.length ? '#a98337' : '#c5ad83'; g.lineWidth = 1;
      g.strokeRect(x + 4, y + 4, 348, 212);
      if (!GK.fit(g, 'yuejia', index, x + 48, y + 48, 70)) UI.text(g, h.name[0], x + 48, y + 48, 40, { color: '#754b17' });
      UI.text(g, h.name, x + 100, y + 32, 28, { color: '#754b17', align: 'left' });
      UI.text(g, h.type, x + 100, y + 64, 19, { color: '#806044', align: 'left' });
      UI.text(g, active.length ? `已召 · ${Math.max(...active.map((hero) => hero.lv))}级` : '未召唤', x + 338, y + 34, 17, { color: active.length ? '#3f7a3a' : '#99856c', align: 'right' });
      UI.text(g, '左字', x + 36, y + 110, 16, { color: '#806044' });
      UI.text(g, h.name[0], x + 89, y + 110, 30, { color: '#754b17' });
      UI.text(g, '→', x + 147, y + 110, 22, { color: '#9b782f' });
      UI.text(g, '右字', x + 202, y + 110, 16, { color: '#806044' });
      UI.text(g, h.name[1], x + 255, y + 110, 30, { color: '#754b17' });
      UI.wrap(g, h.desc, 18, 316).forEach((line, j) => UI.text(g, line, x + 20, y + 157 + j * 24, 18, { color: UI.INK, align: 'left' }));
    });
    bookButton(g, '上一页', heroPrevBox, page > 0);
    UI.text(g, `${page + 1} / 2`, W / 2, 654, 22, { color: '#806044' });
    bookButton(g, '下一页', heroNextBox, page < 1);
    g.restore();
  }
  let trayC = null;
  function tray(g, G) {
    const w = G.handMax * SLOT + 20;
    if (!trayC || trayC.w !== w) {
      Brush.seed(4401);
      const c = Brush.canvas(w + 20, 104), cg = c.getContext('2d');
      const p = Brush.deform(Brush.rect(10, 10, w, 84, 40), 1, 0.01);
      cg.fillStyle = 'rgba(50,30,15,0.25)'; Brush.fillPoly(cg, p.map(([x, y]) => [x + 2, y + 4]));
      cg.fillStyle = '#b98a58'; Brush.fillPoly(cg, p);
      Brush.watercolor(cg, p, '#8a5a30', { layers: 8, alpha: 0.12, amp: 0.1, edge: false });
      for (let i = 0; i < 5; i++) Brush.ink(cg, [[16, 22 + i * 15], [w + 4, 20 + i * 15]], { width: 0.8, jitter: 0.6, gaps: true, color: '#6a4020', alpha: 0.35 });
      Brush.ink(cg, p, { closed: true, width: 2, jitter: 0.3, color: '#4a2a14', alpha: 0.85 });
      trayC = c; trayC.w = w;
    }
    g.drawImage(trayC, HAND_X - 20, HAND_Y - 52);
  }
  function floats(g, G, dt) {
    for (const f of G.floats) { f.t += dt; g.globalAlpha = Math.max(0, 1 - f.t / 1.2); UI.text(g, f.txt, f.x, f.y - f.t * 40, 24 * f.s, { color: f.col, stroke: 'rgba(255,250,235,0.95)', strokeW: 5 }); }
    g.globalAlpha = 1; if (dt > 0) G.floats = G.floats.filter((f) => f.t < 1.2);
  }
  // 右上角的敌人介绍：滑进来，倒计时条，自己走；点开暂停看详情
  function popups(g, G, dt) {
    const p = G.popups[0];
    if (!p) return;
    if (p.delay > 0) { p.delay -= dt; return; }
    if (!p.open) p.t += dt;
    const k = Math.min(1, p.t / 0.3), out = Math.max(0, (p.t - p.life) / 0.3), x = PX - 2 + (1 - k + out) * 300, PW = W - PX - 22, PY = G.boss ? 440 : 196;
    if (p.open) {
      g.fillStyle = 'rgba(35,25,18,0.45)'; g.fillRect(0, 0, W, H);
      UI.drawCard(g, W / 2 - 330, 160, 660, 380, '#fbf3df');
      D.drawTile(g, p.ch, 1, p.kind, W / 2 - 250, 250, { size: 100 });
      UI.text(g, p.name, W / 2 + 40, 220, 32, { color: UI.RED });
      p.line.forEach((ln, i) => UI.wrap(g, ln, 22, 420).forEach((r, j) => UI.text(g, r, W / 2 + 40, 270 + i * 56 + j * 28, 22, { color: UI.INK })));
      UI.text(g, p.tip, W / 2, 490, 22, { color: '#3f7a3a' });
      UI.text(g, '点一下继续', W / 2, 525, 18, { color: '#8a6a4a' });
      return;
    }
    UI.drawCard(g, x, PY, PW, 128, p.kind === 'boss' ? '#f6e3b8' : p.kind === 'elite' ? '#f6ddd2' : '#fbf3df');
    D.drawTile(g, p.ch, 1, p.kind, x + 40, PY + 48, { size: 54 });
    UI.text(g, p.name, x + 76, PY + 28, 19, { color: UI.RED, align: 'left' });
    UI.wrap(g, p.line[0], 15, PW - 86).slice(0, 2).forEach((r, j) => UI.text(g, r, x + 76, PY + 54 + j * 20, 15, { color: UI.INK, align: 'left' }));
    UI.wrap(g, p.tip, 14, PW - 24).slice(0, 1).forEach((r) => UI.text(g, r, x + 12, PY + 102, 14, { color: '#3f7a3a', align: 'left' }));
    GK.bar(g, x + 10, PY + 118, (PW - 20) * Math.max(0, 1 - p.t / p.life), 3, 1, '#c9a35a');
    if (dt > 0 && p.t > p.life + 0.3) G.popups.shift();
    if (dt > 0 && G.popups.length > 3) G.popups.splice(3, G.popups.length - 3, { ...G.popups[3], name: `还有 ${G.popups.length - 3} 种新敌人`, line: ['点开看看'], tip: '' });
  }
  function bossBanner(g, G, dt) {
    const b = G.bossIntro; if (!b) return;
    b.t += dt; const k = b.t;
    if (k > 2.4) { if (dt > 0) G.bossIntro = null; return; }
    g.fillStyle = `rgba(20,12,8,${0.45 * Math.min(1, k * 3) * Math.min(1, (2.4 - k) * 3)})`; g.fillRect(0, 0, W, H);
    const x = W + 200 - (W + 400) * Math.min(1, k / 0.6) + Math.max(0, k - 1.8) * -1400;
    UI.text(g, `${b.name} · ${b.title}`, x, H / 2, 64, { color: '#f3d98a', stroke: '#3b1a10', strokeW: 10 });
    if (dt > 0 && k - dt <= 0) Sound.sfx.gong();
  }
  function buffCard(g, G, inp, t) {
    g.fillStyle = 'rgba(35,25,18,0.5)'; g.fillRect(0, 0, W, H);
    UI.text(g, G.first ? '出征前，选一个锦囊' : `守住第 ${G.wave} 波！再选一个锦囊`, W / 2, 220, 40, { color: '#f8efd8', stroke: '#3b2a1f', strokeW: 6 });
    UI.text(g, `本次随机战场：${MAPS[G.map].name}`, W / 2, 258, 22, { color: '#f8efd8' });
    G.offer.forEach((bi, k) => {
      const x = 250 + k * 270, box = { x, y: 280, w: 240, h: 200 }, hov = !G.heroBook && UI.hit(box, inp.x, inp.y);
      UI.drawCard(g, x, 280 - (hov ? 6 : 0), 240, 200, '#fbf3df');
      UI.seal(g, '锦囊', x + 120, 330 - (hov ? 6 : 0), 54, { rot: 0.05 });
      UI.wrap(g, BUFFS[bi][0], 24, 200).forEach((r, j) => UI.text(g, r, x + 120, 400 + j * 32 - (hov ? 6 : 0), 24, { color: UI.INK }));
    });
  }
  return { render, shovelButton, heroButton, heroCloseBox, heroPrevBox, heroNextBox };
})();
