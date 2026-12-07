// 40 音節奏舞台：跟著歌點字母的節奏遊戲
//   原唱（assets/audio/song-<關>.mp3）播放時，每個 40 音在歌「剛好唱到它」的那一刻落到判定線上，
//   孩子用手指點那一條軌道：Perfect／Good／Miss、連擊、分數、結算畫面
//   時間資料：assets/audio/song-<關>.json 的 ks（每個韓文字開始唱的秒數；tools/song-timing.py → tools/song-onset.py 產生）
//   獎勵全部事先公開、不抽卡：舞台小卡（主角自己上卡）、稱號、音符造型（遊戲裡的飾品）
import { weekStart } from './events.js';
import * as store from './store.js';
import { esc, ic, speak, stopSpeaking, confetti, reducedMotion } from './util.js';
import { stopMusic, startMusic, sfx } from './sound.js';
import { avatarState, autoOutfit } from './avatar.js';
import { STAGES } from './hangul.js';
import { VOWELS } from './hangul-art.js';

// 唱之前主角先說明：這首歌怎麼學（每關的重點不同）
const TIPS = {
  v1: { head: '母音＝韓文的嘴型', say: 'ㅏ 張大、ㅗ 嘟圓、ㅡ 往兩邊拉平。唱到哪個字母，它就剛好落到線上！' },
  c1: { head: '子音要配 ㅏ 才會出聲', say: 'ㄱ 唱成 가、ㄴ 唱成 나。聽到就點！' },
  c2: { head: '雙子音＝用力的子音', say: '喉嚨用力、聲音短短的：까、따、빠。' },
  v2: { head: '複合母音＝兩個母音合起來', say: 'ㅗ 加 ㅏ 就變成 ㅘ。慢慢的一拍一個字。' },
};
const SONGS = { v1: '모음 노래', c1: '자음 노래', c2: '된소리 노래', v2: '이중 모음 노래' };
// 每首歌的拍子（秒）和第一拍的位置：判定線、燈光跟著拍子閃（用 tools/song-onset.py 的格線算出來）
const BEAT = { v1: [0.647, 7.82], c1: [0.614, 4.02], c2: [0.6, 5.26], v2: [0.571, 9.9] };
// 已經畫好「這首歌專屬舞台裝」舞步圖的歌（assets/art/dance/live-<關>.webp）；沒畫好的就穿自己目前的裝扮
const LIVE_ART = new Set(['v1', 'c1', 'c2', 'v2']);
// 舞台小卡的專屬插畫（assets/art/card/stage-<關>.webp：演唱會瞬間的半身特寫，不是全身站姿）；還沒畫好的關沿用舞步圖
const CARD_ART = new Set(['v1', 'c1', 'c2', 'v2']);
// 單字鍵的小圖示：看圖就能聯想意思（歌詞裡有中文意思的單字）
const WORD_ICON = { 아이: '👶', 야구: '⚾', 어머니: '👩', 여우: '🦊', 오이: '🥒', 요리: '🍳', 우유: '🥛', 유리: '🪟', 음악: '🎵', 가방: '🎒', 나비: '🦋', 다리: '🦵', 라면: '🍜', 모자: '🧢', 바나나: '🍌', 사과: '🍎', 오리: '🦆', 치마: '👗', 코: '👃', 토끼: '🐰', 포도: '🍇', 하나: '☝️', 까치: '🐦', 딸기: '🍓', 빵: '🍞', 싸요: '🏷️', 짜요: '🧂', 개: '🐶', 얘기: '💬', 게: '🦀', 와요: '👋', 회사: '🏢', 뭐: '❔', 웨이터: '🤵', 귀: '👂', 의자: '🪑' };

const SONG_RATES = { normal: { rate: 1, name: '原速' }, slow: { rate: 0.75, name: '慢速' } };
const LANES = 3;
const LEAD = 1.5; // 音符從出現到落到判定線（歌曲秒數）
// 判定範圍（實際秒數，前後都算）：給孩子放寬，早點或晚點 0.13 秒內都算 PERFECT、0.26 秒內算 GOOD
const PERFECT = 0.13; const GOOD = 0.26;
// 時間資料是從 demucs 分離的人聲算的，那邊比瀏覽器播放的 mp3 晚 23 毫秒（編碼器延遲），音符統一提早
const SYNC = -0.023;

