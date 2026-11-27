'use strict';
/* =========================================================
   設定（予算・Todoのジャンル・バックアップ）
   ========================================================= */

function openSettings() {
  openSheet(`
    <h2 class="sheet-title">設定</h2>

    <form class="form" data-submit="saveBudget">
      <label class="field"><span>1か月の予算（支出の合計）</span>
        <div class="inline-add flush">
          <input name="budget" inputmode="numeric" value="${DB.settings.budget || ''}" placeholder="例：50000">
          <button class="btn primary small">保存</button>
        </div>
      </label>
    </form>

    <div class="field">
      <span>Todoのジャンル</span>
      <div class="chips">
        ${DB.genres.map(g => `
          <span class="chip on">${esc(g)}
            <button type="button" class="chip-x" data-act="deleteGenre" data-v="${esc(g)}" aria-label="削除">×</button>
          </span>`).join('')}
      </div>
      <form class="inline-add flush" data-submit="addGenre">
        <input name="genre" placeholder="ジャンルを追加（例：バイト）" autocomplete="off">
        <button class="btn primary small">追加</button>
      </form>
    </div>

    <div class="field">
      <span>バックアップ</span>
      <p class="note">データはこの端末のブラウザの中だけに保存されています。機種変更やSafariのデータ削除で消えてしまうので、ときどき書き出して保存しておくと安心です。</p>
      <div class="btn-row">
        <button type="button" class="btn soft small" data-act="exportData">書き出す</button>
        <label class="btn soft small">読み込む
          <input type="file" accept="application/json,.json" data-change="importData" hidden>
        </label>
      </div>
    </div>

    <div class="field">
      <span>iPhoneのホーム画面に追加</span>
      <p class="note">Safariでこのページを開き、共有ボタン（□に↑のマーク）→「ホーム画面に追加」を押すと、アプリのように使えます。</p>
    </div>

    <button class="btn block" data-act="closeSheet">閉じる</button>
  `);
}

Object.assign(ACTIONS, {
  openSettings() { openSettings(); },

  deleteGenre(el) {
    if (DB.genres.length <= 1) { toast('ジャンルは1つ以上必要です'); return; }
    if (!confirm(`ジャンル「${el.dataset.v}」を削除しますか？（このジャンルのTodoは消えません）`)) return;
    DB.genres = DB.genres.filter(g => g !== el.dataset.v);
    if (ui.todoGenre === el.dataset.v) ui.todoGenre = 'all';
    save();
    openSettings();
    render();
  },

  async exportData() {
    const text = JSON.stringify(DB, null, 1);
    const name = `jibun-techo-backup-${todayStr()}.json`;
    // iPhoneでは「共有」から「ファイルに保存」できるようにする
    try {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return; // 共有をキャンセルした
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('書き出しました');
  },
});

Object.assign(SUBMITS, {
  saveBudget(form, fd) {
    const v = Number(String(fd.get('budget')).replace(/[^0-9]/g, ''));
    DB.settings.budget = v;
    save();
    render();
    toast('予算を保存しました');
  },
  addGenre(form, fd) {
    const g = fd.get('genre').trim();
    if (!g) return;
    if (DB.genres.includes(g)) { toast('同じジャンルがあります'); return; }
    DB.genres.push(g);
    save();
    openSettings();
    render();
  },
});

CHANGES.importData = el => {
  const f = el.files && el.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const d = JSON.parse(reader.result);
      if (!d || !Array.isArray(d.todos) || typeof d.days !== 'object') throw new Error('bad file');
      if (!confirm('今のデータを、このバックアップの内容に置き換えます。よろしいですか？')) return;
      DB = normalize(d);
      save();
      closeSheet();
      render();
      toast('読み込みました');
    } catch (e) {
      toast('読み込めませんでした（ファイルが違うかもしれません）');
    } finally {
      el.value = '';
    }
  };
  reader.readAsText(f);
};
