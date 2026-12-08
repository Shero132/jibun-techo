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
    ${DB.memos.length ? '<button class="btn soft block ai-btn" data-act="openAiMemo">🤖 メモをAIに整理してもらう</button>' : ''}
    ${list.map(memoItem).join('') || '<p class="empty">メモはまだありません</p>'}
    ${doneN ? `<button class="link center" data-act="clearDoneMemos">済みのメモ${doneN}件を削除</button>` : ''}
  `;
}

const memoById = id => DB.memos.find(m => m.id === id);
// メモの1行目を、Todoやタスクの名前にする
const memoTitle = m => m.text.split('\n')[0].trim().slice(0, 80);

/* ---- AIに整理してもらうための文章づくり ----
   アプリからAIに直接送るとお金がかかるので、文章を作ってコピーするだけにする。
   ユーザーがそれを Claude や ChatGPT に貼りつけて使う。 */
let aiMemoWithDone = false; // 済みのメモも入れるか

function buildAiMemoText(withDone) {
  const list = DB.memos
    .filter(m => withDone || !m.done)
    .sort((a, b) => b.createdAt - a.createdAt);
  if (!list.length) return '';
  const lines = list.map((m, i) => {
    const body = m.text.split('\n').map(l => '   ' + l).join('\n');
    return `${i + 1}. ${fmtMemoTime(m.createdAt)}${m.done ? '（済み）' : ''}\n${body}`;
  });
  return [
    `以下は、私が自己管理アプリに書きためたメモです（${list.length}件・新しい順）。`,
    'やること（すぐやること・いつかやること）のほかに、日々の自分の気持ち（メンタル）や、彼女との関係について考えたことを書いています。',
    'そのとき思ったことを淡々と書き連ねているだけで、まとまってはいません。書いた日時の流れや、言葉の裏にある気持ちもくみ取りながら、次のように整理してください。',
    '',
    '【1】今の気持ち',
    '・メモから読み取れる、最近の私の気持ちやメンタルの状態をまとめる',
    '・気持ちの波（いつ落ちこみ、いつ元気か）や、くり返し出てくる悩み・考えぐせがあれば教えてほしい',
    '',
    '【2】彼女との関係',
    '・今の関係の状態を分析する（うまくいっているところ・気になっているところ）',
    '・私が本当はどうしたいのか、どうなりたいと思っているのかを、メモから言葉にする',
    '',
    '【3】やることの整理',
    '・メモの中の「やること」を「すぐやる」「近いうちにやる」「いつかやる」に分ける（同じ内容はひとつにまとめる）',
    '・それぞれに優先順位をつけ、理由も一言そえる',
    '',
    '【4】これからの計画',
    '・気持ち・関係・やることをふまえて、今週／今月／もっと先の計画を立てる',
    '・将来のためにやるべきことを整理し、優先順位をつける',
    '',
    '【5】アドバイス',
    '・全体を見て、私へのアドバイスを3つまで。すぐ動ける具体的な一歩にしてほしい',
    '',
    'お願い：',
    '・メモに書いていないことは決めつけず、推測のときは「〜かもしれない」と書いてください',
    '・彼女の気持ちは私のメモからの推測になるので、言い切らないでください',
    '・責めたりお説教したりせず、やさしく、でも正直に伝えてください',
    '・つらさがかなり強そうに見えるときは、身近な人や専門の相談先に話すこともすすめてください',
    '・返事は日本語で、見出しと箇条書きを使って読みやすくまとめてください',
    '',
    '--- メモ ---',
    lines.join('\n\n'),
  ].join('\n');
}

function openAiMemoSheet() {
  const text = buildAiMemoText(aiMemoWithDone);
  const doneN = DB.memos.filter(m => m.done).length;
  const canShare = !!navigator.share;
  openSheet(`
    <h2 class="sheet-title">メモをAIに整理してもらう</h2>
    <p class="sheet-sub">下の文章をコピーして、Claude や ChatGPT などのAIに貼りつけると、やることや今の気持ち、彼女との関係、これからの計画を整理してくれます。文章はここで書きかえてもOKです。</p>
    ${doneN ? `
      <div class="chips ai-chips">
        <button class="chip ${aiMemoWithDone ? '' : 'on'}" data-act="aiMemoDone" data-v="0">まだのメモだけ</button>
        <button class="chip ${aiMemoWithDone ? 'on' : ''}" data-act="aiMemoDone" data-v="1">済みのメモも入れる</button>
      </div>` : ''}
    ${text ? `
      <textarea id="ai-memo-text" class="ai-text" rows="12">${esc(text)}</textarea>
      <div class="btn-row">
        <button class="btn primary small grow" data-act="copyAiMemo">📋 コピーする</button>
        ${canShare ? '<button class="btn soft small grow" data-act="shareAiMemo">共有（AIアプリへ）</button>' : ''}
      </div>`
      : '<p class="empty">まだのメモがありません</p>'}
    <button class="btn block" data-act="closeSheet">閉じる</button>
  `);
}

// コピー：使えるなら新しいやり方、だめなら昔ながらのやり方
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = $('#ai-memo-text');
    if (!ta) return false;
    ta.select();
    try { return document.execCommand('copy'); } catch (e2) { return false; }
  }
}

Object.assign(ACTIONS, {
  openAiMemo() { openAiMemoSheet(); },

  aiMemoDone(el) {
    aiMemoWithDone = el.dataset.v === '1';
    openAiMemoSheet();
  },

  async copyAiMemo() {
    const ta = $('#ai-memo-text');
    if (!ta) return;
    toast(await copyText(ta.value) ? 'コピーしました。AIに貼りつけてください' : 'コピーできませんでした。文章を長押しして選んでください');
  },

  async shareAiMemo() {
    const ta = $('#ai-memo-text');
    if (!ta) return;
    try {
      await navigator.share({ text: ta.value });
    } catch (e) {
      if (e && e.name === 'AbortError') return; // 共有をキャンセルした
      toast('共有できませんでした。コピーを使ってください');
    }
  },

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