// ───────── 獎勵（全部事先公開） ─────────
// 舞台小卡：每首歌 2 星以上拿到（卡面是主角自己），全連擊變閃卡
// 稱號：完成條件一看就懂；音符造型：遊戲裡的飾品，換了音符就變樣子
// 單字節奏（js/wbeat.js）的成績也記在同一個 rhythm 裡（w1、w2…＝第幾章），共用稱號和音符造型
const isWordStage = (k) => /^w\d+$/.test(k);
export const TITLES = [
  { id: 'debut', name: '節奏新星', how: '玩完一首歌', ok: (R) => Object.values(R).some((r) => r.plays) },
  { id: 'combo20', name: '連擊魔法師', how: '連擊 20 下', ok: (R) => Object.values(R).some((r) => r.combo >= 20) },
  { id: 'fc', name: '全連擊達人', how: '一首歌全部點到', ok: (R) => Object.values(R).some((r) => r.fc) },
  { id: 'perfect', name: '完美音感', how: '拿到 3 顆星', ok: (R) => Object.values(R).some((r) => r.stars >= 3) },
  { id: 'v1', name: '母音小歌手', how: '母音歌 2 星', ok: (R) => R.v1?.stars >= 2 },
  { id: 'c1', name: '子音節拍手', how: '子音歌 2 星', ok: (R) => R.c1?.stars >= 2 },
  { id: 'c2', name: '雙子音鼓手', how: '雙子音歌 2 星', ok: (R) => R.c2?.stars >= 2 },
  { id: 'v2', name: '複合母音偶像', how: '複合母音歌 2 星', ok: (R) => R.v2?.stars >= 2 },
  { id: 'star', name: '40 音舞台主角', how: '四首都 3 星', ok: (R) => STAGES.every((x) => R[x.id]?.stars >= 3) },
  { id: 'wdj', name: '單字 DJ', how: '單字節奏 2 星', ok: (R) => Object.entries(R).some(([k, r]) => isWordStage(k) && r.stars >= 2) },
  { id: 'wking', name: '三語節奏王', how: '5 關單字節奏 3 星', ok: (R) => Object.entries(R).filter(([k, r]) => isWordStage(k) && r.stars >= 3).length >= 5 },
];
export const SKINS = [
  { id: 'bubble', name: '泡泡', how: '一開始就有', ok: () => true },
  { id: 'gem', name: '寶石', how: '玩完一首歌', ok: (R) => Object.values(R).some((r) => r.plays) },
  { id: 'heart', name: '愛心', how: '任一首 2 星', ok: (R) => Object.values(R).some((r) => r.stars >= 2) },
  { id: 'star', name: '星星', how: '全連擊一次', ok: (R) => Object.values(R).some((r) => r.fc) },
];
export function rhythmState() {
  const h = (store.get().hangul ??= { heard: {}, passed: {} });
  h.rhythm ??= {};
  return h;
}
export const unlocked = (R) => ({
  cards: STAGES.filter((x) => R[x.id]?.stars >= 2).map((x) => x.id),
  titles: TITLES.filter((t) => t.ok(R)).map((t) => t.id),
  skins: SKINS.filter((t) => t.ok(R)).map((t) => t.id),
});
// 舞台小卡卡面：主角立繪＋這首歌的字母＋星星；全連擊有閃光
function stageCardHTML(stId, rec, { locked = false } = {}) {
  const st = STAGES.find((x) => x.id === stId);
  const glyphs = st.items.slice(0, 6).map((x, i) => `<i class="g${i}">${esc(x[0])}</i>`).join('');
  const stars = [1, 2, 3].map((n) => `<i class="${rec?.stars >= n ? 'on' : ''}">★</i>`).join('');
  return `<div class="rg-card tone-${stId}${locked ? ' locked' : ''}${rec?.fc ? ' fc' : ''}${CARD_ART.has(stId) ? ' art' : ''}">
    <span class="rg-card-glyph" aria-hidden="true">${glyphs}</span>
    ${CARD_ART.has(stId) ? `<img class="rg-card-art" src="assets/art/card/stage-${stId}.webp" alt="" loading="lazy">` : ''}
    ${locked ? `<span class="rg-card-lock">${ic('star')}<small>2★</small></span>` : CARD_ART.has(stId) ? '' : (LIVE_ART.has(stId) ? `<img class="rg-card-me live" src="assets/art/dance/live-${stId}.webp" alt="">` : `<img class="rg-card-me" src="assets/art/me-${esc(rec.outfit || 'debut')}.webp" alt="" onerror="this.onerror=null;this.src='assets/art/sprite-me.webp'">`)}
    ${rec?.fc ? '<span class="rg-card-holo" aria-hidden="true"></span><b class="rg-card-fc">FULL COMBO</b>' : ''}
    <span class="rg-card-name"><b lang="ko">${esc(SONGS[stId])}</b><span class="rg-stars">${stars}</span></span>
  </div>`;
}

// 打擊音：點到時一聲清脆的「叮」（跟著音效開關）
let ac = null;
export const audioCtx = () => { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ac ??= new AC(); ac.resume?.(); return ac; };
export function hitSound(kind) {
  if (store.get().settings?.sfx === false) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac ??= new AC();
  ac.resume?.();
  const t = ac.currentTime + 0.005;
  const tone = (f, dur, vol, type = 'sine') => {
    const o = ac.createOscillator(); const g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  };
  if (kind === 'p') { tone(1568, 0.16, 0.09); tone(3136, 0.08, 0.03); } else tone(1175, 0.12, 0.07, 'triangle');
}

// ───────── 共用：目前戴的稱號、音符造型、結算時「新收藏」、我的舞台收藏（40 音節奏舞台、單字節奏都用） ─────────
export const currentSkin = () => rhythmState().rhythmSkin || 'bubble';
export const currentTitle = () => TITLES.find((t) => t.id === rhythmState().rhythmTitle && unlocked(rhythmState().rhythm).titles.includes(t.id));
// 這次結算前後比一比：剛拿到的小卡、稱號、音符造型（新稱號自動戴上）
export function freshUnlocks(before) {
  const h = rhythmState();
  const after = unlocked(h.rhythm);
  const fresh = [
    ...after.cards.filter((x) => !before.cards.includes(x)).map((id) => ({ k: 'card', id })),
    ...after.titles.filter((x) => !before.titles.includes(x)).map((id) => ({ k: 'title', id })),
    ...after.skins.filter((x) => !before.skins.includes(x)).map((id) => ({ k: 'skin', id })),
  ];
  const nt = fresh.filter((x) => x.k === 'title').pop();
  if (nt) h.rhythmTitle = nt.id;
  return fresh;
}
export function freshHTML(x) {
  if (x.k === 'card') return `<span class="rg-get card">${stageCardHTML(x.id, rhythmState().rhythm[x.id])}</span>`;
  if (x.k === 'title') return `<span class="rg-get title">${ic('medal')}<b>${esc(TITLES.find((t) => t.id === x.id).name)}</b><small>稱號</small></span>`;
  return `<span class="rg-get skin"><i class="rg-note sk-${x.id} v"><b>ㅏ</b></i><b>${esc(SKINS.find((t) => t.id === x.id).name)}</b><small>音符造型</small></span>`;
}
// 我的舞台收藏：小卡、稱號、音符造型（全部事先看得到怎麼拿）。root 裡要有 #rgModal、#rgStart（換稱號時更新開始卡上的稱號）
export function openRhythmBag(root) {
  const $ = (q) => root.querySelector(q);
  const h = rhythmState(); const R = h.rhythm; const u = unlocked(R);
  const m = $('#rgModal');
  m.innerHTML = `<div class="rg-bag" role="dialog" aria-label="我的舞台收藏">
    <button type="button" class="hs-in-x" data-x aria-label="關起來">✕</button>
    <h3>${ic('trophy')} 我的舞台收藏</h3>
    <h4>${ic('cards')} 舞台小卡 <small>${u.cards.length}／${STAGES.length}</small></h4>
    <div class="rg-bag-cards">${STAGES.map((x) => stageCardHTML(x.id, R[x.id], { locked: !u.cards.includes(x.id) })).join('')}</div>
    <h4>${ic('medal')} 稱號 <small>${u.titles.length}／${TITLES.length}</small></h4>
    <div class="rg-bag-titles">${TITLES.map((t) => {
      const ok = u.titles.includes(t.id);
      return `<button type="button" class="rg-tt ${ok ? '' : 'locked'} ${h.rhythmTitle === t.id && ok ? 'on' : ''}" data-title="${t.id}"${ok ? '' : ' disabled'}><b>${esc(t.name)}</b><small>${esc(t.how)}</small></button>`;
    }).join('')}</div>
    <h4>${ic('star')} 音符造型</h4>
    <div class="rg-bag-skins">${SKINS.map((t) => {
      const ok = u.skins.includes(t.id);
      return `<button type="button" class="rg-sk ${ok ? '' : 'locked'} ${currentSkin() === t.id ? 'on' : ''}" data-skin="${t.id}"${ok ? '' : ' disabled'}><i class="rg-note sk-${t.id} ${t.id === 'heart' ? 'v' : 'c'}"><b>${ok ? 'ㄱ' : '?'}</b></i><b>${esc(t.name)}</b><small>${ok ? '' : esc(t.how)}</small></button>`;
    }).join('')}</div>
  </div>`;
  m.hidden = false;
  m.onclick = (e) => {
    if (e.target === m || e.target.closest('[data-x]')) { m.hidden = true; return; }
    const t = e.target.closest('[data-title]');
    if (t && !t.disabled) {
      h.rhythmTitle = h.rhythmTitle === t.dataset.title ? '' : t.dataset.title; store.save();
      m.querySelectorAll('[data-title]').forEach((b) => b.classList.toggle('on', b.dataset.title === h.rhythmTitle));
      const tag = $('.rg-title-tag'); const cur = currentTitle();
      if (tag) tag.innerHTML = cur ? `${ic('medal')}${esc(cur.name)}` : '';
      else if (cur) $('#rgStart').insertAdjacentHTML('afterbegin', `<span class="rg-title-tag">${ic('medal')}${esc(cur.name)}</span>`);
      sfx('tap');
    }
    const k = e.target.closest('[data-skin]');
    if (k && !k.disabled) {
      h.rhythmSkin = k.dataset.skin; store.save();
      m.querySelectorAll('[data-skin]').forEach((b) => b.classList.toggle('on', b.dataset.skin === h.rhythmSkin));
      root.className = root.className.replace(/skin-\w+/, `skin-${h.rhythmSkin}`);
      sfx('tap');
    }
  };
}

