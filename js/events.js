// 每日／每週活動：今日扭蛋、連續打卡火焰＋補簽卡、每日一句、今日幸運色、本週主題、週日成果卡
import { WORDS } from './course.js';
import { DECKS } from './data.js';
import { dayStr, ic, esc, pick, confetti, sparkleAt, flyText, listenOnce, speechMatches, sttOK } from './util.js';
import { sfx } from './sound.js';
import { avatarState, PIECES, isUnlocked, myLookSVG, CARD_BOX } from './avatar.js';
import * as store from './store.js';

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
const weekSessions = () => (store.get().history || []).filter((h) => h.t === 'session' && h.day >= weekStart() && !/扭蛋|幸運色|本週主題/.test(h.title || '')).length;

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
function wearingLucky(c) {
  const w = avatarState().wear || {};
  return Object.values(w).some((id) => { const p = PIECES.find((x) => x.id === id); return p && c.re.test(p.name); });
}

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
  if (prize.kind === 'card') { prize.card = { key: pick(cardPool()), rarity: prize.rarity, at: Date.now() }; s.cards.push(prize.card); }
  if (prize.kind === 'ticket') e.tickets++;
  e.lastPrize = prize;
  store.addProgress(prize.kind === 'xp' ? prize.xp : 10, null, { title: '今日扭蛋' });
  return prize;
}

