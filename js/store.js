'use strict';
/* =========================================================
   データの保存と読み込み
   データはすべて、この端末のブラウザの中（localStorage）に保存する。
   ========================================================= */

const STORE_KEY = 'jibun-techo-v1';

function defaultData() {
  return {
    version: 1,
    todos: [],      // Todoリスト  { id, title, genre, due, done, doneAt, createdAt }
    genres: ['課題', 'やりたいこと', '生活'],
    days: {},       // 日ごとの記録 { "2026-11-28": { tasks, journal, workout } }
    events: [],     // カレンダーの予定 { id, date, time, title }
    money: [],      // 家計簿 { id, date, kind:'out'|'in', cat, amount, memo, createdAt }
    memos: [],      // メモ { id, text, done, createdAt }
    repeats: [],    // くりかえし { id, title, kind:'task'|'kadai'|'note', days, lead, genre, start, lastDue }（repeat.js）
    settings: {
      budget: 50000,                         // 1か月の予算
      lastCat: { out: 'jisui', in: 'baito' }, // 前回選んだ種類（次回の初期値）
    },
  };
}

// 足りない項目を補う（古いデータや読み込んだバックアップでも動くように）
function normalize(d) {
  const base = defaultData();
  if (!d || typeof d !== 'object') return base;
  for (const k of Object.keys(base)) if (d[k] === undefined || d[k] === null) d[k] = base[k];
  d.settings = Object.assign(base.settings, d.settings);
  d.settings.lastCat = Object.assign({ out: 'jisui', in: 'baito' }, d.settings.lastCat);
  return d;
}

function loadData() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORE_KEY);
    return normalize(raw ? JSON.parse(raw) : null);
  } catch (e) {
    // 壊れたデータで上書きしてしまわないよう、別の名前で残しておく
    try { if (raw) localStorage.setItem(STORE_KEY + '-broken-' + Date.now(), raw); } catch (_) { /* 何もしない */ }
    return defaultData();
  }
}

let DB = loadData();

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(DB));
  } catch (e) {
    toast('保存できませんでした');
  }
}

/* ---- 日ごとの記録 ---- */
const EMPTY_JOURNAL = { text: '', mood: 0 };

// 見るだけのとき（記録がなければ空のものを返す。保存はしない）
function peekDay(date) {
  const d = DB.days[date] || {};
  return { tasks: d.tasks || [], journal: d.journal || EMPTY_JOURNAL, workout: d.workout || [] };
}
// 書き込むとき（記録がなければ作る）
function getDay(date) {
  const d = DB.days[date] || (DB.days[date] = {});
  if (!d.tasks) d.tasks = [];
  if (!d.journal) d.journal = { text: '', mood: 0 };
  if (!d.workout) d.workout = [];
  return d;
}

const MOODS = [
  { v: 1, face: '😣', label: 'しんどい' },
  { v: 2, face: '😕', label: 'いまいち' },
  { v: 3, face: '😐', label: 'ふつう' },
  { v: 4, face: '🙂', label: 'いい感じ' },
  { v: 5, face: '😄', label: '最高' },
];
const moodOf = v => MOODS.find(m => m.v === v);
