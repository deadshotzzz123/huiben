// 各辑清单 + 按辑加载数据。index.html 是唯一入口，总览页按 VOLUMES 画卡片。
// 故事的文案、配音、插画、小游戏仍按做的时候放在 vol1/ vol2/ vol3/ 里（源目录），
// 一辑只是从这些源目录里挑故事排成的一份目录：stories 写 '源目录/故事 id'，按顺序就是目录顺序。
// 打开一辑时才加载用到的源目录的 script.js、sprites.js 和这些故事的 games/*.js，拼成这一辑的 SCRIPT。
const VOLUMES = [
  { dir: 'c1', title: '第一辑', short: '神话起源', sub: '十二个神话与起源传说', names: '大禹 · 女娲 · 年兽', cover: 'covers/c1.webp', music: 'vol1',
    // 大禹治水 十二生肖 盘古开天辟地 女娲造人 女娲补天 后羿射日 夸父逐日 精卫填海 年的传说 神农尝百草 百鸟朝凤 老鼠嫁女
    stories: ['vol1/s2', 'vol2/s8', 'vol1/s9', 'vol1/s8', 'vol1/s7', 'vol1/s3', 'vol1/s6', 'vol1/s4', 'vol1/s5', 'vol1/s10', 'vol1/s1', 'vol3/s18'] },
  { dir: 'c2', title: '第二辑', short: '神仙传说', sub: '十一个神仙与民间传说', names: '八仙 · 牛郎 · 嫦娥', cover: 'covers/c2.webp', music: 'vol2',
    // 八仙过海 大闹天宫 哪吒闹海 牛郎织女 沉香救母 白蛇传说 姜太公钓鱼 田螺姑娘 孟姜女哭长城 嫦娥奔月 鲤鱼跳龙门
    stories: ['vol2/s1', 'vol2/s4', 'vol2/s6', 'vol2/s7', 'vol2/s3', 'vol3/s10', 'vol3/s11', 'vol2/s9', 'vol3/s16', 'vol2/s2', 'vol3/s17'] },
  { dir: 'c3', title: '第三辑', short: '历史人物', sub: '八个历史与名著人物故事', names: '木兰 · 岳母 · 曹冲', cover: 'covers/c3.webp', music: 'vol3',
    // 木兰从军 黄香温席 司马光砸缸 岳母刺字 草船借箭 武松打虎 曹冲称象 高山流水
    stories: ['vol2/s5', 'vol3/s12', 'vol3/s4', 'vol3/s1', 'vol3/s7', 'vol3/s3', 'vol3/s8', 'vol3/s15'] },
  { dir: 'c4', title: '第四辑', short: '寓言成语', sub: '九个寓言与成语故事', names: '东郭 · 南郭 · 愚公', cover: 'covers/c4.webp', music: 'vol3',
    // 东郭先生和狼 叶公好龙 杯弓蛇影 狐假虎威 猴子捞月 滥竽充数 三个和尚 愚公移山 九色鹿
    stories: ['vol3/s6', 'vol3/s2', 'vol3/s9', 'vol3/s13', 'vol3/s14', 'vol3/s19', 'vol3/s5', 'vol2/s10', 'vol3/s20'] },
];
// 绘本总览页的背景（沿用最早第一辑的封面）
const HOME_COVER = 'vol1/assets/img/cover.webp';
// 绘本总览页的配乐（暂用第一辑封面曲 Shenyang）
const HOME_MUSIC = { src: 'vol1/audio/music/cover.mp3', title: 'Shenyang' };
// 各源目录的数据文件把自己挂到这两张表上：VOLUME_DATA.vol1 = {...}; VOLUME_SPRITES.vol1 = {...};
const VOLUME_DATA = {}, VOLUME_SPRITES = {};
// 当前打开的那一辑
let SCRIPT = null, SPRITES = null;

const Volumes = (() => {
  const scripts = {}, built = {};
  // 同一个文件只插一次，并发调用拿到同一个 promise。async=false：一批脚本并行下载、按插入顺序执行
  function script(src) {
    if (!scripts[src]) scripts[src] = new Promise((res, rej) => {
      const s = document.createElement('script');
      // 带上时间戳：浏览器里存着的旧版游戏脚本不会被拿来用，改完刷新就是新的
      s.src = src + '?t=' + Date.now(); s.async = false; s.onload = res; s.onerror = () => { delete scripts[src]; s.remove(); rej(new Error('加载失败 ' + src)); };
      document.head.appendChild(s);
    });
    return scripts[src];
  }
  // 拼一辑：故事 id 换成“源目录_原 id”（各源目录都有 s1），配乐 key 换成“源目录:key”（各源目录的 calm 不是同一首）
  function build(dir) {
    if (!built[dir]) built[dir] = (async () => {
      const V = VOLUMES.find((v) => v.dir === dir), refs = V.stories.map((r) => r.split('/'));
      const srcs = [...new Set(refs.map(([src]) => src))];
      await Promise.all(srcs.flatMap((src) => [script(`${src}/script.js`), script(`${src}/sprites.js`)]));
      // 各故事的小游戏文件一起下（files 按顺序执行，后面的文件往前面建好的对象上挂函数）
      const files = [];
      for (const [src, sid] of refs) {
        for (const p of VOLUME_DATA[src].stories.find((x) => x.id === sid).pages) {
          if (p.game) for (const f of VOLUME_DATA[src].games[p.game].files || [p.game]) files.push(script(`${src}/games/${f}.js`));
        }
      }
      await Promise.all(files);
      const out = { dir, title: V.title, volume: V.title, cover: V.cover, stories: [], games: {}, music: {}, sprites: {} };
      for (const [src, sid] of refs) {
        const D = VOLUME_DATA[src], s = D.stories.find((x) => x.id === sid);
        out.stories.push({ ...s, id: `${src}_${sid}`, src, sid, pages: s.pages.map((p) => (p.music ? { ...p, music: `${src}:${p.music}` } : p)) });
        for (const p of s.pages) {
          if (!p.game) continue;
          const gm = D.games[p.game];
          out.games[p.game] = { ...gm, base: D.base, music: `${src}:${gm.music}` };
          if (VOLUME_SPRITES[src] && VOLUME_SPRITES[src][p.game]) out.sprites[p.game] = VOLUME_SPRITES[src][p.game];
        }
        for (const k in D.music) out.music[`${src}:${k}`] = D.music[k];
      }
      const home = VOLUME_DATA[V.music] || VOLUME_DATA[refs[0][0]];
      out.music.cover = home.music.cover; out.music.calm = home.music.calm;
      return out;
    })().catch((e) => { delete built[dir]; throw e; });
    return built[dir];
  }
  async function load(dir) {
    SCRIPT = await build(dir);
    SPRITES = SCRIPT.sprites;
  }
  // 这一辑在目录 / 故事库 / 游戏库里要显示的图：故事封面 + 小游戏背景
  const thumbs = (B) => [B.cover, ...B.stories.map((s) => s.cover), ...Object.keys(B.games).map((gid) => `${B.games[gid].base}assets/img/g_${gid}_bg.webp`)];
  // 空闲时在后台把四辑的数据和缩略图依次预先下好，之后点进去、切辑就不用等；一张一张下，不跟前台抢带宽
  async function prefetch() {
    try {
      for (const v of VOLUMES) await build(v.dir);
      for (const v of VOLUMES) for (const src of thumbs(await build(v.dir))) await Assets.loadSmall(src);
    } catch (e) { console.warn('预加载中断', e); }
  }
  return { load, build, thumbs, prefetch };
})();
