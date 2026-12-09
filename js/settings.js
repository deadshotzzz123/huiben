// 设置：四路音量（0~10：音乐 / 配音 / 音效 / 翻页声）、背景动效、自动翻页；记在 localStorage
const Settings = (() => {
  const KEY = 'huiben_settings';
  const DEF = { musicVol: 10, voiceVol: 10, sfxVol: 10, pageVol: 10, fx: true, autoTurn: true };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_) {}
  const s = { ...DEF, ...saved };
  function set(k, v) {
    if (s[k] === v) return;
    s[k] = v;
    localStorage.setItem(KEY, JSON.stringify(s));
    if (typeof Sound !== 'undefined') Sound.refresh();
  }
  return { get: (k) => s[k], set, vol: (k) => s[k] / 10 };
})();