// 首頁「活動」按鈕上的數字：今天還能領幾樣
export function eventsPending() {
  const e = ev();
  const d = today();
  return (e.gacha !== d) + (e.sentence !== d) + (e.lucky !== d) + (canRescue() ? 1 : 0) + (weekReady() ? 1 : 0);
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

// ───────── 頁面 ─────────
export function renderEvents($app, { backBar, cardHTML, speak, toast }) {
  const s = store.get();
  const e = ev();
  const d = today();
  const streak = streakNow();
  const lucky = luckyColor();
  const wearing = wearingLucky(lucky);
  const sent = dailySentence();
  const theme = weekTheme();
  const wk = weekSessions();
  const rep = weekReport();
  const isSun = new Date(d + 'T00:00:00').getDay() === 0;
  const gotPrize = e.gacha === d ? e.lastPrize : null;
  const prizeHTML = (p) => !p ? '' : p.kind === 'card' ? `<div class="ev-prize-card">${cardHTML(p.card, true)}</div><b>抽到 ${p.rarity} 小卡！</b>`
    : p.kind === 'ticket' ? `<div class="ev-ticket big">${ic('fire')}</div><b>補簽卡 ×1</b>` : `<div class="ev-xp">${ic('heart')}<b>+${p.xp}</b></div><b>應援值 +${p.xp}</b>`;
  // 火焰：7 天一排，今天亮或等著亮
  const flames = Array.from({ length: 7 }, (_, i) => {
    const off = i - 6;
    const day = dayStr(off);
    const on = (s.history || []).some((h) => h.day === day && h.t === 'session') || (off === 0 && s.lastDay === d);
    return `<i class="ev-fl ${on ? 'on' : ''} ${off === 0 ? 'today' : ''}">${ic('fire')}<small>${['日', '一', '二', '三', '四', '五', '六'][new Date(day + 'T00:00:00').getDay()]}</small></i>`;
  }).join('');

  $app.innerHTML = `
  <section class="ev">
    ${backBar('#/home', '活動', ic('medal'))}

    <article class="ev-card ev-gacha ${gotPrize ? 'done' : ''}">
      <h2>${ic('gift')} 今日扭蛋 <small>${streak >= 2 ? `連續 ${streak} 天・好運 UP` : '每天抽 1 次'}</small></h2>
      <div class="ev-machine" aria-hidden="true">
        <div class="ev-globe">${['#ff8fc8', '#b48cff', '#7ac8ff', '#ffd25e', '#9fd77a', '#ff9f7a'].map((c, i) => `<i style="--c:${c};--i:${i}"></i>`).join('')}</div>
        <div class="ev-base"><span class="ev-knob"></span><span class="ev-slot"></span></div>
      </div>
      <div class="ev-prize" id="evPrize">${prizeHTML(gotPrize)}</div>
      ${gotPrize ? '<p class="ev-note">明天再來抽！</p>' : `<button type="button" class="ev-go" id="evSpin">${ic('star')}<b>轉一下</b></button>`}
    </article>

    <article class="ev-card ev-streak">
      <h2>${ic('fire')} 連續打卡 <b class="ev-big">${streak}</b> 天</h2>
      <div class="ev-flames">${flames}</div>
      <div class="ev-tickets">${ic('fire')} 補簽卡 <b>×${e.tickets}</b></div>
      ${canRescue() ? `<button type="button" class="ev-go warn" id="evRescue">${ic('fire')}<b>用補簽卡救回 ${s.streak} 天火焰</b></button>`
        : s.lastDay !== d ? `<a class="ev-go" href="#/talk">${ic('mic')}<b>今天還沒打卡，去上課</b></a>` : '<p class="ev-note">今天打卡完成，火焰燒起來了！</p>'}
    </article>

    <article class="ev-card ev-sent ${e.sentence === d ? 'done' : ''}">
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

    <article class="ev-card ev-lucky" style="--lc:${lucky.hex}">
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

    <article class="ev-card ev-week" style="--tc:${theme.color}">
      <h2>${ic(theme.icon)} 本週主題：${theme.name} <small>${theme.desc}</small></h2>
      <div class="ev-bar"><i style="width:${Math.min(100, (wk / WEEK_GOAL) * 100)}%"></i><span>${Math.min(wk, WEEK_GOAL)}／${WEEK_GOAL} 次練習</span></div>
      ${e.weeks[weekStart()] ? `<p class="ev-note">${ic('medal')} 拿到「${theme.name}」徽章了！</p>`
        : weekReady() ? `<button type="button" class="ev-go" id="evWeek">${ic('medal')}<b>領徽章＋補簽卡＋50</b></button>`
        : `<a class="ev-go ghost" href="#/practice">${ic('cards')}<b>去練習區</b></a>`}
      ${Object.keys(e.weeks).length ? `<div class="ev-badges">${Object.entries(e.weeks).map(([w, id]) => { const t = THEMES.find((x) => x.id === id) || THEMES[0]; return `<span style="--tc:${t.color}" title="${w}">${ic(t.icon)}<small>${t.name}</small></span>`; }).join('')}</div>` : ''}
    </article>

    <article class="ev-card ev-report ${isSun ? 'hot' : ''}">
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
  </section>`;

  const $ = (sel) => $app.querySelector(sel);
  const fx = (el, text) => { const r = el.getBoundingClientRect(); sparkleAt(r.left + r.width / 2, r.top, 12); if (text) flyText(r.left + r.width / 2, r.top, text); };
  const redraw = () => setTimeout(() => renderEvents($app, { backBar, cardHTML, speak, toast }), 1200);

  $('#evSpin')?.addEventListener('click', (ev2) => {
    const btn = ev2.currentTarget;
    btn.disabled = true;
    const box = $('.ev-gacha');
    box.classList.add('spin');
    sfx('tap');
    const p = drawGacha();
    setTimeout(() => {
      box.classList.remove('spin');
      box.classList.add('pop');
      $('#evPrize').innerHTML = prizeHTML(p);
      sfx('reward');
      confetti(p?.rarity === 'SSR' ? 80 : 40);
      fx($('#evPrize'));
      redraw();
    }, 1400);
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
  $('#evShare').onclick = async () => {
    const text = `我是練習生「${s.profile?.name || ''}」！這週練習 ${rep.sessions} 次、開口說 ${rep.says} 次、連續打卡 ${rep.streak} 天 🔥 一起來練習生學院學中英韓！ ${location.origin}${location.pathname}`;
    try {
      if (navigator.share) await navigator.share({ title: '本週練習生報告', text });
      else { await navigator.clipboard.writeText(text); toast('已複製，貼給朋友吧！也可以直接截圖這張卡'); }
    } catch (err) { /* 取消分享 */ }
  };
}
