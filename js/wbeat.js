// 單字節奏：章節地圖上，每一章 BOSS 前面的一關，用這一章 3 天教過的 9 個字玩節奏遊戲（#/beat/<章>）
//   還沒有自己歌的章：伴奏是 Suno 純音樂「Word Beat Party」1～4（assets/audio/wbeat-inst1～4.mp3，100～102 BPM，
//     使用者用 Suno 免費方案做的，只能非商業使用），章節輪流用；檔案讀不到（離線、還沒快取）就改用 App 現場合成的鼓聲：
//     跟著唸：一個字一小節，韓文（左、粉紅）→ 英文（中、藍）→ 中文（右、紫）依序落到線上就點，App 同時念出韓文和英文
//     找一找：看板出現一個字（韓文、英文輪流）並念出來，先點那個字，再從掉下來的三張圖裡點對的那一張
//   有歌的章（assets/audio/song-w<章>.mp3＋.json；歌詞只用教過的字，寫在 tools/song-lyrics.json，
//     用 tools/song-timing.py、tools/song-onset.py、tools/song-pcenter.py 抓時間，格式跟 40 音節奏舞台一樣；
//     章號要加進下面的 SONG_CHAPTERS）：
//     歌唱到這一章的字，那個字剛好落到線上；後半首前後有空檔的字變成「找一找」三選一的圖
//   成績記在 hangul.rhythm['w<章>']，和 40 音節奏舞台共用稱號、音符造型、我的舞台收藏
import * as store from './store.js';
import { LEVELS, WORDS, CHAPTERS } from './course.js';
import { esc, ic, wic, speak, stopSpeaking, confetti, reducedMotion } from './util.js';
import { stopMusic, startMusic, sfx } from './sound.js';
import { avatarState, autoOutfit } from './avatar.js';
import { rhythmState, unlocked, audioCtx, hitSound, currentSkin, currentTitle, freshUnlocks, freshHTML, openRhythmBag } from './hsing.js';

const LANES = 3;
const LEAD = 1.5; // 音符從出現到落到判定線（歌曲秒數）
const PERFECT = 0.13; const GOOD = 0.26; // 判定範圍（實際秒數），跟 40 音節奏舞台一樣
const RATES = { normal: { rate: 1, name: '原速' }, slow: { rate: 0.75, name: '慢速' } };
const SYNTH = { beat: 0.6, ph: 0.5 }; // 合成鼓聲：100 BPM，第一拍在 0.5 秒
// 伴奏：使用者用 Suno 做的 4 首純音樂「Word Beat Party」1～4，還沒有自己歌的章輪流用（第 2 章第 1 首、第 3 章第 2 首…）。
// 每首都剪成 24 小節（譜面 23 小節＋淡出 1 小節）、音量統一（RMS −22 dBFS，留空間給念單字），
// 0.6 秒＝譜面第一個前奏小節的第一拍；第 1、2 首從原曲安靜的前奏剪，2 小節後音樂剛好變熱鬧、開始唸單字。
// beat＝一拍幾秒：伴奏大鼓起音對到拍子格線量出來的（剪檔前後各驗一次，誤差 < 0.01 秒）
const INSTS = [
  { src: 'assets/audio/wbeat-inst1.mp3', beat: 0.59985 },
  { src: 'assets/audio/wbeat-inst2.mp3', beat: 0.5881 },
  { src: 'assets/audio/wbeat-inst3.mp3', beat: 0.6 },
  { src: 'assets/audio/wbeat-inst4.mp3', beat: 0.59983 },
].map((x) => ({ ...x, ph: 0.6 }));
const instOf = (ch) => INSTS[(ch + INSTS.length - 2) % INSTS.length];
// 有自己歌的章（assets/audio/song-w<章>.mp3＋.json）：新做好一章的歌就把章號加進來（沒列的章不去抓，免得一直 404）
const SONG_CHAPTERS = new Set([1]);
const SYNC = -0.023; // 歌曲時間資料比瀏覽器播放的 mp3 晚 23 毫秒（同 40 音節奏舞台）
const THEMES = ['v1', 'c1', 'c2', 'v2']; // 舞台燈光、舞步：沿用 40 音節奏舞台的四套，每章輪流

// ───────── 章節資料 ─────────
const daysOf = (ch) => LEVELS.filter((l) => l.ch === ch && !l.boss);
export const beatWords = (ch) => daysOf(ch).flatMap((l) => l.words).map((id) => WORDS[id]).filter((w) => w?.ko && w?.en);
// 這一章的每一天都上完才解鎖（跟 BOSS 一樣）
export const beatOpen = (ch) => {
  const d = daysOf(ch); const c = store.get().course?.cleared || {};
  return d.length > 0 && d.every((l) => c[l.id]);
};
const recOf = (ch) => store.get().hangul?.rhythm?.[`w${ch}`];
// 英文、中文只取第一個說法：「rice / meal」→ rice、「hard (work hard)」→ hard、「帥／酷」→ 帥
const enOf = (w) => String(w.en).replace(/\s*\(.*?\)/g, '').split(/\s*\/\s*/)[0].trim();
const zhOf = (w) => String(w.zh).split(/[／/]/)[0].trim();
const picSrc = (w) => `assets/art/icons/w-${w.id}.webp`;
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// ───────── 章節地圖上的入口（每章 BOSS 前面） ─────────
export function beatNodeHTML(ch) {
  const ws = beatWords(ch);
  if (!ws.length) return '';
  const open = beatOpen(ch); const rec = recOf(ch);
  const chap = CHAPTERS.find((c) => c.id === ch);
  const stars = rec?.plays ? '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars) : '';
  const state = !open ? 'lock' : rec?.plays ? 'done' : 'new';
  return `<article class="map-beat ${state}" id="beat-${ch}">
    <a class="mb-stage" ${open ? `href="#/beat/${ch}"` : ''} tabindex="-1" aria-hidden="true">
      <i class="mb-lane"></i><i class="mb-lane"></i><i class="mb-lane"></i><i class="mb-line"></i>
      ${ws.slice(0, 3).map((w, i) => `<span class="mb-note n${i}">${wic(w)}</span>`).join('')}
    </a>
    <div class="mb-body">
      <small class="mb-kind">${ic('cards')}單字節奏${state === 'new' ? '<em>NEW</em>' : ''}</small>
      <b>${esc(chap?.title || `第 ${ch} 章`)}</b>
      ${stars ? `<span class="mn-stars">${stars}</span>` : ''}
      <span class="mb-words">${ws.map((w) => wic(w)).join('')}</span>
      ${open ? `<a class="pill-btn strong" href="#/beat/${ch}">${ic('mic')} ${rec?.plays ? '再玩一次' : '開始'}</a>` : '<small class="muted">完成這一章的每一天就會解鎖</small>'}
    </div>
  </article>`;
}
// 從單字節奏回章節地圖：地圖捲到剛剛那一關（不是今天的課）
export function beatMapFocus($app) {
  let id = '';
  try { id = sessionStorage.getItem('map.focus') || ''; sessionStorage.removeItem('map.focus'); } catch { /* 略過 */ }
  const el = /^beat-\d+$/.test(id) && $app.querySelector(`#${id}`);
  if (!el) return false;
  // 換頁程式畫完畫面後會捲回最上面（app.js route() 的 scrollTo(0, 0)），所以等下一格畫面再捲
  requestAnimationFrame(() => el.scrollIntoView({ block: 'center' }));
  return true;
}