// ───────── 畫面 ─────────
export function renderSing($app, stageId) {
  const st = STAGES.find((s) => s.id === stageId) || STAGES[0];
  const s = store.get();
  let songSpeed = s.settings?.songSpeed === 'slow' ? 'slow' : 'normal';
  const outfit = avatarState().outfit || autoOutfit();
  const items = st.items.map((it, i) => ({ ch: it[0], syl: it[3], word: it[4], mean: it[5], i }));
  const SYL = Object.fromEntries(items.map((x) => [x.syl, x]));
  const tip = TIPS[st.id] || TIPS.v1;
  const h0 = rhythmState();
  const rec0 = h0.rhythm[st.id];
  const skin = () => rhythmState().rhythmSkin || 'bubble';
  const title = () => TITLES.find((t) => t.id === rhythmState().rhythmTitle && unlocked(rhythmState().rhythm).titles.includes(t.id));
  // 怎麼玩的說明：不自動跳出來（畫面上就看得懂），想看再按「?」
  const firstTime = false;
  const introVoice = `節奏舞台！${tip.head}。${tip.say}字母掉到亮亮的線上時，點那一條！`;
  const ex = items[0];
  $app.innerHTML = `
    <section class="hs rg clear st-${st.id} skin-${skin()}" style="--beat:${(BEAT[st.id] || BEAT.v1)[0]}s">
      <div class="hs-bg" aria-hidden="true"><img src="assets/art/bg-stage.webp" alt=""><i class="hs-spot l"></i><i class="hs-spot r"></i><span class="rg-deco">${Array.from({ length: 9 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span></div>
      <header class="hs-top">
        <a class="hs-back" href="#/hangul" aria-label="回 40 音選單">‹</a>
        <b>${ic('mic')} 40 音節奏舞台</b>
        <button type="button" class="hs-help" id="hsBag" aria-label="我的舞台收藏">${ic('trophy')}</button>
        <button type="button" class="hs-help" id="hsHelp" aria-label="怎麼玩">?</button>
        <button type="button" class="hs-speed${songSpeed === 'slow' ? ' on' : ''}" id="hsSpeed">${ic('speaker')}<span>${SONG_RATES[songSpeed].name}</span></button>
      </header>
      <nav class="hs-tabs" aria-label="選一首">
        ${STAGES.map((x, i) => `<a class="${x.id === st.id ? 'on' : ''}" href="#/hangul/sing-${x.id}"><b>${i + 1}</b><span>${esc(x.title.split('：')[1])}</span></a>`).join('')}
      </nav>
      <div class="hs-lyric rg-lyric" id="hsLyric" lang="ko" aria-live="off"></div>
      <div class="rg-field" id="rgField">
        <div class="hs-me" aria-hidden="true"><img class="hs-base" src="assets/art/me-${esc(outfit)}.webp" alt="" onerror="this.onerror=null;this.src='assets/art/sprite-me.webp'"><span class="hs-dance"><i class="hs-spr"></i></span></div>
        <div class="rg-plane" id="rgPlane" aria-hidden="true">
          ${Array.from({ length: LANES }, (_, i) => `<i class="rg-lane" style="--l:${i}"></i>`).join('')}
          <div class="rg-notes" id="rgNotes"></div>
          <i class="rg-line" id="rgLine"></i>
        </div>
        <div class="rg-crowd" aria-hidden="true">${Array.from({ length: 13 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
        <div class="rg-pads" aria-hidden="true">${Array.from({ length: LANES }, (_, i) => `<i class="rg-pad" style="--l:${i}"></i>`).join('')}</div>
        <div class="rg-fx" id="rgFx" aria-hidden="true"></div>
        <div class="rg-hud" aria-hidden="true">
          <span class="rg-score"><small>SCORE</small><b id="rgScore">0</b></span>
          <span class="rg-prog"><i id="rgProg"></i></span>
        </div>
        <div class="rg-combo" id="rgCombo" aria-live="polite"></div>
        <div class="rg-flash" id="rgFlash" lang="ko" aria-live="polite"></div>
        <div class="rg-start" id="rgStart">
          ${title() ? `<span class="rg-title-tag">${ic('medal')}${esc(title().name)}</span>` : ''}
          <span class="rg-mode">${ic('star')}節奏遊戲</span>
          <span class="rg-start-song" lang="ko">${esc(SONGS[st.id] || '')}</span>
          <span class="rg-best">${rec0?.plays ? `${[1, 2, 3].map((n) => `<i class="${rec0.stars >= n ? 'on' : ''}">★</i>`).join('')}<small>${rec0.best.toLocaleString()}</small>` : ''}</span>
          <button type="button" class="hs-go" id="hsGo">${ic('mic')}<b>開始</b></button>
        </div>
        <div class="hs-intro" id="hsIntro" role="dialog" aria-label="怎麼玩"${firstTime ? '' : ' hidden'}>
          <button type="button" class="hs-in-x" id="hsInX" aria-label="收起來">✕</button>
          <small class="hs-in-k">${ic('mic')} 節奏舞台</small>
          <b class="hs-in-h">${esc(tip.head)}</b>
          <div class="rg-in-demo" aria-hidden="true"><i class="rg-note demo ${VOWELS.has(ex.ch) ? 'v' : 'c'}"><b>${esc(ex.ch)}</b><small>${esc(ex.syl)}</small></i><i class="rg-in-line"></i><i class="rg-in-tap"></i></div>
          <p>${esc(tip.say)}</p>
          <ol class="hs-in-steps">
            <li><i class="pk">${ic('speaker')}</i><span><b>聽歌</b>字母掉下來</span></li>
            <li><i class="gd">${ic('heart')}</i><span><b>唱到</b>點一下</span></li>
            <li><i class="st">${ic('trophy')}</i><span><b>星星</b>換小卡</span></li>
          </ol>
          <button type="button" class="hs-in-say" id="hsInSay">${ic('speaker')} 再聽一次</button>
        </div>
      </div>
      <div class="rg-modal" id="rgModal" hidden></div>
    </section>`;

  const $ = (q) => $app.querySelector(q);
  const root = $('.hs');
  const field = $('#rgField'); const plane = $('#rgPlane'); const fx = $('#rgFx');
  const notesEl = $('#rgNotes'); const lineEl = $('#rgLine'); const progEl = $('#rgProg'); const scoreEl = $('#rgScore');
  // 舞步精靈圖：每套裝扮×每關一張橫向 8 格 Q 版連續動作，有圖才切成跳舞模式
  const SPR_N = 8;
  const spr = new Image();
  spr.onload = () => {
    if (!document.body.contains(root)) return;
    const el = $('.hs-spr');
    el.style.backgroundImage = `url("${spr.src}")`;
    el.style.aspectRatio = `${spr.naturalWidth / SPR_N} / ${spr.naturalHeight}`;
    el.style.setProperty('--n', SPR_N);
    el.style.setProperty('--spr-h', `${Math.round(spr.naturalHeight / 1.5)}px`);
    root.classList.add('has-dance');
  };
  // 每首歌有自己的舞台裝（dance/live-<關>.webp）；還沒畫好的歌就穿自己目前的裝扮
  spr.src = LIVE_ART.has(st.id) ? `assets/art/dance/live-${st.id}.webp` : `assets/art/dance/${outfit}-${st.id}.webp`;

  // ── 歌詞時間 → 音符 ──
  // 一行裡至少有兩個「單獨唱的字母音」才算字母句（아 아 아이、가 나 다 라…）；「다 같이」這種一般句子不出音符
  // 字母句裡有中文意思的單字（아이＝小孩、가방＝書包…）變成金色「單字鍵」：唱到單字那一刻按，順便背單字
  // 字母、單字都唱完以後不出圈，主角清楚站出來收尾；歌播完才結算
  let lines = []; let notes = [];
  const ready = fetch(`assets/audio/song-${st.id}.json`).then((r) => (r.ok ? r.json() : [])).then((j) => {
    lines = Array.isArray(j) ? j : [];
    notes = [];
    lines.forEach((l, li) => {
      const toks = [...l.line.matchAll(/[가-힣]+/g)];
      const jamo = toks.filter((m) => m[0].length === 1 && SYL[m[0]]);
      const mean = Object.fromEntries((l.zh || '').split('・').map((x) => x.split('＝')).filter((x) => x.length === 2));
      let k = 0; let lane = 1;
      toks.forEach((m) => {
        // 按鍵落點用「聽感拍點」kp（耳朵覺得唱到的那一刻，tools/song-pcenter.py 算的），沒有就用起音 ks
        const w = m[0]; const x = SYL[w]; const t = l.kp?.[k] ?? l.ks?.[k];
        if (jamo.length >= 2 && t != null) {
          // 同一組（아 아 아이、따 따 딸기）字母和單字都在同一條軌道：孩子手指不用移動，比較點得到
          if (w.length === 1 && x) { lane = x.i % LANES; notes.push({ t: t + SYNC, ch: x.ch, syl: x.syl, lane, li }); }
          else if (mean[w]) notes.push({ t: t + SYNC, word: w, mean: mean[w], lane, li });
        }
        k += w.length;
      });
    });
    notes.sort((a, b) => a.t - b.t);
  }).catch(() => {});

  // ── 時鐘：audio.currentTime 更新得不夠細，用 performance.now() 在兩次更新之間補 ──
  let song = null; let clk = { ct: -1, at: 0 };
  const rate = () => SONG_RATES[songSpeed].rate;
  // 喇叭／耳機的輸出延遲：歌的時間軸走到了，耳朵要再晚一點才聽到（一般 0.02～0.06 秒，藍牙耳機更久）
  // 畫面跟判定都往回扣這段延遲，讓「按鍵落到圓框」＝「耳朵聽到唱那個字」
  const outLag = () => { try { const a = audioCtx(); return Math.min(0.35, (a?.outputLatency || 0) + (a?.baseLatency || 0)); } catch { return 0; } };
  let lag = 0;
  const now = () => {
    if (!song) return 0;
    const ct = song.currentTime;
    if (song.paused) return ct - lag * song.playbackRate;
    const p = performance.now();
    if (ct !== clk.ct) clk = { ct, at: p };
    return Math.min(clk.ct + ((p - clk.at) / 1000) * song.playbackRate, clk.ct + 0.25) - lag * song.playbackRate;
  };

  // ── 遊戲狀態 ──
  let run = false; let raf = 0; let next = 0; let shown = 0; let beatN = -1; let finished = false; let resultAt = 0;
  let stat = null;
  const reset = () => {
    notes.forEach((n) => { n.done = null; n.el?.remove(); n.el = null; n.flashed = false; });
    next = 0; shown = 0; beatN = -1; finished = false; resultAt = 0;
    stat = { p: 0, g: 0, m: 0, combo: 0, max: 0, score: 0, per: {}, words: {} };
    $('#rgNotes').innerHTML = ''; fx.innerHTML = '';
    $('#rgScore').textContent = '0'; $('#rgCombo').innerHTML = ''; $('#rgProg').style.width = '0%';
    showLine.last = null;
  };

  // ── 特效 ──
  // 版面尺寸只在大小改變時量一次（每次點擊、每一格畫面都去量，手機上會一直重排而卡頓）
  const geo = { w: 1, top: 0, h: 1 };
  const measure = () => { const fr = field.getBoundingClientRect(); geo.x = fr.left; geo.y = fr.top; geo.w = fr.width || 1; geo.top = plane.offsetTop; geo.h = plane.offsetHeight || 1; };
  measure();
  if (window.ResizeObserver) new ResizeObserver(measure).observe(field);
  window.addEventListener('resize', measure); window.addEventListener('scroll', measure, { passive: true });
  const laneX = (l) => (geo.w * (l + 0.5)) / LANES;
  const lineY = () => geo.top + geo.h;
  // 手機（觸控）：特效粒子少一點，點下去才不會 lag
  const lite = matchMedia('(pointer: coarse)').matches;
  // 重播動畫：拿掉 class，下一格畫面再加回去（不用 offsetWidth 強迫重排）
  const kickQ = new Set();
  const kick = (el, cls) => { if (!el) return; el.classList.remove(cls); kickQ.add([el, cls]); if (kickQ.size === 1) requestAnimationFrame(() => { for (const [e, c] of kickQ) e.classList.add(c); kickQ.clear(); }); };
  const calm = reducedMotion();
  const fxAdd = (cls, x, y, html = '', style = '') => {
    const el = document.createElement('i');
    el.className = cls; el.style.cssText = `left:${x}px;top:${y}px;${style}`; el.innerHTML = html;
    fx.append(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 1500);
    return el;
  };
  // 點下去的漣漪：每一下都有（就算沒點到音符），兩圈往外擴散
  const ripple = (x, y, l) => { fxAdd(`rg-rip l${l}`, x, y); if (!calm && !lite) fxAdd(`rg-rip l${l} late`, x, y); };
  const pads = [...$app.querySelectorAll('.rg-pad')]; const lanesEl = [...$app.querySelectorAll('.rg-lane')];
  const flashLane = (l) => {
    kick(pads[l], 'on'); kick(lanesEl[l], 'on');
  };
  // 點到：衝擊波＋星屑往外噴＋判定字
  const burst = (n, kind) => {
    const x = laneX(n.lane); const y = lineY();
    fxAdd(`rg-shock ${kind}`, x, y);
    if (!calm) {
      const parts = lite ? (kind === 'p' ? 5 : 3) : kind === 'p' ? 10 : 6;
      for (let i = 0; i < parts; i++) {
        const a = (i / parts) * Math.PI * 2 + Math.random() * 0.5; const d = 46 + Math.random() * 40;
        fxAdd(`rg-spark ${noteCls(n)}`, x, y, '', `--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 20}px`);
      }
    }
    fxAdd(`rg-judge ${kind}`, x, y - 70, kind === 'p' ? 'PERFECT' : kind === 'g' ? 'GOOD' : 'MISS');
  };
  // 唱到字母／單字的那一刻：大字從畫面中間跳出來（點到＝亮彩色，沒點到＝淡淡的，一樣看得到）
  const noteCls = (n) => (n.word ? 'w' : VOWELS.has(n.ch) ? 'v' : 'c');
  const flash = (n) => {
    const f = $('#rgFlash');
    f.className = `rg-flash ${noteCls(n)} ${n.done && n.done !== 'm' ? 'hit' : ''}`;
    f.innerHTML = n.word ? `<b>${esc(n.word)}</b><small>${WORD_ICON[n.word] || ''} ${esc(n.mean)}</small>` : `<b>${esc(n.ch)}</b><small>${esc(n.syl)}</small>`;
    kick(f, 'go');
  };
  const comboHTML = () => (stat.combo >= 3 ? `<b>${stat.combo}</b><small>COMBO</small>` : '');
  const bumpCombo = () => {
    const c = $('#rgCombo'); c.innerHTML = comboHTML();
    kick(c, 'bump');
    if (stat.combo && stat.combo % 10 === 0) {
      // 每 10 連擊：應援大字＋燈光大閃
      fxAdd('rg-cheer', field.clientWidth / 2, field.clientHeight * 0.3, `${stat.combo} COMBO!`);
      kick(root, 'fever');
      sfx('ding');
    }
  };

  // ── 判定 ──
  const N = () => notes.length || 1;
  function judge(n, kind) {
    n.done = kind;
    if (n.ch) (stat.per[n.ch] ??= { p: 0, g: 0, m: 0 })[kind]++;
    if (n.word) (stat.words[n.word] ??= { mean: n.mean, ok: 0 }).ok += kind !== 'm';
    stat[kind]++;
    if (kind === 'm') {
      stat.combo = 0;
      n.el?.classList.add('miss');
      fxAdd('rg-judge m', laneX(n.lane), lineY() - 60, 'MISS');
      $('#rgCombo').innerHTML = '';
    } else {
      stat.combo++; stat.max = Math.max(stat.max, stat.combo);
      n.el?.classList.add('hit');
      hitSound(kind);
      requestAnimationFrame(() => { burst(n, kind); flashLane(n.lane); bumpCombo(); });
      if (navigator.vibrate && kind === 'p') navigator.vibrate(8);
    }
    stat.score = Math.round((1e6 * (stat.p + 0.6 * stat.g)) / N());
    scoreEl.textContent = stat.score.toLocaleString();
  }
  function press(l, x, y) {
    if (!(l >= 0 && l < LANES)) return;
    const rx = x ?? laneX(l); const ry = y ?? lineY();
    requestAnimationFrame(() => { ripple(rx, ry, l); flashLane(l); });
    if (!run) return;
    const T = now(); let best = null; let bd = 9;
    for (let i = next; i < notes.length; i++) {
      const n = notes[i];
      if (n.t - T > GOOD * 2) break;
      if (n.done || n.lane !== l) continue;
      const d = Math.abs(T - n.t) / rate();
      // 範圍放寬後，快唱的兩顆可能同時在範圍裡：先算最早那顆（晚一點點按，不會被下一顆搶走）
      if (d <= GOOD) { best = n; bd = d; break; }
    }
    if (best) judge(best, bd <= PERFECT ? 'p' : 'g');
  }
  field.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button,.hs-intro,.rg-start,.rg-result')) return;
    e.preventDefault();
    const fx0 = e.clientX - geo.x; const fy0 = e.clientY - geo.y;
    press(Math.min(LANES - 1, Math.max(0, Math.floor((fx0 / geo.w) * LANES))), fx0, fy0);
  });
  const KEYS = { a: 0, s: 1, d: 2, j: 0, k: 1, l: 2, 1: 0, 2: 1, 3: 2, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 1, ArrowRight: 2 };
  const onKey = (e) => {
    if (!document.body.contains(root)) return window.removeEventListener('keydown', onKey);
    if (e.repeat || KEYS[e.key] === undefined || !run) return;
    e.preventDefault(); press(KEYS[e.key]);
  };
  window.addEventListener('keydown', onKey);

  // ── 每一格畫面 ──
  function frame() {
    if (!document.body.contains(root)) { songStop(); return; }
    const T = now();
    const H = geo.h; const r = rate();
    // 新音符：提早 LEAD 秒出現在軌道最上面
    while (shown < notes.length && notes[shown].t - T <= LEAD) {
      const n = notes[shown++];
      const el = document.createElement('i');
      el.className = `rg-note ${noteCls(n)}`;
      el.style.setProperty('--l', n.lane);
      // 按鍵上只放一個大字（小字在手機上看不清楚）；讀音、中文意思在唱到那一刻跳到右上的大字框
      el.innerHTML = n.word ? `${WORD_ICON[n.word] ? `<i class="rg-wi" aria-hidden="true">${WORD_ICON[n.word]}</i>` : ''}<b lang="ko">${esc(n.word)}</b>` : `<b>${esc(n.ch)}</b>`;
      // 新的按鍵放在後面一層：快唱的兩顆靠很近時，先落下的那顆在最上面、字看得清楚
      notesEl.prepend(el); n.el = el;
    }
    for (let i = next; i < shown; i++) {
      const n = notes[i];
      if (!n.done && (T - n.t) / r > GOOD) judge(n, 'm');
      if (!n.flashed && T >= n.t) { n.flashed = true; flash(n); }
      if (n.el) {
        const p = 1 - (n.t - T) / LEAD; // 0＝最上面、1＝判定線
        if (n.done && n.done !== 'm') { if (!n.gone) { n.gone = true; setTimeout(() => n.el?.remove(), 260); } } else n.el.style.transform = `translate(-50%, -50%) translateY(${(p * H).toFixed(1)}px)`;
        if (p > 1.6) { n.el.remove(); n.el = null; }
      }
      if (i === next && n.done && n.flashed && !n.el) next++;
    }
    // 拍子：判定線和燈光跟著閃
    const [B, ph] = BEAT[st.id] || BEAT.v1;
    const b = Math.floor((T - ph) / B);
    if (b !== beatN && T > ph - 0.05) { beatN = b; kick(lineEl, 'pulse'); }
    const pg = Math.min(100, Math.round((T / (song.duration || 60)) * 200) / 2);
    if (pg !== frame.pg) { frame.pg = pg; progEl.style.width = `${pg}%`; }
    showLine(T); karaoke(T);
    // 舞台淨空：只有開頭（第一個圈圈出現前）和收尾（最後一個圈圈點完以後）讓主角清楚站出來；中間不切換，免得忽隱忽現
    const last = notes[notes.length - 1];
    const clear = !notes.length || T < notes[0].t - LEAD - 0.4 || (shown === notes.length && T > last.t + 0.6);
    if (clear !== root.classList.contains('clear')) root.classList.toggle('clear', clear);
    // 結算只在歌真的播完時（song.onended）
    if (run) raf = requestAnimationFrame(frame);
  }

  // ── 卡拉 OK 歌詞（上面一行）：唱到的字變亮、跳跳球跟著走，單字下面有中文 ──
  const SYL2JAMO = Object.fromEntries(items.map((x) => [x.syl, x.ch]));
  function showLine(T) {
    let i = -1;
    for (let k = 0; k < lines.length; k++) if (lines[k].t <= T + 0.15) i = k;
    if (i === showLine.last) return;
    showLine.last = i; karaoke.n = null;
    $('#hsLyric').innerHTML = lines[i] ? lyricHTML(lines[i]) : '';
  }
  function lyricHTML({ line, zh }) {
    const pairs = (zh || '').split('・').map((x) => x.split('＝')).filter((x) => x.length === 2);
    const open = {}; const close = {};
    pairs.forEach(([ko, mean], k) => {
      const at = line.lastIndexOf(ko);
      if (at >= 0) { open[at] = k; close[at + ko.length - 1] = [k, mean]; }
    });
    const jamoAt = {};
    for (const m of line.matchAll(/[가-힣]+/g)) if (m[0].length === 1 && SYL2JAMO[m[0]]) jamoAt[m.index] = 1;
    let html = ''; let n = 0;
    [...line].forEach((ch, i) => {
      if (open[i] !== undefined) html += `<b class="w w${open[i]}"><span>`;
      html += /[가-힣]/.test(ch) ? `<i class="k${jamoAt[i] ? ' j' : ''}" data-k="${n++}">${ch}</i>` : esc(ch);
      if (close[i]) html += `</span><small>${esc(close[i][1])}</small></b>`;
    });
    const plain = !pairs.length && zh;
    return `<span class="hit ${pairs.length ? 'has-w' : ''}"><i class="hs-ball" hidden></i>${html}</span>${plain ? `<small class="hs-zh">${esc(zh)}</small>` : ''}`;
  }
  function karaoke(T) {
    const cur = lines[showLine.last];
    if (!cur?.ks) return;
    const n = cur.ks.filter((x) => x <= T + 0.03).length;
    if (n === karaoke.n) return;
    karaoke.n = n;
    const ks = $app.querySelectorAll('#hsLyric .k');
    ks.forEach((el, i) => { el.classList.toggle('sung', i < n); el.classList.toggle('now', i === n - 1); });
    const el = ks[Math.max(n - 1, 0)]; const ball = $('#hsLyric .hs-ball');
    if (!el || !ball) return;
    ball.hidden = false;
    ball.style.left = `${el.offsetLeft + el.offsetWidth / 2}px`;
    ball.style.top = `${el.offsetTop - 4}px`;
    ball.classList.toggle('wait', n === 0);
    if (n > 0) { ball.classList.remove('hop'); void ball.offsetWidth; ball.classList.add('hop'); }
  }

  // ── 播放控制 ──
  function songStop() {
    run = false; cancelAnimationFrame(raf);
    if (song && !song.paused) song.pause();
  }
  async function play(fromStart) {
    stopSpeaking(); stopMusic();
    await ready;
    if (!document.body.contains(root)) return;
    if (!notes.length) { $('#rgStart .rg-best').textContent = '歌還沒下載好，等一下再試'; return; }
    song ??= Object.assign(new Audio(`assets/audio/song-${st.id}.mp3`), { preload: 'auto' });
    song.preservesPitch = true;
    song.playbackRate = rate();
    if (fromStart) { song.pause(); song.currentTime = 0; reset(); }
    song.onended = () => { if (!finished) { finished = true; notes.forEach((n) => { if (!n.done) judge(n, 'm'); }); finish(); } };
    try { await song.play(); } catch { return; }
    clk = { ct: -1, at: 0 };
    lag = outLag(); setTimeout(() => { lag = Math.max(lag, outLag()); }, 600);
    run = true;
    root.classList.add('playing', 'song');
    $('#rgStart').hidden = true; $('#hsIntro').hidden = true;
    $('#hsGo').innerHTML = `${ic('mic')}<b>開始</b>`;
    raf = requestAnimationFrame(frame);
  }
  // 暫停：點右上的收藏、說明、速度，或離開頁面時自動暫停
  function pause() {
    if (!run) return;
    songStop();
    root.classList.remove('playing');
    $('#rgStart').hidden = false;
    $('#rgStart .rg-best').innerHTML = '<small>暫停中</small>';
    $('#hsGo').innerHTML = `${ic('mic')}<b>繼續</b>`;
    $('#hsGo').dataset.resume = '1';
  }

  // ── 結算 ──
  function finish() {
    run = false; cancelAnimationFrame(raf);
    root.classList.remove('playing'); root.classList.add('clear');
    const n = N();
    const acc = (stat.p + 0.6 * stat.g) / n;
    const stars = acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : acc >= 0.4 ? 1 : 0;
    const fc = stat.m === 0;
    const h = rhythmState();
    const before = unlocked(h.rhythm);
    const old = h.rhythm[st.id] || { best: 0, stars: 0, combo: 0, fc: 0, plays: 0 };
    const newBest = stat.score > old.best;
    // 舞台小卡的卡面用「第一次拿到 2 星時」的裝扮；以後更新成績也保留
    h.rhythm[st.id] = { best: Math.max(old.best, stat.score), stars: Math.max(old.stars, stars), combo: Math.max(old.combo, stat.max), fc: old.fc || (fc ? 1 : 0), plays: old.plays + 1, outfit: old.outfit || (stars >= 2 ? outfit : undefined) };
    if (!h.rhythm[st.id].outfit) delete h.rhythm[st.id].outfit;
    // 活動頁的「節奏週排行」：記這週每首歌的最高分
    { const e = (store.get().ev ??= { tickets: 1 }); const wk = weekStart(); if (e.rweek?.week !== wk) e.rweek = { week: wk }; e.rweek[st.id] = Math.max(e.rweek[st.id] || 0, stat.score); }
    // 原本的學習紀錄：聽過的字母、40 音首頁的「唱完」記號、+10 應援值
    h.heard ??= {};
    items.forEach((x) => { h.heard[x.ch] = true; });
    h.sung = { ...(h.sung || {}), [st.id]: 1 };
    const after = unlocked(h.rhythm);
    const fresh = [
      ...after.cards.filter((x) => !before.cards.includes(x)).map((id) => ({ k: 'card', id })),
      ...after.titles.filter((x) => !before.titles.includes(x)).map((id) => ({ k: 'title', id })),
      ...after.skins.filter((x) => !before.skins.includes(x)).map((id) => ({ k: 'skin', id })),
    ];
    // 新稱號自動戴上（之後可以在收藏裡換）
    const nt = fresh.filter((x) => x.k === 'title').pop();
    if (nt) h.rhythmTitle = nt.id;
    store.addProgress(10, 'game', { title: `40 音節奏舞台・${st.title}` });
    sfx('reward'); if (stars >= 2) confetti(90);
    // 每個字母：全 Perfect＝金、有點到＝亮、沒點到＝要再練（點一下念給你聽）
    const letters = items.filter((x) => stat.per[x.ch]).map((x) => {
      const p = stat.per[x.ch];
      const cls = p.m ? 'miss' : p.g ? 'good' : 'perf';
      return `<button type="button" class="rg-let ${cls} ${VOWELS.has(x.ch) ? 'v' : 'c'}" data-say="${esc(x.syl)}" lang="ko"><b>${esc(x.ch)}</b><small>${esc(x.syl)}</small></button>`;
    }).join('');
    // 這首歌唱到的單字：點一下念給你聽（點到＝金色）
    const words = Object.entries(stat.words).map(([w, x]) => `<button type="button" class="rg-word ${x.ok ? 'ok' : ''}" data-say="${esc(w)}"><b lang="ko">${WORD_ICON[w] ? `<i aria-hidden="true">${WORD_ICON[w]}</i>` : ''}${esc(w)}</b><small>${esc(x.mean)}</small></button>`).join('');
    const box = document.createElement('div');
    box.className = 'rg-result';
    box.innerHTML = `
      <div class="rg-res-card">
        <span class="rg-res-stars">${[1, 2, 3].map((k) => `<i class="${stars >= k ? 'on' : ''}" style="--k:${k}">★</i>`).join('')}</span>
        ${fc ? '<b class="rg-res-fc">FULL COMBO!</b>' : ''}
        <b class="rg-res-score">${stat.score.toLocaleString()}</b>
        ${newBest && old.plays ? '<span class="rg-res-new">NEW RECORD</span>' : ''}
        <span class="rg-res-cnt"><i class="p"><b>${stat.p}</b>PERFECT</i><i class="g"><b>${stat.g}</b>GOOD</i><i class="m"><b>${stat.m}</b>MISS</i><i class="c"><b>${stat.max}</b>COMBO</i></span>
        <div class="rg-res-lets">${letters}</div>
        ${words ? `<div class="rg-res-words">${words}</div>` : ''}
        ${fresh.length ? `<div class="rg-res-get"><small>${ic('gift')} 新收藏！</small>${fresh.map(freshHTML).join('')}</div>` : ''}
        <span class="rg-res-xp">${ic('heart')} +10 應援值</span>
        <div class="rg-res-acts">
          <button type="button" class="rg-btn again">${ic('mic')}<b>再玩一次</b></button>
          <button type="button" class="rg-btn bag">${ic('trophy')}<b>收藏</b></button>
        </div>
      </div>`;
    field.append(box);
    box.querySelectorAll('.rg-let,.rg-word').forEach((b) => { b.onclick = () => speak(b.dataset.say, 'ko-KR', 0.7); });
    box.querySelector('.again').onclick = () => { box.remove(); play(true); };
    box.querySelector('.bag').onclick = () => openBag();
  }
  function freshHTML(x) {
    if (x.k === 'card') return `<span class="rg-get card">${stageCardHTML(x.id, rhythmState().rhythm[x.id])}</span>`;
    if (x.k === 'title') return `<span class="rg-get title">${ic('medal')}<b>${esc(TITLES.find((t) => t.id === x.id).name)}</b><small>稱號</small></span>`;
    return `<span class="rg-get skin"><i class="rg-note sk-${x.id} v"><b>ㅏ</b></i><b>${esc(SKINS.find((t) => t.id === x.id).name)}</b><small>音符造型</small></span>`;
  }

  // ── 我的舞台收藏：小卡、稱號、音符造型（全部事先看得到怎麼拿） ──
  function openBag() {
    pause();
    const h = rhythmState(); const R = h.rhythm; const u = unlocked(R);
    const m = $('#rgModal');
    m.innerHTML = `<div class="rg-bag" role="dialog" aria-label="我的舞台收藏">
      <button type="button" class="hs-in-x" data-x aria-label="關起來">✕</button>
      <h3>${ic('trophy')} 我的舞台收藏</h3>
      <h4>${ic('cards')} 舞台小卡 <small>${u.cards.length}／${STAGES.length}</small></h4>
      <div class="rg-bag-cards">${STAGES.map((x) => stageCardHTML(x.id, R[x.id], { locked: !u.cards.includes(x.id) })).join('')}</div>
      <h4>${ic('medal')} 稱號 <small>${u.titles.length}／${TITLES.length}</small></h4>
      <div class="rg-bag-titles">${TITLES.map((t) => {
        const ok = u.titles.includes(t.id);
        return `<button type="button" class="rg-tt ${ok ? '' : 'locked'} ${h.rhythmTitle === t.id && ok ? 'on' : ''}" data-title="${t.id}"${ok ? '' : ' disabled'}><b>${esc(t.name)}</b><small>${esc(t.how)}</small></button>`;
      }).join('')}</div>
      <h4>${ic('star')} 音符造型</h4>
      <div class="rg-bag-skins">${SKINS.map((t) => {
        const ok = u.skins.includes(t.id);
        return `<button type="button" class="rg-sk ${ok ? '' : 'locked'} ${skin() === t.id ? 'on' : ''}" data-skin="${t.id}"${ok ? '' : ' disabled'}><i class="rg-note sk-${t.id} ${t.id === 'heart' ? 'v' : 'c'}"><b>${ok ? 'ㄱ' : '?'}</b></i><b>${esc(t.name)}</b><small>${ok ? '' : esc(t.how)}</small></button>`;
      }).join('')}</div>
    </div>`;
    m.hidden = false;
    m.onclick = (e) => {
      if (e.target === m || e.target.closest('[data-x]')) { m.hidden = true; return; }
      const t = e.target.closest('[data-title]');
      if (t && !t.disabled) {
        h.rhythmTitle = h.rhythmTitle === t.dataset.title ? '' : t.dataset.title; store.save();
        m.querySelectorAll('[data-title]').forEach((b) => b.classList.toggle('on', b.dataset.title === h.rhythmTitle));
        const tag = $('.rg-title-tag'); const cur = title();
        if (tag) tag.innerHTML = cur ? `${ic('medal')}${esc(cur.name)}` : '';
        else if (cur) $('#rgStart').insertAdjacentHTML('afterbegin', `<span class="rg-title-tag">${ic('medal')}${esc(cur.name)}</span>`);
        sfx('tap');
      }
      const k = e.target.closest('[data-skin]');
      if (k && !k.disabled) {
        h.rhythmSkin = k.dataset.skin; store.save();
        m.querySelectorAll('[data-skin]').forEach((b) => b.classList.toggle('on', b.dataset.skin === h.rhythmSkin));
        root.className = root.className.replace(/skin-\w+/, `skin-${h.rhythmSkin}`);
        sfx('tap');
      }
    };
  }

  // ── 按鈕 ──
  const showIntro = (on) => {
    $('#hsIntro').hidden = !on;
    if (on) speak(introVoice, 'zh-TW'); else stopSpeaking();
  };
  $('#hsInX').onclick = () => showIntro(false);
  $('#hsInSay').onclick = () => speak(introVoice, 'zh-TW');
  $('#hsHelp').onclick = () => { pause(); showIntro($('#hsIntro').hidden); };
  $('#hsBag').onclick = () => openBag();
  if (firstTime) setTimeout(() => { if (!run && !$('#hsIntro').hidden && document.body.contains(root)) speak(introVoice, 'zh-TW'); }, 400);
  $('#hsGo').onclick = () => { const resume = $('#hsGo').dataset.resume; delete $('#hsGo').dataset.resume; play(!resume); };
  // 換歌不堆疊瀏覽紀錄：手機滑「上一頁」一次就離開舞台
  $('.hs-back').onclick = (e) => { e.preventDefault(); if (window.__fromHash === '#/hangul') history.back(); else location.replace('#/hangul'); };
  $app.querySelectorAll('.hs-tabs a').forEach((a) => { a.onclick = (e) => { e.preventDefault(); location.replace(a.getAttribute('href')); }; });
  // 速度：原速／慢速（音高不變；音符時間跟著歌曲秒數走，判定範圍用實際秒數，慢速一樣好點）
  $('#hsSpeed').onclick = () => {
    songSpeed = songSpeed === 'slow' ? 'normal' : 'slow';
    store.get().settings.songSpeed = songSpeed; store.save();
    $('#hsSpeed span').textContent = SONG_RATES[songSpeed].name;
    $('#hsSpeed').classList.toggle('on', songSpeed === 'slow');
    root.style.setProperty('--beat', `${(BEAT[st.id] || BEAT.v1)[0] / rate()}s`);
    if (song) song.playbackRate = rate();
  };
  root.style.setProperty('--beat', `${(BEAT[st.id] || BEAT.v1)[0] / rate()}s`);
  // 切到背景（接電話、切 App）自動暫停，不會回來時已經錯過一大段
  const onVis = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', onVis);
  // 離開這頁：音樂停掉、背景配樂恢復
  const leave = () => {
    songStop(); stopSpeaking(); startMusic();
    window.removeEventListener('hashchange', leave); window.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVis);
  };
  window.addEventListener('hashchange', leave);
  reset();
}

// 40 音首頁的歌曲卡可以顯示節奏遊戲最佳星數
export const rhythmStars = (id) => store.get().hangul?.rhythm?.[id]?.stars || 0;
