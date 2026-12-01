'use strict';
/* =========================================================
   Todoリスト（締切のある課題や、いつかやりたいことを入れておく場所）
   「今日やる」を押すと、今日のタスクに追加される。
   ========================================================= */

const todoById = id => DB.todos.find(t => t.id === id);

// 締切が近い順（締切なしは最後）
function byDue(a, b) {
  return (a.due || '9999').localeCompare(b.due || '9999') || a.createdAt - b.createdAt;
}

// 締切の表示（あと何日か、遅れているか）
function dueLabel(t) {
  if (!t.due) return '';
  if (t.done) return `<span class="due">${fmtShort(t.due)}まで</span>`;
  const n = daysBetween(todayStr(), t.due);
  if (n < 0) return `<span class="due late">${-n}日遅れ</span>`;
  if (n === 0) return '<span class="due soon">今日まで</span>';
  if (n === 1) return '<span class="due soon">明日まで</span>';
  if (n <= 3) return `<span class="due soon">あと${n}日</span>`;
  return `<span class="due">${fmtShort(t.due)}まで</span>`;
}

// Todoを、指定した日のタスクに追加する（すでにあれば何もしない）
function addTaskFromTodo(date, todoId) {
  const todo = todoById(todoId);
  const day = getDay(date);
  if (!todo || day.tasks.some(x => x.todoId === todoId)) return false;
  day.tasks.push({ id: uid(), title: todo.title, done: false, todoId });
  return true;
}

function genreOptions(selected) {
  const list = DB.genres.includes(selected) || !selected ? DB.genres : [...DB.genres, selected];
  return list.map(g => `<option value="${esc(g)}" ${g === selected ? 'selected' : ''}>${esc(g)}</option>`).join('');
}

function todoItem(t) {
  const inToday = peekDay(todayStr()).tasks.some(x => x.todoId === t.id);
  let right = '';
  if (!t.done) {
    right = inToday
      ? '<span class="pill-mini">今日やる ✓</span>'
      : `<button class="mini" data-act="todoToToday" data-id="${t.id}">今日やる</button>`;
  }
  return `
    <div class="item ${t.done ? 'done' : ''}">
      <button class="check ${t.done ? 'on' : ''}" data-act="toggleTodo" data-id="${t.id}" aria-label="完了"></button>
      <div class="item-main" data-act="editTodo" data-id="${t.id}">
        <div class="item-title">${esc(t.title)}</div>
        <div class="item-meta"><span class="tag">${esc(t.genre)}</span>${t.repeatId ? '<span class="tag rep">🔁 毎週</span>' : ''}${dueLabel(t)}</div>
      </div>
      ${right}
    </div>`;
}

function renderTodo() {
  const g = ui.todoGenre;
  const list = DB.todos.filter(t => g === 'all' || t.genre === g);
  const open = list.filter(t => !t.done).sort(byDue);
  const done = list.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  const chips = [['all', 'すべて'], ...DB.genres.map(x => [x, x])]
    .map(([v, label]) => `<button class="chip ${g === v ? 'on' : ''}" data-act="todoGenre" data-v="${esc(v)}">${esc(label)}</button>`)
    .join('');

  return `
    <form class="card addbox" data-submit="addTodo">
      <div class="addbox-row">
        <input name="title" placeholder="やることを追加（例：英語のレポート）" autocomplete="off" enterkeyhint="done">
        <button class="btn primary small">追加</button>
      </div>
      <div class="addbox-row">
        <select name="genre" aria-label="ジャンル">${genreOptions(g === 'all' ? DB.genres[0] : g)}</select>
        <label class="date-wrap"><span>締切</span><input type="date" name="due"></label>
      </div>
    </form>

    <div class="chips scroll">${chips}</div>

    <section class="card list">
      ${open.map(todoItem).join('') || '<p class="empty">やることはありません 🎉</p>'}
    </section>

    ${done.length ? `
      <button class="link" data-act="toggleDoneTodos">完了したもの ${done.length}件 ${ui.showDoneTodos ? '▲' : '▼'}</button>
      ${ui.showDoneTodos ? `<section class="card list">${done.map(todoItem).join('')}</section>` : ''}` : ''}
  `;
}

function openTodoSheet(id) {
  const t = todoById(id);
  if (!t) return;
  openSheet(`
    <h2 class="sheet-title">Todoを編集</h2>
    <form class="form" data-submit="saveTodo">
      <input type="hidden" name="id" value="${t.id}">
      <label class="field"><span>やること</span><input name="title" value="${esc(t.title)}" required></label>
      <label class="field"><span>ジャンル</span><select name="genre">${genreOptions(t.genre)}</select></label>
      <label class="field"><span>締切</span><input type="date" name="due" value="${t.due || ''}"></label>
      <button class="btn primary block">保存</button>
      <button type="button" class="btn danger-soft block" data-act="deleteTodo" data-id="${t.id}">削除</button>
    </form>`);
}

Object.assign(ACTIONS, {
  todoGenre(el) { ui.todoGenre = el.dataset.v; render(); },
  toggleDoneTodos() { ui.showDoneTodos = !ui.showDoneTodos; render(); },

  toggleTodo(el) {
    const t = todoById(el.dataset.id);
    if (!t) return;
    t.done = !t.done;
    t.doneAt = t.done ? todayStr() : null;
    // 今日のタスクに入っていたら、そちらにも反映
    for (const task of peekDay(todayStr()).tasks) if (task.todoId === t.id) task.done = t.done;
    save();
    render();
  },

  todoToToday(el) {
    if (addTaskFromTodo(todayStr(), el.dataset.id)) {
      save();
      render();
      toast('今日のタスクに追加しました');
    }
  },

  editTodo(el) { openTodoSheet(el.dataset.id); },

  deleteTodo(el) {
    if (!confirm('このTodoを削除しますか？')) return;
    DB.todos = DB.todos.filter(t => t.id !== el.dataset.id);
    save();
    closeSheet();
    render();
  },
});

Object.assign(SUBMITS, {
  addTodo(form, fd) {
    const title = fd.get('title').trim();
    if (!title) return;
    DB.todos.push({
      id: uid(), title, genre: fd.get('genre'), due: fd.get('due') || '',
      done: false, doneAt: null, createdAt: Date.now(),
    });
    save();
    render();
    toast('追加しました');
  },

  saveTodo(form, fd) {
    const t = todoById(fd.get('id'));
    const title = fd.get('title').trim();
    if (!t || !title) return;
    t.title = title;
    t.genre = fd.get('genre');
    t.due = fd.get('due') || '';
    // 今日のタスクなどに入っているものの名前もそろえる
    for (const day of Object.values(DB.days)) {
      for (const task of day.tasks || []) if (task.todoId === t.id) task.title = title;
    }
    save();
    closeSheet();
    render();
  },
});
