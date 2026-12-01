'use strict';
/* =========================================================
   今日のページ
   今日のタスク・今日の出費・筋トレ・ジャーナル（気分と反省）を1つの画面にまとめる。
   上の ‹ › で日付を切り替えると、ほかの日のページとしても使える。
   ========================================================= */

// 前の日の「やり残し」のうち、まだこの日に入っていないもの
function carryCandidates(date) {
  const prev = peekDay(addDays(date, -1));
  const cur = peekDay(date);
  return prev.tasks.filter(t => {
    if (t.done) return false;
    // くりかえしのタスク（課題以外）は、その日になればまた入るので引き継がない
    if (t.repeatId && !t.todoId) return false;
    if (t.todoId) {
      const todo = todoById(t.todoId);
      if (todo && todo.done) return false;
      if (cur.tasks.some(x => x.todoId === t.todoId)) return false;
    }
    return !cur.tasks.some(x => x.title === t.title);
  });
}

function taskRow(t) {
  return `
    <div class="item ${t.done ? 'done' : ''}">
      <button class="check ${t.done ? 'on' : ''}" data-act="toggleTask" data-id="${t.id}" aria-label="達成"></button>
      <div class="item-main">
        <div class="item-title">${esc(t.title)}</div>
        ${t.todoId || t.repeatId ? `<div class="item-meta">
          ${t.repeatId ? '<span class="tag rep">🔁 くりかえし</span>' : ''}
          ${t.todoId ? '<span class="tag todo">Todoから</span>' : ''}</div>` : ''}
      </div>
      <button class="del" data-act="deleteTask" data-id="${t.id}" aria-label="削除">×</button>
    </div>`;
}

function workoutText(w) {
  const parts = [];
  if (w.weight) parts.push(`${w.weight}kg`);
  if (w.reps) parts.push(`${w.reps}回`);
  if (w.sets) parts.push(`${w.sets}セット`);
  return [parts.join(' × '), w.note].filter(Boolean).join('　');
}
function workoutRow(w, date) {
  return `
    <button class="item" data-act="editWorkout" data-id="${w.id}" data-date="${date}">
      <span class="cat-icon">💪</span>
      <div class="item-main">
        <div class="item-title">${esc(w.name)}</div>
        ${workoutText(w) ? `<div class="item-meta">${esc(workoutText(w))}</div>` : ''}
      </div>
    </button>`;
}

function renderToday() {
  const d = ui.day;
  const day = peekDay(d);
  const isToday = d === todayStr();
  const label = isToday ? '今日' : 'この日';
  const tasks = day.tasks;
  const doneN = tasks.filter(t => t.done).length;
  const pct = tasks.length ? Math.round((doneN / tasks.length) * 100) : 0;
  const carry = carryCandidates(d);
  const evs = eventsOn(d);
  const notes = repeatsOn(d).filter(r => r.kind === 'note');
  const outs = moneyOn(d).filter(x => x.kind === 'out');

  return `
    <div class="daynav">
      <button class="round" data-act="dayMove" data-n="-1" aria-label="前の日">‹</button>
      <div class="daynav-title">${fmtDate(d)}${isToday ? '<span class="badge">今日</span>' : ''}</div>
      <button class="round" data-act="dayMove" data-n="1" aria-label="次の日">›</button>
    </div>
    ${isToday ? '' : '<button class="link center" data-act="dayToday">今日に戻る</button>'}

    ${evs.length || notes.length ? `
      <section class="card">
        <div class="card-head"><h2>予定</h2></div>
        ${notes.length ? `<div class="note-chips">${notes.map(r => `<span class="note-chip">📌 ${esc(r.title)}</span>`).join('')}</div>` : ''}
        <div class="list">${evs.map(e => eventRow(e, false)).join('')}</div>
      </section>` : ''}

    <section class="card">
      <div class="card-head">
        <h2>${label}のタスク</h2>
        <span class="sub">${tasks.length ? `${doneN} / ${tasks.length} 達成` : ''}</span>
      </div>
      ${tasks.length ? `<div class="progress"><i style="width:${pct}%"></i></div>` : ''}
      <div class="list">${tasks.map(taskRow).join('') || '<p class="empty">まだタスクがありません</p>'}</div>
      <form class="inline-add" data-submit="addTask">
        <input name="title" placeholder="タスクを追加" autocomplete="off" enterkeyhint="done">
        <button class="btn primary small">追加</button>
      </form>
      <div class="btn-row">
        <button class="btn soft small" data-act="pickFromTodo">Todoから選ぶ</button>
        ${carry.length ? `<button class="btn soft small" data-act="carryOver">前日の残り${carry.length}件を引き継ぐ</button>` : ''}
        <button class="btn soft small" data-act="openWeek">🔁 くりかえし</button>
      </div>
    </section>

    <section class="card">
      <div class="card-head">
        <h2>${label}の出費</h2>
        <span class="amount">${yen(sum(outs, x => x.amount))}</span>
      </div>
      ${outs.length ? `<div class="list">${outs.map(moneyRow).join('')}</div>` : ''}
      <button class="btn soft small" data-act="newMoney" data-date="${d}">＋ 出費を記録</button>
    </section>

    <section class="card">
      <div class="card-head">
        <h2>筋トレ</h2>
        ${day.workout.length ? '<span class="sub">やった！ 💪</span>' : ''}
      </div>
      ${day.workout.length ? `<div class="list">${day.workout.map(w => workoutRow(w, d)).join('')}</div>` : ''}
      <button class="btn soft small" data-act="newWorkout" data-date="${d}">＋ 筋トレを記録</button>
    </section>

    <section class="card">
      <div class="card-head"><h2>ジャーナル</h2></div>
      <div class="moods">
        ${MOODS.map(m => `
          <button class="mood ${day.journal.mood === m.v ? 'on' : ''}" data-act="setMood" data-v="${m.v}">
            <span>${m.face}</span><small>${m.label}</small>
          </button>`).join('')}
      </div>
      ${tasks.length ? `<p class="hint">タスクは ${doneN} / ${tasks.length} 達成。できたこと・できなかったことを振り返ろう</p>` : ''}
      <textarea class="journal" data-input="journal" rows="6"
        placeholder="今日の反省、できたこと、明日やりたいこと など">${esc(day.journal.text)}</textarea>
      <p class="saved-note" id="journal-note">自動で保存されます</p>
    </section>
  `;
}