// ───────── 譜面 ─────────
// 合成鼓聲版：一小節 4 拍；i＝開場、a＝跟著唸、t＝換場、b＝找一找、o＝收尾
const barsFor = (n) => `ii${'a'.repeat(n)}t${'b'.repeat(n)}oo`;
const sortNotes = (ns) => ns.sort((a, b) => a.t - b.t || (a.decoy || 0) - (b.decoy || 0));
// 找一找：正確的圖＋同一章另外兩個字的圖，三條軌道隨機排
function addPick(notes, words, w, t, grp) {
  const lanes = shuffle([0, 1, 2]);
  notes.push({ t, lane: lanes[0], kind: 'pic', w, grp });
  shuffle(words.filter((x) => x !== w)).slice(0, 2).forEach((x, i) => notes.push({ t, lane: lanes[i + 1], kind: 'pic', w: x, grp, decoy: 1 }));
}
function synthChart(words, plan) {
  const { beat, ph } = plan; const bars = [...plan.bars];
  const tb = (bar, b) => ph + (bar * 4 + b) * beat;
  const notes = []; const cues = [];
  const quiz = shuffle(words);
  let ai = 0; let qi = 0;
  bars.forEach((k, bar) => {
    const prev = bars[bar - 1];
    // 開場最後一小節：3、2、1、GO
    if (k === 'i' && bars[bar + 1] !== 'i') [3, 2, 1, 0].forEach((n, b) => cues.push({ t: tb(bar, b), type: 'count', n }));
    if (k === 'a') {
      const w = words[ai++ % words.length];
      if (prev !== 'a') cues.push({ t: tb(bar, -4), type: 'sec', sec: 'a' });
      cues.push({ t: tb(bar, -0.5), type: 'word', w });
      cues.push({ t: tb(bar, -0.5), type: 'say', text: `${w.ko} ${enOf(w)}`, lang: 'en-US' });
      notes.push({ t: tb(bar, 0), lane: 0, kind: 'ko', w }, { t: tb(bar, 2), lane: 1, kind: 'en', w }, { t: tb(bar, 3), lane: 2, kind: 'zh', w });
    } else if (k === 't') cues.push({ t: tb(bar, 0), type: 'sec', sec: 'b' });
    else if (k === 'b') {
      const w = quiz[qi % quiz.length]; const lang = qi % 2 ? 'en' : 'ko'; qi++;
      if (prev !== 'b' && prev !== 't') cues.push({ t: tb(bar, -4), type: 'sec', sec: 'b' });
      cues.push({ t: tb(bar, -1), type: 'ask', w, lang });
      cues.push({ t: tb(bar, -0.5), type: 'say', text: lang === 'ko' ? w.ko : enOf(w), lang: lang === 'ko' ? 'ko-KR' : 'en-US' });
      notes.push({ t: tb(bar, 0), lane: lang === 'ko' ? 0 : 1, kind: lang, w, q: 1 });
      addPick(notes, words, w, tb(bar, 2), bar);
    } else if (k === 'o' && prev !== 'o') cues.push({ t: tb(bar, 0), type: 'sec', sec: 'o' });
  });
  return { notes: sortNotes(notes), cues: cues.sort((a, b) => a.t - b.t), end: tb(bars.length - 1, 2) };
}
// 歌詞裡的韓文詞是不是這一章的字（이름이、친구예요 這種後面接助詞的也算；一個字的 네 要整個詞一樣）
const koParts = (w) => w.ko.split(/\s+/).map((p) => p.replace(/[^가-힣]/g, '')).filter(Boolean);
const sameTok = (tok, p, last) => (last && p.length > 1 ? tok.startsWith(p) : tok === p);
// 歌的一拍幾秒（判定線閃的速度）：同一行裡字跟字最常隔一個八分音符
const songBeat = (lines) => {
  const d = lines.flatMap((l) => (l.ks || []).slice(1).map((t, i) => t - l.ks[i])).filter((x) => x > 0.2 && x < 0.4).sort((a, b) => a - b);
  return d.length ? Math.round(2000 * d[d.length >> 1]) / 1000 : SYNTH.beat;
};
// 有歌的章：歌詞時間 → 唱到這一章的字的那一刻落一顆音符；同一個字固定在同一條軌道
function songChart(words, lines) {
  const forms = words.map((w, i) => ({ w, i, parts: koParts(w) })).sort((a, b) => b.parts.join('').length - a.parts.join('').length);
  const notes = []; const cues = [];
  lines.forEach((l, li) => {
    cues.push({ t: l.t + SYNC - 0.15, type: 'line', li });
    const toks = [...l.line.matchAll(/[가-힣]+/g)].map((m) => m[0]);
    const at = []; let k = 0;
    toks.forEach((tk) => { at.push(k); k += tk.length; }); // ks、kp 是逐字的：每個詞第一個字的位置
    for (let j = 0; j < toks.length; j++) {
      const f = forms.find(({ parts }) => parts.every((p, x) => toks[j + x] && sameTok(toks[j + x], p, x === parts.length - 1)));
      if (!f) continue;
      const t = l.kp?.[at[j]] ?? l.ks?.[at[j]];
      if (t != null) notes.push({ t: t + SYNC, lane: f.i % LANES, kind: 'ko', w: f.w });
      j += f.parts.length - 1;
    }
  });
  sortNotes(notes);
  // 後半首：前後都有空檔的字改成找一找（歌已經唱出這個字了，看圖點意思），兩題之間至少隔 1.6 秒
  const half = notes.length ? (notes[0].t + notes[notes.length - 1].t) / 2 : 0;
  const out = []; let lastPick = -9;
  notes.forEach((n, i) => {
    const gapL = n.t - (notes[i - 1]?.t ?? -9); const gapR = (notes[i + 1]?.t ?? 1e9) - n.t;
    if (n.t > half && gapL >= 1.1 && gapR >= 0.7 && n.t - lastPick >= 1.6) { addPick(out, words, n.w, n.t, i); lastPick = n.t; } else out.push(n);
  });
  return { notes: sortNotes(out), cues: cues.sort((a, b) => a.t - b.t), end: Infinity };
}

