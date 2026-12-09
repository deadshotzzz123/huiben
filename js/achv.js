// 成就系统
//   DEFS 每条：cat（类型）/ id / title / seal（印章字）/ desc；hidden: true 的没解锁前只显示“隐藏成就”。
//   有 progress() 的是进度成就：返回 [当前, 总数]，从存档算，够了就解锁；
//   没有 progress 的是事件成就：游戏结束、读完故事、打开某页时由下面的规则 hit(id) 直接解锁。
// 解锁时间记在 huiben_achv；局数、连胜、各游戏玩了几局等累计数据记在 huiben_achv_stats。
const Achv = (() => {
  const KEY = 'huiben_achv', SKEY = 'huiben_achv_stats';
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } };
  const got = load(KEY), S = load(SKEY);
  // streakG：这一串连胜里通关过的不同游戏（同一个游戏反复赢只算一个）
  const BLANK = () => ({ plays: 0, wins: 0, losses: 0, streak: 0, streakG: [], played: {}, lost: {}, lostRun: {}, libs: {} });
  for (const [k, v] of Object.entries(BLANK())) if (S[k] === undefined) S[k] = v;
  const saveS = () => localStorage.setItem(SKEY, JSON.stringify(S));

  // ---- 从存档里数 ----
  const R = (ref) => Book.rec[ref.replace('/', '_')] || {};
  const ALL = VOLUMES.flatMap((v) => v.stories);
  const readIn = (refs) => refs.filter((r) => R(r).read).length;
  const winIn = (refs) => refs.filter((r) => R(r).game === 'win').length;
  // 故事关的星：只有真通关（game === 'win'）才算；闯关游戏在挑战里重打第 1 关也算
  const starOf = (ref) => { const r = R(ref); return r.game === 'win' ? Math.max(r.stars || 0, r.lv?.[0] || 0) : 0; };
  const star3In = (refs) => refs.filter((r) => starOf(r) >= 3).length;
  // 闯关游戏：故事 + 关数
  const LV = {
    river: ['vol1/s2', 8], pins: ['vol3/s4', 10], wolf: ['vol3/s6', 9], scale: ['vol3/s8', 8], warm: ['vol3/s12', 10], sedan: ['vol3/s18', 10],
    sort: ['vol3/s20', 10], fishing: ['vol3/s11', 6], beads: ['vol3/s10', 2], memo: ['vol3/s15', 3], monks: ['vol3/s5', 2], wall: ['vol3/s16', 2],
  };
  const lvPassed = (gid, min = 1) => Math.min(LV[gid][1], (R(LV[gid][0]).lv || []).filter((s) => s >= min).length);
  const LV_TOTAL = Object.values(LV).reduce((a, [, n]) => a + n, 0);
  // 无限模式的最好成绩
  const BEST = {
    guard: () => R('vol2/s3').chBest || 0, ride: () => R('vol2/s5').chBest || 0, yuejia: () => R('vol3/s1').chBest || 0,
    dragon: () => R('vol3/s2').chBest || 0, monks: () => R('vol3/s5').lvStats?.[1]?.best || 0, wall: () => R('vol3/s16').lvStats?.[1]?.best || 0,
  };

  // ---- 定义 ----
  // 类型只用来写文档、分组定义；成就页按难度排
  const TYPES = { start: '入门', read: '阅读', game: '游戏', skill: '绝技', ch: '挑战', endless: '无尽', secret: '秘闻' };
  const P = (cat, id, title, seal, desc, progress, o) => ({ cat, id, title, seal, desc, progress, ...o });
  const E = (cat, id, title, seal, desc, o) => ({ cat, id, title, seal, desc, ...o });
  const vol = (i) => VOLUMES[i].stories;
  const volRead = (i, id, title, seal) => P('read', id, title, seal, `读完${VOLUMES[i].title}·${VOLUMES[i].short}的全部 ${vol(i).length} 个故事`, () => [readIn(vol(i)), vol(i).length]);
  const vol3s = (i, id, title, seal) => P('game', id, title, seal, `${VOLUMES[i].title}的 ${vol(i).length} 个小游戏全部拿到三星`, () => [star3In(vol(i)), vol(i).length]);
  const theme = (id, title, seal, what, refs) => P('read', id, title, seal, `读完${what}`, () => [readIn(refs), refs.length]);
  const tier = (id, title, seal, gid, n, what) => P('endless', id, title, seal, what.replace('{n}', n), () => [Math.min(BEST[gid](), n), n]);
  const lvAll = (id, title, seal, gid, what) => P('ch', id, title, seal, `${what}挑战的 ${LV[gid][1]} 关全部通过`, () => [lvPassed(gid), LV[gid][1]]);
  const HARD = ['vol1/s1', 'vol1/s5', 'vol1/s7', 'vol2/s8'];

  const DEFS = [
    // 入门：一上手就能拿到的几枚
    P('start', 'first_read', '开卷有益', '卷', '读完第一个故事', () => [Math.min(1, readIn(ALL)), 1]),
    P('start', 'first_play', '初出茅庐', '初', '第一次玩小游戏', () => [Math.min(1, S.plays), 1]),
    P('start', 'first_win', '旗开得胜', '胜', '第一次通关一个小游戏', () => [Math.min(1, winIn(ALL)), 1]),
    P('start', 'first_3', '三星高照', '星', '第一次在小游戏里拿到三颗星', () => [Math.min(1, star3In(ALL)), 1]),
    E('start', 'first_ch', '跃跃欲试', '挑', '第一次进入挑战模式'),
    P('start', 'libs', '翻箱倒柜', '库', '故事库和游戏库都打开看看', () => [Object.keys(S.libs).length, 2]),
    // 阅读
    P('read', 'read5', '手不释卷', '书', '读完 5 个故事', () => [Math.min(5, readIn(ALL)), 5]),
    P('read', 'read20', '学富五车', '学', '读完 20 个故事', () => [Math.min(20, readIn(ALL)), 20]),
    volRead(0, 'c1', '开天辟地', '壹'),
    volRead(1, 'c2', '各显神通', '贰'),
    volRead(2, 'c3', '青史留名', '叁'),
    volRead(3, 'c4', '言近旨远', '肆'),
    P('read', 'all', '博古通今', '全', `读完全部四辑 ${ALL.length} 个故事`, () => [readIn(ALL), ALL.length]),
    E('read', 'reread', '温故知新', '温', '把读过的故事再读一遍'),
    theme('t_animal', '百兽率舞', '兽', '十二生肖、狐假虎威、九色鹿等 10 个动物故事',
      ['vol2/s8', 'vol1/s1', 'vol3/s18', 'vol3/s17', 'vol3/s3', 'vol3/s8', 'vol3/s6', 'vol3/s13', 'vol3/s14', 'vol3/s20']),
    theme('t_women', '巾帼英雄', '巾', '女娲、精卫、木兰、嫦娥等女子的 8 个故事',
      ['vol1/s8', 'vol1/s7', 'vol1/s4', 'vol2/s5', 'vol2/s2', 'vol3/s16', 'vol3/s10', 'vol2/s9']),
    theme('t_filial', '孝感动天', '孝', '黄香温席、沉香救母、木兰从军、岳母刺字', ['vol3/s12', 'vol2/s3', 'vol2/s5', 'vol3/s1']),
    theme('t_wise', '足智多谋', '智', '司马光砸缸、草船借箭、曹冲称象、姜太公钓鱼', ['vol3/s4', 'vol3/s7', 'vol3/s8', 'vol3/s11']),
    theme('t_dragon', '龙的传人', '龙', '哪吒闹海、叶公好龙、鲤鱼跳龙门、十二生肖', ['vol2/s6', 'vol3/s2', 'vol3/s17', 'vol2/s8']),
    theme('t_water', '上善若水', '水', '大禹治水、精卫填海、八仙过海等 7 个与水有关的故事',
      ['vol1/s2', 'vol1/s4', 'vol2/s1', 'vol2/s6', 'vol3/s10', 'vol3/s4', 'vol3/s14']),
    theme('t_sun', '日月同辉', '日', '后羿射日、夸父逐日、嫦娥奔月、猴子捞月', ['vol1/s3', 'vol1/s6', 'vol2/s2', 'vol3/s14']),
    theme('t_love', '情比金坚', '情', '牛郎织女、白蛇传说、孟姜女哭长城、田螺姑娘', ['vol2/s7', 'vol3/s10', 'vol3/s16', 'vol2/s9']),
    theme('t_hero', '英雄本色', '英', '后羿射日、武松打虎、哪吒闹海、大闹天宫、木兰从军', ['vol1/s3', 'vol3/s3', 'vol2/s6', 'vol2/s4', 'vol2/s5']),
    theme('t_fest', '四时佳节', '节', '年的传说、十二生肖、牛郎织女、嫦娥奔月、老鼠嫁女', ['vol1/s5', 'vol2/s8', 'vol2/s7', 'vol2/s2', 'vol3/s18']),
    // 游戏：通关、星星、局数
    P('game', 'win10', '小有所成', '成', '通关 10 个小游戏', () => [Math.min(10, winIn(ALL)), 10]),
    P('game', 'win20', '渐入佳境', '渐', '通关 20 个小游戏', () => [Math.min(20, winIn(ALL)), 20]),
    P('game', 'win40', '游刃有余', '游', `通关全部 ${ALL.length} 个小游戏`, () => [winIn(ALL), ALL.length]),
    P('game', 'star30', '星星点点', '点', '小游戏累计拿到 30 颗星', () => [Math.min(30, ALL.reduce((a, r) => a + starOf(r), 0)), 30]),
    P('game', 'star60', '星罗棋布', '罗', '小游戏累计拿到 60 颗星', () => [Math.min(60, ALL.reduce((a, r) => a + starOf(r), 0)), 60]),
    vol3s(0, 'v1_3', '鬼斧神工', '鬼'),
    vol3s(1, 'v2_3', '神通广大', '神'),
    vol3s(2, 'v3_3', '文韬武略', '韬'),
    vol3s(3, 'v4_3', '深入浅出', '深'),
    P('game', 'all_3', '登峰造极', '极', `全部 ${ALL.length} 个小游戏都拿到三星`, () => [star3In(ALL), ALL.length]),
    E('game', 'first_try', '一鸣惊人', '鸣', '第一次玩某个小游戏就拿到三星'),
    E('game', 'streak5', '势如破竹', '竹', '连续通关 5 个不同的小游戏，中间一局不输'),
    P('game', 'same10', '熟能生巧', '熟', '同一个小游戏玩满 10 局', () => [Math.min(10, Math.max(0, ...Object.values(S.played))), 10]),
    P('game', 'plays50', '乐此不疲', '乐', '累计玩 50 局小游戏', () => [Math.min(50, S.plays), 50]),
    P('game', 'played', '雨露均沾', '均', `${ALL.length} 个小游戏每个都玩过`, () => [Math.min(ALL.length, Object.keys(S.played).filter((k) => !k.includes('#')).length), ALL.length]),
    P('game', 'lose20', '百折不挠', '折', '累计输掉 20 局，还在接着玩', () => [Math.min(20, S.losses), 20]),
    E('game', 'comeback', '屡败屡战', '屡', '同一个小游戏连输 3 局后，终于通关'),
    // 绝技：各个小游戏里的花式玩法
    E('skill', 'feed_ch', '有求必应', '应', '分果子挑战：喂饱 30 只鸟儿，一颗心都没丢'),
    E('skill', 'sun_all', '百步穿杨', '杨', '射太阳：一箭都不落空，射落九个太阳'),
    E('skill', 'sun_last', '孤注一掷', '孤', '射太阳：用最后一支箭射落最后一个太阳'),
    E('skill', 'stone_close', '千钧一发', '钧', '衔石填海：只剩不到 10 秒时填满大海'),
    E('skill', 'nian_ch', '万无一失', '万', '赶年兽挑战：年兽一只没溜走，孩子一个没吓着'),
    E('skill', 'run_single', '脚踏实地', '踏', '逐日奔跑：一次二段跳都不用，拿到三星'),
    E('skill', 'run_thirst', '绝处逢生', '绝', '逐日奔跑：渴到不足一成，仍然追上太阳'),
    E('skill', 'simon_ch', '过目不忘', '忘', '炼五彩石挑战：7 轮一次都不记错'),
    E('skill', 'trace_fast', '巧夺天工', '巧', '捏泥人：15 秒内捏好三个泥人'),
    E('skill', 'slash_chain', '快刀斩乱麻', '刀', '劈开混沌：一口气连劈 4 团混沌'),
    E('skill', 'herbs_poison', '以身试毒', '毒', '辨百草：只剩一颗心，仍然辨完百草'),
    E('skill', 'merge_thrift', '精打细算', '算', '八宝合一：放下不超过 50 件宝物就合出宝葫芦'),
    E('skill', 'rhythm_fc', '一气呵成', '呵', '月光琴音：一个音符都不漏，弹完整首曲子'),
    E('skill', 'rhythm_perfect', '余音绕梁', '梁', '月光琴音：一局弹出 60 个“完美”'),
    E('skill', 'guard_full', '固若金汤', '固', '守护山道：城门一点没掉血就守住全部 5 波'),
    E('skill', 'palace_split', '分身有术', '分', '金棒闹天宫：场上同时有 3 颗仙丹在飞'),
    E('skill', 'palace_nohit', '金刚不坏', '刚', '金棒闹天宫：一颗心都没丢就打光天砖'),
    E('skill', 'ride_nohit', '所向披靡', '披', '策马边关：毫发无伤跑完全程'),
    E('skill', 'ride_rush', '横冲直撞', '冲', '策马边关：一局里冲锋 3 次'),
    E('skill', 'ring_multi', '一箭双雕', '雕', '乾坤圈：一圈打中 2 个敌人'),
    E('skill', 'bridge_chain', '珠联璧合', '珠', '连星搭鹊桥：一笔连起 10 颗星'),
    E('skill', 'zodiac_ch', '自力更生', '自', '生肖排排队挑战：一次“移出”都不用就消完全部牌'),
    E('skill', 'zodiac_fast', '争分夺秒', '速', '生肖排排队挑战：拿到三星（一次“移出”都不用），并且 10 分钟内消完全部牌'),
    E('skill', 'clues_clean', '明察秋毫', '察', '提灯找线索：一次都没点错就找齐'),
    E('skill', 'clues_fast', '眼疾手快', '疾', '提灯找线索：20 秒内找齐全部线索'),
    E('skill', 'dig_fast', '雷厉风行', '雷', '一担一担搬走山：还剩 30 秒以上就搬够'),
    E('skill', 'yuejia_kills', '以一当十', '当', '岳家军守城：一局消灭 200 个敌兵'),
    E('skill', 'dragon_shy', '敬而远之', '敬', '真龙来了：一次都不抓叶公，长到 10 节'),
    E('skill', 'dragon_chase', '穷追不舍', '追', '真龙来了：一局抓住叶公 3 次'),
    E('skill', 'tiger_nohit', '降龙伏虎', '伏', '景阳冈打虎：一下都没挨打就打倒老虎'),
    E('skill', 'monks_perfect', '恰到好处', '恰', '齐心救火第 1 关：每一跳都正中跳台'),
    E('skill', 'wolf_min', '算无遗策', '策', '围住大灰狼：不用提示，以最少的步数围住狼'),
    E('skill', 'arrows_combo', '满载而归', '载', '草船借箭：连续接住 50 支箭'),
    E('skill', 'scale_exact', '分毫不差', '毫', '曹冲称大象：不用提示，一次就称对'),
    E('skill', 'spot_clean', '火眼金睛', '睛', '杯里有蛇吗：不点错、不用提示，找出全部不同'),
    E('skill', 'fish_steady', '稳操胜券', '稳', '愿者上钩：九成五以上的时间都把鱼框在竹框里'),
    E('skill', 'warm_clean', '一往无前', '往', '暖暖凉席第 6 关以后：不撤回、不用提示就铺满一关'),
    E('skill', 'beasts_clean', '虚张声势', '虚', '狐假虎威：吓退全部动物，一次都没露馅'),
    E('skill', 'hang_perfect', '环环相扣', '环', '猴子捞月：一局里 8 次完美接手'),
    E('skill', 'memo_perfect', '心有灵犀', '灵', '知音翻翻乐：一轮里最多翻错两次'),
    E('skill', 'wall_tight', '严丝合缝', '严', '砌长城第 1 关：只用 16 块砖砌好 5 段'),
    E('skill', 'leap_clean', '鱼跃龙门', '跃', '跳龙门：一跳一座台，15 跳直上龙门'),
    E('skill', 'sedan_opt', '运筹帷幄', '筹', '花轿出门：不用提示，以最少的步数推出花轿'),
    E('skill', 'maze_all', '一网打尽', '网', '南郭先生溜了：一支竽的工夫连送 4 个看守回去'),
    E('skill', 'maze_peace', '溜之大吉', '溜', '南郭先生溜了：一个看守都不碰就溜出宫'),
    // 挑战
    E('ch', 'ch_first', '更上一层楼', '楼', '第一次在挑战模式里过关'),
    P('ch', 'ch_hard', '百炼成钢', '钢', '分果子、赶年兽、炼五彩石、生肖排排队的挑战都拿到三星',
      () => [HARD.filter((r) => (R(r).chStars || 0) >= 3).length, HARD.length]),
    P('ch', 'lv30', '过关斩将', '关', '闯关挑战累计通过 30 关', () => [Math.min(30, Object.keys(LV).reduce((a, k) => a + lvPassed(k), 0)), 30]),
    P('ch', 'lv_all', '身经百战', '百', `通过全部 ${LV_TOTAL} 个闯关关卡`, () => [Object.keys(LV).reduce((a, k) => a + lvPassed(k), 0), LV_TOTAL]),
    P('ch', 'lv_3', '精益求精', '精', '把一个闯关游戏的每一关都打到三星',
      () => [Math.max(...Object.keys(LV).map((k) => (lvPassed(k, 3) >= LV[k][1] ? 1 : 0))), 1]),
    lvAll('lv_river', '因势利导', '导', 'river', '疏通河道'),
    lvAll('lv_pins', '急中生智', '急', 'pins', '拔销救伙伴'),
    lvAll('lv_wolf', '瓮中捉鳖', '瓮', 'wolf', '围住大灰狼'),
    lvAll('lv_scale', '权衡轻重', '衡', 'scale', '曹冲称大象'),
    lvAll('lv_warm', '冬温夏凊', '席', 'warm', '暖暖凉席'),
    lvAll('lv_sedan', '喜气洋洋', '喜', 'sedan', '花轿出门'),
    lvAll('lv_sort', '五光十色', '彩', 'sort', '九色归鹿'),
    lvAll('lv_fishing', '愿者上钩', '钩', 'fishing', '愿者上钩'),
    // 无尽：无限模式的阶段目标
    tier('guard1', '坚守阵地', '守', 'guard', 10, '守护山道无限模式守住 {n} 波'),
    tier('guard2', '寸土不让', '寸', 'guard', 20, '守护山道无限模式守住 {n} 波'),
    tier('guard3', '万夫莫开', '夫', 'guard', 25, '守护山道无限模式守住 {n} 波'),
    tier('ride1', '一骑绝尘', '骑', 'ride', 60, '策马边关无限模式坚持 {n} 秒'),
    tier('ride2', '马不停蹄', '马', 'ride', 150, '策马边关无限模式坚持 {n} 秒'),
    tier('ride3', '日行千里', '千', 'ride', 300, '策马边关无限模式坚持 {n} 秒'),
    tier('yuejia1', '精忠报国', '忠', 'yuejia', 10, '岳家军守城无限模式守住 {n} 波'),
    tier('yuejia2', '还我河山', '河', 'yuejia', 20, '岳家军守城无限模式守住 {n} 波'),
    tier('yuejia3', '气吞山河', '吞', 'yuejia', 30, '岳家军守城无限模式守住 {n} 波'),
    tier('dragon1', '龙飞凤舞', '飞', 'dragon', 20, '真龙来了无限模式龙身长到 {n} 节'),
    tier('dragon2', '神龙摆尾', '尾', 'dragon', 30, '真龙来了无限模式龙身长到 {n} 节'),
    tier('monks1', '步步高升', '升', 'monks', 30, '齐心救火无限挑战跳到 {n} 分'),
    tier('monks2', '平步青云', '云', 'monks', 60, '齐心救火无限挑战跳到 {n} 分'),
    tier('monks3', '扶摇直上', '摇', 'monks', 100, '齐心救火无限挑战跳到 {n} 分'),
    tier('wall1', '添砖加瓦', '砖', 'wall', 10, '砌长城无限挑战砌好 {n} 段'),
    tier('wall2', '众志成城', '城', 'wall', 20, '砌长城无限挑战砌好 {n} 段'),
    P('endless', 'endless_all', '无穷无尽', '穷', '六个无限模式都留下成绩', () => [Object.values(BEST).filter((f) => f() > 0).length, 6]),
    // 秘闻：隐藏成就
    E('secret', 'skip', '另辟蹊径', '径', '跳过一个小游戏，直接往下听故事', { hidden: true }),
    E('secret', 'browse', '走马观花', '观', '在故事库里只看故事、不玩游戏，读完一个故事', { hidden: true }),
    E('secret', 'trace_slow', '慢工出细活', '慢', '花一分钟以上慢慢捏完三个泥人', { hidden: true }),
    E('secret', 'late', '大器晚成', '晚', '在一个小游戏里输过 5 局以后，拿到三星', { hidden: true }),
    E('secret', 'marathon', '废寝忘食', '寝', '一口气读故事、玩游戏 30 分钟', { hidden: true }),
    P('secret', 'meta', '功德圆满', '圆', '解锁其他全部成就', () => [DEFS.filter((d) => d.id !== 'meta' && got[d.id]).length, DEFS.length - 1]),
  ];
  // 难度 1~5（1 一上手就能拿，5 要下大功夫）；DEFS 按难度重排，同一档保持上面的顺序
  const DIFF = [
    ['first_play', 'first_read', 'first_win', 'libs', 'first_3', 'first_ch', 'reread', 'skip', 'browse'],
    ['read5', 'win10', 't_filial', 't_wise', 't_dragon', 't_sun', 't_love', 'ch_first', 'first_try', 'comeback',
      'trace_fast', 'trace_slow', 'sun_last', 'ring_multi', 'ride_rush', 'dragon_chase', 'ride1', 'monks1', 'wall1', 'dragon1'],
    ['read20', 't_hero', 't_fest', 't_water', 't_women', 't_animal', 'c1', 'c2', 'c3', 'c4', 'win20', 'star30', 'streak5', 'same10', 'plays50', 'lose20', 'late',
      'stone_close', 'herbs_poison', 'merge_thrift', 'palace_split', 'palace_nohit', 'ride_nohit', 'clues_clean', 'clues_fast', 'dig_fast',
      'dragon_shy', 'tiger_nohit', 'spot_clean', 'beasts_clean', 'maze_peace', 'sun_all', 'run_single', 'slash_chain', 'guard_full',
      'scale_exact', 'warm_clean', 'wall_tight', 'memo_perfect', 'lv_fishing', 'guard1', 'yuejia1'],
    ['all', 'win40', 'star60', 'played', 'v1_3', 'v2_3', 'v3_3', 'v4_3', 'feed_ch', 'nian_ch', 'simon_ch', 'zodiac_ch', 'zodiac_fast', 'rhythm_fc', 'rhythm_perfect',
      'yuejia_kills', 'arrows_combo', 'hang_perfect', 'monks_perfect', 'wolf_min', 'sedan_opt', 'fish_steady', 'leap_clean',
      'lv30', 'lv_3', 'lv_river', 'lv_pins', 'lv_wolf', 'lv_scale', 'lv_warm', 'lv_sedan', 'lv_sort', 'guard2', 'ride2', 'yuejia2', 'monks2',
      'endless_all', 'marathon'],
    ['all_3', 'ch_hard', 'lv_all', 'run_thirst', 'bridge_chain', 'maze_all', 'guard3', 'ride3', 'yuejia3', 'dragon2', 'monks3', 'wall2', 'meta'],
  ];
  DIFF.forEach((ids, k) => ids.forEach((id) => { const d = DEFS.find((x) => x.id === id); if (d) d.lv = k + 1; }));
  DEFS.forEach((d, i) => { d.lv = d.lv || 3; d.ord = i; });
  DEFS.sort((a, b) => a.lv - b.lv || a.ord - b.ord);
  const BY = Object.fromEntries(DEFS.map((d) => [d.id, d]));

  // ---- 事件规则：(这一局的游戏状态, { win, ch, stars, i }) → 要解锁的 id（可以是数组，假值跳过） ----
  // 普通小游戏在 Book.gameOver 之后看 st.game
  const GAME = {
    feed: (s, c) => c.win && c.ch && s.lives >= 3 && 'feed_ch',
    sun: (s, c) => c.win && [!s.misses && 'sun_all', !s.left && 'sun_last'],
    stone: (s, c) => c.win && s.time < 10 && 'stone_close',
    nian: (s, c) => c.win && c.ch && !s.escaped && s.lives >= 3 && 'nian_ch',
    run: (s, c) => c.win && [c.stars >= 3 && !s.dbl && 'run_single', s.minThirst < 10 && 'run_thirst'],
    simon: (s, c) => c.win && c.ch && !s.fails && 'simon_ch',
    trace: (s, c) => c.win && [s.elapsed < 15 && 'trace_fast', s.elapsed > 60 && 'trace_slow'],
    slash: (s) => s.maxChain >= 4 && 'slash_chain',
    herbs: (s, c) => c.win && s.lives === 1 && 'herbs_poison',
    merge: (s, c) => c.win && s.drops <= 50 && 'merge_thrift',
    rhythm: (s, c) => [c.win && !s.miss && 'rhythm_fc', s.perfect >= 60 && 'rhythm_perfect'],
    guard: (s, c) => c.win && !c.ch && s.gate >= s.gateMax && 'guard_full',
    palace: (s, c) => [s.maxBalls >= 3 && 'palace_split', c.win && s.lives >= 3 && 'palace_nohit'],
    ride: (s, c) => [c.win && !c.ch && s.lives >= 3 && 'ride_nohit', s.rushes >= 3 && 'ride_rush'],
    ring: (s) => s.bestMulti >= 2 && 'ring_multi',
    bridge: (s) => s.best >= 10 && 'bridge_chain',
    zodiac: (s, c) => c.win && c.ch && [s.helps >= 2 && 'zodiac_ch', c.stars >= 3 && Math.floor(s.used) <= 600 && 'zodiac_fast'],
    clues: (s, c) => c.win && [!s.wrong && 'clues_clean', s.time > 55 && 'clues_fast'],
    dig: (s, c) => c.win && s.time > 30 && 'dig_fast',
    yuejia: (s) => s.G?.kills >= 200 && 'yuejia_kills',
    dragon: (s, c) => [c.win && !c.ch && !s.caught && 'dragon_shy', s.caught >= 3 && 'dragon_chase'],
    tiger: (s, c) => c.win && !s.hits && 'tiger_nohit',
    arrows: (s) => s.best >= 50 && 'arrows_combo',
    spot: (s, c) => c.win && !s.wrong && !s.hints && 'spot_clean',
    beasts: (s, c) => c.win && !s.hits && 'beasts_clean',
    hang: (s) => s.perfects >= 8 && 'hang_perfect',
    leap: (s, c) => c.win && s.jumps <= 15 && 'leap_clean',
    maze: (s, c) => [s.maxEat >= 4 && 'maze_all', c.win && !s.sent && 'maze_peace'],
  };
  // 闯关游戏在每一关打完时看这一关的状态 ls
  const LEVEL = {
    monks: (l, c) => c.win && c.i === 0 && l.perfects >= 8 && l.perfects === l.cur && 'monks_perfect',
    wolf: (l, c) => c.win && !l.hints && l.s.turn <= l.lv.min && 'wolf_min',
    scale: (l, c) => c.win && !l.hints && !l.wrong && 'scale_exact',
    fishing: (l, c) => c.win && l.tracked / Math.max(0.001, l.fighting) >= 0.95 && 'fish_steady',
    warm: (l, c) => c.win && c.i >= 5 && !l.undos && !l.hints && 'warm_clean',
    memo: (l, c) => c.win && l.flips <= l.cards.length + 4 && 'memo_perfect',
    wall: (l, c) => c.win && c.i === 0 && l.pieces <= 16 && 'wall_tight',
    sedan: (l, c) => c.win && !l.hints && l.s.m <= l.L.opt && 'sedan_opt',
  };

  let dirty = false;
  function hit(id) {
    if (!id || got[id] || !BY[id]) return;
    got[id] = Date.now(); queue.push(BY[id]); dirty = true;
  }
  const hitAll = (r) => [].concat(r || []).forEach(hit);
  const run = (fn, ...a) => { try { hitAll(fn && fn(...a)); } catch (e) { console.warn('achv rule', e); } };

  // 记一局：win = true / false；无限模式传 null（不算输赢，不断连胜）
  function count(key, win, stars, first) {
    S.plays++; S.played[key] = (S.played[key] || 0) + 1;
    if (win === true) {
      S.wins++; S.streak++;
      const gid = key.split('#')[0];
      if (!S.streakG.includes(gid)) S.streakG.push(gid);
      if ((S.lostRun[key] || 0) >= 3) hit('comeback');
      if (stars >= 3 && first) hit('first_try');
      if (stars >= 3 && (S.lost[key] || 0) >= 5) hit('late');
      if (S.streakG.length >= 5) hit('streak5');
      S.lostRun[key] = 0;
    } else if (win === false) {
      S.losses++; S.streak = 0; S.streakG = [];
      S.lost[key] = (S.lost[key] || 0) + 1; S.lostRun[key] = (S.lostRun[key] || 0) + 1;
    }
    saveS();
  }
  // Book.gameOver 之后：had = 这一局之前这个游戏有没有玩出过结果
  function onGame(win, had) {
    const st = Book.st, gid = st.gid, gs = st.game || {}, endless = st.challenge && Games[gid]?.challenge?.endless;
    const first = !had && !S.played[gid];
    count(gid, endless ? null : win, st.stars, first);
    // 闯关游戏的花式成就在 onLevel 里看
    if (!Games[gid]?.levels) {
      run(GAME[gid], gs, { win, ch: st.challenge, stars: st.stars });
      if (win && st.challenge && !endless) hit('ch_first');
    }
    check();
  }
  // 闯关外壳每打完一关：故事关的局数由 onGame 记，这里只记挑战里的关
  function onLevel(gst, win) {
    const gid = Book.st.gid, i = gst.i;
    if (!gst.story) {
      const key = `${gid}#${i}`;
      count(key, win, gst.got, !S.played[key]);
      if (win && i > 0) hit('ch_first');
    }
    if (gst.ls) run(LEVEL[gid], gst.ls, { win, i, stars: gst.got });
    check();
  }
  function onRead(again, browse) {
    if (again) hit('reread');
    if (browse) hit('browse');
    check();
  }
  function event(name) {
    if (name === 'challenge') hit('first_ch');
    else if (name === 'skip') hit('skip');
    else if (name.startsWith('lib_')) { S.libs[name.slice(4)] = 1; saveS(); }
    check();
  }

  const queue = [];
  let cur = null;
  function check() {
    for (const d of DEFS) {
      if (got[d.id] || !d.progress) continue;
      const [n, total] = d.progress();
      if (n >= total) { got[d.id] = Date.now(); queue.push(d); dirty = true; }
    }
    if (dirty) { localStorage.setItem(KEY, JSON.stringify(got)); dirty = false; }
  }
  function reset() {
    for (const k in got) delete got[k];
    for (const k in S) delete S[k];
    Object.assign(S, BLANK());
    localStorage.removeItem(KEY); localStorage.removeItem(SKEY);
    queue.length = 0; cur = null; sess = 0;
  }
  // 列表用：带上进度和解锁时间
  const list = () => DEFS.map((d) => {
    const [n, total] = d.progress ? d.progress() : [got[d.id] ? 1 : 0, 1];
    return { ...d, n: Math.min(n, total), total, at: got[d.id] || 0 };
  });
  const count_ = () => DEFS.filter((d) => got[d.id]).length;
  // ?achvtest 弹一张普通卡，?achvtest=5 弹一张极难金卡
  const demo = (lv) => queue.push(DEFS.find((d) => d.lv === (lv === 5 ? 5 : 1)));

  // 连续读玩的时长（不存档，关掉页面就重新算）
  let sess = 0;
  const ACTIVE = ['title', 'page', 'end', 'gameIntro', 'game', 'gameWin', 'gameFail'];
  function tick(dt) {
    if (got.marathon || Book.st.paused || !ACTIVE.includes(Book.st.mode)) return;
    sess += Math.min(dt, 0.5);
    if (sess >= 1800) { hit('marathon'); check(); }
  }
  // ---- 右下角弹卡：滑入 → 停留 → 滑出；一下解锁 4 个以上（比如老存档第一次打开）合成一张 ----
  const TW = 410, TH = 100, IN = 0.4, STAY = 4.6, OUT = 0.45, STAY5 = 6.4;
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  function drawToast(g, dt) {
    tick(dt);
    if (!cur && queue.length) {
      // 极难成就单独弹，不并进“一口气解锁”那张
      const i5 = queue.findIndex((x) => x.lv === 5);
      let d = i5 >= 0 ? queue.splice(i5, 1)[0] : queue.shift();
      if (d.lv !== 5 && queue.filter((x) => x.lv !== 5).length >= 3) {
        const all = [d, ...queue.filter((x) => x.lv !== 5)], names = all.slice(0, 4).map((x) => x.title).join('、');
        for (let j = queue.length - 1; j >= 0; j--) if (queue[j].lv !== 5) queue.splice(j, 1);
        d = { seal: '成', title: `一口气解锁 ${all.length} 项成就`, desc: names + (all.length > 4 ? ' 等' : '') };
      }
      cur = { d, t: 0 };
      Sound.sfx.gong(); Sound.sfx.sparkle();
    }
    if (!cur) return;
    cur.t += dt;
    const t = cur.t, d = cur.d, stay = d.lv === 5 ? STAY5 : STAY;
    if (t > IN + stay + OUT) { cur = null; return; }
    const k = t < IN ? ease(t / IN) : t < IN + stay ? 1 : 1 - ease((t - IN - stay) / OUT);
    if (d.lv === 5) return drawLegend(g, d, t, k);
    const W = Book.W, H = Book.H, x = W - TW - 26, y = H - TH - 26 + (1 - k) * (TH + 40);
    g.save();
    g.globalAlpha = Math.min(1, k * 1.5);
    g.shadowColor = 'rgba(20,12,6,0.45)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
    const bg = g.createLinearGradient(x, y, x + TW, y + TH);
    bg.addColorStop(0, '#33261c'); bg.addColorStop(1, '#221912');
    g.fillStyle = bg;
    g.beginPath(); g.roundRect(x, y, TW, TH, 8); g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(232,192,122,0.85)'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(x + 0.5, y + 0.5, TW - 1, TH - 1, 8); g.stroke();
    g.strokeStyle = 'rgba(232,192,122,0.25)'; g.lineWidth = 1;
    g.beginPath(); g.roundRect(x + 5, y + 5, TW - 10, TH - 10, 5); g.stroke();
    // 刚弹出时一道金光扫过
    const sw = (t - IN * 0.6) / 0.9;
    if (sw > 0 && sw < 1) {
      g.save(); g.beginPath(); g.roundRect(x, y, TW, TH, 8); g.clip();
      const sx = x - 120 + sw * (TW + 240), sh = g.createLinearGradient(sx - 60, 0, sx + 60, 0);
      sh.addColorStop(0, 'rgba(255,230,170,0)'); sh.addColorStop(0.5, 'rgba(255,230,170,0.22)'); sh.addColorStop(1, 'rgba(255,230,170,0)');
      g.fillStyle = sh; g.fillRect(sx - 60, y, 120, TH);
      g.restore();
    }
    const tw = TW - 104 - 18;
    UI.seal(g, d.seal, x + 54, y + TH / 2, 60, { rot: -0.06, alpha: 1 });
    UI.text(g, d.hidden ? '隐藏成就已解锁' : '成就已解锁', x + 104, y + 25, 16, { color: '#e8c07a', align: 'left', spacing: 2 });
    UI.text(g, d.title, x + 104, y + 54, UI.fit(g, d.title, 28, tw, 18), { color: '#f8f0dc', align: 'left' });
    UI.text(g, d.desc, x + 104, y + 81, UI.fit(g, d.desc, 15, tw, 11), { color: '#bfae92', align: 'left' });
    g.restore();
  }
  // 极难成就的金卡：外圈金光呼吸、印章背后光芒旋转、边框流光、反复扫光、金粉上飘
  const LW = 470, LH = 118;
  const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  function drawLegend(g, d, t, k) {
    const W = Book.W, H = Book.H, x = W - LW - 26, y = H - LH - 26 + (1 - k) * (LH + 40);
    const cx = x + 62, cy = y + LH / 2, pulse = 0.5 + 0.5 * Math.sin(t * 4);
    const card = () => { g.beginPath(); g.roundRect(x, y, LW, LH, 10); };
    g.save();
    g.globalAlpha = Math.min(1, k * 1.5);
    g.shadowColor = `rgba(255,200,80,${0.55 + 0.35 * pulse})`; g.shadowBlur = 28 + 14 * pulse;
    const bg = g.createLinearGradient(x, y, x + LW, y + LH);
    bg.addColorStop(0, '#3d2a14'); bg.addColorStop(0.5, '#2a1c0e'); bg.addColorStop(1, '#3d2a14');
    g.fillStyle = bg; card(); g.fill();
    g.shadowBlur = 0; g.shadowColor = 'transparent';
    // 光芒 + 光晕
    g.save(); card(); g.clip();
    g.translate(cx, cy); g.rotate(t * 0.6);
    const rg = g.createLinearGradient(0, 0, 150, 0);
    rg.addColorStop(0, 'rgba(255,215,120,0.45)'); rg.addColorStop(1, 'rgba(255,215,120,0)');
    g.fillStyle = rg;
    for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(150, -16); g.lineTo(150, 16); g.closePath(); g.fill(); }
    g.restore();
    const halo = g.createRadialGradient(cx, cy, 0, cx, cy, 70);
    halo.addColorStop(0, `rgba(255,230,150,${0.5 + 0.2 * pulse})`); halo.addColorStop(1, 'rgba(255,230,150,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(cx, cy, 70, 0, Math.PI * 2); g.fill();
    // 流光边框 + 内框 + 四角菱
    const o = (t * 0.35) % 1, bd = g.createLinearGradient(x, y, x + LW, y + LH);
    bd.addColorStop(0, '#9a6a1c'); bd.addColorStop(o, '#fff2c0'); bd.addColorStop(Math.min(1, o + 0.12), '#e8b84a'); bd.addColorStop(1, '#9a6a1c');
    g.strokeStyle = bd; g.lineWidth = 3; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, LW - 3, LH - 3, 10); g.stroke();
    g.strokeStyle = 'rgba(255,220,140,0.45)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x + 7, y + 7, LW - 14, LH - 14, 6); g.stroke();
    g.fillStyle = '#ffe39a';
    for (const [px, py] of [[x + 7, y + 7], [x + LW - 7, y + 7], [x + 7, y + LH - 7], [x + LW - 7, y + LH - 7]]) {
      g.beginPath(); g.moveTo(px, py - 5); g.lineTo(px + 5, py); g.lineTo(px, py + 5); g.lineTo(px - 5, py); g.closePath(); g.fill();
    }
    // 每 1.6 秒扫一道光
    const sw = (t % 1.6) / 0.9;
    if (sw < 1) {
      g.save(); card(); g.clip();
      const sx = x - 120 + sw * (LW + 240), sh = g.createLinearGradient(sx - 60, 0, sx + 60, 0);
      sh.addColorStop(0, 'rgba(255,230,170,0)'); sh.addColorStop(0.5, 'rgba(255,236,180,0.38)'); sh.addColorStop(1, 'rgba(255,230,170,0)');
      g.fillStyle = sh; g.fillRect(sx - 60, y, 120, LH);
      g.restore();
    }
    // 金印：先垫深底，镂空的字才不透出背后的光芒
    g.save(); g.translate(cx, cy); g.rotate(-0.06); g.fillStyle = '#2a1a0a';
    g.beginPath(); g.roundRect(-33, -33, 66, 66, 10); g.fill(); g.restore();
    UI.seal(g, d.seal, cx, cy, 66, { rot: -0.06, alpha: 1, color: '#e0aa3e' });
    // 文案
    const tx = x + 122, tw = LW - 122 - 20;
    UI.text(g, d.hidden ? '极难隐藏成就 · 已解锁' : '极难成就 · 已解锁', tx, y + 27, 17, { color: '#ffe39a', align: 'left', spacing: 2 });
    g.save(); g.shadowColor = 'rgba(255,200,90,0.8)'; g.shadowBlur = 12;
    UI.text(g, d.title, tx, y + 62, UI.fit(g, d.title, 32, tw, 20), { color: '#fbe3a0', align: 'left' });
    g.restore();
    UI.text(g, d.desc, tx, y + 95, UI.fit(g, d.desc, 15, tw, 11), { color: '#d8c090', align: 'left' });
    // 金粉
    for (let i = 0; i < 26; i++) {
      const life = (t + hash(i) * 3) % 3, r = 1.5 + hash(i + 50) * 2.5;
      const px = x + hash(i + 100) * LW, py = y + LH - life * (30 + hash(i + 150) * 40) - hash(i + 200) * 20;
      g.save(); g.globalAlpha *= Math.sin(Math.PI * life / 3); g.translate(px, py); g.rotate(t * 2 + i);
      g.fillStyle = i % 3 ? '#ffe08a' : '#fff8e0';
      g.beginPath(); g.moveTo(0, -r * 2); g.lineTo(r * 0.5, 0); g.lineTo(0, r * 2); g.lineTo(-r * 0.5, 0); g.closePath(); g.fill();
      g.rotate(Math.PI / 2); g.fill();
      g.restore();
    }
    g.restore();
  }

  return { DEFS, TYPES, check, reset, list, count: count_, demo, drawToast, onGame, onLevel, onRead, event, has: (id) => !!got[id] };
})();