/* ---- Todoから選ぶ画面 ---- */
function openPickSheet() {
  const day = peekDay(ui.day);
  const open = DB.todos.filter(t => !t.done).sort(byDue);
  const rows = open.map(t => {
    const added = day.tasks.some(x => x.todoId === t.id);
    return `
      <button class="item pick ${added ? 'added' : ''}" ${added ? 'disabled' : `data-act="pickTodo" data-id="${t.id}"`}>
        <div class="item-main">
          <div class="item-title">${esc(t.title)}</div>
          <div class="item-meta"><span class="tag">${esc(t.genre)}</span>${dueLabel(t)}</div>
        </div>
        <span class="pick-state">${added ? '追加済み' : '＋'}</span>
      </button>`;
  }).join('');
  openSheet(`
    <h2 class="sheet-title">Todoから選ぶ</h2>
    <p class="sheet-sub">タップすると${ui.day === todayStr() ? '今日' : 'この日'}のタスクに追加されます</p>
    <div class="list">${rows || '<p class="empty">未完了のTodoはありません</p>'}</div>
    <button class="btn block" data-act="closeSheet">閉じる</button>`);
}

/* ---- 筋トレの記録画面 ---- */
function workoutNames() {
  const count = {};
  for (const day of Object.values(DB.days)) {
    for (const w of day.workout || []) count[w.name] = (count[w.name] || 0) + 1;
  }
  return Object.keys(count).sort((a, b) => count[b] - count[a]);
}

