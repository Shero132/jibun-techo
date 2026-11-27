'use strict';
/* =========================================================
   メモ
   Todoや今日のタスクに入れるほどでもない、ちょっとした思いつきを置いておく場所。
   あとから「Todoへ」「今日へ」で移すこともできる。
   ========================================================= */

function fmtMemoTime(ts) {
  const d = new Date(ts);
  return `${fmtShort(ymd(d))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function memoItem(m) {
  return `
    <div class="card memo ${m.done ? 'done' : ''}">
      <div class="memo-top">
        <button class="check ${m.done ? 'on' : ''}" data-act="toggleMemo" data-id="${m.id}" aria-label="済み"></button>
        <p class="memo-text" data-act="editMemo" data-id="${m.id}">${esc(m.text)}</p>
      </div>
      <div class="memo-foot">
        <span class="sub">${fmtMemoTime(m.createdAt)}</span>
        ${m.done ? '' : `
          <button class="mini" data-act="memoToTodo" data-id="${m.id}">Todoへ</button>
          <button class="mini" data-act="memoToToday" data-id="${m.id}">今日へ</button>`}
      </div>
    </div>`;
}

function renderMemo() {
  const list = [...DB.memos].sort((a, b) => (a.done - b.done) || (b.createdAt - a.createdAt));
  const doneN = DB.memos.filter(m => m.done).length;
  return `
    <form class="card addbox" data-submit="addMemo">
      <textarea name="text" rows="2" placeholder="ちょっと思ったことをメモ（例：明日の買い物でアイスも買う）"></textarea>
      <div class="addbox-row end"><button class="btn primary small">メモする</button></div>
    </form>
    ${list.map(memoItem).join('') || '<p class="empty">メモはまだありません</p>'}
    ${doneN ? `<button class="link center" data-act="clearDoneMemos">済みのメモ${doneN}件を削除</button>` : ''}
  `;
}

const memoById = id => DB.memos.find(m => m.id === id);
// メモの1行目を、Todoやタスクの名前にする
const memoTitle = m => m.text.split('\n')[0].trim().slice(0, 80);

Object.assign(ACTIONS, {
  toggleMemo(el) {
    const m = memoById(el.dataset.id);
    if (!m) return;
    m.done = !m.done;
    save();
    render();
  },

  editMemo(el) {
    const m = memoById(el.dataset.id);
    if (!m) return;
    openSheet(`
      <h2 class="sheet-title">メモを編集</h2>
      <form class="form" data-submit="saveMemo">
        <input type="hidden" name="id" value="${m.id}">
        <textarea name="text" rows="5">${esc(m.text)}</textarea>
        <button class="btn primary block">保存</button>
        <button type="button" class="btn danger-soft block" data-act="deleteMemo" data-id="${m.id}">削除</button>
      </form>`);
  },

  deleteMemo(el) {
    if (!confirm('このメモを削除しますか？')) return;
    DB.memos = DB.memos.filter(m => m.id !== el.dataset.id);
    save();
    closeSheet();
    render();
  },

  clearDoneMemos() {
    if (!confirm('済みのメモをまとめて削除しますか？')) return;
    DB.memos = DB.memos.filter(m => !m.done);
    save();
    render();
  },

  memoToTodo(el) {
    const m = memoById(el.dataset.id);
    if (!m) return;
    DB.todos.push({
      id: uid(), title: memoTitle(m), genre: DB.genres[0] || 'その他', due: '',
      done: false, doneAt: null, createdAt: Date.now(),
    });
    m.done = true;
    save();
    render();
    toast('Todoリストに移しました');
  },

  memoToToday(el) {
    const m = memoById(el.dataset.id);
    if (!m) return;
    getDay(todayStr()).tasks.push({ id: uid(), title: memoTitle(m), done: false, todoId: null });
    m.done = true;
    save();
    render();
    toast('今日のタスクに移しました');
  },
});

Object.assign(SUBMITS, {
  addMemo(form, fd) {
    const text = fd.get('text').trim();
    if (!text) return;
    DB.memos.push({ id: uid(), text, done: false, createdAt: Date.now() });
    save();
    render();
  },
  saveMemo(form, fd) {
    const m = memoById(fd.get('id'));
    const text = fd.get('text').trim();
    if (!m || !text) return;
    m.text = text;
    save();
    closeSheet();
    render();
  },
});
