'use strict';
/* =========================================================
   アプリ全体の動き（画面の切り替え、ボタンの受付、起動）
   ========================================================= */

// 今どの画面・どの日付・どの月を見ているか
const ui = {
  tab: 'today',
  day: todayStr(),
  lastToday: todayStr(),
  calMonth: todayStr().slice(0, 7),
  calSel: todayStr(),
  calMode: 'month',            // カレンダーの表示：'month'（月）か 'week'（週）
  calWeek: weekStart(todayStr()), // 週間カレンダーで見ている週の月曜日
  moneyMonth: todayStr().slice(0, 7),
  todoGenre: 'all',
  showDoneTodos: false,
};

const VIEWS = {
  today: { title: '今日', render: () => renderToday() },
  todo: { title: 'Todoリスト', render: () => renderTodo() },
  calendar: { title: 'カレンダー', render: () => renderCalendar() },
  money: { title: '家計簿', render: () => renderMoney() },
  memo: { title: 'メモ', render: () => renderMemo() },
};

function render() {
  flushJournal();
  applyRepeats(); // くりかえしのタスク・Todoを自動で入れる
  const v = VIEWS[ui.tab];
  $('#title').textContent = v.title;
  $('#view').innerHTML = v.render();
  for (const b of $$('.tabbar [data-tab]')) b.classList.toggle('on', b.dataset.tab === ui.tab);
}

function go(tab) {
  if (!VIEWS[tab]) return;
  ui.tab = tab;
  render();
  window.scrollTo(0, 0);
}

/* ---- ボタン・フォームの受付 ---- */
document.addEventListener('click', e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) {
    // 「今日」タブをもう一度押したら、今日の日付に戻す
    if (tab.dataset.tab === 'today' && ui.tab === 'today') ui.day = todayStr();
    go(tab.dataset.tab);
    return;
  }
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) {
    e.preventDefault();
    fn(el, e);
  }
});

document.addEventListener('submit', e => {
  const form = e.target;
  const fn = SUBMITS[form.dataset.submit];
  if (fn) {
    e.preventDefault();
    fn(form, new FormData(form));
  }
});

document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]');
  if (el && CHANGES[el.dataset.change]) CHANGES[el.dataset.change](el, e);
});

document.addEventListener('input', e => {
  const el = e.target.closest('[data-input]');
  if (el && INPUTS[el.dataset.input]) INPUTS[el.dataset.input](el, e);
});

/* ---- アプリを閉じる・切り替えるとき／日付が変わったとき ---- */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    flushJournal();
    return;
  }
  const t = todayStr();
  if (t !== ui.lastToday) {
    // 開きっぱなしで日付が変わったら、「今日」を新しい日にする
    if (ui.day === ui.lastToday) ui.day = t;
    if (ui.calSel === ui.lastToday) ui.calSel = t;
    if (ui.calWeek === weekStart(ui.lastToday)) ui.calWeek = weekStart(t);
    ui.lastToday = t;
    if ($('#sheet-wrap').hidden) render();
  }
});
window.addEventListener('pagehide', flushJournal);

/* ---- 起動 ---- */
// URLの最後に #money などと付けると、その画面から始まる
const startTab = location.hash.replace('#', '');
if (VIEWS[startTab]) ui.tab = startTab;
render();

// ブラウザにデータを消さないようお願いする
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

// オフラインでも開けるようにする（ネット上に公開したときだけ動く）
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
