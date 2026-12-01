'use strict';
/* =========================================================
   くりかえし（毎日・毎週決まっていること）と 週間カレンダー
   種類は3つ：
     task … その曜日になると「今日のタスク」に自動で入る（例：寝る前に部屋を整える）
     kadai … 締切の何日か前に Todo に入り、締切の日は今日のタスクにも入る（例：毎週木曜の課題提出）
     note … タスクにはせず、表示するだけ（例：燃えるゴミの日）
   データ：DB.repeats = [{ id, title, kind, days:[曜日の番号 0=日〜6=土], lead, genre, start, lastDue }]
   ========================================================= */

const REPEAT_KINDS = {
  task: { icon: '🔁', label: 'タスク', desc: 'その曜日になると、今日のタスクに自動で入ります（例：寝る前に部屋を整える、ゴミ出し）' },
  kadai: { icon: '📝', label: '課題', desc: '締切の何日か前に Todo に入り、締切の日は今日のタスクにも入ります（例：毎週木曜の課題提出）' },
  note: { icon: '📌', label: 'メモだけ', desc: 'タスクにはせず、週間カレンダーと今日のページに表示するだけです（例：燃えるゴミの日）' },
};
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // 月曜はじまり

const weekdayOf = date => parseYmd(date).getDay();
const repeatsOn = date => DB.repeats.filter(r => r.days.includes(weekdayOf(date)));
// その日をふくむ週の月曜日
const weekStart = date => addDays(date, -((weekdayOf(date) + 6) % 7));

function daysLabel(days) {
  const s = [...days].sort().join(',');
  if (days.length === 7) return '毎日';
  if (s === '1,2,3,4,5') return '平日';
  if (s === '0,6') return '土日';
  return '毎週 ' + WEEK_ORDER.filter(w => days.includes(w)).map(w => WEEK[w]).join('・');
}

/* ---- 自動で入れる処理（画面を表示するたびに呼ばれる） ---- */
function applyRepeats() {
  if (!DB.repeats.length) return;
  const t = todayStr();
  let changed = false;

  // 課題：締切の lead 日前になったら、締切つきの Todo を作る
  for (const r of DB.repeats) {
    if (r.kind !== 'kadai') continue;
    for (let i = 0; i <= r.lead; i++) {
      const due = addDays(t, i);
      // 一度作った締切は作り直さない（Todo を消しても復活しないように）
      if (!r.days.includes(weekdayOf(due)) || due <= (r.lastDue || '')) continue;
      DB.todos.push({
        id: uid(), title: r.title, genre: r.genre || DB.genres[0], due,
        done: false, doneAt: null, createdAt: Date.now(), repeatId: r.id,
      });
      r.lastDue = due;
      changed = true;
    }
  }

  // 今日のタスクに入れる（1日1回だけ。消したタスクは戻ってこない）
  const applied = (DB.days[t] && DB.days[t].repeats) || [];
  for (const r of repeatsOn(t)) {
    if (r.kind === 'note' || applied.includes(r.id) || (r.start && r.start > t)) continue;
    const day = getDay(t);
    if (!day.repeats) day.repeats = [];
    day.repeats.push(r.id);
    if (r.kind === 'task') {
      day.tasks.push({ id: uid(), title: r.title, done: false, todoId: null, repeatId: r.id });
    } else {
      const todo = DB.todos.find(x => x.repeatId === r.id && x.due === t);
      if (todo && !todo.done) addTaskFromTodo(t, todo.id);
    }
    changed = true;
  }
  if (changed) save();
}

/* ---- 週間カレンダー ---- */
function weekLine(icon, text, cls = '') {
  return `<div class="wk-line ${cls}"><span class="wk-ic">${icon}</span><span>${text}</span></div>`;
}

