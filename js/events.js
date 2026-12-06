// 每日／每週活動：今日扭蛋、連續打卡火焰＋補簽卡、每日一句、今日幸運色、本週主題、週日成果卡
import { WORDS, LEVELS } from './course.js';
import { DECKS } from './data.js';
import { dayStr, ic, esc, pick, shuffle, speak as say, confetti, sparkleAt, flyText, listenOnce, speechMatches, sttOK } from './util.js';
import { sfx } from './sound.js';
import { avatarState, PIECES, ITEMS, OUTFITS, DEFAULT_WEAR, isUnlocked, myLookSVG, avatarHTML, CARD_BOX } from './avatar.js';
import * as store from './store.js';
import { drawIdol, idolCardHTML, idolCard, featuredSeries, idolLine } from './idolcards.js';

const today = () => store.today();
// 用日期算出固定的亂數：同一天每個人看到一樣的題目／幸運色
const hash = (str) => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const dayNo = () => Math.floor(Date.parse(today() + 'T00:00:00') / 864e5);

function ev() {
  const s = store.get();
  s.ev ??= { tickets: 1 }; // 一開始送 1 張補簽卡
  s.ev.tickets ??= 0;
  s.ev.weeks ??= {};
  return s.ev;
}

// 週一當一週的開始
export function weekStart(offset = 0) {
  const d = new Date(today() + 'T00:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ───────── 本週主題 ─────────
const THEMES = [
  { id: 'food', name: '美食週', icon: 'heart', desc: '吃吃喝喝學單字', color: '#ff9f7a' },
  { id: 'travel', name: '旅遊週', icon: 'map', desc: '帶著單字去首爾', color: '#7ac8ff' },
  { id: 'school', name: '校園週', icon: 'book', desc: '教室裡的大小事', color: '#9fd77a' },
  { id: 'idol', name: '追星週', icon: 'mic', desc: '應援、舞台、見面會', color: '#ff8fc8' },
  { id: 'friend', name: '友情週', icon: 'chat', desc: '跟好友一起練', color: '#c59cff' },
];
const WEEK_GOAL = 5;
export const weekTheme = () => THEMES[Math.floor((Date.parse(weekStart() + 'T00:00:00') / 864e5 + 3) / 7) % THEMES.length];
const weekSessions = () => (store.get().history || []).filter((h) => h.t === 'session' && h.day >= weekStart() && !/扭蛋|幸運色|本週主題|番外|挑戰書|季節|典禮/.test(h.title || '')).length;

// ───────── 今日幸運色：只挑你已經有的衣服顏色，保證穿得到 ─────────
const COLORS = [
  { id: 'pink', name: '粉紅', re: /粉|蜜桃|櫻/, hex: '#ff8fc8' },
  { id: 'purple', name: '紫色', re: /紫|丁香|薰衣草/, hex: '#b48cff' },
  { id: 'white', name: '白色', re: /白/, hex: '#f4f4f8' },
  { id: 'black', name: '黑色', re: /黑/, hex: '#3a3550' },
  { id: 'red', name: '紅色', re: /紅(?!鞋帶)|格子/, hex: '#ff6b7a' },
  { id: 'blue', name: '藍色', re: /藍|牛仔|水手/, hex: '#6fb4ff' },
  { id: 'yellow', name: '黃色', re: /黃|檸檬|星星/, hex: '#ffd25e' },
];
export function luckyColor() {
  const have = PIECES.filter(isUnlocked);
  const ok = COLORS.filter((c) => have.some((p) => c.re.test(p.name)));
  const list = ok.length ? ok : COLORS;
  return list[hash('lucky' + today()) % list.length];
}
// 現在身上看得到的衣服名稱：整套造型看套裝說明；自己搭配時，空著的部位算預設那件
function wornNames() {
  const a = avatarState();
  if (a.outfit && a.outfit !== 'fan') { const o = OUTFITS.find((x) => x.id === a.outfit); return o ? [o.name, o.desc] : []; }
  const w = { ...DEFAULT_WEAR, ...(a.wear || {}) };
  return Object.values(w).map((id) => [...PIECES, ...ITEMS].find((x) => x.id === id)?.name).filter(Boolean);
}
function wearingLucky(c) { return wornNames().some((n) => c.re.test(n)); }

// ───────── 每日一句 ─────────
let SENTS = null;
function dailySentence() {
  SENTS ??= Object.values(WORDS).flatMap((w) => (w.scenes || []).filter((x) => x.en && x.ko && x.zh));
  return SENTS[hash('sent' + today()) % SENTS.length];
}
// 本機模擬「今天有幾位練習生完成」：隨時間慢慢往上加
const crowd = () => { const h = new Date().getHours() * 60 + new Date().getMinutes(); return 800 + (hash('crowd' + today()) % 900) + Math.round(h * 2.3); };

// ───────── 連續打卡＋補簽卡 ─────────
function streakNow() {
  const s = store.get();
  if (!s.lastDay) return 0;
  return s.lastDay === today() || s.lastDay === dayStr(-1) ? s.streak : 0;
}
// 昨天斷掉（最後打卡是前天）＋有補簽卡 → 可以救回來
export const canRescue = () => { const s = store.get(); return s.streak > 0 && s.lastDay === dayStr(-2) && ev().tickets > 0; };
function rescue() {
  const s = store.get();
  if (!canRescue()) return false;
  ev().tickets--;
  s.lastDay = dayStr(-1);
  store.save();
  return true;
}

// ───────── 今日扭蛋 ─────────
const cardPool = () => DECKS.flatMap((d) => d.items.map((_, i) => `${d.id}:${i}`));
function rollGacha() {
  const streak = Math.min(streakNow(), 7);
  const r = Math.random() - streak * 0.02; // 連續打卡越久，越容易抽到好東西
  if (r < 0.06) return { kind: 'card', rarity: 'SSR' };
  if (r < 0.2) return { kind: 'card', rarity: 'SR' };
  if (r < 0.34) return { kind: 'ticket' };
  if (r < 0.52) return { kind: 'card', rarity: 'R' };
  if (r < 0.75) return { kind: 'xp', xp: 50 };
  return { kind: 'xp', xp: 20 };
}
function drawGacha() {
  const e = ev();
  if (e.gacha === today()) return null;
  const s = store.get();
  const prize = rollGacha();
  e.gacha = today();
  if (prize.kind === 'card') { const c = drawIdol(prize.rarity, featuredSeries(weekIdx()).id); prize.idol = c.id; prize.isNew = c.isNew; }
  if (prize.kind === 'ticket') e.tickets++;
  e.lastPrize = prize;
  store.addProgress(prize.kind === 'xp' ? prize.xp : 10, null, { title: '今日扭蛋' });
  return prize;
}

export const gachaReady = () => ev().gacha !== today();
// 首頁「活動」按鈕上的數字：今天還能領幾樣
export function eventsPending() {
  const e = ev();
  const d = today();
  return (e.gacha !== d) + (e.sentence !== d) + (e.lucky !== d) + (canRescue() ? 1 : 0) + (weekReady() ? 1 : 0) + (weekendOpen() && !(e.extras || {})[weekStart()] ? 1 : 0) + (season() && !(e.seasons || {})[season().id + new Date().getFullYear()] ? 1 : 0);
}
const weekReady = () => weekSessions() >= WEEK_GOAL && !ev().weeks[weekStart()];

// ───────── 本週成果卡 ─────────
function weekReport() {
  const s = store.get();
  const w0 = weekStart();
  const t0 = Date.parse(w0 + 'T00:00:00');
  const h = (s.history || []).filter((x) => x.day >= w0);
  const says = h.filter((x) => x.t === 'say' || x.t === 'answer');
  const ok = says.filter((x) => x.ok).length;
  return {
    days: new Set(h.map((x) => x.day)).size,
    sessions: h.filter((x) => x.t === 'session').length,
    says: says.length,
    acc: says.length ? Math.round((ok / says.length) * 100) : 0,
    xp: h.reduce((a, x) => a + (x.xp || 0), 0),
    cards: (s.cards || []).filter((c) => c.at >= t0).length + (s.collection || []).filter((c) => (c.at || 0) >= t0).length,
    words: Object.keys(s.course?.learned || {}).length,
    streak: streakNow(),
  };
}


// ───────── 週末限定番外（週五～週日開放，每週一集）─────────
const EXTRAS = [
  { id: 'x1', title: '宿舍的宵夜時間', img: 'story-b3', lines: [
    ['mina', '噓——大家都睡了嗎？', '쉿— 다들 자요?'], ['leo', '我帶了泡麵！三人份！', '라면 가져왔어요!'], ['seoyun', '練習生不能吃宵夜啦……', '연습생은 야식 안 돼요…'],
    ['me', '一口就好，一口！', '한 입만요!'], ['mina', '那……我也一口。', '그럼… 나도 한 입.'], ['seoyun', '……給我一雙筷子。', '…젓가락 주세요.'] ] },
  { id: 'x2', title: '練習室的怪聲音', img: 'story-b6', lines: [
    ['leo', '你們有沒有聽到……音樂自己在響？', '음악 소리 들려요?'], ['me', '凌晨三點，練習室沒人啊！', '새벽 세 시인데!'], ['mina', '我、我們去看看……', '가, 가 볼까요…'],
    ['seoyun', '門開了——', '문이 열렸어요—'], ['leo', '……是忘記關的手機鬧鐘。', '…휴대폰 알람이었어요.'], ['me', '嚇死我了啦！', '깜짝이야!'] ] },
  { id: 'x3', title: '偷偷準備的生日驚喜', img: 'story-b9', lines: [
    ['mina', '今天是 Seoyun 的生日，蛋糕藏好了嗎？', '케이크 숨겼어요?'], ['me', '藏在衣櫃裡！', '옷장에 숨겼어요!'], ['leo', '她回來了！快關燈！', '불 꺼요!'],
    ['seoyun', '咦？怎麼這麼暗……', '어? 왜 이렇게 어두워요…'], ['me', '生日快樂！', '생일 축하해요!'], ['seoyun', '你們……我要哭了啦。', '나 울 것 같아요.'] ] },
  { id: 'x4', title: '第一次自己搭地鐵', img: 'story-b12', lines: [
    ['me', '去弘大要搭幾號線？', '홍대는 몇 호선이에요?'], ['mina', '二號線！綠色的那條。', '2호선이요! 초록색.'], ['leo', '等等，我們好像坐反方向了……', '반대 방향인 것 같아요…'],
    ['seoyun', '沒關係，下一站換車！', '다음 역에서 갈아타요!'], ['me', '交通卡要記得嗶喔。', '교통카드 찍어요.'], ['mina', '迷路也是一種冒險！', '길 잃는 것도 모험이에요!'] ] },
  { id: 'x5', title: '雨天的便利商店', img: 'story-b15', lines: [
    ['leo', '下大雨了，雨傘賣完了！', '우산이 다 팔렸어요!'], ['me', '那我們一起撐這一把吧。', '같이 써요.'], ['mina', '四個人一把傘？', '네 명이 우산 하나?'],
    ['seoyun', '擠一擠就好！', '꼭 붙어요!'], ['leo', '我的肩膀全濕了……', '어깨 다 젖었어요…'], ['me', '可是好好笑！', '그래도 너무 웃겨요!'] ] },
];
const WHO = { me: '我', mina: '敏雅', leo: 'Leo', seoyun: '瑞允' };
export const weekendOpen = () => [0, 5, 6].includes(new Date(today() + 'T00:00:00').getDay());
const weekIdx = () => Math.floor(Date.parse(weekStart() + 'T00:00:00') / 864e5 / 7);
export const weekendExtra = () => EXTRAS[weekIdx() % EXTRAS.length];

// ───────── 節奏 40 音週排行（本機模擬對手）─────────
const SONG_IDS = ['v1', 'c1', 'c2', 'v2'];
const SONG_NAME = { v1: '모음 노래', c1: '자음 노래', c2: '된소리 노래', v2: '이중 모음 노래' };
export const weekSong = () => SONG_IDS[weekIdx() % SONG_IDS.length];
const RIVALS = ['星星練習生', '小熊軟糖', '추추', 'Hana', '月亮兔', '跳跳虎'];
function ranking(my) {
  const wk = weekStart();
  const list = RIVALS.map((n, i) => ({ name: n, score: 3000 + (hash(wk + n) % 9000) + i * 120 }));
  list.push({ name: store.get().profile?.name || '我', score: my, me: true });
  return list.sort((a, b) => b.score - a.score);
}

// ───────── 季節限定 ─────────
export function season() {
  const d = new Date(today() + 'T00:00:00');
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  if (md >= 1201 && md <= 1231) return { id: 'xmas', name: '聖誕季', icon: 'gift', desc: '首頁下雪了！聖誕限定徽章' };
  if (md >= 120 && md <= 220) return { id: 'lunar', name: '新年季', icon: 'fire', desc: '紅燈籠掛起來！新年限定徽章' };
  if (md >= 910 && md <= 1005) return { id: 'moon', name: '秋夕季', icon: 'star', desc: '韓國中秋的大月亮！秋夕限定徽章' };
  if (md >= 320 && md <= 420) return { id: 'sakura', name: '櫻花季', icon: 'heart', desc: '首頁飄櫻花！櫻花限定徽章' };
  return null;
}
export function seasonHTML() {
  const se = season();
  if (!se) return '';
  return `<div class="gl-season s-${se.id}" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>`;
}

// ───────── 出道進度＋典禮 ─────────
const STEPS = [
  { p: 10, name: '練習生登錄', sub: '正式成為練習生！' },
  { p: 25, name: '第一次月末評價', sub: '評審說：「進步很多！」' },
  { p: 50, name: '出道組候補', sub: '你被選進出道組了！' },
  { p: 75, name: '出道曲錄音', sub: '你的聲音被錄進歌裡了' },
  { p: 100, name: '出道舞台', sub: '燈光亮起，這是你的舞台！' },
];
export function debutProgress() {
  const c = store.get().course?.cleared || {};
  const done = LEVELS.filter((l) => c[l.id]).length;
  return { done, total: LEVELS.length, pct: Math.round((done / LEVELS.length) * 100) };
}
// 首頁呼叫：剛跨過新的里程碑就辦一場典禮
export function checkDebut() {
  const e = ev();
  e.debut ??= 0;
  const { pct } = debutProgress();
  const step = [...STEPS].reverse().find((x) => pct >= x.p && x.p > e.debut);
  if (!step) return;
  e.debut = step.p;
  store.addProgress(step.p === 100 ? 300 : 50, null, { title: `出道典禮・${step.name}` });
  showCeremony(step);
}
function showCeremony(step) {
  document.querySelector('dialog.ev-cere')?.remove();
  const box = document.createElement('dialog');
  box.className = 'ev-cere';
  box.innerHTML = `<div class="evc-stage"><i class="evc-light l1"></i><i class="evc-light l2"></i><i class="evc-light l3"></i>
    <div class="evc-me">${avatarHTML()}</div>
    <div class="evc-t"><small>DEBUT ROAD ${step.p}%</small><b>${step.name}</b><p>${step.sub}</p></div>
    <button type="button" class="ev-go">${ic('star')}<b>收下 +${step.p === 100 ? 300 : 50}</b></button></div>`;
  document.body.append(box);
  box.querySelector('button').onclick = () => box.close();
  box.addEventListener('close', () => box.remove(), { once: true });
  if (box.showModal) box.showModal(); else box.setAttribute('open', '');
  sfx('reward');
  confetti(120, box);
}



// ───────── 扭蛋鑰匙：答對 3 題韓文才能轉（優先出學過的字）─────────
const KEYS_NEED = 3;
function keyState() { const e = ev(); if (e.keys?.day !== today()) e.keys = { day: today(), n: 0 }; return e.keys; }
// 鑰匙來源：每日一句、穿幸運色各 1 把；其餘用答韓文題補（最多 3 把）
const keySrc = () => { const e = ev(); const d = today(); return { sent: e.sentence === d, lucky: e.lucky === d, quiz: keyState().n }; };
export const keysHave = () => { const k = keySrc(); return Math.min(KEYS_NEED, k.quiz + (k.sent ? 1 : 0) + (k.lucky ? 1 : 0)); };
function keyQuestion(wrongQ) {
  // 錯題本有東西：七成機會從錯題本出，答對就幫你消掉一次
  const wq = Object.keys(store.get().wrong || {}).length && Math.random() < 0.7 && wrongQ?.();
  if (wq && wq.options?.length) return { wrong: wq.key, ko: wq.prompt, tag: wq.tag, opts: wq.options, zh: wq.options[wq.answer], say: wq.speakAfter };
  const learned = Object.keys(store.get().course?.learned || {});
  const all = Object.entries(WORDS).filter(([, w]) => w.ko && w.zh);
  const pool = all.filter(([id]) => learned.includes(id));
  const [id, w] = pick(pool.length >= 4 ? pool : all);
  const wrong = shuffle(all.filter(([x, y]) => x !== id && y.zh !== w.zh)).slice(0, 2).map(([, y]) => y.zh);
  return { id, ko: w.ko, kr: w.kr, zh: w.zh, opts: shuffle([w.zh, ...wrong]), say: { text: w.ko, lang: 'ko-KR' } };
}

// ───────── 扭蛋開獎儀式：扭蛋掉出來 → 搖一搖 → 點開 → 閃光＋獎品 ─────────
function gachaCeremony(p, prizeHTML, done) {
  const rare = p.kind === 'card' && p.rarity !== 'R';
  const tier = p.rarity === 'SSR' ? 'ssr' : rare ? 'sr' : 'n';
  const card = p.kind === 'card' ? idolCard(p.idol) : null;
  const line = card ? idolLine(card) : null;
  const box = document.createElement('dialog');
  box.className = `ev-gc t-${tier}`;
  box.innerHTML = `<div class="gc-stage">
      <i class="gc-rays"></i>
      <div class="gc-cap" role="button" tabindex="0" aria-label="打開扭蛋">
        <img class="gc-closed" src="assets/art/icons/${rare ? 'gacha-rare' : 'gacha-capsule'}.webp" alt="" onerror="this.replaceWith(Object.assign(document.createElement('b'),{className:'gc-ball'}))">
      </div>
      <p class="gc-tip">點一下打開！</p>
      <div class="gc-prize" hidden>${prizeHTML(p)}${line ? `<button type="button" class="gc-line" lang="ko">${ic('speaker')}<span><b>${esc(line[0])}</b><small>${esc(line[1])}</small></span></button>` : ''}</div>
      <button type="button" class="ev-go gc-ok" hidden>${ic('heart')}<b>收下</b></button>
    </div>`;
  document.body.append(box);
  if (box.showModal) box.showModal(); else box.setAttribute('open', '');
  sfx('tap');
  const cap = box.querySelector('.gc-cap');
  let opened = false;
  const open = () => {
    if (opened) return;
    opened = true;
    cap.classList.add('burst');
    box.classList.add('opened');
    sfx('reward');
    setTimeout(() => {
      cap.innerHTML = `<img src="assets/art/icons/gacha-open.webp" alt="" onerror="this.remove()">`;
      box.querySelector('.gc-tip').hidden = true;
      box.querySelector('.gc-prize').hidden = false;
      box.querySelector('.gc-ok').hidden = false;
      if (line) { setTimeout(() => say(line[0], 'ko-KR', 0.8), 700); box.querySelector('.gc-line').onclick = () => say(line[0], 'ko-KR', 0.8); }
      confetti(tier === 'ssr' ? 140 : tier === 'sr' ? 80 : 45, box);
      const r = cap.getBoundingClientRect();
      sparkleAt(r.left + r.width / 2, r.top + r.height / 2, tier === 'n' ? 10 : 22);
      if (tier !== 'n') setTimeout(() => sfx('reward'), 400);
    }, 450);
  };
  cap.onclick = open;
  cap.onkeydown = (k) => { if (k.key === 'Enter' || k.key === ' ') open(); };
  setTimeout(open, 5000); // 不點也會自己打開
  box.querySelector('.gc-ok').onclick = () => box.close();
  box.addEventListener('close', () => { box.remove(); done(); }, { once: true });
}

// ───────── 頁面 ─────────
export function renderEvents($app, { backBar, cardHTML, speak, toast, wrongQ }) {
  const s = store.get();
  const e = ev();
  const d = today();
  // 測試模式（#/events/test）：每次進來都重置今天的扭蛋和鑰匙，可以一直抽
  if (location.hash === '#/events/test' && e.gacha === d && !renderEvents.keep) { e.gacha = null; e.keys = null; store.save(); }
  renderEvents.keep = false;
  const streak = streakNow();
  const lucky = luckyColor();
  const wearing = wearingLucky(lucky);
  // 穿對幸運色：一進活動頁就自動給鑰匙＋應援值（不用再自己按領取）
  let luckyJust = false;
  if (wearing && e.lucky !== d) { e.lucky = d; store.addProgress(40, null, { title: '今日幸運色' }); luckyJust = true; }
  if (luckyJust) setTimeout(() => toast(`穿對幸運色「${lucky.name}」！拿到 🔑＋40`), 300);
  const sent = dailySentence();
  const theme = weekTheme();
  const wk = weekSessions();
  const rep = weekReport();
  const xt = weekendExtra();
  const wkOpen = weekendOpen();
  const xtDone = (e.extras ||= {})[weekStart()];
  const song = weekSong();
  const myBest = e.rweek?.week === weekStart() ? e.rweek[song] || 0 : 0;
  const rank = ranking(myBest);
  const myRank = rank.findIndex((x) => x.me) + 1;
  const se = season();
  const dp = debutProgress();
  const nextStep = STEPS.find((x) => x.p > dp.pct);
  const isSun = new Date(d + 'T00:00:00').getDay() === 0;
  const gotPrize = e.gacha === d ? e.lastPrize : null;
  const prizeHTML = (p) => !p ? '' : p.kind === 'card' ? `<div class="ev-prize-card">${idolCardHTML(idolCard(p.idol))}</div><b>${p.isNew ? '<em class="ev-new">NEW</em>' : ''}${esc(idolCard(p.idol)?.m.name || '')}的 ${p.rarity} 偶像小卡！</b>`
    : p.kind === 'ticket' ? `<div class="ev-ticket big">${ic('fire')}</div><b>補簽卡 ×1</b>` : `<div class="ev-xp">${ic('heart')}<b>+${p.xp}</b></div><b>應援值 +${p.xp}</b>`;
  // 火焰：7 天一排，今天亮或等著亮
  const flames = Array.from({ length: 7 }, (_, i) => {
    const off = i - 6;
    const day = dayStr(off);
    // 連續打卡範圍內的每一天都亮（含補簽卡救回的那天）
    const last = s.lastDay === d ? 0 : s.lastDay === dayStr(-1) ? -1 : null;
    const inStreak = last !== null && off <= last && off > last - streak;
    const on = inStreak || (s.history || []).some((h) => h.day === day && h.t === 'session');
    return `<i class="ev-fl ${on ? 'on' : ''} ${off === 0 ? 'today' : ''}">${ic('fire')}<small>${['日', '一', '二', '三', '四', '五', '六'][new Date(day + 'T00:00:00').getDay()]}</small></i>`;
  }).join('');


  // ───── 磁磚：一眼看到每個活動的狀態，點開才看細節（底部滑出）─────
  const TILES = [
    { g: 'day', k: 'sent', icon: 'speaker', name: '每日一句', val: e.sentence === d ? '🔑 拿到了' : '+🔑 +20', hot: e.sentence !== d, tint: '#e6dcff' },
    { g: 'day', k: 'lucky', icon: 'closet', name: '幸運色', val: e.lucky === d ? '🔑 拿到了' : `${lucky.name}・+🔑`, hot: e.lucky !== d && wearing, sw: lucky.hex, tint: `color-mix(in srgb, ${lucky.hex} 28%, #fff)` },
    { g: 'week', k: 'week', icon: theme.icon, name: theme.name, val: `${Math.min(wk, WEEK_GOAL)}／${WEEK_GOAL}`, hot: weekReady(), tint: `color-mix(in srgb, ${theme.color} 30%, #fff)` },
    { g: 'week', k: 'extra', icon: wkOpen ? 'book' : 'lock', name: '週末番外', val: !wkOpen ? '週五開' : xtDone ? '看完 ✓' : 'NEW', hot: wkOpen && !xtDone, lock: !wkOpen, tint: '#ffe0ee' },
    { g: 'week', k: 'rank', icon: 'ko', name: '節奏排行', val: myBest ? `第 ${myRank} 名` : '去打歌', hot: false, tint: '#dcefff' },
    ...(se ? [{ g: 'week', k: 'season', icon: se.icon, name: se.name, val: (e.seasons || {})[se.id + new Date().getFullYear()] ? '已收藏' : '徽章', hot: !(e.seasons || {})[se.id + new Date().getFullYear()], tint: '#e0f4ff' }] : []),
    { g: 'me', k: 'debut', icon: 'trophy', name: '出道之路', val: `${dp.pct}%`, hot: false, tint: '#fff1c4' },
    { g: 'me', k: 'report', icon: 'medal', name: '本週報告', val: isSun ? '今天！' : '看看', hot: isSun, tint: '#f4e6ff' },
  ];
  $app.innerHTML = `
  <section class="ev">
    ${backBar('#/home', '活動', ic('medal'))}

    <article class="ev-card ev-gacha ${gotPrize ? 'done' : ''}">
      <h2>${ic('gift')} 今日扭蛋 <small>集滿 3 把🔑 轉 1 次・本週主打：${featuredSeries(weekIdx()).name}</small></h2>
      <div class="ev-machine" aria-hidden="true">
        <img class="ev-mc-img" src="assets/art/icons/gacha-machine.webp" alt="" onerror="this.remove()">
        <div class="ev-mc-css"><div class="ev-globe">${['#ff8fc8', '#b48cff', '#7ac8ff', '#ffd25e', '#9fd77a', '#ff9f7a'].map((c, i) => `<i style="--c:${c};--i:${i}"></i>`).join('')}</div>
        <div class="ev-base"><span class="ev-knob"></span><span class="ev-slot"></span></div></div>
      </div>
      <div class="ev-prize" id="evPrize">${prizeHTML(gotPrize)}</div>
      ${gotPrize ? (location.hash === '#/events/test' ? `<button type="button" class="ev-go" onclick="location.reload()">${ic('star')}<b>測試：再抽一次</b></button>` : '<p class="ev-note">明天再來抽！</p>') : `
      <div class="ev-keys">${Array.from({ length: KEYS_NEED }, (_, i) => `<i class="${i < keysHave() ? 'on' : ''}">🔑</i>`).join('')}</div>
      <ul class="ev-rule">
        <li class="${keySrc().sent ? 'ok' : ''}" data-open="sent">${ic('speaker')}<b>每日一句</b><span>${keySrc().sent ? '✓ 🔑' : '+🔑'}</span></li>
        <li class="${keySrc().lucky ? 'ok' : ''}" data-open="lucky">${ic('closet')}<b>穿幸運色</b><span>${keySrc().lucky ? '✓ 🔑' : '+🔑'}</span></li>
        <li class="${keySrc().quiz ? 'ok' : ''}">${ic('ko')}<b>答對韓文題</b><span>每題 +🔑</span></li>
      </ul>
      ${keysHave() >= KEYS_NEED ? `<button type="button" class="ev-go glow" id="evSpin">${ic('star')}<b>轉一下</b></button>` : `<p class="ev-keys-t">還差 ${KEYS_NEED - keysHave()} 把鑰匙・直接答題最快！</p><div class="ev-quiz" id="evQuiz"></div>`}`}
      <div class="ev-g-streak">
        <div class="ev-gs-h">${ic('fire')}<b>連續打卡 ${streak} 天</b><span class="ev-tickets">${ic('fire')} 補簽卡 ×${e.tickets}</span></div>
        <div class="ev-flames">${flames}</div>
        <p class="ev-luck ${streak >= 2 ? '' : 'dim'}">${streak >= 2 ? `連續 ${streak} 天：稀有卡機率 UP` : '連續打卡越多天，越容易抽到稀有卡'}</p>
        ${canRescue() ? `<button type="button" class="ev-go warn" id="evRescue">${ic('fire')}<b>用補簽卡救回 ${s.streak} 天火焰</b></button>` : ''}
      </div>
    </article>

    ${[['day', 'fire', '每日任務', '做完拿🔑轉扭蛋'], ['week', 'star', '每週・限定活動', '這週限定，錯過就沒有'], ['me', 'trophy', '我的成長', '看看自己進步多少']].map(([g, icn, title, sub]) => `<h2 class="pz-sec ev-g-${g}">${ic(icn)} ${title}<small>${sub}</small></h2>
    <nav class="ev-tiles" aria-label="${title}">${TILES.filter((t) => t.g === g).map((t) => `<button type="button" class="ev-tile ${t.hot ? 'hot' : ''} ${t.lock ? 'lock' : ''}" data-open="${t.k}" style="--tint:${t.tint}">
      <span class="ev-t-ic">${ic(t.icon)}${t.sw ? `<i class="ev-t-sw" style="background:${t.sw}"></i>` : ''}${t.hot ? '<i class="ev-t-dot"></i>' : ''}</span>
      <b>${esc(t.name)}</b><small>${esc(t.val)}</small></button>`).join('')}</nav>`).join('')}
    <div class="ev-sheet" id="evSheet" hidden><div class="ev-sheet-in"><button type="button" class="ev-sheet-x" aria-label="關閉">✕</button><div class="ev-sheet-body"></div></div></div>
    <div class="ev-store" hidden>

    <article data-k="sent" class="ev-card ev-pop ev-sent ${e.sentence === d ? 'done' : ''}">
      <h2>${ic('speaker')} 每日一句 <small>今天已有 ${crowd().toLocaleString('zh-TW')} 位練習生完成</small></h2>
      <ul class="ev-lines">
        <li><i>${ic('zh')}</i><span>${esc(sent.zh)}</span></li>
        <li><i>${ic('en')}</i><button type="button" class="ev-say" data-say="en">${esc(sent.en)}</button></li>
        <li><i>${ic('ko')}</i><button type="button" class="ev-say" data-say="ko" lang="ko">${esc(sent.ko)}</button></li>
      </ul>
      <p class="ev-hint" id="evHeard"></p>
      ${e.sentence === d ? `<p class="ev-note">${ic('star')} 今天完成了 +20</p>`
        : `<div class="ev-row">${sttOK ? `<button type="button" class="ev-go" id="evMic" data-lang="ko">${ic('mic')}<b>跟著念韓文</b></button>` : ''}<button type="button" class="ev-go ${sttOK ? 'ghost' : ''}" id="evSaid">${ic('star')}<b>我念完了 +20</b></button></div>`}
    </article>

    <article data-k="lucky" class="ev-card ev-pop ev-lucky" style="--lc:${lucky.hex}">
      <h2>${ic('closet')} 今日幸運色 <span class="ev-swatch"></span><b>${lucky.name}</b></h2>
      <div class="ev-lucky-row">
        <span class="ev-doll">${myLookSVG({ box: CARD_BOX, cls: 'ev-look' })}</span>
        <div>
          <p>${wearing ? `你穿了${lucky.name}的衣服，好運加倍！` : `穿上${lucky.name}的衣服，應援值 ×2！`}</p>
          ${e.lucky === d ? `<p class="ev-note">${ic('star')} 今天領過了</p>`
            : wearing ? `<button type="button" class="ev-go" id="evLucky">${ic('heart')}<b>領幸運獎 +40</b></button>`
            : `<a class="ev-go ghost" href="#/closet">${ic('closet')}<b>去衣帽間換</b></a>`}
        </div>
      </div>
    </article>

    <article data-k="week" class="ev-card ev-pop ev-week" style="--tc:${theme.color}">
      <h2>${ic(theme.icon)} 本週主題：${theme.name} <small>${theme.desc}</small></h2>
      <div class="ev-bar"><i style="width:${Math.min(100, (wk / WEEK_GOAL) * 100)}%"></i><span>${Math.min(wk, WEEK_GOAL)}／${WEEK_GOAL} 次練習</span></div>
      ${e.weeks[weekStart()] ? `<p class="ev-note">${ic('medal')} 拿到「${theme.name}」徽章了！</p>`
        : weekReady() ? `<button type="button" class="ev-go" id="evWeek">${ic('medal')}<b>領徽章＋補簽卡＋50</b></button>`
        : `<a class="ev-go ghost" href="#/practice">${ic('cards')}<b>去練習區</b></a>`}
      ${Object.keys(e.weeks).length ? `<div class="ev-badges">${Object.entries(e.weeks).map(([w, id]) => { const t = THEMES.find((x) => x.id === id) || THEMES[0]; return `<span style="--tc:${t.color}" title="${w}">${ic(t.icon)}<small>${t.name}</small></span>`; }).join('')}</div>` : ''}
    </article>

    <article data-k="extra" class="ev-card ev-pop ev-extra ${wkOpen ? 'hot' : 'lock'}">
      <h2>${ic('book')} 週末限定番外 <small>${wkOpen ? '週五～週日開放・本週限定劇照' : '每週五解鎖新的一集'}</small></h2>
      <div class="ev-xt-art"><img src="assets/art/${xt.img}.webp" alt="" onerror="this.remove()">${wkOpen ? '' : `<span class="ev-xt-lock">${ic('lock')}<b>週五見</b></span>`}<em>${esc(xt.title)}</em></div>
      ${!wkOpen ? '' : xtDone ? `<p class="ev-note">${ic('star')} 本週番外看完了，劇照收進下面的相簿</p>` : `<button type="button" class="ev-go" id="evExtra">${ic('book')}<b>看番外 +30</b></button>`}
      <div class="ev-xt-play" id="evXt" hidden></div>
      ${Object.keys(e.extras).length ? `<div class="ev-album">${Object.entries(e.extras).map(([w, id]) => { const x = EXTRAS.find((y) => y.id === id); return x ? `<figure><img src="assets/art/${x.img}.webp" alt=""><figcaption>${esc(x.title)}</figcaption></figure>` : ''; }).join('')}</div>` : ''}
    </article>

    <article data-k="rank" class="ev-card ev-pop ev-rank">
      <h2>${ic('ko')} 節奏 40 音週排行 <small>本週指定曲：<b lang="ko">${SONG_NAME[song]}</b></small></h2>
      <ol class="ev-rk">${rank.map((r, i) => `<li class="${r.me ? 'me' : ''}"><i>${i + 1}</i><span>${esc(r.name)}</span><b>${r.score.toLocaleString()}</b></li>`).join('')}</ol>
      <div class="ev-row">
        <a class="ev-go" href="#/hangul/sing-${song}">${ic('mic')}<b>${myBest ? '再挑戰' : '去打歌'}</b></a>
        ${myBest ? `<button type="button" class="ev-go ghost" id="evDare">${ic('heart')}<b>送好友挑戰書${e.dare === weekStart() ? '' : ' +15'}</b></button>` : ''}
      </div>
      <p class="ev-hint">${myBest ? `你現在第 ${myRank} 名！` : '打一次指定曲就會上榜'}</p>
    </article>

    ${se ? `<article data-k="season" class="ev-card ev-pop ev-season s-${se.id}">
      <h2>${ic(se.icon)} 季節限定：${se.name} <small>${se.desc}</small></h2>
      ${(e.seasons ||= {})[se.id + new Date().getFullYear()] ? `<p class="ev-note">${ic('medal')} ${se.name}徽章已收藏</p>` : `<button type="button" class="ev-go" id="evSeason">${ic('medal')}<b>領${se.name}徽章 +30</b></button>`}
    </article>` : ''}

    <article data-k="debut" class="ev-card ev-pop ev-debut">
      <h2>${ic('trophy')} 出道之路 <small>${nextStep ? `下一站：${nextStep.name}（${nextStep.p}%）` : '你已經出道了！'}</small></h2>
      <div class="ev-road"><i style="width:${dp.pct}%"></i>${STEPS.map((x) => `<span class="${dp.pct >= x.p ? 'on' : ''}" style="left:${x.p}%"><b>${x.p}%</b></span>`).join('')}</div>
      <p class="ev-hint">上完 ${dp.done}／${dp.total} 課・每到一站都有典禮</p>
    </article>

    <article data-k="report" class="ev-card ev-pop ev-report ${isSun ? 'hot' : ''}">
      <h2>${ic('trophy')} 本週練習生報告 <small>${isSun ? '週日限定・截圖分享吧！' : '每週日最完整'}</small></h2>
      <div class="ev-rep" id="evRep">
        <div class="ev-rep-top">
          <span class="ev-rep-face">${myLookSVG({ box: CARD_BOX, cls: 'ev-look' })}</span>
          <div><small>TRAINEE WEEKLY</small><b>${esc(s.profile?.name || '練習生')}</b><em>${weekStart()} 這週</em></div>
        </div>
        <div class="ev-rep-grid">
          <span>${ic('fire')}<b>${rep.streak}</b><small>連續天數</small></span>
          <span>${ic('star')}<b>${rep.sessions}</b><small>練習次數</small></span>
          <span>${ic('mic')}<b>${rep.says}</b><small>開口說</small></span>
          <span>${ic('heart')}<b>${rep.xp}</b><small>應援值</small></span>
          <span>${ic('cards')}<b>${rep.cards}</b><small>新小卡</small></span>
          <span>${ic('book')}<b>${rep.words}</b><small>學過的字</small></span>
        </div>
        <p class="ev-rep-foot">${rep.days >= 5 ? '超認真的一週！出道指日可待 ✨' : rep.days >= 3 ? '穩穩前進中，下週再衝一點！' : '下週一起把火焰點滿吧！'}</p>
      </div>
      <button type="button" class="ev-go" id="evShare">${ic('heart')}<b>分享給朋友</b></button>
    </article>
    </div>
  </section>`;

  const $ = (sel) => $app.querySelector(sel) || document.querySelector(`body > .ev-sheet ${sel}`);
  const sheet = $('#evSheet');
  document.querySelectorAll('body > .ev-sheet').forEach((x) => x.remove());
  document.body.append(sheet); // 放到最上層，才不會被導覽列蓋住
  const openSheet = (k) => {
    const art = $app.querySelector(`.ev-card[data-k="${k}"]`) || sheet.querySelector(`.ev-card[data-k="${k}"]`);
    if (!art) return;
    sheet.querySelector('.ev-sheet-body').replaceChildren(art);
    sheet.hidden = false;
    renderEvents.openK = k;
    sfx('tap');
  };
  const closeSheet = () => { sheet.hidden = true; renderEvents.openK = null; renderEvents($app, { backBar, cardHTML, speak, toast, wrongQ }); };
  $app.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => openSheet(b.dataset.open));
  sheet.querySelector('.ev-sheet-x').onclick = closeSheet;
  sheet.onclick = (x) => { if (x.target === sheet) closeSheet(); };
  window.addEventListener('hashchange', () => { renderEvents.openK = null; sheet.remove(); }, { once: true });
  const fx = (el, text) => { const r = el.getBoundingClientRect(); sparkleAt(r.left + r.width / 2, r.top, 12); if (text) flyText(r.left + r.width / 2, r.top, text); };
  const redraw = () => setTimeout(() => renderEvents($app, { backBar, cardHTML, speak, toast, wrongQ }), 1200);


  const quizBox = $('#evQuiz');
  const ask = () => {
    if (!quizBox) return;
    const q = keyQuestion(wrongQ);
    const sayQ = () => q.say && say(q.say.text, q.say.lang, 0.75);
    quizBox.innerHTML = `${q.wrong ? `<span class="ev-q-wb">${ic('wrong')} 錯題本複習・答對就消掉</span>` : ''}
      <button type="button" class="ev-q-ko" ${q.wrong ? '' : 'lang="ko"'}>${q.say && !q.wrong ? ic('speaker') : ''}<b>${esc(q.ko)}</b><small>${esc(q.kr || '')}</small></button>
      <p class="ev-q-t">${q.wrong ? esc(q.tag || '選出正確答案') : '這個韓文是什麼意思？'}</p>
      <div class="ev-q-opts">${q.opts.map((o) => `<button type="button" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
    if (!q.wrong) sayQ();
    quizBox.querySelector('.ev-q-ko').onclick = sayQ;
    quizBox.querySelectorAll('[data-o]').forEach((b) => b.onclick = () => {
      quizBox.querySelectorAll('[data-o]').forEach((x) => { x.disabled = true; if (x.dataset.o === q.zh) x.classList.add('ok'); });
      const k = keyState();
      if (b.dataset.o === q.zh) {
        k.n++;
        if (q.wrong) store.markAnswer(q.wrong, true); else store.reviewWord(q.id, true);
        if (q.wrong) sayQ();
        store.save();
        sfx('reward');
        fx(b, '🔑 +1');
        const keys = $app.querySelectorAll('.ev-keys i');
        keys[keysHave() - 1]?.classList.add('on', 'pop');
        setTimeout(() => (keysHave() >= KEYS_NEED ? (confetti(30), renderEvents($app, { backBar, cardHTML, speak, toast, wrongQ })) : ask()), 800);
      } else {
        b.classList.add('no');
        if (q.wrong) store.markAnswer(q.wrong, false); else store.reviewWord(q.id, false);
        store.save();
        sfx('soft');
        if (q.say) setTimeout(sayQ, 300);
        setTimeout(ask, 2000);
      }
    });
  };
  ask();
  $('#evSpin')?.addEventListener('click', (ev2) => {
    ev2.currentTarget.disabled = true;
    const box = $('.ev-gacha');
    box.classList.add('spin');
    sfx('tap');
    const p = drawGacha();
    setTimeout(() => { box.classList.remove('spin'); gachaCeremony(p, prizeHTML, () => (renderEvents.keep = true, renderEvents)($app, { backBar, cardHTML, speak, toast, wrongQ })); }, 1300);
  });
  $('#evRescue')?.addEventListener('click', (x) => { if (rescue()) { sfx('reward'); fx(x.currentTarget, '火焰救回來了！'); confetti(30); redraw(); } });
  $app.querySelectorAll('.ev-say').forEach((b) => b.onclick = () => speak(b.dataset.say === 'ko' ? sent.ko : sent.en, b.dataset.say === 'ko' ? 'ko-KR' : 'en-US'));
  const finishSentence = (el) => {
    if (e.sentence === d) return;
    e.sentence = d;
    store.addProgress(20, 'drill', { title: '每日一句' });
    sfx('reward'); fx(el, '+20'); confetti(30); redraw();
  };
  $('#evSaid')?.addEventListener('click', (x) => finishSentence(x.currentTarget));
  $('#evMic')?.addEventListener('click', async (x) => {
    const btn = x.currentTarget;
    const out = $('#evHeard');
    btn.disabled = true;
    out.textContent = '請說韓文…';
    try {
      const alts = await listenOnce('ko-KR', { onInterim: (t) => { out.textContent = `聽到：${t}`; } });
      if (speechMatches(alts, sent.ko)) { out.textContent = '完美！발음 좋아요！'; finishSentence(btn); }
      else { out.textContent = `聽到：${alts[0] || '（沒聽清楚）'}・再試一次，或按「我念完了」`; btn.disabled = false; }
    } catch (err) { out.textContent = '麥克風沒有反應，按「我念完了」也可以'; btn.disabled = false; }
  });
  $('#evLucky')?.addEventListener('click', (x) => {
    if (e.lucky === d) return;
    e.lucky = d;
    store.addProgress(40, null, { title: '今日幸運色' });
    sfx('reward'); fx(x.currentTarget, '+40'); confetti(30); redraw();
  });
  $('#evWeek')?.addEventListener('click', (x) => {
    if (!weekReady()) return;
    e.weeks[weekStart()] = theme.id;
    e.tickets++;
    store.addProgress(50, null, { title: `本週主題・${theme.name}` });
    sfx('reward'); fx(x.currentTarget, '徽章 GET！'); confetti(60); redraw();
  });

  $('#evExtra')?.addEventListener('click', (x) => {
    x.currentTarget.hidden = true;
    const box = $('#evXt');
    box.hidden = false;
    let i = 0;
    const show = () => {
      const [who, zh, ko] = xt.lines[i];
      box.innerHTML = `<div class="ev-xt-line w-${who}"><b>${WHO[who]}</b><p>${esc(zh)}</p><button type="button" class="ev-say" lang="ko">${esc(ko)}</button></div><button type="button" class="ev-go" id="evXtNext">${i < xt.lines.length - 1 ? '下一句 ▶' : `${ic('star')}<b>收下番外劇照</b>`}</button>`;
      box.querySelector('.ev-say').onclick = () => speak(ko, 'ko-KR');
      box.querySelector('#evXtNext').onclick = (b) => {
        if (++i < xt.lines.length) { sfx('tap'); show(); return; }
        e.extras[weekStart()] = xt.id;
        store.addProgress(30, null, { title: `週末番外・${xt.title}` });
        sfx('reward'); fx(b.currentTarget, '+30'); confetti(50); redraw();
      };
    };
    show();
  });
  $('#evDare')?.addEventListener('click', async (x) => {
    const text = `🎤 挑戰書！我在練習生學院的「節奏 40 音」${SONG_NAME[song]} 拿到 ${myBest.toLocaleString()} 分，你能贏過我嗎？ ${location.origin}${location.pathname}#/events`;
    try {
      if (navigator.share) await navigator.share({ title: '節奏 40 音挑戰書', text });
      else { await navigator.clipboard.writeText(text); toast('挑戰書已複製，貼給好友吧！'); }
      if (e.dare !== weekStart()) { e.dare = weekStart(); store.addProgress(15, null, { title: '送出挑戰書' }); sfx('reward'); fx(x.currentTarget, '+15'); redraw(); }
    } catch (err) { /* 取消分享 */ }
  });
  $('#evSeason')?.addEventListener('click', (x) => {
    e.seasons[se.id + new Date().getFullYear()] = today();
    store.addProgress(30, null, { title: `季節限定・${se.name}` });
    sfx('reward'); fx(x.currentTarget, '徽章 GET！'); confetti(60); redraw();
  });
  $('#evShare').onclick = async () => {
    const text = `我是練習生「${s.profile?.name || ''}」！這週練習 ${rep.sessions} 次、開口說 ${rep.says} 次、連續打卡 ${rep.streak} 天 🔥 一起來練習生學院學中英韓！ ${location.origin}${location.pathname}`;
    try {
      if (navigator.share) await navigator.share({ title: '本週練習生報告', text });
      else { await navigator.clipboard.writeText(text); toast('已複製，貼給朋友吧！也可以直接截圖這張卡'); }
    } catch (err) { /* 取消分享 */ }
  };
  if (renderEvents.openK) openSheet(renderEvents.openK);

}