function openWorkoutSheet(date, id) {
  const w = (id && peekDay(date).workout.find(x => x.id === id)) || { name: '', weight: '', reps: '', sets: '', note: '' };
  const names = workoutNames();
  openSheet(`
    <h2 class="sheet-title">${id ? '筋トレを編集' : '筋トレを記録'}</h2>
    <p class="sheet-sub">${fmtDate(date)}</p>
    <form class="form" data-submit="saveWorkout">
      <input type="hidden" name="id" value="${id || ''}">
      <input type="hidden" name="date" value="${date}">
      <label class="field"><span>種目</span>
        <input name="name" required placeholder="例：腕立て伏せ" value="${esc(w.name)}" autocomplete="off">
      </label>
      ${names.length ? `<div class="chips">${names.slice(0, 8).map(n =>
        `<button type="button" class="chip" data-act="workoutName" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
      <div class="grid3">
        <label class="field"><span>重さ(kg)</span><input name="weight" inputmode="decimal" value="${esc(w.weight)}"></label>
        <label class="field"><span>回数</span><input name="reps" inputmode="numeric" value="${esc(w.reps)}"></label>
        <label class="field"><span>セット</span><input name="sets" inputmode="numeric" value="${esc(w.sets)}"></label>
      </div>
      <label class="field"><span>メモ</span><input name="note" placeholder="例：最後の1セットきつかった" value="${esc(w.note)}"></label>
      <button class="btn primary block">保存</button>
      ${id ? `<button type="button" class="btn danger-soft block" data-act="deleteWorkout" data-id="${id}" data-date="${date}">削除</button>` : ''}
    </form>`);
}

/* ---- ジャーナルの自動保存 ---- 入力が止まって少ししたら保存する */
let pendingJournal = null;
let journalTimer = null;
function flushJournal() {
  clearTimeout(journalTimer);
  if (!pendingJournal) return;
  getDay(pendingJournal.date).journal.text = pendingJournal.text;
  pendingJournal = null;
  save();
}
INPUTS.journal = el => {
  pendingJournal = { date: ui.day, text: el.value };
  const note = $('#journal-note');
  if (note) note.textContent = '入力中…';
  clearTimeout(journalTimer);
  journalTimer = setTimeout(() => {
    flushJournal();
    const n = $('#journal-note');
    if (n) n.textContent = '保存しました ✓';
  }, 500);
};

Object.assign(ACTIONS, {
  dayMove(el) { ui.day = addDays(ui.day, Number(el.dataset.n)); render(); },
  dayToday() { ui.day = todayStr(); render(); },

  toggleTask(el) {
    const t = getDay(ui.day).tasks.find(x => x.id === el.dataset.id);
    if (!t) return;
    t.done = !t.done;
    // Todoから持ってきたタスクなら、Todoリストのほうも完了にする
    const todo = t.todoId && todoById(t.todoId);
    if (todo) {
      todo.done = t.done;
      todo.doneAt = t.done ? ui.day : null;
    }
    save();
    render();
    if (todo && t.done) toast('Todoリストでも完了にしました');
  },

  deleteTask(el) {
    const day = getDay(ui.day);
    day.tasks = day.tasks.filter(x => x.id !== el.dataset.id);
    save();
    render();
  },

  pickFromTodo() { openPickSheet(); },
  pickTodo(el) {
    if (addTaskFromTodo(ui.day, el.dataset.id)) {
      save();
      render();
      openPickSheet();
    }
  },

  carryOver() {
    const list = carryCandidates(ui.day);
    const day = getDay(ui.day);
    for (const t of list) day.tasks.push({ id: uid(), title: t.title, done: false, todoId: t.todoId || null });
    save();
    render();
    toast(`${list.length}件を引き継ぎました`);
  },

  setMood(el) {
    const j = getDay(ui.day).journal;
    const v = Number(el.dataset.v);
    j.mood = j.mood === v ? 0 : v;
    save();
    render();
  },

  newWorkout(el) { openWorkoutSheet(el.dataset.date || ui.day); },
  editWorkout(el) { openWorkoutSheet(el.dataset.date || ui.day, el.dataset.id); },
  workoutName(el) { el.closest('form').elements.namedItem('name').value = el.dataset.v; },
  deleteWorkout(el) {
    if (!confirm('この記録を削除しますか？')) return;
    const day = getDay(el.dataset.date);
    day.workout = day.workout.filter(w => w.id !== el.dataset.id);
    save();
    closeSheet();
    render();
  },
});

Object.assign(SUBMITS, {
  addTask(form, fd) {
    const title = fd.get('title').trim();
    if (!title) return;
    getDay(ui.day).tasks.push({ id: uid(), title, done: false, todoId: null });
    save();
    render();
    // 続けて入力できるように、入力欄にカーソルを戻す
    const input = $('[data-submit="addTask"] input');
    if (input) input.focus();
  },

  saveWorkout(form, fd) {
    const name = fd.get('name').trim();
    if (!name) return;
    const date = fd.get('date');
    const day = getDay(date);
    const rec = {
      id: fd.get('id') || uid(), name,
      weight: fd.get('weight').trim(), reps: fd.get('reps').trim(),
      sets: fd.get('sets').trim(), note: fd.get('note').trim(),
    };
    const i = day.workout.findIndex(w => w.id === rec.id);
    if (i >= 0) day.workout[i] = rec; else day.workout.push(rec);
    save();
    closeSheet();
    render();
    toast('筋トレを記録しました 💪');
  },
});