function renderWeek() {
  const start = ui.calWeek;
  const today = todayStr();
  const isThisWeek = start === weekStart(today);

  const rows = [0, 1, 2, 3, 4, 5, 6].map(i => {
    const d = addDays(start, i);
    const wd = weekdayOf(d);
    const day = peekDay(d);
    const reps = repeatsOn(d);
    const lines = [];
    for (const r of reps) {
      if (r.kind === 'task') {
        const done = day.tasks.some(x => x.repeatId === r.id && x.done);
        lines.push(weekLine('🔁', esc(r.title), done ? 'done' : ''));
      } else if (r.kind === 'kadai') {
        const todo = DB.todos.find(x => x.repeatId === r.id && x.due === d);
        lines.push(weekLine('📝', `${esc(r.title)}<small>締切</small>`, todo && todo.done ? 'done' : ''));
      } else {
        lines.push(weekLine('📌', esc(r.title), 'note'));
      }
    }
    for (const e of eventsOn(d)) {
      lines.push(weekLine('<i class="dot ev"></i>', `${e.time ? `<b class="wk-time">${esc(e.time)}</b>` : ''}${esc(e.title)}`));
    }
    // 締切のTodo（くりかえしの課題で、上にもう出ているものは除く）
    for (const t of DB.todos.filter(x => x.due === d && !reps.some(r => r.id === x.repeatId))) {
      lines.push(weekLine('<i class="dot due"></i>', `${esc(t.title)}<small>締切</small>`, t.done ? 'done' : ''));
    }
    const cls = ['wk-day', d === today ? 'today' : '', wd === 0 ? 'sun' : wd === 6 ? 'sat' : ''].join(' ');
    return `
      <button class="${cls}" data-act="openDay" data-date="${d}">
        <span class="wk-date"><b>${parseYmd(d).getDate()}</b><small>${WEEK[wd]}</small></span>
        <span class="wk-body">${lines.join('') || '<span class="wk-empty">—</span>'}</span>
      </button>`;
  }).join('');

  const order = Object.keys(REPEAT_KINDS);
  const list = DB.repeats.length
    ? DB.repeats.slice()
      .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
      .map(r => `
        <button class="item" data-act="editRepeat" data-id="${r.id}">
          <span class="cat-icon">${REPEAT_KINDS[r.kind].icon}</span>
          <div class="item-main">
            <div class="item-title">${esc(r.title)}</div>
            <div class="item-meta">
              <span class="tag">${REPEAT_KINDS[r.kind].label}</span>
              <span>${daysLabel(r.days)}</span>
              ${r.kind === 'kadai' ? `<span>・${r.lead}日前からTodoに</span>` : ''}
            </div>
          </div>
        </button>`).join('')
    : '<p class="empty">まだありません。毎日・毎週決まっていることを登録すると、自動で今日のタスクやTodoに入ります</p>';

  return `
    <section class="card">
      <div class="month-nav">
        <button class="round" data-act="weekMove" data-n="-7" aria-label="前の週">‹</button>
        <div class="month-title">${fmtShort(start)}〜${fmtShort(addDays(start, 6))}</div>
        <button class="round" data-act="weekMove" data-n="7" aria-label="次の週">›</button>
      </div>
      ${isThisWeek ? '' : '<button class="link center" data-act="weekThis">今週に戻る</button>'}
      <div class="wk-list">${rows}</div>
      <div class="legend">
        <span>🔁 タスク</span><span>📝 課題</span><span>📌 メモ</span>
        <span><i class="dot ev"></i>予定</span><span><i class="dot due"></i>締切</span>
      </div>
    </section>

    <section class="card">
      <div class="card-head">
        <h2>くりかえし</h2>
        <span class="sub">毎日・毎週のこと</span>
      </div>
      <div class="list">${list}</div>
      <button class="btn soft small" data-act="newRepeat">＋ くりかえしを追加</button>
    </section>`;
}

