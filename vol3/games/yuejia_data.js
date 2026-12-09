// 岳母刺字 · 岳家军守城（数据）：参照《赵云与阿斗》的汉字合成塔防。
// 征兵抽字牌 → 拖到空地变兵自动打 → 同字同级叠加升级 → 两个金字相邻召唤英雄 → 铲子铲荒地 → 无尽波次
const YJ = (() => {
  // 棋盘 12 列 × 6 行，每格 80，左上角 (24, 108)；右边是信息栏，底下是手牌
  const C = 12, R = 6, S = 80, OX = 24, OY = 108;
  // 兵：刀（近战单体高伤）枪（近战，刺穿身后一格）弓（远程单体）骑（近战，击退）
  const TROOP = {
    刀: { kind: 'melee', dmg: 9, rate: 0.85, range: 1.6, col: '#b8392a', desc: '近战，砍一个，伤害高' },
    枪: { kind: 'pierce', dmg: 7, rate: 1.0, range: 1.7, col: '#3f6fa8', desc: '近战，一枪刺穿两个' },
    弓: { kind: 'ranged', dmg: 6, rate: 0.9, range: 3.4, col: '#3f7a3a', desc: '远程，射一个' },
    骑: { kind: 'knock', dmg: 6, rate: 1.1, range: 1.7, col: '#8a5a2a', desc: '近战，把敌人撞退' },
  };
  // 每升一级：攻击 ×1.75，攻速 ×0.88
  const LV_DMG = 1.75, LV_RATE = 0.88, MAX_LV = 5;
  const LV_COL = ['#f6efe0', '#cfe6c2', '#c2d8ee', '#ddc8ec', '#f3d98a'];
  // 英雄：两个字，左字右字相邻摆好即激活
  const HEROES = [
    { name: '岳飞', type: '近战', dmg: 17, rate: 1.0, range: 1.8, skill: 'sweep', desc: '横扫身前三个敌人，身边的兵攻击 +15%' },
    { name: '岳云', type: '近战', dmg: 30, rate: 1.1, range: 1.7, skill: 'stun', desc: '双锤砸地眩晕；和岳飞同场两人攻速 +25%' },
    { name: '高宠', type: '近战', dmg: 24, rate: 0.9, range: 1.9, skill: 'armor', desc: '挑滑车：打重甲伤害 ×3' },
    { name: '牛皋', type: '近战', dmg: 18, rate: 0.8, range: 1.7, skill: 'slow', desc: '双锏减速 40%，挡住重甲 1.5 秒' },
    { name: '周侗', type: '远程', dmg: 34, rate: 1.3, range: 5.5, skill: 'snipe', desc: '射程最远，专打血最多的，会暴击' },
    { name: '汤怀', type: '远程', dmg: 12, rate: 0.9, range: 3.6, skill: 'multi', desc: '连珠箭，一次射三个' },
    { name: '张宪', type: '远程', dmg: 16, rate: 1.2, range: 3.4, skill: 'fire', desc: '火箭溅射，让敌人着火' },
    { name: '施全', type: '远程', dmg: 14, rate: 1.0, range: 3.2, skill: 'bounce', desc: '飞刀弹射四次，残血直接斩杀' },
    { name: '岳母', type: '增益', dmg: 0, rate: 1, range: 1.5, skill: 'auraAtk', desc: '身边攻击 +30%，金牌解封减半，大招翻倍' },
    { name: '宗泽', type: '增益', dmg: 0, rate: 1, range: 1.5, skill: 'auraSpd', desc: '身边攻速 +35%，金牌不来身边' },
    { name: '李娃', type: '增益', dmg: 0, rate: 1, range: 0, skill: 'bun', desc: '每波多给馒头，每 10 波补一颗心' },
    { name: '王佐', type: '增益', dmg: 0, rate: 1, range: 2.6, skill: 'weaken', desc: '范围内敌人受到伤害 +25%' },
  ];
  // 敌人：字 + 血量倍数 + 速度（格/秒）
  const FOES = {
    兵: { hp: 1, sp: 0.78, gold: 3, intro: '金兵：普通步兵，走得不快', tip: '什么兵都能打' },
    马: { hp: 0.7, sp: 1.55, gold: 3, intro: '快马：跑得飞快，一下就冲到城门', tip: '骑兵撞退它，牛皋减速' },
    甲: { hp: 2.6, sp: 0.55, gold: 6, armor: 0.5, intro: '重甲：穿着厚铁甲，刀和弓打它不疼', tip: '用枪，或者请高宠' },
    盾: { hp: 1.6, sp: 0.7, gold: 4, shield: true, intro: '盾兵：举着大盾，替后面的兵挡箭', tip: '先用刀、枪把它打掉' },
    弩: { hp: 0.9, sp: 0.75, gold: 4, archer: true, intro: '弩手：边走边放箭，射中的字卡停手一会儿', tip: '远程兵、周侗先把它点掉' },
    旗: { hp: 2.2, sp: 0.75, gold: 30, elite: '身边金兵移速 +30%', intro: '掌旗官（精英）：身边金兵跑得更快', tip: '先打掉他，整队就慢下来' },
    巫: { hp: 2.4, sp: 0.7, gold: 30, elite: '每 5 秒给身边金兵回血', intro: '萨满（精英）：给身边金兵回血', tip: '躲在队伍中间，用远程点他' },
    炮: { hp: 3.2, sp: 0.6, gold: 30, elite: '停在路边扔石头砸晕字卡', intro: '投石车（精英）：砸晕你的兵', tip: '赶快集中打掉它' },
    狼: { hp: 2.0, sp: 1.1, gold: 30, elite: '死后分成两匹快马', intro: '狼骑（精英）：死了变成两匹马', tip: '留着骑兵和减速对付' },
  };
  const BOSSES = [
    { name: '韩常', title: '铁浮屠统领', hp: 12, sp: 0.42, armor: 0.5, skills: ['重甲', '举盾', '护卫'], tip: '枪、高宠、牛皋' },
    { name: '金弹子', title: '双锤将', hp: 28, sp: 0.5, skills: ['震地', '不退', '锤对锤'], tip: '岳云、远程' },
    { name: '哈迷蚩', title: '金国军师', hp: 26, sp: 0.48, skills: ['召兵', '迷雾', '金牌'], tip: '远程集火、宗泽' },
    { name: '粘罕', title: '金国元帅', hp: 30, sp: 0.5, skills: ['号角', '抢粮', '狼牙箭'], tip: '王佐、牛皋减速' },
    { name: '兀术', title: '金国四太子', hp: 38, sp: 0.46, skills: ['拐子马', '开山斧', '金盾'], tip: '全阵容 + 精忠报国' },
  ];
  const SKILL_DESC = {
    重甲: '除了枪和高宠，别的只打出一半伤害', 举盾: '每 8 秒举盾 3 秒，正面打不动', 护卫: '半血叫来两个重甲护卫',
    震地: '每 10 秒震晕身边的字卡 2 秒', 不退: '骑兵撞不退他', 锤对锤: '岳云在场时停下对锤，岳云伤害 ×2',
    召兵: '每 12 秒召出一排兵和盾', 迷雾: '放迷雾，雾里字卡射程减半', 金牌: '他在场时朝中金牌落得快一倍',
    号角: '吹号让全场金兵加速', 抢粮: '打中城门抢走馒头', 狼牙箭: '射伤等级最高的字卡',
    拐子马: '从两头冲出一队快马', 开山斧: '劈一排格子，字卡降一级', 金盾: '半血和四分之一血各开一次金盾',
  };
  // 地图：path 是格子拐点（列, 行），从棋盘外进来、走到最后一格就是城门。
  // grid 每行 12 个字：'=' 路，'#' 荒地（铲一下开），'X' 山石（铲两下），'o' 开局可能是空地，'^' 高台（射程 +1），'~' 船格（只放远程），'W' 城墙（第 25 波塌成近路）
  const MAPS = [
    { name: '牛头山', unlock: 0, desc: 'S 形长山路，空地多，最适合新手',
      paths: [[[-1, 0], [10, 0], [10, 2], [1, 2], [1, 4], [11, 4]]],
      grid: ['===========#', '###oo##oo#=#', '#==========#', '#=#oo##oo###', '#===========', '############'] },
    { name: '爱华山', unlock: 10, desc: '上下两个入口，在中间汇合；山石要铲两下',
      paths: [[[-1, 1], [5, 1], [5, 3], [11, 3]], [[-1, 5], [5, 5], [5, 3]]],
      grid: ['##oo########', '======#XX###', '#oo##=X#oo##', '##ooX=======', '#oo#X=X##oo#', '======######'] },
    { name: '郾城', unlock: 15, desc: '平原短路，快马多一倍；高台射程 +1',
      paths: [[[-1, 3], [11, 3]]],
      grid: ['#^##^##^##^#', '#oo#oo#oo#o#', '#^#o##o#^###', '============', '##^#o##o#^##', '#o##oo##o###'] },
    { name: '黄天荡', unlock: 20, desc: '金兵坐船顺水来；船格只能放弓和远程英雄',
      paths: [[[-1, 1], [4, 1], [4, 4], [11, 4]]],
      grid: ['#oo#~~#~~###', '=====#oo#~~#', '#o~#=#~~#oo#', '#~~o=o#~~o##', '#oo#========', '##~~#oo#~~##'] },
    { name: '颍昌', unlock: 25, desc: '两条路通向两座城门，共用一份城门血',
      paths: [[[-1, 0], [5, 0], [5, 1], [11, 1]], [[-1, 5], [6, 5], [6, 4], [11, 4]]],
      grid: ['======#oo###', '#oo#o=======', '#o#oo#oo#o##', '##o#oo#oo#o#', '#o#oo#======', '=======##oo#'] },
    { name: '朱仙镇', unlock: 30, desc: '最终战场：第 25 波城墙塌出一条近路',
      paths: [[[-1, 1], [9, 1], [9, 4], [11, 4]], [[-1, 4], [9, 4]]], late: { path: 1, wave: 25 },
      grid: ['#oo#o##oo###', '==========##', '#oo#oo#o#=o#', '##o##oo#o=##', 'WWWWWWWWW===', '#oo#o##oo###'] },
  ];
  const BUFFS = [
    ['开局多 40 个馒头', (g) => { g.bun += 40; }], ['征兵价格不再上涨（十次以内）', (g) => { g.freeze = 10; }],
    ['送 2 把铲子', (g) => { g.giveCards.push('铲', '铲'); }], ['城门多 2 颗心', (g) => { g.hearts += 2; g.maxHearts += 2; }],
    ['所有弓射速 +25%', (g) => { g.mod.弓rate = 0.8; }], ['所有刀伤害 +30%', (g) => { g.mod.刀dmg = 1.3; }],
    ['枪多刺穿一个', (g) => { g.mod.枪pierce = 1; }], ['骑的击退翻倍', (g) => { g.mod.骑knock = 2; }],
    ['合成有 15% 直接升两级', (g) => { g.mod.double = 0.15; }], ['下次征兵必出英雄金字', (g) => { g.forceHero = 1; }],
    ['每波结束利息 10%', (g) => { g.mod.interest = 0.1; }], ['英雄攻击 +20%', (g) => { g.mod.hero = 1.2; }],
    ['手牌格 +1', (g) => { g.handMax += 1; }], ['敌人移速 -10%', (g) => { g.mod.foeSpd = 0.9; }],
    ['金牌预警多 1 秒', (g) => { g.mod.warn = 1; }], ['解开金牌只要一半次数', (g) => { g.mod.tap = 0.5; }],
  ];
  // 第 n 波（从 1 起）出哪些敌人
  function waveList(n, mapName) {
    const list = [], count = 6 + Math.floor(n / 3) + Math.min(6, n);
    const pool = ['兵'];
    if (n >= 3) pool.push('马'); if (n >= 6) pool.push('甲'); if (n >= 7) pool.push('盾'); if (n >= 8) pool.push('弩');
    for (let i = 0; i < count; i++) list.push(n <= 2 ? '兵' : pool[(i * 7 + n * 3) % pool.length]);
    if (mapName === '郾城') for (let i = 0; i < Math.floor(count / 3); i++) list.push('马');
    // boss 夹在队伍中间出场，前后都有兵护着
    if (n % 10 === 0) list.splice(Math.floor(list.length * 0.4), 0, 'BOSS');
    else if (n % 5 === 0) {
      const el = ['旗', '巫', '炮', '狼'], k = Math.floor(n / 10);
      list.push(n < 40 ? el[k % 4] : el[(n / 5) % 4]);
      if (n >= 40) list.push(el[(n / 5 + 1) % 4]);
    }
    return list;
  }
  // 所有出生入口共用绝对波次：普通兵、精英、boss、召兵均逐波增长，不在十波处重置。
  // 指数 1.125 管后期，再加每波 +2 的线性项，前期每波也能明显涨 3~5 点血（原 1.12 纯指数前十波每波只涨 1~2）。
  const waveHp = (n) => { const m = Math.max(1, n) - 1; return 11 * Math.pow(1.125, m) + 2 * m; };
  return { C, R, S, OX, OY, TROOP, LV_DMG, LV_RATE, MAX_LV, LV_COL, HEROES, FOES, BOSSES, SKILL_DESC, MAPS, BUFFS, waveList, waveHp };
})();
