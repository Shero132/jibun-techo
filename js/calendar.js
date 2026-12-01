'use strict';
/* =========================================================
   カレンダー
   予定・Todoの締切・筋トレをマークで表示。
   日にちを押すと、その日のタスク（○×）・ジャーナル・筋トレ・出費を見返せる。
   ========================================================= */

function eventsOn(date) {
  return DB.events
    .filter(e => e.date === date)
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}

function eventRow(e, canDelete) {
  return `
    <div class="item ev">
      <span class="ev-time">${e.time ? esc(e.time) : '終日'}</span>
      <div class="item-main"><div class="item-title">${esc(e.title)}</div></div>
      ${canDelete ? `<button class="del" data-act="deleteEvent" data-id="${e.id}" aria-label="削除">×</button>` : ''}
    </div>`;
}

// その日のタスクに ○ × をつけて表示（終わったものは薄く・取り消し線）
function taskResultRow(t, date) {
  let mark = '<span class="mark">・</span>';
  if (t.done) mark = '<span class="mark ok">○</span>';
  else if (date < todayStr()) mark = '<span class="mark ng">×</span>';
  return `
    <div class="item ${t.done ? 'done' : ''}">
      ${mark}
      <div class="item-main"><div class="item-title">${esc(t.title)}</div></div>
    </div>`;
}

function renderCalendar() {
  const seg = `
    <div class="seg cal-seg">
      <button class="${ui.calMode === 'month' ? 'on' : ''}" data-act="calMode" data-v="month">月</button>
      <button class="${ui.calMode === 'week' ? 'on' : ''}" data-act="calMode" data-v="week">週</button>
    </div>`;
  return seg + (ui.calMode === 'week' ? renderWeek() : renderMonth());
}

function renderMonth() {
  const ym = ui.calMonth;
  const [y, m] = ym.split('-').map(Number);
  const startW = new Date(y, m - 1, 1).getDay();
  const n = daysInMonth(ym);
  const today = todayStr();

  const evDates = new Set(DB.events.map(e => e.date));
  const dueDates = new Set(DB.todos.filter(t => t.due && !t.done).map(t => t.due));

  let cells = WEEK.map((w, i) => `<div class="cal-wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('');
  for (let i = 0; i < startW; i++) cells += '<div></div>';
  for (let d = 1; d <= n; d++) {
    const ds = `${ym}-${String(d).padStart(2, '0')}`;
    const day = peekDay(ds);
    const wd = (startW + d - 1) % 7;
    const cls = [
      'cal-cell',
      wd === 0 ? 'sun' : wd === 6 ? 'sat' : '',
      ds === today ? 'today' : '',
      ds === ui.calSel ? 'sel' : '',
    ].join(' ');
    const mood = moodOf(day.journal.mood);
    cells += `
      <button class="${cls}" data-act="calSelect" data-date="${ds}">
        <span class="cal-num">${d}</span>
        <span class="cal-marks">
          ${evDates.has(ds) ? '<i class="dot ev"></i>' : ''}
          ${dueDates.has(ds) ? '<i class="dot due"></i>' : ''}
        </span>
        <span class="cal-icons">${day.workout.length ? '💪' : ''}${mood ? mood.face : ''}</span>
      </button>`;
  }

  return `
    <section class="card">
      <div class="month-nav">
        <button class="round" data-act="calMove" data-n="-1" aria-label="前の月">‹</button>
        <div class="month-title">${fmtMonth(ym)}</div>
        <button class="round" data-act="calMove" data-n="1" aria-label="次の月">›</button>
      </div>
      <div class="cal-grid">${cells}</div>
      <div class="legend">
        <span><i class="dot ev"></i>予定</span>
        <span><i class="dot due"></i>締切</span>
        <span>💪 筋トレ</span>
        <span>😄 気分</span>
      </div>
    </section>
    ${renderDayDetail(ui.calSel)}
  `;
}

function renderDayDetail(d) {
  const day = peekDay(d);
  const evs = eventsOn(d);
  const dues = DB.todos.filter(t => t.due === d);
  const outs = moneyOn(d).filter(x => x.kind === 'out');
  const mood = moodOf(day.journal.mood);
  const doneN = day.tasks.filter(t => t.done).length;

  return `
    <section class="card detail">
      <div class="card-head">
        <h2>${fmtDate(d)}</h2>
        <button class="mini" data-act="openDay" data-date="${d}">この日のページへ</button>
      </div>

      <h3>予定</h3>
      <div class="list">${evs.map(e => eventRow(e, true)).join('')}</div>
      <form class="inline-add" data-submit="addEvent">
        <input type="hidden" name="date" value="${d}">
        <input type="time" name="time" class="time" aria-label="時間">
        <input name="title" placeholder="予定を追加" autocomplete="off" enterkeyhint="done">
        <button class="btn primary small">追加</button>
      </form>

      ${dues.length ? `
        <h3>締切のTodo</h3>
        <div class="list">${dues.map(t => {
          const late = !t.done && d < todayStr();
          return `
          <div class="item ${t.done ? 'done' : ''}">
            <span class="mark ${t.done ? 'ok' : late ? 'ng' : ''}">${t.done ? '○' : late ? '×' : '・'}</span>
            <div class="item-main"><div class="item-title">${esc(t.title)}</div>
              <div class="item-meta"><span class="tag">${esc(t.genre)}</span></div></div>
          </div>`;
        }).join('')}</div>` : ''}

      <h3>タスク ${day.tasks.length ? `<span class="sub">${doneN} / ${day.tasks.length} 達成</span>` : ''}</h3>
      ${day.tasks.length
        ? `<div class="list">${day.tasks.map(t => taskResultRow(t, d)).join('')}</div>`
        : '<p class="empty small">記録なし</p>'}

      ${day.workout.length ? `
        <h3>筋トレ 💪</h3>
        <div class="list">${day.workout.map(w => workoutRow(w, d)).join('')}</div>` : ''}

      <h3>ジャーナル</h3>
      ${mood || day.journal.text ? `
        ${mood ? `<p class="mood-line">${mood.face} ${mood.label}</p>` : ''}
        ${day.journal.text ? `<p class="journal-view">${esc(day.journal.text)}</p>` : ''}`
        : '<p class="empty small">まだ書いていません</p>'}

      <h3>出費 <span class="sub">${yen(sum(outs, x => x.amount))}</span></h3>
      ${outs.length ? `<div class="list">${outs.map(moneyRow).join('')}</div>` : '<p class="empty small">記録なし</p>'}
    </section>`;
}

Object.assign(ACTIONS, {
  calMove(el) { ui.calMonth = addMonths(ui.calMonth, Number(el.dataset.n)); render(); },
  calSelect(el) { ui.calSel = el.dataset.date; render(); },
  openDay(el) { ui.day = el.dataset.date; go('today'); },
  deleteEvent(el) {
    if (!confirm('この予定を削除しますか？')) return;
    DB.events = DB.events.filter(e => e.id !== el.dataset.id);
    save();
    render();
  },
});

SUBMITS.addEvent = (form, fd) => {
  const title = fd.get('title').trim();
  if (!title) return;
  DB.events.push({ id: uid(), date: fd.get('date'), time: fd.get('time') || '', title });
  save();
  render();
  toast('予定を追加しました');
};