// ───────── 音符、看板的樣子 ─────────
// 文字鍵的字級：字越多越小（手機上一條軌道大約 120px 寬）
const fs = (t, k) => {
  const n = [...String(t)].length;
  if (k === 'en') return n <= 5 ? 24 : n <= 8 ? 20 : n <= 11 ? 16 : 14;
  if (k === 'ko') return n <= 2 ? 30 : n <= 3 ? 27 : n <= 4 ? 23 : n <= 5 ? 20 : 17;
  return n <= 2 ? 28 : n <= 3 ? 24 : n <= 4 ? 20 : 17;
};
function noteHTML(n) {
  if (n.kind === 'pic') return `<img class="wb-pic" src="${picSrc(n.w)}" alt="" draggable="false">`;
  const txt = n.kind === 'ko' ? n.w.ko : n.kind === 'en' ? enOf(n.w) : zhOf(n.w);
  // 韓文鍵頭上冒出單字圖；找一找的題目鍵是問號（圖就是答案，不能先給看）
  const badge = n.q ? '<i class="wb-qm">?</i>' : n.kind === 'ko' ? `<img class="wb-wi" src="${picSrc(n.w)}" alt="" draggable="false">` : '';
  return `${badge}<b lang="${n.kind === 'zh' ? 'zh-Hant' : n.kind}" style="--fs:${fs(txt, n.kind)}px">${esc(txt)}</b>`;
}
const LANG_ICONS = `<i class="wb-b-langs">${ic('ko')}${ic('en')}${ic('zh')}</i>`;
const secHTML = (sec) => (sec === 'a' ? `<div class="wb-b sec">${ic('mic')}<b>跟著唸</b>${LANG_ICONS}</div>` : sec === 'b' ? `<div class="wb-b sec">${ic('cards')}<b>找一找！</b></div>` : '');
const wordHTML = (w) => `<div class="wb-b word"><img class="wb-b-pic" src="${picSrc(w)}" alt=""><div class="wb-b-t"><b lang="ko">${esc(w.ko)}</b><em lang="en">${esc(enOf(w))}</em><small>${esc(w.zh)}</small></div></div>`;
const askHTML = (w, lang) => `<div class="wb-b ask ${lang}">${ic('speaker')}<b lang="${lang}">${esc(lang === 'ko' ? w.ko : enOf(w))}</b><i class="wb-qm">?</i></div>`;

