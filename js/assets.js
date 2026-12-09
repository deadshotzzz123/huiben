// 图片加载与精灵绘制
const Assets = (() => {
  const imgs = {};
  function load(src) {
    if (!imgs[src]) {
      const im = new Image();
      imgs[src] = { im, p: new Promise((res) => { im.onload = () => res(im); im.onerror = () => res(null); }) };
      im.src = src;
    }
    return imgs[src].p;
  }
  const get = (src) => { const e = imgs[src]; return e && e.im.complete && e.im.naturalWidth ? e.im : null; };

  function storySrcs(s) {
    const out = [s.cover];
    for (const p of s.pages) {
      if (p.img) out.push(p.img);
      else out.push(gameBg(p.game), ...(SPRITES[p.game] || []).map((m) => m.src));
    }
    return out;
  }
  // 小游戏背景图按约定放在 <源目录>/assets/img/g_<游戏>_bg.webp
  const gameBg = (gid) => `${SCRIPT.games[gid].base}assets/img/g_${gid}_bg.webp`;
  // 一起加载，回调进度 0~1。下完再在后台线程解码：大图第一次 drawImage 时就不用当场解码，翻进新画面不卡那一下
  async function loadAll(srcs, onProgress) {
    let n = 0;
    await Promise.all(srcs.map((s) => load(s).then((im) => im && im.decode().catch(() => {})).then(() => onProgress && onProgress(++n / srcs.length))));
  }

  // 缩略图：库、目录里的卡片只要小图。用 createImageBitmap 在后台线程缩成 400 宽，
  // 画卡片时就不用在主线程解码、缩放整张大图（切辑、进库不再卡那一下）
  const smalls = new WeakMap(), smallJobs = {};
  function loadSmall(src) {
    if (!smallJobs[src]) smallJobs[src] = load(src).then(async (im) => {
      if (!im) return;
      try {
        smalls.set(im, await createImageBitmap(im, { resizeWidth: 400, resizeHeight: Math.round((400 * im.naturalHeight) / im.naturalWidth), resizeQuality: 'medium' }));
      } catch (_) { await im.decode().catch(() => {}); }
    });
    return smallJobs[src];
  }
  async function loadSmalls(srcs, onProgress) {
    let n = 0;
    await Promise.all(srcs.map((s) => loadSmall(s).then(() => onProgress && onProgress(++n / srcs.length))));
  }
  const small = (im) => smalls.get(im) || im;

  const sprite = (gid, i) => { const m = SPRITES[gid][i]; return { ...m, img: get(m.src) }; };
  // 按高度缩放绘制精灵；锚点默认底边中点
  function draw(g, gid, i, x, y, h, o = {}) {
    const m = (SPRITES[gid] || [])[i], im = m && get(m.src);
    if (!im) return false;
    const s = h / m.h, w = m.w * s;
    g.save();
    g.translate(x, y);
    if (o.rot) g.rotate(o.rot);
    g.scale(o.flip ? -1 : 1, o.sy || 1);
    if (o.alpha !== undefined) g.globalAlpha *= o.alpha;
    g.drawImage(im, -w * (o.ax ?? 0.5), -h * (o.ay ?? 1), w, h);
    g.restore();
    return true;
  }

  return { load, get, storySrcs, loadAll, loadSmall, loadSmalls, small, sprite, draw, gameBg };
})();
