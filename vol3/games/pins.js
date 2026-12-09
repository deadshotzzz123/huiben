// 司马光砸缸：有向重力槽 + 插销。物质沿可见槽道移动，碰撞/反应决定结果。
// 固定步长、有限颗粒，不依赖物理引擎；提示用同一个模拟器搜索当前局面的解。
Games.pins = (() => {
  const STEP = 1 / 60;
  const COLORS = { water: '#64a8be', sand: '#c6a064', stone: '#85887e', coin: '#d7a83d', bomb: '#b74735' };
  const TITLES = ['一根销，砸缸救人', '两根销，先打开直路', '先排水，再落石',
    '水浇火，火变石', '沙能灭火，也会埋缸', '点燃爆竹，炸开石墙',
    '救人之外，铜钱进袋', '一块石头，两个伙伴', '水火沙爆竹，四根销', '五根销，两条救人路'];
  const TIPS = ['点金色拉环，石头会沿槽道落到缸侧。',
    '直路关着时，石头会沿斜槽滚进死路。',
    '水池挡在石头下方；石头会把积水挤进缸口。',
    '水流进火盆会冒白烟；冷却后再让石头经过。',
    '一小份沙能盖火；右边的大沙堆会把缸埋住。',
    '爆竹落进火盆，燃烧一秒后炸开旁边的墙。',
    '先接通钱袋水槽；石头会把高处铜钱撞进废井。',
    '右缸靠爆竹震裂，左缸用唯一的石头砸开。',
    '两簇火各需一份水或沙；旁边的火盆用来点爆竹。',
    '左路先灭火再开闸；右路用爆竹开墙。左路有铜钱。'];

  function layout(i) {
    const L = { i, name: TITLES[i], tip: TIPS[i], nodes: [], edges: [], pins: [], seeds: [] };
    const n = (id, x, y, label, extra = {}) => { L.nodes.push({ id, x, y, label, ...extra }); return id; };
    const edge = (a, b, pin = null, kinds = null, extra = {}) => {
      const e = { a, b, pin, kinds, ...extra }; L.edges.push(e); return e;
    };
    const pin = (id, label) => { L.pins.push({ id, label }); return id; };
    const seed = (kind, node, count = 1) => { for (let j = 0; j < count; j++) L.seeds.push({ kind, node }); };
    const bag = () => n('bag', 1010, 590, '钱袋', { bag: true });
    const vat = (id = 'vat', x = 630, y = 510, coins = 1) => n(id, x, y, '小伙伴的缸', { vat: true, coins });
    const outlet = (id = 'vat') => edge(id, 'bag', null, ['coin']);
    const rock = (x = 630) => { n('rock', x, 175, '石头'); seed('stone', 'rock'); pin('rock', '落石销'); };
    const source = (id, x, label, kind, count = 1) => { n(id, x, 175, label); seed(kind, id, count); pin(id, label + '销'); };
    bag();
    if (i === 0) {
      rock(); vat(); edge('rock', 'vat', 'rock'); outlet();
    } else if (i === 1) {
      rock(570); n('fork', 570, 285, '斜面分岔'); vat('vat', 570); n('pit', 850, 480, '死路 · 石头卡住', { pit: true });
      pin('road', '直路销'); edge('rock', 'fork', 'rock');
      edge('fork', 'vat', 'road'); edge('fork', 'pit'); outlet();
    } else if (i === 2) {
      rock(590); n('pool', 590, 335, '积水池', { pool: true }); seed('water', 'pool', 5);
      n('drain', 860, 460, '排水沟', { drain: true }); vat('vat', 590);
      pin('drain', '排水销'); edge('rock', 'pool', 'rock'); edge('pool', 'drain', 'drain', ['water']);
      edge('pool', 'vat', null, ['stone', 'coin']); outlet();
    } else if (i === 3 || i === 4) {
      rock(650); n('hearth', 650, 335, '火盆', { fire: 1 }); vat('vat', 650);
      edge('rock', 'hearth', 'rock'); edge('hearth', 'vat', null, ['stone', 'coin', 'sand']);
      if (i === 3) {
        source('water', 410, '清水', 'water', 4);
        edge('water', 'hearth', 'water'); n('drain', 390, 480, '排水沟', { drain: true });
        edge('hearth', 'drain', null, ['water']);
      } else {
        source('sand', 410, '一份细沙', 'sand'); edge('sand', 'hearth', 'sand');
        source('heap', 910, '过量沙堆', 'sand', 6); edge('heap', 'vat', 'heap');
      }
      outlet();
    } else if (i === 5 || i === 7) {
      rock(550); vat('vat', 550);
      source('bomb', 900, '爆竹', 'bomb');
      if (i === 5) {
        n('wall', 550, 365, '石墙', { wall: true });
        n('fuse', 745, 365, '点火盆', { fire: 1, blast: ['wall'] });
        edge('rock', 'wall', 'rock'); edge('wall', 'vat');
      } else {
        vat('second', 800, 455, 1);
        n('fuse', 875, 330, '隔墙爆破口', { fire: 1, blast: ['second'] });
        edge('rock', 'vat', 'rock'); outlet('second');
      }
      edge('bomb', 'fuse', 'bomb'); outlet();
    } else if (i === 6) {
      rock(530); source('water', 850, '清水', 'water', 4);
      n('ledge', 650, 325, '高处铜钱', { coins: 3, shelf: true });
      n('pit', 970, 445, '废井 · 铜钱会丢失', { pit: true });
      vat('vat', 550, 510, 0); pin('bag', '钱袋水槽销');
      edge('rock', 'ledge', 'rock'); edge('water', 'ledge', 'water');
      edge('ledge', 'bag', 'bag', ['water', 'coin']);
      edge('ledge', 'pit', null, ['water', 'coin']);
      edge('ledge', 'vat', null, ['stone']); outlet();
    } else if (i === 8) {
      rock(620); source('water', 380, '一份清水', 'water'); source('sand', 825, '一份细沙', 'sand');
      source('bomb', 1040, '爆竹', 'bomb');
      n('hearth', 620, 295, '两簇火', { fire: 2 }); n('wall', 620, 410, '石墙', { wall: true });
      n('fuse', 825, 405, '点火盆', { fire: 1, blast: ['wall'] });
      n('drain', 380, 485, '排水沟', { drain: true }); vat('vat', 620, 530);
      edge('rock', 'hearth', 'rock'); edge('water', 'hearth', 'water'); edge('sand', 'hearth', 'sand');
      edge('hearth', 'wall', null, ['stone', 'coin', 'sand']); edge('hearth', 'drain', null, ['water']);
      edge('wall', 'vat'); edge('bomb', 'fuse', 'bomb'); outlet();
    } else {
      rock(660); source('water', 350, '清水', 'water', 3); source('sand', 470, '细沙', 'sand');
      source('bomb', 1040, '爆竹', 'bomb');
      n('fork', 660, 280, '两条路线'); n('hearth', 460, 390, '左路火盆 · 铜钱', { fire: 1, coins: 2 });
      n('wall', 750, 390, '右路石墙', { wall: true });
      n('fuse', 930, 390, '点火盆', { fire: 1, blast: ['wall'] });
      n('drain', 340, 530, '排水沟', { drain: true }); vat('vat', 650, 540);
      pin('road', '左路闸销'); edge('rock', 'fork', 'rock'); edge('fork', 'hearth', 'road');
      edge('fork', 'wall'); edge('water', 'hearth', 'water'); edge('sand', 'hearth', 'sand');
      edge('hearth', 'vat', null, ['stone', 'coin']); edge('hearth', 'drain', null, ['water', 'sand']);
      edge('drain', 'bag', null, ['coin']); edge('wall', 'vat'); edge('bomb', 'fuse', 'bomb'); outlet();
    }
    // 拉环位于它所阻挡的槽口，而不是单独的一排按钮。
    L.pins.forEach((p) => {
      const e = L.edges.find((q) => q.pin === p.id), a = L.nodes.find((q) => q.id === e.a), b = L.nodes.find((q) => q.id === e.b);
      const f = 0.36;
      p.x = a.x + (b.x - a.x) * f; p.y = a.y + (b.y - a.y) * f;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      p.nx = (b.y - a.y) / len; p.ny = -(b.x - a.x) / len;
      p.hx = p.x + p.nx * 34; p.hy = p.y + p.ny * 34;
    });
    return L;
  }
  const LEVELS = TITLES.map((_, i) => layout(i));
  const copy = (v) => JSON.parse(JSON.stringify(v));
  function init(i, restarts = 0) {
    const L = LEVELS[i], nodes = {};
    L.nodes.forEach((n) => { nodes[n.id] = { fire: 0, coins: 0, sand: 0, cool: 0, delay: 0, ...n }; });
    return { i, nodes, particles: L.seeds.map((p, id) => ({ ...p, id, age: 0, hot: false })),
      uid: L.seeds.length, open: [], collected: 0, lost: 0, total: L.nodes.reduce((a, n) => a + (n.coins || 0), 0),
      rescued: 0, restarts, moves: 0, hintPin: null, clock: 0, accumulator: 0, endTime: 0,
      events: [], history: [], over: null, why: '', stars: 0 };
  }
  function note(st, text, n, kind = 'pop') {
    st.events.push({ text, x: n.x, y: n.y, kind, life: 1.8 });
    if (st.events.length > 8) st.events.shift();
  }
  function fail(st, why, n) {
    if (st.over) return;
    st.over = 'lose'; st.why = why; st.focus = { x: n.x, y: n.y }; st.endTime = 0;
  }
  function emit(st, kind, node, extra = {}) {
    const p = { id: st.uid++, kind, node, age: 0, hot: false, ...extra };
    st.particles.push(p); return p;
  }
  function send(st, p, e) {
    const a = st.nodes[e.a], b = st.nodes[e.b];
    p.edge = LEVELS[st.i].edges.indexOf(e); p.progress = 0;
    p.duration = Math.max(0.35, Math.hypot(b.x - a.x, b.y - a.y) / (p.kind === 'stone' ? 330 : 390));
    p.node = null;
  }
  function rescue(st, n) {
    if (n.rescued) return;
    n.rescued = true; st.rescued++;
    note(st, '哐！缸裂开，伙伴得救！', n, 'bang');
    while (n.coins > 0) { n.coins--; emit(st, 'coin', n.id); }
  }
  // 入槽反应只在粒子真正抵达时发生。没有“第几步必须拔什么”的判断。
  function arrive(st, p) {
    const n = st.nodes[p.node], kind = p.kind;
    if (n.bag) {
      if (kind === 'coin') { st.collected++; note(st, '铜钱入袋 +1', n, 'good'); }
      p.dead = true; return;
    }
    if (n.pit) {
      if (kind === 'stone') fail(st, '石头沿斜槽滚进死路，卡住了。', n);
      if (kind === 'coin') st.lost++;
      p.dead = true; return;
    }
    if (kind === 'water' || kind === 'sand') {
      if (n.fuse > 0) { n.fuse = 0; n.dud = true; note(st, '引线熄了，爆竹失效', n); }
      if (n.fire > 0) {
        n.fire--; p.dead = true;
        if (kind === 'water') { n.cool++; note(st, '水浇火 → 冷石块', n, 'splash'); }
        else { n.sand++; note(st, '沙盖住了一簇火', n); }
        return;
      }
      if (n.vat) {
        if (kind === 'water') { fail(st, '水从缸口流进伙伴所在的地方。', n); p.dead = true; return; }
        n.sand++; p.dead = true;
        if (n.sand >= 3) {
          n.buried = true;
          note(st, '沙太多，缸被埋住了！', n);
          if (!n.rescued) fail(st, '沙堆埋住缸壁，石头再也砸不到缸。', n);
        }
        return;
      }
    }
    if (kind === 'bomb') {
      p.dead = true;
      if (n.fire) { n.fuse = 1; note(st, '嘶——引线 1 秒', n); }
      else { n.dud = true; note(st, '没有火，爆竹点不着', n); }
      return;
    }
    if (kind === 'stone') {
      if (n.fire) { p.hot = true; note(st, '石头带着火往下滚！', n); }
      if (n.cool) { p.rubble = (p.rubble || 0) + n.cool; n.cool = 0; note(st, '石头推着冷石块往下滚', n); }
      if (n.pool) {
        // 整石挤占池子体积，未排走的水溢入下方缸口。
        const water = st.particles.filter((q) => q.node === n.id && q.kind === 'water' && !q.dead);
        const overflow = LEVELS[st.i].edges.find((e) => e.a === n.id && st.nodes[e.b].vat);
        water.forEach((q) => send(st, q, overflow));
        if (water.length) note(st, '石头把积水挤出池子！', n, 'splash');
      }
      if (n.vat) {
        if (p.hot) fail(st, '火随着石头落到伙伴身边。', n);
        else if (n.rescued) fail(st, '缸已经破了，石头撞到了伙伴。', n);
        else if (n.buried) fail(st, '沙埋住了缸，石头卡住了。', n);
        else rescue(st, n);
        p.dead = true; return;
      }
    }
    if (n.coins && (kind === 'water' || kind === 'stone')) {
      const count = n.coins; n.coins = 0;
      for (let j = 0; j < count; j++) {
        const coin = emit(st, 'coin', n.id);
        if (n.shelf && kind === 'stone') {
          send(st, coin, LEVELS[st.i].edges.find((e) => e.a === n.id && st.nodes[e.b].pit));
        }
      }
      note(st, n.shelf && kind === 'stone' ? '石头撞落铜钱 → 废井' : '铜钱随物质流动', n, 'good');
    }
    if (n.drain && kind !== 'coin') p.dead = true;
  }
  function pull(st, id) {
    if (st.over || st.open.includes(id) || !LEVELS[st.i].pins.some((p) => p.id === id)) return false;
    st.open.push(id); st.moves++; st.hintPin = null; return true;
  }
  function snapshot(st) {
    return { nodes: copy(st.nodes), particles: copy(st.particles), open: st.open.slice() };
  }
  function tick(st, dt = STEP, record = false) {
    if (st.over) { st.endTime += dt; return; }
    const L = LEVELS[st.i];
    st.clock += dt;
    st.events.forEach((e) => { e.life -= dt; }); st.events = st.events.filter((e) => e.life > 0);
    if (record && Math.floor(st.clock * 15) !== st.lastRecord) {
      st.lastRecord = Math.floor(st.clock * 15); st.history.push(snapshot(st));
      if (st.history.length > 24) st.history.shift();
    }
    Object.values(st.nodes).forEach((n) => {
      n.delay = Math.max(0, n.delay - dt);
      if (!(n.fuse > 0)) return;
      n.fuse -= dt;
      if (n.fuse <= 0) {
        n.fire = 0; n.blastTime = st.clock;
        note(st, '轰！相邻机关炸开了', n, 'bang');
        (n.blast || []).forEach((id) => {
          const target = st.nodes[id];
          if (target.wall) target.wall = false;
          if (target.vat && !target.rescued) rescue(st, target);
        });
      }
    });
    // Stable creation order and fixed dt make rapid clicks and slow devices deterministic.
    for (const p of st.particles.slice()) {
      if (p.dead || st.over) continue;
      p.age += dt;
      if (p.edge != null) {
        p.progress += dt / p.duration;
        if (p.progress >= 1) {
          p.node = L.edges[p.edge].b; p.edge = null; p.age = 0;
          arrive(st, p);
        }
        continue;
      }
      const n = st.nodes[p.node];
      if (n.wall || n.delay > 0 || p.age < 0.08) continue;
      const e = L.edges.find((q) => q.a === p.node && (!q.pin || st.open.includes(q.pin)) && (!q.kinds || q.kinds.includes(p.kind)));
      if (e) { send(st, p, e); n.delay = p.kind === 'stone' ? 0.12 : 0.085; }
    }
    st.particles = st.particles.filter((p) => !p.dead);
    const moving = st.particles.some((p) => p.edge != null);
    const fusing = Object.values(st.nodes).some((n) => n.fuse > 0);
    const canMove = st.particles.some((p) => p.node && !st.nodes[p.node].wall && L.edges.some((e) =>
      e.a === p.node && (!e.pin || st.open.includes(e.pin)) && (!e.kinds || e.kinds.includes(p.kind))));
    if (!st.over && !moving && !fusing && !canMove) {
      if (st.rescued === L.nodes.filter((n) => n.vat).length) {
        st.stars = 1 + (st.restarts === 0 ? 1 : 0) + (st.restarts === 0 && st.collected === st.total ? 1 : 0);
        st.over = 'win'; st.endTime = 0;
      } else if (st.open.length === L.pins.length) {
        const blocked = st.particles.find((p) => p.kind === 'stone');
        fail(st, '通道仍被挡住，没有石头能到达剩下的缸。', blocked && blocked.node ? st.nodes[blocked.node] : st.nodes.vat);
      }
    }
  }
  function settle(st) {
    for (let j = 0; j < 1000 && !st.over; j++) {
      tick(st);
      const active = Object.values(st.nodes).some((n) => n.fuse > 0) || st.particles.some((p) =>
        p.edge != null || (!st.nodes[p.node].wall && LEVELS[st.i].edges.some((e) =>
          e.a === p.node && (!e.pin || st.open.includes(e.pin)) && (!e.kinds || e.kinds.includes(p.kind)))));
      if (!active) break;
    }
    return st;
  }
  function solve(st, all = true) {
    const clean = (s) => { const v = copy(s); v.history = []; v.events = []; return v; };
    const first = settle(clean(st));
    const queue = [{ st: first, path: [] }];
    for (let k = 0; k < queue.length; k++) {
      const cur = queue[k], s = cur.st;
      if (s.over === 'win' && (!all || s.collected === s.total)) return cur.path;
      if (s.over) continue;
      for (const p of LEVELS[s.i].pins) {
        if (s.open.includes(p.id)) continue;
        const next = clean(s); pull(next, p.id); settle(next);
        queue.push({ st: next, path: cur.path.concat(p.id) });
      }
    }
    return null;
  }
  function hint(st) {
    if (st.over) return st.over === 'win' ? '伙伴得救啦！' : '看看红圈里的失败原因，再点重来。';
    const solution = solve(st, true) || solve(st, false);
    st.hintPin = solution && solution[0];
    if (!solution) return '这条路已经走不通了，点“重来”换个办法。';
    if (!solution.length) return '正在流动，等机关停下来就好。';
    const p = LEVELS[st.i].pins.find((q) => q.id === solution[0]);
    return `下一根：发亮的“${p.label}”。看清流向再拔。`;
  }
  function line(g, a, b, width, color) {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  function sprite(g, i, x, y, size, label) {
    GK.fit(g, 'pins', i, x, y, size) || GK.stub(g, x, y, size * 0.65, '#baa67b', label);
  }
  function particleXY(st, p) {
    if (p.edge == null) { const n = st.nodes[p.node]; return { x: n.x, y: n.y }; }
    const e = LEVELS[st.i].edges[p.edge], a = st.nodes[e.a], b = st.nodes[e.b], f = Math.min(1, p.progress);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }
  function flame(g, x, y, t, size = 30) {
    g.fillStyle = '#d86b42'; g.beginPath(); g.moveTo(x - size * 0.7, y + size * 0.6);
    g.quadraticCurveTo(x - size, y - size * 0.2, x - 3, y - size * (1.1 + Math.sin(t * 6) * 0.1));
    g.quadraticCurveTo(x, y, x + size * 0.7, y - size * 0.6);
    g.quadraticCurveTo(x + size, y + size, x - size * 0.7, y + size * 0.6); g.fill();
    g.fillStyle = '#eac773'; g.beginPath(); g.ellipse(x, y + 8, size * 0.3, size * 0.5, 0, 0, Math.PI * 2); g.fill();
  }
  function draw(g, st, t) {
    const L = LEVELS[st.i];
    GK.bg(g, 'pins');
    g.fillStyle = 'rgba(248,240,220,.48)'; g.fillRect(0, 105, 1280, 540);
    UI.drawCard(g, 285, 125, 835, 500, '#f1e7d0');
    // Watercolour wash inside stone-lined channels, with arrows denoting gravity.
    for (const e of L.edges) {
      const a = st.nodes[e.a], b = st.nodes[e.b];
      line(g, a, b, 42, '#b5a88e'); line(g, a, b, 35, '#e6dac1'); line(g, a, b, 25, 'rgba(253,247,226,.65)');
      const f = 0.68, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
      g.save(); g.translate(x, y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      g.strokeStyle = '#ac9b7d'; g.lineWidth = 2; g.beginPath(); g.moveTo(-5, -6); g.lineTo(2, 0); g.lineTo(-5, 6); g.stroke(); g.restore();
    }
    // Dashed blast radius marks are visible before ignition.
    for (const n of Object.values(st.nodes)) {
      if (n.blast) for (const id of n.blast) {
        g.save(); g.setLineDash([4, 6]); line(g, n, st.nodes[id], 2, '#bb7860'); g.restore();
      }
      if (n.bag) {
        sprite(g, 6, n.x, n.y - 12, 82, '袋'); continue;
      }
      if (n.vat) {
        if (!n.rescued) {
          sprite(g, 0, n.x, n.y, 109, '缸'); sprite(g, 1, n.x, n.y - 39, 59, '小');
          // The stone channel meets the side of the vat; the child is above it.
          if (n.sand) { g.fillStyle = '#c6a064'; g.beginPath(); g.ellipse(n.x, n.y + 23, 58, Math.min(28, n.sand * 8), 0, 0, Math.PI * 2); g.fill(); }
        } else {
          g.save(); g.globalAlpha = 0.35; sprite(g, 0, n.x, n.y + 15, 76, '缸'); g.restore();
          line(g, { x: n.x - 10, y: n.y - 5 }, { x: n.x + 13, y: n.y + 29 }, 4, '#f4ebd2');
          sprite(g, 2, n.x + 45, n.y - 14, 77, '小'); UI.text(g, '得救', n.x - 12, n.y - 46, 19, { color: '#567747' });
          g.strokeStyle = '#72afc0'; g.lineWidth = 4; g.beginPath(); g.arc(n.x, n.y + 35, 39, 0.1, 2.9); g.stroke();
        }
      } else {
        g.fillStyle = n.pit ? '#887966' : n.drain ? '#c1d5d1' : '#f7eed9';
        g.beginPath(); g.roundRect(n.x - 40, n.y - 30, 80, 60, 13); g.fill();
        g.strokeStyle = '#b0a18b'; g.lineWidth = 2; g.stroke();
      }
      if (n.wall) {
        g.fillStyle = '#9d9b88'; g.fillRect(n.x - 35, n.y - 31, 70, 62);
        g.strokeStyle = '#6c7065'; g.lineWidth = 2;
        for (let j = 0; j < 3; j++) {
          line(g, { x: n.x - 34, y: n.y - 13 + j * 19 }, { x: n.x + 34, y: n.y - 13 + j * 19 }, 2, '#73786c');
          line(g, { x: n.x + (j % 2 ? -13 : 13), y: n.y - 30 + j * 19 }, { x: n.x + (j % 2 ? -13 : 13), y: n.y - 13 + j * 19 }, 2, '#73786c');
        }
      }
      if (n.fire) { flame(g, n.x - (n.fire > 1 ? 17 : 0), n.y, t); if (n.fire > 1) flame(g, n.x + 20, n.y + 3, t + 1, 23); }
      if (n.cool || n.rubble) {
        sprite(g, 3, n.x - 10, n.y + 12, 28, '石');
        g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(n.x + 5, n.y - 29 - Math.sin(t * 2) * 5, 20, 12, 0, 0, Math.PI * 2); g.fill();
      }
      if (n.sand && !n.vat) { g.fillStyle = '#c5a468'; g.beginPath(); g.ellipse(n.x, n.y + 19, 26, 9, 0, 0, Math.PI * 2); g.fill(); }
      if (n.coins) {
        for (let j = 0; j < n.coins; j++) sprite(g, 5, n.x - 22 + j * 20, n.y - 21, 24, '钱');
      }
      if (n.fuse > 0) { sprite(g, 4, n.x, n.y, 45, '爆'); UI.text(g, n.fuse.toFixed(1) + ' 秒', n.x, n.y - 45, 21, { color: UI.RED }); }
      if (n.blastTime && st.clock - n.blastTime < 0.6) {
        g.strokeStyle = '#cb7049'; g.lineWidth = 5; g.beginPath(); g.arc(n.x, n.y, 25 + (st.clock - n.blastTime) * 90, 0, Math.PI * 2); g.stroke();
      }
      if (!n.vat) UI.text(g, n.label, n.x, n.y + 46, 17, { color: '#725e45', stroke: '#f7eed9', strokeW: 4 });
    }
    for (const p of st.particles) {
      const pos = particleXY(st, p), jitter = p.edge == null ? ((p.id % 3) - 1) * 11 : Math.sin(p.id * 4) * 6;
      const x = pos.x + (p.kind === 'water' || p.kind === 'sand' ? jitter : 0), y = pos.y + (p.edge == null ? (p.id % 2) * 8 : 0);
      if (p.kind === 'stone') { sprite(g, 3, x, y, 57, '石'); if (p.hot) flame(g, x, y - 20, t, 20); }
      else if (p.kind === 'bomb') sprite(g, 4, x, y, 49, '爆');
      else if (p.kind === 'coin') sprite(g, 5, x, y, 27, '钱');
      else {
        g.fillStyle = COLORS[p.kind]; g.beginPath(); g.ellipse(x, y, p.kind === 'water' ? 9 : 7, p.kind === 'water' ? 13 : 5, 0, 0, Math.PI * 2); g.fill();
        if (p.kind === 'water') { g.fillStyle = '#d4ece8'; g.beginPath(); g.arc(x - 2, y - 4, 3, 0, Math.PI * 2); g.fill(); }
      }
    }
    for (const p of L.pins) {
      const used = st.open.includes(p.id);
      g.save(); g.globalAlpha = used ? 0.23 : 1;
      if (st.hintPin === p.id && !used) {
        g.strokeStyle = '#c55c3d'; g.lineWidth = 4; g.beginPath(); g.arc(p.hx, p.hy, 28 + Math.sin(t * 5) * 3, 0, Math.PI * 2); g.stroke();
      }
      const shift = used ? 40 : 0;
      const a = { x: p.x + p.nx * (-24 + shift), y: p.y + p.ny * (-24 + shift) };
      const b = { x: p.x + p.nx * (27 + shift), y: p.y + p.ny * (27 + shift) };
      line(g, a, b, 12, '#8c6835'); line(g, a, b, 7, '#e5c66d');
      g.strokeStyle = '#986d35'; g.lineWidth = 5; g.beginPath(); g.arc(p.hx + p.nx * shift, p.hy + p.ny * shift, 12, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#e5c66d'; g.lineWidth = 3; g.stroke(); g.restore();
    }
    UI.drawCard(g, 40, 142, 220, 212, '#fbf3df');
    UI.text(g, '想一想，再拔销', 150, 169, 24, { color: UI.RED });
    UI.text(g, `伙伴 ${st.rescued} / ${L.nodes.filter((n) => n.vat).length}`, 150, 210, 23);
    UI.text(g, `铜钱 ${st.collected} / ${st.total}`, 150, 246, 23);
    UI.text(g, `重来 ${st.restarts} 次`, 150, 282, 21, { color: '#8a7053' });
    UI.text(g, '点金环 · 顺槽流动', 150, 323, 18, { color: '#8a7053' });
    sprite(g, 2, 153, 451, 150, '光');
    UI.text(g, '救人 ★  不重来 ★', 153, 554, 18, { color: '#8a7053' });
    UI.text(g, '再收齐铜钱 ★', 153, 581, 18, { color: '#8a7053' });
    UI.text(g, L.tip, 790, 660, 19, { color: '#69563f', stroke: '#f8efdb', strokeW: 5 });
    for (const e of st.events || []) {
      g.globalAlpha = Math.min(1, e.life);
      UI.text(g, e.text, e.x, e.y - 56 - (1.8 - e.life) * 16, 21, { color: '#815837', stroke: '#fbf5e7', strokeW: 6 });
    }
    g.globalAlpha = 1;
    GK.finish(g);
  }
  function update(st, dt, inp, g, t) {
    if (inp.pressed && !st.over) {
      const p = LEVELS[st.i].pins.find((p) => !st.open.includes(p.id) &&
        (Math.hypot(inp.x - p.hx, inp.y - p.hy) < 27 || Math.hypot(inp.x - p.x, inp.y - p.y) < 24));
      if (p && pull(st, p.id)) Sound.sfx.click();
    }
    st.accumulator += Math.max(0, Math.min(0.1, dt));
    while (st.accumulator + 1e-9 >= STEP) { tick(st, STEP, true); st.accumulator -= STEP; }
    if (st.over === 'lose' && st.history.length && st.endTime < 2.5) {
      const j = Math.min(st.history.length - 1, Math.floor(st.endTime / 2.5 * st.history.length));
      draw(g, { ...st, ...st.history[j], events: [] }, t);
      g.strokeStyle = '#b74534'; g.lineWidth = 5;
      g.beginPath(); g.arc(st.focus.x, st.focus.y, 66 + Math.sin(t * 4) * 4, 0, Math.PI * 2); g.stroke();
      UI.drawCard(g, 365, 115, 550, 53, '#fae5cf');
      UI.text(g, '慢动作回看：' + st.why, 640, 141, 21, { color: UI.RED });
    } else draw(g, st, t);
    // Completion clocks keep advancing after physics stops (including the win delay).
    if (st.over === 'win' && st.endTime > 0.85) return 'win';
    if (st.over === 'lose' && st.endTime > 2.6) return 'lose';
  }
  // Each create owns its GL instance and retry ledger. Shared GL is never patched.
  const sessions = new WeakMap();
  const game = {
    // 故事里只玩第 1 关，完整十关在挑战模式（挑战说明在 script.json 的 chTip）
    challenge: {},
    create(opt) {
      const retries = Array(10).fill(0);
      const session = { before: null };
      const shell = GL.make({
        id: 'pins', title: '拔销救伙伴', pass: 4,
        levels: LEVELS.map((L) => ({ name: L.name, star: '救出伙伴、不重来、铜钱全进袋', data: L.i })),
        start(lv, i) {
          const b = session.before;
          if (b && b.ls && b.i === i && (b.mode === 'play' || b.mode === 'result')) retries[i]++;
          return init(i, retries[i]);
        },
        update, hint,
      });
      session.shell = shell;
      const st = shell.create(opt); sessions.set(st, session); return st;
    },
    update(st, dt, inp, g, t) {
      const session = sessions.get(st);
      session.before = { mode: st.mode, i: st.i, ls: st.ls };
      return session.shell.update(st, dt, inp, g, t);
    },
    navigate(st) { sessions.get(st).shell.navigate(st); },
    enter(st, i) { return sessions.get(st).shell.enter(st, i); },
    levels: LEVELS,
    pass: 4,
    // Readable deterministic simulator also powers hints and pins-only browser regression tests.
    _test: { levels: LEVELS, init, pull, tick, settle, solve, hint, update, particleXY },
  };
  return game;
})();
