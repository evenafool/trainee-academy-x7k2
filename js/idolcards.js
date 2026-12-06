// 偶像小卡（扭蛋抽到的）：NOVA、BLUEWAVE、主角和朋友們的插畫小卡
// 圖：assets/art/card/pc-<圖>.webp（tools/slice-cards.py 切的）；SR＝同一張圖加閃卡框、SSR＝特別版插畫
import * as store from './store.js';
import { esc, pick } from './util.js';

const P = (id, name, group, color) => ({ id, name, group, color });
export const IDOLS = [
  P('luna', '露娜', 'NOVA', '#6c4bd8'), P('hana', '哈娜', 'NOVA', '#f06595'), P('riri', '莉莉', 'NOVA', '#f59f00'),
  P('sena', '瑟娜', 'NOVA', '#4dabf7'), P('yuri', '柚莉', 'NOVA', '#20c997'),
  P('jun', '準', 'BLUEWAVE', '#364fc7'), P('taeo', '泰奧', 'BLUEWAVE', '#e8590c'), P('ray', '瑞', 'BLUEWAVE', '#1098ad'),
  P('hero', '我', '練習生', '#ff5fa2'), P('mina', '敏雅', '韓文老師', '#b48cff'), P('seoyun', '徐允', '練習生', '#ff8a3d'), P('leo', 'Leo', '練習生', '#3d8bff'),
];
// 抽到卡時，偶像用韓文跟你說的一句話（念給你聽）
export const IDOL_LINES = {
  luna: [['오늘도 화이팅!', '今天也加油！'], ['너는 빛나고 있어.', '你正在發光喔。']],
  hana: [['같이 춤춰요!', '一起跳舞吧！'], ['꽃처럼 예뻐요.', '像花一樣漂亮。']],
  riri: [['공부도 열심히!', '讀書也要認真！'], ['배고파요! 떡볶이 먹자!', '肚子餓了！去吃辣炒年糕吧！']],
  sena: [['꿈을 믿어요!', '相信夢想！'], ['하늘이 정말 예뻐요.', '天空真的好美。']],
  yuri: [['내일 또 만나요!', '明天見！'], ['행운을 빌어요!', '祝你好運！']],
  jun: [['포기하지 마!', '不要放棄！'], ['잘하고 있어.', '你做得很好。']],
  taeo: [['고마워요!', '謝謝你！'], ['같이 웃어요!', '一起笑吧！']],
  ray: [['같이 연습해요!', '一起練習吧！'], ['바다 보러 가요!', '去看海吧！']],
  hero: [['나도 할 수 있어!', '我也做得到！'], ['데뷔까지 화이팅!', '為了出道加油！']],
  mina: [['우리 친구 해요!', '我們當朋友吧！'], ['한국어 재미있지?', '韓文很有趣吧？']],
  seoyun: [['한 번 더!', '再一次！'], ['같이 뛰자!', '一起跑吧！']],
  leo: [['안녕! 반가워!', '嗨！很高興見到你！'], ['배고프다, 라면 먹자!', '好餓，吃泡麵吧！']],
};
export const idolLine = (c) => { const L = IDOL_LINES[c.m.id] || IDOL_LINES.hero; return L[Math.floor(Math.random() * L.length)]; };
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
