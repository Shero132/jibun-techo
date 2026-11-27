'use strict';
/* =========================================================
   共通の小さな道具（日付・お金の表示、下から出る入力画面、通知）
   ========================================================= */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// 入力された文字をそのまま画面に出しても安全なようにする
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// データ1件ごとの背番号
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ---- 日付 ---- 日付は "2026-11-28" の形の文字列で扱う */
function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const todayStr = () => ymd(new Date());
function parseYmd(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function addDays(s, n) {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}
// a から b まで何日あるか
function daysBetween(a, b) {
  return Math.round((parseYmd(b) - parseYmd(a)) / 86400000);
}
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
function fmtDate(s) {
  const d = parseYmd(s);
  return `${d.getMonth() + 1}月${d.getDate()}日(${WEEK[d.getDay()]})`;
}
function fmtShort(s) {
  const d = parseYmd(s);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/* ---- 月 ---- 月は "2026-11" の形 */
function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function fmtMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${y}年${m}月`;
}
function daysInMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

/* ---- お金 ---- */
const yen = n => '¥' + Math.round(n).toLocaleString('ja-JP');
const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);

/* ---- ボタンなどが押されたときの処理の登録先 ----
   画面のボタンに data-act="名前" と書いておくと、ACTIONS の同じ名前の処理が動く */
const ACTIONS = {};  // ボタンを押したとき
const SUBMITS = {};  // フォームを送信したとき（data-submit）
const CHANGES = {};  // 選択が変わったとき（data-change）
const INPUTS = {};   // 文字を入力している最中（data-input）

/* ---- 下から出てくる入力画面（シート） ---- */
function openSheet(html, onOpen) {
  $('#sheet').innerHTML = '<div class="sheet-grip"></div>' + html;
  $('#sheet-wrap').hidden = false;
  document.body.classList.add('noscroll');
  if (onOpen) onOpen($('#sheet'));
}
function closeSheet() {
  $('#sheet-wrap').hidden = true;
  $('#sheet').innerHTML = '';
  document.body.classList.remove('noscroll');
}
ACTIONS.closeSheet = closeSheet;

/* ---- 画面下にちょっと出る通知 ---- */
let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