// ───────── 音樂來源：歌檔（mp3）或合成鼓聲；now() 都是「耳朵聽到的」歌曲秒數 ─────────
// 喇叭／耳機的輸出延遲（一般 0.02～0.06 秒，藍牙耳機更久）
const outLag = () => { try { const a = audioCtx(); return Math.min(0.35, (a?.outputLatency || 0) + (a?.baseLatency || 0)); } catch { return 0; } };
function mp3Source(url, getRate, onEnd, fade = false) {
  const a = Object.assign(new Audio(url), { preload: 'auto' });
  let fadeT = 0;
  a.preservesPitch = true;
  a.onended = () => onEnd();
  let clk = { ct: -1, at: 0 }; let lag = 0;
  return {
    async start(from) {
      clearInterval(fadeT); a.volume = 1;
      a.playbackRate = getRate();
      if (typeof from === 'number') { a.pause(); a.currentTime = from; }
      await a.play();
      clk = { ct: -1, at: 0 };
      lag = outLag(); setTimeout(() => { lag = Math.max(lag, outLag()); }, 600);
    },
    pause() { if (!a.paused) a.pause(); },
    setRate(r) { a.playbackRate = r; },
    // audio.currentTime 更新得不夠細，用 performance.now() 在兩次更新之間補（同 40 音節奏舞台）
    now() {
      const ct = a.currentTime;
      if (a.paused) return ct - lag * a.playbackRate;
      const p = performance.now();
      if (ct !== clk.ct) clk = { ct, at: p };
      return Math.min(clk.ct + ((p - clk.at) / 1000) * a.playbackRate, clk.ct + 0.25) - lag * a.playbackRate;
    },
    duration: () => a.duration || 0,
    stop() { clearInterval(fadeT); a.onended = null; a.pause(); },
    // 歌：放完才結算，不用淡出。伴奏：譜面結束就 1.5 秒淡出（iPhone 不能改音量，就照檔案本身的淡出放完）
    fadeOut() {
      if (!fade) return;
      a.onended = null; clearInterval(fadeT);
      const v0 = a.volume; const t0 = performance.now();
      fadeT = setInterval(() => {
        const k = (performance.now() - t0) / 1500;
        if (k >= 1) { clearInterval(fadeT); a.pause(); return; }
        try { a.volume = v0 * (1 - k) ** 2; } catch { /* 略過 */ }
      }, 50);
    },
  };
}
// 合成鼓聲（Web Audio 現場排程）：大鼓每拍、拍手在第 2、4 拍、反拍 hi-hat、跳跳貝斯、鈴鐺和弦（C－G－Am－F）
function synthSource(plan, getRate) {
  const ac = audioCtx();
  if (!ac) return null;
  const { beat, ph } = plan; const bars = [...plan.bars];
  const STEP = beat / 2; // 八分音符
  const total = ph + bars.length * 4 * beat;
  let bus = null; let t0 = 0; let r0 = 1; let step = 0; let timer = 0; let playing = false; let pausedT = 0;
  const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  { const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const env = (g, at, peak, dur, a = 0.004) => { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + a); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); };
  const osc = (out, at, type, f0, dur, peak, f1) => {
    const o = ac.createOscillator(); const g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, at);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, at + dur * 0.35);
    env(g, at, peak, dur); o.connect(g).connect(out); o.start(at); o.stop(at + dur + 0.05);
  };
  const nz = (out, at, dur, peak, type, freq, q = 0.8) => {
    const s = ac.createBufferSource(); const f = ac.createBiquadFilter(); const g = ac.createGain();
    s.buffer = nb; f.type = type; f.frequency.value = freq; f.Q.value = q;
    env(g, at, peak, dur, 0.002); s.connect(f).connect(g).connect(out); s.start(at, Math.random() * 0.5); s.stop(at + dur + 0.05);
  };
  const I = {
    kick: (o, at, v = 1) => { osc(o, at, 'sine', 160, 0.34, 0.95 * v, 46); nz(o, at, 0.02, 0.15 * v, 'highpass', 3000); },
    clap: (o, at, v = 1) => { nz(o, at, 0.025, 0.42 * v, 'bandpass', 1500, 1); nz(o, at + 0.011, 0.025, 0.38 * v, 'bandpass', 1500, 1); nz(o, at + 0.022, 0.17, 0.48 * v, 'bandpass', 1300, 0.9); },
    hat: (o, at, v = 1, open = false) => nz(o, at, open ? 0.2 : 0.045, 0.2 * v, 'highpass', 8000, 0.6),
    bass: (o, at, m, dur, v = 1) => {
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 4;
      f.frequency.setValueAtTime(1400, at); f.frequency.exponentialRampToValueAtTime(260, at + dur); f.connect(o);
      osc(f, at, 'square', hz(m), dur, 0.15 * v);
    },
    pad: (o, at, chord, dur, v = 1) => chord.forEach((m) => {
      const x = ac.createOscillator(); const g = ac.createGain();
      x.type = 'triangle'; x.frequency.value = hz(m);
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.045 * v, at + 0.08); g.gain.setTargetAtTime(0.0001, at + dur * 0.7, dur * 0.2);
      x.connect(g).connect(o); x.start(at); x.stop(at + dur + 0.4);
    }),
    bell: (o, at, m, v = 1) => { osc(o, at, 'sine', hz(m), 0.6, 0.12 * v); osc(o, at, 'sine', hz(m + 12), 0.3, 0.04 * v); osc(o, at, 'triangle', hz(m + 24), 0.12, 0.015 * v); },
    tick: (o, at, hi) => osc(o, at, 'triangle', hi ? 1760 : 1175, 0.07, 0.22),
    crash: (o, at) => nz(o, at, 1.6, 0.2, 'highpass', 4500, 0.5),
    riser: (o, at, dur) => {
      const s = ac.createBufferSource(); const f = ac.createBiquadFilter(); const g = ac.createGain();
      s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(400, at); f.frequency.exponentialRampToValueAtTime(6000, at + dur);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.12, at + dur * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.05);
      s.connect(f).connect(g).connect(o); s.start(at); s.stop(at + dur + 0.1);
    },
  };
  const PROG = [[60, 64, 67], [59, 62, 67], [57, 60, 64], [57, 60, 65]]; // C、G、Am、F
  const ROOT = [48, 43, 45, 41];
  function playStep(k, at, r) {
    const bar = Math.floor(k / 8); const p = k % 8; const kind = bars[bar];
    if (!kind || !bus) return;
    const o = bus; const B = beat / r; // 實際一拍幾秒
    const chord = PROG[bar % 4]; const root = ROOT[bar % 4];
    const on = p % 2 === 0; const b = p >> 1;
    if (kind === 'i') {
      if (on) I.kick(o, at, 0.8); else I.hat(o, at, 0.8);
      if (p === 0) I.pad(o, at, chord, B * 4, 0.8);
      if (bars[bar + 1] !== 'i' && on) I.tick(o, at, b === 3); // 數拍子 3、2、1、GO
      return;
    }
    if (kind === 'o' && bar === bars.length - 1) {
      if (p === 0) { I.kick(o, at); I.crash(o, at); I.pad(o, at, [60, 64, 67, 72], B * 4, 1.3); I.bass(o, at, 48, B * 2); [72, 76, 79].forEach((m) => I.bell(o, at, m, 0.8)); }
      return;
    }
    if (kind === 't') { // 換場：鼓漸強＋往上衝的音效
      if (p === 0) { I.kick(o, at); I.crash(o, at); I.riser(o, at, B * 4); }
      if (p >= 4) I.clap(o, at, 0.4 + p * 0.1);
      if (on) I.bell(o, at, chord[b % 3] + 12, 0.6);
      I.hat(o, at, 0.5);
      return;
    }
    // 跟著唸（a）比較清淡，留空間給念單字；找一找（b）、收尾多一串鈴鐺
    if (on) I.kick(o, at);
    if (on && (b === 1 || b === 3)) I.clap(o, at, 0.85);
    if (!on) I.hat(o, at, 0.9, kind === 'b' && p === 7);
    I.bass(o, at, root + (on ? 0 : 12), B * 0.45, on ? 1 : 0.7);
    if (p === 0) I.pad(o, at, chord, B * 4, kind === 'a' ? 0.8 : 1);
    if (kind === 'a') { if (p === 0 || p === 4) I.bell(o, at, chord[2] + 12, 0.5); } else I.bell(o, at, [chord[0], chord[1], chord[2], chord[1]][p % 4] + (p >= 4 ? 24 : 12), 0.55);
  }
  const mkBus = () => {
    const g = ac.createGain(); const c = ac.createDynamicsCompressor();
    g.gain.value = 0.6; c.threshold.value = -14; c.ratio.value = 3; c.attack.value = 0.003; c.release.value = 0.2;
    g.connect(c).connect(ac.destination);
    return g;
  };
  const dropBus = () => {
    if (!bus) return;
    const g = bus; bus = null;
    try { g.gain.setTargetAtTime(0, ac.currentTime, 0.015); } catch { /* 略過 */ }
    setTimeout(() => { try { g.disconnect(); } catch { /* 略過 */ } }, 400);
  };
  // 耳朵現在聽到的是哪一刻：有 getOutputTimestamp 就用（已經算進輸出延遲），沒有就用 currentTime 扣延遲
  const heard = () => {
    try { const ts = ac.getOutputTimestamp?.(); if (ts?.contextTime > 0 && ts.performanceTime > 0) return ts.contextTime + (performance.now() - ts.performanceTime) / 1000; } catch { /* 略過 */ }
    return ac.currentTime - Math.min(0.35, (ac.outputLatency || 0) + (ac.baseLatency || 0));
  };
  const clock = () => (heard() - t0) * r0;
  // 往前排 0.16 秒內要響的音（每 25 毫秒檢查一次）
  function pump() {
    if (!playing) return;
    const horizon = ac.currentTime + 0.16;
    for (;;) {
      const sT = ph + step * STEP;
      if (sT > total) break;
      const at = t0 + sT / r0;
      if (at > horizon) break;
      if (at > ac.currentTime - 0.02) playStep(step, Math.max(at, ac.currentTime), r0);
      step++;
    }
  }
  return {
    async start(from) {
      ac.resume?.();
      const T = typeof from === 'number' ? from : pausedT;
      r0 = getRate();
      dropBus(); bus = mkBus();
      t0 = ac.currentTime + 0.12 - T / r0;
      step = Math.max(0, Math.ceil((T - ph) / STEP - 1e-6));
      playing = true; clearInterval(timer); timer = setInterval(pump, 25); pump();
    },
    pause() { if (!playing) return; pausedT = clock(); playing = false; clearInterval(timer); dropBus(); },
    // 換速度：從現在這一刻接著用新速度排
    setRate() { if (playing) this.start(clock()); },
    now() { return playing ? clock() : pausedT; },
    duration: () => total,
    stop() { playing = false; clearInterval(timer); dropBus(); },
    fadeOut() { if (bus) bus.gain.setTargetAtTime(0, ac.currentTime + 0.8, 0.4); setTimeout(() => this.stop(), 2600); },
  };
}