/* ---- くりかえしの登録・編集画面 ---- */
function openRepeatSheet(id) {
  const r = (id && DB.repeats.find(x => x.id === id))
    || { title: '', kind: 'task', days: [], lead: 6, genre: DB.genres.includes('課題') ? '課題' : DB.genres[0] };
  openSheet(`
    <h2 class="sheet-title">${id ? 'くりかえしを編集' : 'くりかえしを追加'}</h2>
    <form class="form" data-submit="saveRepeat">
      <input type="hidden" name="id" value="${id || ''}">
      <input type="hidden" name="kind" value="${r.kind}">
      <label class="field"><span>名前</span>
        <input name="title" required placeholder="例：寝る前に部屋を整える" value="${esc(r.title)}" autocomplete="off">
      </label>
      <div class="field"><span>種類</span>
        <div class="seg three">
          ${Object.entries(REPEAT_KINDS).map(([k, v]) =>
            `<button type="button" class="${r.kind === k ? 'on' : ''}" data-act="repeatKind" data-v="${k}">${v.icon} ${v.label}</button>`).join('')}
        </div>
        <p class="note" id="kind-desc">${REPEAT_KINDS[r.kind].desc}</p>
      </div>
      <div class="field"><span id="days-label">${r.kind === 'kadai' ? '締切の曜日' : '曜日'}</span>
        <div class="wd-chips">
          ${WEEK_ORDER.map(w => `
            <label class="wd-chip ${w === 0 ? 'sun' : w === 6 ? 'sat' : ''}">
              <input type="checkbox" name="days" value="${w}" ${r.days.includes(w) ? 'checked' : ''}><span>${WEEK[w]}</span>
            </label>`).join('')}
        </div>
        <button type="button" class="link" data-act="repeatAllDays">毎日にする</button>
      </div>
      <div id="kadai-opts" ${r.kind === 'kadai' ? '' : 'hidden'}>
        <div class="grid2">
          <label class="field"><span>Todoに入れる日</span>
            <select name="lead">${[1, 2, 3, 4, 5, 6, 7].map(n =>
              `<option value="${n}" ${n === r.lead ? 'selected' : ''}>${n}日前から</option>`).join('')}</select>
          </label>
          <label class="field"><span>ジャンル</span><select name="genre">${genreOptions(r.genre)}</select></label>
        </div>
      </div>
      <button class="btn primary block">保存</button>
      ${id ? `<button type="button" class="btn danger-soft block" data-act="deleteRepeat" data-id="${id}">削除</button>` : ''}
    </form>`);
}

Object.assign(ACTIONS, {
  calMode(el) { ui.calMode = el.dataset.v; render(); },
  openWeek() { ui.calMode = 'week'; ui.calWeek = weekStart(todayStr()); go('calendar'); },
  weekMove(el) { ui.calWeek = addDays(ui.calWeek, Number(el.dataset.n)); render(); },
  weekThis() { ui.calWeek = weekStart(todayStr()); render(); },
  newRepeat() { openRepeatSheet(); },
  editRepeat(el) { openRepeatSheet(el.dataset.id); },

  repeatKind(el) {
    const form = el.closest('form');
    const k = el.dataset.v;
    form.elements.namedItem('kind').value = k;
    for (const b of $$('[data-act="repeatKind"]', form)) b.classList.toggle('on', b === el);
    $('#kind-desc').textContent = REPEAT_KINDS[k].desc;
    $('#days-label').textContent = k === 'kadai' ? '締切の曜日' : '曜日';
    $('#kadai-opts').hidden = k !== 'kadai';
  },
  repeatAllDays(el) {
    for (const c of $$('[name="days"]', el.closest('form'))) c.checked = true;
  },

  deleteRepeat(el) {
    if (!confirm('このくりかえしを削除しますか？（もう入っているタスクやTodoは残ります）')) return;
    DB.repeats = DB.repeats.filter(r => r.id !== el.dataset.id);
    save();
    closeSheet();
    render();
  },
});

SUBMITS.saveRepeat = (form, fd) => {
  const title = fd.get('title').trim();
  const days = fd.getAll('days').map(Number);
  if (!title) return;
  if (!days.length) { toast('曜日を1つ以上選んでください'); return; }
  const id = fd.get('id');
  const old = id && DB.repeats.find(r => r.id === id);
  const rec = Object.assign(old || { id: uid(), start: todayStr(), lastDue: '' }, {
    title, days, kind: fd.get('kind'),
    lead: Number(fd.get('lead')) || 6, genre: fd.get('genre') || '',
  });
  if (!old) DB.repeats.push(rec);
  save();
  closeSheet();
  render(); // ここで今日の分が自動で入る
  toast(old ? '保存しました' : 'くりかえしを追加しました');
};
