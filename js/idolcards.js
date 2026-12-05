// 偶像小卡（扭蛋抽到的）：NOVA、BLUEWAVE、主角和朋友們的插畫小卡
// 圖：assets/art/card/pc-<圖>.webp（tools/slice-cards.py 切的）；SR＝同一張圖加閃卡框、SSR＝特別版插畫
import * as store from './store.js';
import { esc, pick } from './util.js';

const P = (id, name, group, color) => ({ id, name, group, color });
export const IDOLS = [
  P('luna', '露娜', 'NOVA', '#6c4bd8'), P('hana', '哈娜', 'NOVA', '#f06595'), P('riri', '莉莉', 'NOVA', '#f59f00'),
  P('sena', '瑟娜', 'NOVA', '#4dabf7'), P('yuri', '柚莉', 'NOVA', '#20c997'),
  P('jun', '準', 'BLUEWAVE', '#364fc7'), P('taeo', '泰奧', 'BLUEWAVE', '#e8590c'), P('ray', '瑞', 'BLUEWAVE', '#1098ad'),
  P('hero', '我', '練習生', '#ff5fa2'), P('mina', '敏雅', '練習生', '#b48cff'), P('seoyun', '瑞允', '練習生', '#ff8a3d'), P('leo', 'Leo', '練習生', '#3d8bff'),
];
// SSR 特別版（有自己的插畫）
const SSR = ['luna', 'hana', 'riri', 'sena', 'yuri', 'hero'];

// 主題系列（普通卡）：同一個角色換造型
export const SERIES = [
  { id: 'base', name: '出道系列' },
  { id: 'school', name: '校服系列', who: ['luna', 'hana', 'riri', 'sena', 'yuri', 'hero', 'mina', 'seoyun', 'leo'] },
  { id: 'practice', name: '練習室系列', who: ['luna', 'hana', 'riri', 'sena', 'yuri', 'hero', 'mina', 'seoyun', 'leo'] },
];
const byId = (id) => IDOLS.find((x) => x.id === id);
export const IDOL_CARDS = [
  ...IDOLS.map((m) => ({ id: m.id, m, img: m.id, rarity: 'R', series: 'base' })),
  ...SERIES.filter((x) => x.who).flatMap((se) => se.who.map((w) => ({ id: `${w}-${se.id}`, m: byId(w), img: `${w}-${se.id}`, rarity: 'R', series: se.id }))),
  ...IDOLS.map((m) => ({ id: `${m.id}-sr`, m, img: m.id, rarity: 'SR', series: 'base' })),
  ...SSR.map((id) => { const m = IDOLS.find((x) => x.id === id); return { id: `${id}-ssr`, m, img: `${id}-ssr`, rarity: 'SSR', series: 'ssr' }; }),
];
export const idolCard = (id) => IDOL_CARDS.find((c) => c.id === id);

function owned() {
  const s = store.get();
  s.idols ??= {};
  return s.idols;
}
export const ownedIdols = () => owned();

// 抽一張：rarity 決定卡池；沒拿過的優先
// 本週主打系列：每週輪一個，R 卡有六成機會從主打系列出
export function featuredSeries(weekNo) { return SERIES[weekNo % SERIES.length]; }
export function drawIdol(rarity, featured) {
  let pool = IDOL_CARDS.filter((c) => c.rarity === rarity);
  if (rarity === 'R' && featured && Math.random() < 0.6) pool = pool.filter((c) => c.series === featured);
  const have = owned();
  const fresh = pool.filter((c) => !have[c.id]);
  const c = pick(fresh.length ? fresh : pool);
  const o = have[c.id] || { n: 0, at: Date.now() };
  o.n++;
  have[c.id] = o;
  return { ...c, isNew: o.n === 1 };
}

export function idolCardHTML(c, { locked = false, big = false } = {}) {
  if (!c) return '';
  return `<div class="ipc r-${c.rarity} ${locked ? 'locked' : ''} ${big ? 'big' : ''}" style="--mc:${c.m.color}">
    <img src="assets/art/card/pc-${c.img}.webp" alt="${esc(c.m.name)}" loading="lazy" onerror="this.onerror=null;this.src='assets/art/card/pc-${c.m.id}.webp'">
    ${c.rarity !== 'R' ? '<i class="ipc-holo" aria-hidden="true"></i>' : ''}
    <span class="ipc-rar">${c.rarity}</span>
    <span class="ipc-name"><b>${esc(c.m.name)}</b><small>${esc(c.series && c.series !== 'base' && c.series !== 'ssr' ? SERIES.find((x) => x.id === c.series).name : c.m.group)}</small></span>
  </div>`;
}