// ───────── 畫面 ─────────
export function renderWordBeat($app, arg) {
  const ch = parseInt(arg, 10);
  const chap = CHAPTERS.find((c) => c.id === ch);
  const words = chap ? beatWords(ch) : [];
  // 還沒解鎖、或沒有這一章：回章節地圖
  if (!words.length || !beatOpen(ch)) { location.replace('#/map'); return; }
  const key = `w${ch}`;
  let speed = store.get().settings?.songSpeed === 'slow' ? 'slow' : 'normal';
  const rate = () => RATES[speed].rate;
  const outfit = avatarState().outfit || autoOutfit();
  const theme = THEMES[(ch - 1) % THEMES.length];
  const rec0 = recOf(ch);
  const ex = words[0];
  const title0 = currentTitle();
  const introVoice = '單字節奏！先跟著唸：韓文、英文、中文依序掉下來，落到亮亮的線上就點。再來找一找：聽到一個字，點它的圖！';
  $app.innerHTML = `
    <section class="hs rg wb clear st-${theme} skin-${currentSkin()}" style="--beat:${SYNTH.beat / rate()}s">
      <div class="hs-bg" aria-hidden="true"><img src="assets/art/bg-stage.webp" alt=""><i class="hs-spot l"></i><i class="hs-spot r"></i><span class="rg-deco">${Array.from({ length: 9 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span></div>
      <header class="hs-top">
        <a class="hs-back" href="#/map" aria-label="回章節地圖">‹</a>
        <b>${ic('cards')} 單字節奏</b>
        <button type="button" class="hs-help" id="hsBag" aria-label="我的舞台收藏">${ic('trophy')}</button>
        <button type="button" class="hs-help" id="hsHelp" aria-label="怎麼玩">?</button>
        <button type="button" class="hs-speed${speed === 'slow' ? ' on' : ''}" id="hsSpeed">${ic('speaker')}<span>${RATES[speed].name}</span></button>
      </header>
      <div class="hs-lyric rg-lyric" id="hsLyric" aria-live="off"></div>
      <div class="rg-field" id="rgField">
        <div class="hs-me" aria-hidden="true"><img class="hs-base" src="assets/art/me-${esc(outfit)}.webp" alt="" onerror="this.onerror=null;this.src='assets/art/sprite-me.webp'"><span class="hs-dance"><i class="hs-spr"></i></span></div>
        <div class="rg-plane" id="rgPlane" aria-hidden="true">
          ${Array.from({ length: LANES }, (_, i) => `<i class="rg-lane" style="--l:${i}"></i>`).join('')}
          <div class="rg-notes" id="rgNotes"></div>
          <i class="rg-line" id="rgLine"></i>
        </div>
        <div class="rg-crowd" aria-hidden="true">${Array.from({ length: 13 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
        <div class="rg-pads" aria-hidden="true">${Array.from({ length: LANES }, (_, i) => `<i class="rg-pad" style="--l:${i}"></i>`).join('')}</div>
        <div class="wb-langs" aria-hidden="true">${['ko', 'en', 'zh'].map((k) => `<i>${ic(k)}</i>`).join('')}</div>
        <div class="rg-fx" id="rgFx" aria-hidden="true"></div>
        <div class="rg-hud" aria-hidden="true">
          <span class="rg-score"><small>SCORE</small><b id="rgScore">0</b></span>
          <span class="rg-prog"><i id="rgProg"></i></span>
        </div>
        <div class="rg-combo" id="rgCombo" aria-live="polite"></div>
        <div class="rg-flash" id="rgFlash" aria-live="polite"></div>
        <div class="rg-start" id="rgStart">
          ${title0 ? `<span class="rg-title-tag">${ic('medal')}${esc(title0.name)}</span>` : ''}
          <span class="rg-mode">${ic('star')}節奏遊戲</span>
          <span class="rg-start-song">${esc(chap.title)}</span>
          <span class="wb-start-words" aria-hidden="true">${words.map((w) => wic(w)).join('')}</span>
          <span class="rg-best">${rec0?.plays ? `${[1, 2, 3].map((n) => `<i class="${rec0.stars >= n ? 'on' : ''}">★</i>`).join('')}<small>${rec0.best.toLocaleString()}</small>` : ''}</span>
          <button type="button" class="hs-go" id="hsGo">${ic('mic')}<b>開始</b></button>
        </div>
        <div class="hs-intro" id="hsIntro" role="dialog" aria-label="怎麼玩" hidden>
          <button type="button" class="hs-in-x" id="hsInX" aria-label="收起來">✕</button>
          <small class="hs-in-k">${ic('cards')} 單字節奏</small>
          <b class="hs-in-h">這一章的 ${words.length} 個字，跟著拍子點</b>
          <div class="rg-in-demo" aria-hidden="true"><i class="rg-note wb-n t ko demo"><img class="wb-wi" src="${picSrc(ex)}" alt=""><b lang="ko" style="--fs:${fs(ex.ko, 'ko')}px">${esc(ex.ko)}</b></i><i class="rg-in-line"></i><i class="rg-in-tap"></i></div>
          <ol class="hs-in-steps">
            <li><i class="pk">${ic('ko')}</i><span><b>跟著唸</b>韓・英・中</span></li>
            <li><i class="gd">${ic('cards')}</i><span><b>找一找</b>點對的圖</span></li>
            <li><i class="st">${ic('trophy')}</i><span><b>星星</b>換稱號</span></li>
          </ol>
          <button type="button" class="hs-in-say" id="hsInSay">${ic('speaker')} 再聽一次</button>
        </div>
      </div>
      <div class="rg-modal" id="rgModal" hidden></div>
    </section>`;

  const $ = (q) => $app.querySelector(q);
  const root = $('.wb');
  const field = $('#rgField'); const plane = $('#rgPlane'); const fx = $('#rgFx');
  const notesEl = $('#rgNotes'); const lineEl = $('#rgLine'); const progEl = $('#rgProg'); const scoreEl = $('#rgScore');
  const board = $('#hsLyric'); const flashEl = $('#rgFlash');

  // 舞步精靈圖：自己目前的裝扮有畫好舞步才跳舞，沒有就是站著的立繪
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
  spr.src = `assets/art/dance/${outfit}-${theme}.webp`;

  // ── 音樂和譜面：有這一章的歌（song-w<章>.json）就用歌，沒有就用 Suno 純音樂伴奏（讀不到再改合成鼓聲）──
  const synthPlan = () => ({ song: false, beat: SYNTH.beat, ph: SYNTH.ph, bars: barsFor(words.length) });
  const inst = instOf(ch);
  let plan = { song: false, inst: true, beat: inst.beat, ph: inst.ph, bars: barsFor(words.length) };
  const ready = (SONG_CHAPTERS.has(ch) ? fetch(`assets/audio/song-${key}.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)) : Promise.resolve(null)).then((j) => {
    if (Array.isArray(j) && j.length && j.every((l) => typeof l?.t === 'number' && typeof l.line === 'string')) plan = { song: true, beat: songBeat(j), lines: j };
  }).catch(() => {});
  const wordIn = (tk) => words.find((w) => { const p = koParts(w)[0]; return p && sameTok(tk, p, true); });
  const lineHTML = (line) => `<div class="wb-b line" lang="ko">${esc(line).replace(/[가-힣]+/g, (tk) => { const w = wordIn(tk); return w ? `<b>${tk}<small>${esc(zhOf(w))}</small></b>` : tk; })}</div>`;

  // ── 遊戲狀態 ──
  let chart = { notes: [], cues: [], end: 0 }; let notes = []; let N = 1;
  let src = null; let run = false; let raf = 0; let starting = false; let finished = false;
  let next = 0; let shown = 0; let ci = 0; let beatN = -1; let pulseI = 0;
  let stat = null;
  const reset = () => {
    notes.forEach((n) => n.el?.remove());
    chart = plan.song ? songChart(words, plan.lines) : synthChart(words, plan);
    notes = chart.notes;
    N = notes.filter((n) => !n.decoy).length || 1;
    next = 0; shown = 0; ci = 0; beatN = -1; pulseI = 0; finished = false;
    stat = { p: 0, g: 0, m: 0, combo: 0, max: 0, score: 0, words: {} };
    notesEl.innerHTML = ''; fx.innerHTML = '';
    scoreEl.textContent = '0'; $('#rgCombo').innerHTML = ''; progEl.style.width = '0%';
    flashEl.className = 'rg-flash'; flashEl.innerHTML = '';
    root.classList.remove('sec-a', 'sec-b');
    board.innerHTML = plan.song ? '' : secHTML('a');
  };

  // ── 特效（同 40 音節奏舞台）──
  // 版面尺寸只在大小改變時量一次（每一格畫面都去量，手機上會一直重排而卡頓）
  const geo = { x: 0, y: 0, w: 1, top: 0, h: 1 };
  const measure = () => { const fr = field.getBoundingClientRect(); geo.x = fr.left; geo.y = fr.top; geo.w = fr.width || 1; geo.top = plane.offsetTop; geo.h = plane.offsetHeight || 1; };
  measure();
  const ro = window.ResizeObserver ? new ResizeObserver(measure) : null;
  ro?.observe(field);
  window.addEventListener('resize', measure); window.addEventListener('scroll', measure, { passive: true });
  const laneX = (l) => (geo.w * (l + 0.5)) / LANES;
  const lineY = () => geo.top + geo.h;
  const lite = matchMedia('(pointer: coarse)').matches; // 手機：特效粒子少一點
  const calm = reducedMotion();
  const kickQ = new Set();
  const kick = (el, cls) => { if (!el) return; el.classList.remove(cls); kickQ.add([el, cls]); if (kickQ.size === 1) requestAnimationFrame(() => { for (const [e, c] of kickQ) e.classList.add(c); kickQ.clear(); }); };
  const fxAdd = (cls, x, y, html = '', style = '') => {
    const el = document.createElement('i');
    el.className = cls; el.style.cssText = `left:${x}px;top:${y}px;${style}`; el.innerHTML = html;
    fx.append(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 1500);
    return el;
  };
  const pads = [...$app.querySelectorAll('.rg-pad')]; const lanesEl = [...$app.querySelectorAll('.rg-lane')];
  const flashLane = (l) => { kick(pads[l], 'on'); kick(lanesEl[l], 'on'); };
  const ripple = (x, y, l) => { fxAdd(`rg-rip l${l}`, x, y); if (!calm && !lite) fxAdd(`rg-rip l${l} late`, x, y); };
  const sparkCls = (n) => (n.kind === 'ko' ? 'v' : n.kind === 'en' ? 'c' : 'w');
  const burst = (n, kind) => {
    const x = laneX(n.lane); const y = lineY();
    fxAdd(`rg-shock ${kind}`, x, y);
    if (!calm) {
      const parts = lite ? (kind === 'p' ? 5 : 3) : kind === 'p' ? 10 : 6;
      for (let i = 0; i < parts; i++) {
        const a = (i / parts) * Math.PI * 2 + Math.random() * 0.5; const d = 46 + Math.random() * 40;
        fxAdd(`rg-spark ${sparkCls(n)}`, x, y, '', `--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 20}px`);
      }
    }
    fxAdd(`rg-judge ${kind}`, x, y - 70, kind === 'p' ? 'PERFECT' : 'GOOD');
  };
  const bumpCombo = () => {
    const c = $('#rgCombo'); c.innerHTML = stat.combo >= 3 ? `<b>${stat.combo}</b><small>COMBO</small>` : '';
    kick(c, 'bump');
    if (stat.combo && stat.combo % 10 === 0) { fxAdd('rg-cheer', geo.w / 2, field.clientHeight * 0.3, `${stat.combo} COMBO!`); kick(root, 'fever'); sfx('ding'); }
  };
  // 右上角小框：剛剛點的是哪個字（圖＋韓文）；找一找點錯會變紅，顯示正確的圖
  const showFlash = (n, kind) => {
    flashEl.className = `rg-flash ${kind !== 'm' ? 'hit' : n.kind === 'pic' ? 'bad' : ''}`;
    flashEl.innerHTML = `<img src="${picSrc(n.w)}" alt=""><small lang="ko">${esc(n.w.ko)}</small>`;
    kick(flashEl, 'go');
  };

  // ── 判定 ──
  function judge(n, kind, wrong) {
    n.done = kind;
    const ws = (stat.words[n.w.id] ??= { hit: 0, all: 0, q: null });
    if (n.kind === 'pic') ws.q = (ws.q ?? true) && kind !== 'm'; else { ws.all++; ws.hit += kind !== 'm' ? 1 : 0; }
    stat[kind]++;
    // 這一題的另外兩張圖：點錯的那張搖一搖，其他淡掉
    if (n.grp != null) notes.forEach((x) => { if (x.decoy && x.grp === n.grp && !x.done) { x.done = 'x'; x.el?.classList.add(x === wrong ? 'bad' : 'gone'); } });
    if (kind === 'm') {
      stat.combo = 0;
      n.el?.classList.add(n.kind === 'pic' ? 'reveal' : 'miss');
      fxAdd('rg-judge m', laneX(n.lane), lineY() - 60, 'MISS');
      $('#rgCombo').innerHTML = '';
      if (wrong) sfx('soft');
    } else {
      stat.combo++; stat.max = Math.max(stat.max, stat.combo);
      n.el?.classList.add('hit');
      hitSound(kind);
      requestAnimationFrame(() => { burst(n, kind); flashLane(n.lane); bumpCombo(); });
      if (navigator.vibrate && kind === 'p') navigator.vibrate(8);
    }
    // 找一找的題目鍵（問號）不秀圖：圖就是答案，要等點完三選一才給看
    if (n.kind === 'pic' || (n.kind === 'ko' && !n.q)) showFlash(n, kind);
    stat.score = Math.round((1e6 * (stat.p + 0.6 * stat.g)) / N);
    scoreEl.textContent = stat.score.toLocaleString();
  }
  function press(l, x, y) {
    if (!(l >= 0 && l < LANES)) return;
    const rx = x ?? laneX(l); const ry = y ?? lineY();
    requestAnimationFrame(() => { ripple(rx, ry, l); flashLane(l); });
    if (!run) return;
    const T = src.now(); const r = rate();
    for (let i = next; i < notes.length; i++) {
      const n = notes[i];
      if (n.t - T > GOOD * 2) break;
      if (n.done || n.lane !== l || Math.abs(T - n.t) / r > GOOD) continue;
      // 找一找點到別的圖＝答錯（正確的那張發光給你看）
      if (n.decoy) { const a = notes.find((z) => z.grp === n.grp && !z.decoy); if (a && !a.done) judge(a, 'm', n); return; }
      judge(n, Math.abs(T - n.t) / r <= PERFECT ? 'p' : 'g');
      return;
    }
  }
  field.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button,.hs-intro,.rg-start,.rg-result')) return;
    e.preventDefault();
    const x0 = e.clientX - geo.x; const y0 = e.clientY - geo.y;
    press(Math.min(LANES - 1, Math.max(0, Math.floor((x0 / geo.w) * LANES))), x0, y0);
  });
  const KEYS = { a: 0, s: 1, d: 2, j: 0, k: 1, l: 2, 1: 0, 2: 1, 3: 2, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 1, ArrowRight: 2 };
  const onKey = (e) => {
    if (!document.body.contains(root)) return window.removeEventListener('keydown', onKey);
    if (e.repeat || KEYS[e.key] === undefined || !run) return;
    e.preventDefault(); press(KEYS[e.key]);
  };
  window.addEventListener('keydown', onKey);

  // ── 每一格畫面 ──
  function spawn(n) {
    const el = document.createElement('i');
    el.className = `rg-note wb-n ${n.kind}${n.kind === 'pic' ? '' : ' t'}${n.q ? ' q' : ''}`;
    el.style.setProperty('--l', n.lane);
    el.innerHTML = noteHTML(n);
    notesEl.prepend(el); n.el = el; // 新的放後面一層：先落下的在最上面
  }
  function runCue(c, T) {
    if (c.type === 'say') { if (T - c.t < 0.4) speak(c.text, c.lang); return; }
    if (c.type === 'count') { if (T - c.t < 0.3) fxAdd('rg-cheer wb-count', geo.w / 2, field.clientHeight * 0.42, c.n ? String(c.n) : 'GO!'); return; }
    if (c.type === 'sec') {
      root.classList.toggle('sec-a', c.sec === 'a'); root.classList.toggle('sec-b', c.sec === 'b');
      board.innerHTML = c.sec === 'o' ? `<div class="wb-b end">${words.map((w) => wic(w)).join('')}</div>` : secHTML(c.sec);
      if (c.sec === 'b' && T - c.t < 0.3) sfx('ding');
    } else if (c.type === 'word') board.innerHTML = wordHTML(c.w);
    else if (c.type === 'ask') board.innerHTML = askHTML(c.w, c.lang);
    else if (c.type === 'line') board.innerHTML = lineHTML(plan.lines[c.li].line);
  }
  function frame() {
    if (!document.body.contains(root)) { run = false; src?.stop(); return; }
    const T = src.now(); const r = rate(); const H = geo.h;
    // 新音符：提早 LEAD 秒出現在軌道最上面
    while (shown < notes.length && notes[shown].t - T <= LEAD) spawn(notes[shown++]);
    for (let i = next; i < shown; i++) {
      const n = notes[i];
      if (!n.done && !n.decoy && (T - n.t) / r > GOOD) judge(n, 'm');
      if (n.el) {
        const p = 1 - (n.t - T) / LEAD; // 0＝最上面、1＝判定線
        if (n.done && n.done !== 'm') {
          if (!n.gone) { n.gone = true; const el = n.el; setTimeout(() => { el.remove(); if (n.el === el) n.el = null; }, n.done === 'x' ? 450 : 260); }
        } else n.el.style.transform = `translate(-50%, -50%) translateY(${(p * H).toFixed(1)}px)`;
        if (p > 1.6) { n.el.remove(); n.el = null; }
      }
      if (i === next && n.done && !n.el) next++;
    }
    while (ci < chart.cues.length && chart.cues[ci].t <= T) runCue(chart.cues[ci++], T);
    // 判定線跟著閃：合成鼓聲照拍子；歌曲版在每個字落下的那一刻
    if (!plan.song) {
      const b = Math.floor((T - plan.ph) / plan.beat);
      if (b !== beatN && T > plan.ph - 0.05) { beatN = b; kick(lineEl, 'pulse'); }
    } else {
      let hit = false;
      while (pulseI < notes.length && notes[pulseI].t <= T) { hit ||= !notes[pulseI].decoy; pulseI++; }
      if (hit) kick(lineEl, 'pulse');
    }
    const total = Number.isFinite(chart.end) ? chart.end : src.duration() || 60;
    const pg = Math.min(100, Math.round((T / total) * 200) / 2);
    if (pg !== frame.pg) { frame.pg = pg; progEl.style.width = `${pg}%`; }
    // 舞台淨空：開頭（第一個音符出現前）和收尾（最後一個點完）讓主角清楚站出來
    const last = notes[notes.length - 1];
    const clear = !notes.length || T < notes[0].t - LEAD - 0.4 || (shown === notes.length && T > last.t + 0.6);
    if (clear !== root.classList.contains('clear')) root.classList.toggle('clear', clear);
    if (T >= chart.end) { end(); return; }
    if (run) raf = requestAnimationFrame(frame);
  }
  function end() {
    if (finished) return;
    finished = true;
    notes.forEach((n) => { if (!n.done && !n.decoy) judge(n, 'm'); });
    finish();
  }

  // ── 播放控制 ──
  async function play(fromStart) {
    if (starting) return;
    starting = true;
    audioCtx(); // 在手指點下去的當下喚醒聲音（iPhone 規定）
    stopSpeaking(); stopMusic();
    try {
      await ready;
      if (!document.body.contains(root)) return;
      if (fromStart || !src) {
        src?.stop();
        $app.querySelector('.rg-result')?.remove();
        reset();
        src = plan.song ? mp3Source(`assets/audio/song-${key}.mp3`, rate, end) : plan.inst ? mp3Source(inst.src, rate, end, true) : synthSource(plan, rate);
        if (!src) { $('#rgStart .rg-best').textContent = '這台裝置不能播放聲音'; return; }
      }
      try {
        await src.start(fromStart ? 0 : undefined);
      } catch {
        // 歌檔、伴奏讀不到（還沒下載好、離線）：改用合成鼓聲
        if (!plan.song && !plan.inst) return;
        src?.stop();
        plan = synthPlan();
        reset(); src = synthSource(plan, rate);
        if (!src) return;
        await src.start(0);
      }
      root.style.setProperty('--beat', `${plan.beat / rate()}s`);
      run = true;
      root.classList.add('playing', 'song');
      $('#rgStart').hidden = true; $('#hsIntro').hidden = true;
      $('#hsGo').innerHTML = `${ic('mic')}<b>開始</b>`;
      raf = requestAnimationFrame(frame);
    } finally { starting = false; }
  }
  // 暫停：點收藏、說明，或切到背景時自動暫停
  function pause() {
    if (!run) return;
    run = false; cancelAnimationFrame(raf);
    src?.pause(); stopSpeaking();
    root.classList.remove('playing');
    $('#rgStart').hidden = false;
    $('#rgStart .rg-best').innerHTML = '<small>暫停中</small>';
    $('#hsGo').innerHTML = `${ic('mic')}<b>繼續</b>`;
    $('#hsGo').dataset.resume = '1';
  }

  // ── 結算 ──
  function finish() {
    run = false; cancelAnimationFrame(raf);
    stopSpeaking();
    root.classList.remove('playing', 'sec-a', 'sec-b'); root.classList.add('clear');
    src?.fadeOut();
    const acc = (stat.p + 0.6 * stat.g) / N;
    const stars = acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : acc >= 0.4 ? 1 : 0;
    const fc = stat.m === 0;
    const h = rhythmState();
    const before = unlocked(h.rhythm);
    const old = h.rhythm[key] || { best: 0, stars: 0, combo: 0, fc: 0, plays: 0 };
    const newBest = stat.score > old.best;
    h.rhythm[key] = { best: Math.max(old.best, stat.score), stars: Math.max(old.stars, stars), combo: Math.max(old.combo, stat.max), fc: old.fc || (fc ? 1 : 0), plays: (old.plays || 0) + 1 };
    // 找一找答對、而且今天剛好該複習的字：算一次複習（間隔往後延）；答錯不扣，可能只是手指沒點準
    const L = store.get().course?.learned || {}; const today = store.today();
    words.forEach((w) => { if (stat.words[w.id]?.q && L[w.id]?.due && L[w.id].due <= today) store.reviewWord(w.id, true); });
    const fresh = freshUnlocks(before); // 新稱號、音符造型（新稱號自動戴上）
    store.addProgress(10, 'game', { title: `單字節奏・第 ${ch} 章` });
    sfx('reward'); if (stars >= 2) confetti(90);
    // 這一章的字：找一找答對＝綠框；點一下念韓文和英文
    const rows = words.map((w) => {
      const x = stat.words[w.id];
      return `<button type="button" class="wb-rw ${x?.q === true ? 'ok' : x?.q === false ? 'miss' : ''}" data-id="${w.id}">${wic(w)}<b lang="ko">${esc(w.ko)}</b><small lang="en">${esc(enOf(w))}</small><small>${esc(w.zh)}</small></button>`;
    }).join('');
    const box = document.createElement('div');
    box.className = 'rg-result';
    box.innerHTML = `
      <div class="rg-res-card">
        <span class="rg-res-stars">${[1, 2, 3].map((k) => `<i class="${stars >= k ? 'on' : ''}" style="--k:${k}">★</i>`).join('')}</span>
        ${fc ? '<b class="rg-res-fc">FULL COMBO!</b>' : ''}
        <b class="rg-res-score">${stat.score.toLocaleString()}</b>
        ${newBest && old.plays ? '<span class="rg-res-new">NEW RECORD</span>' : ''}
        <span class="rg-res-cnt"><i class="p"><b>${stat.p}</b>PERFECT</i><i class="g"><b>${stat.g}</b>GOOD</i><i class="m"><b>${stat.m}</b>MISS</i><i class="c"><b>${stat.max}</b>COMBO</i></span>
        <div class="wb-res-words">${rows}</div>
        ${fresh.length ? `<div class="rg-res-get"><small>${ic('gift')} 新收藏！</small>${fresh.map(freshHTML).join('')}</div>` : ''}
        <span class="rg-res-xp">${ic('heart')} +10 應援值</span>
        <div class="rg-res-acts">
          <button type="button" class="rg-btn again">${ic('mic')}<b>再玩一次</b></button>
          <button type="button" class="rg-btn bag">${ic('trophy')}<b>收藏</b></button>
          <button type="button" class="rg-btn map">${ic('map')}<b>章節地圖</b></button>
        </div>
      </div>`;
    field.append(box);
    box.querySelectorAll('.wb-rw').forEach((b) => { b.onclick = () => { const w = WORDS[b.dataset.id]; speak(`${w.ko} ${enOf(w)}`, 'en-US'); }; });
    box.querySelector('.again').onclick = () => play(true);
    box.querySelector('.bag').onclick = () => openRhythmBag(root);
    box.querySelector('.map').onclick = () => goBack();
  }

  // ── 按鈕 ──
  const showIntro = (on) => { $('#hsIntro').hidden = !on; if (on) speak(introVoice, 'zh-TW'); else stopSpeaking(); };
  $('#hsInX').onclick = () => showIntro(false);
  $('#hsInSay').onclick = () => speak(introVoice, 'zh-TW');
  $('#hsHelp').onclick = () => { pause(); showIntro($('#hsIntro').hidden); };
  $('#hsBag').onclick = () => { pause(); openRhythmBag(root); };
  $('#hsGo').onclick = () => { const resume = $('#hsGo').dataset.resume; delete $('#hsGo').dataset.resume; play(!resume); };
  // 返回：從章節地圖來就用瀏覽器的上一頁（不堆疊紀錄）；從別的地方來（上完課的成績單）就回章節地圖。地圖會捲到這一關
  function goBack() {
    try { sessionStorage.setItem('map.focus', `beat-${ch}`); } catch { /* 略過 */ }
    if (window.__fromHash === '#/map') history.back(); else location.replace('#/map');
  }
  $('.hs-back').onclick = (e) => { e.preventDefault(); goBack(); };
  // 速度：原速／慢速（音高不變；判定範圍用實際秒數，慢速一樣好點）；和 40 音節奏舞台共用設定
  $('#hsSpeed').onclick = () => {
    speed = speed === 'slow' ? 'normal' : 'slow';
    store.get().settings.songSpeed = speed; store.save();
    $('#hsSpeed span').textContent = RATES[speed].name;
    $('#hsSpeed').classList.toggle('on', speed === 'slow');
    root.style.setProperty('--beat', `${plan.beat / rate()}s`);
    if (run) src?.setRate(rate());
  };
  // 切到背景（接電話、切 App）自動暫停
  const onVis = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', onVis);
  // 離開這頁：音樂停掉、背景配樂恢復
  const leave = () => {
    run = false; cancelAnimationFrame(raf);
    src?.stop(); stopSpeaking(); startMusic();
    window.removeEventListener('hashchange', leave); window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure);
    document.removeEventListener('visibilitychange', onVis);
    ro?.disconnect();
  };
  window.addEventListener('hashchange', leave);
  reset();
  // 有歌的章：歌詞資料讀到以後重排一次（還沒開始玩的話）
  ready.then(() => { if (plan.song && !run && !src && document.body.contains(root)) reset(); });
}
