'use strict';
/* =========================================================
   家計簿
   買い物のたびにサッと記録 → 日ごとにまとまって「その日の出費」になる。
   月の合計・予算の残り・1日あたり使えるお金・種類ごとの内訳を表示。
   ========================================================= */

// 支出の種類（food: true は「食費」としてまとめて集計する）
const OUT_CATS = [
  { id: 'jisui', name: '自炊', icon: '🥕', food: true },
  { id: 'gaishoku', name: '外食', icon: '🍜', food: true },
  { id: 'conbini', name: 'コンビニ', icon: '🏪', food: true },
  { id: 'cafe', name: 'カフェ・おやつ', icon: '☕', food: true },
  { id: 'nichiyo', name: '日用品', icon: '🧴' },
  { id: 'kotsu', name: '交通', icon: '🚃' },
  { id: 'shumi', name: '趣味・娯楽', icon: '🎮' },
  { id: 'kosai', name: '交際', icon: '🍻' },
  { id: 'fuku', name: '服・美容', icon: '👕' },
  { id: 'tsushin', name: '通信・サブスク', icon: '📱' },
  { id: 'benkyo', name: '勉強', icon: '📚' },
  { id: 'sonota', name: 'その他', icon: '📦' },
];
const IN_CATS = [
  { id: 'baito', name: 'バイト', icon: '💼' },
  { id: 'shiokuri', name: '仕送り・お小遣い', icon: '🎁' },
  { id: 'in_other', name: 'その他', icon: '💰' },
];
const catsOf = kind => (kind === 'in' ? IN_CATS : OUT_CATS);
const catOf = (kind, id) => catsOf(kind).find(c => c.id === id) || catsOf(kind).at(-1);

function moneyOn(date) {
  return DB.money.filter(x => x.date === date).sort((a, b) => a.createdAt - b.createdAt);
}

function moneyRow(x) {
  const c = catOf(x.kind, x.cat);
  return `
    <button class="item" data-act="editMoney" data-id="${x.id}">
      <span class="cat-icon">${c.icon}</span>
      <div class="item-main">
        <div class="item-title">${esc(x.memo || c.name)}</div>
        ${x.memo ? `<div class="item-meta">${esc(c.name)}</div>` : ''}
      </div>
      <span class="amt ${x.kind}">${x.kind === 'in' ? '+' : ''}${yen(x.amount)}</span>
    </button>`;
}

function renderMoney() {
  const ym = ui.moneyMonth;
  const items = DB.money.filter(x => x.date.startsWith(ym));
  const outs = items.filter(x => x.kind === 'out');
  const ins = items.filter(x => x.kind === 'in');
  const outSum = sum(outs, x => x.amount);
  const inSum = sum(ins, x => x.amount);
  const foodSum = sum(outs.filter(x => catOf('out', x.cat).food), x => x.amount);
  const budget = Number(DB.settings.budget) || 0;
  const remain = budget - outSum;
  const ratio = budget ? Math.min(100, (outSum / budget) * 100) : 0;
  const barCls = outSum > budget ? 'over' : ratio >= 80 ? 'warn' : '';

  // 今月なら「月末まで1日あたりいくら使えるか」
  let perDay = '';
  const today = todayStr();
  if (budget && ym === today.slice(0, 7)) {
    const left = daysInMonth(ym) - parseYmd(today).getDate() + 1;
    perDay = remain > 0
      ? `<p class="perday">月末まで あと${left}日。1日あたり <b>${yen(remain / left)}</b> 使えます</p>`
      : '<p class="perday over">予算をオーバーしています</p>';
  }

  // 種類ごとの内訳
  const byCat = {};
  for (const x of outs) byCat[x.cat] = (byCat[x.cat] || 0) + x.amount;
  const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([id, v]) => {
    const c = catOf('out', id);
    return `
      <div class="cat-row">
        <span class="cat-name">${c.icon} ${esc(c.name)}</span>
        <div class="bar"><i style="width:${outSum ? (v / outSum) * 100 : 0}%"></i></div>
        <span class="cat-amt">${yen(v)}</span>
      </div>`;
  }).join('');

  // 日ごとにまとめた一覧（新しい日が上）
  const dates = [...new Set(items.map(x => x.date))].sort().reverse();
  const groups = dates.map(d => {
    const list = moneyOn(d);
    const o = sum(list.filter(x => x.kind === 'out'), x => x.amount);
    return `
      <div class="day-head"><span>${fmtDate(d)}${d === today ? '（今日）' : ''}</span><span>支出 ${yen(o)}</span></div>
      <section class="card list tight">${list.map(moneyRow).join('')}</section>`;
  }).join('');

  return `
    <div class="month-nav plain">
      <button class="round" data-act="moneyMove" data-n="-1" aria-label="前の月">‹</button>
      <div class="month-title">${fmtMonth(ym)}</div>
      <button class="round" data-act="moneyMove" data-n="1" aria-label="次の月">›</button>
    </div>

    <section class="card">
      <div class="sub">今月の支出</div>
      <div class="money-big">${yen(outSum)}</div>
      ${budget ? `
        <div class="bar"><i class="${barCls}" style="width:${ratio}%"></i></div>
        <div class="row-between sub">
          <span>予算 ${yen(budget)}</span>
          <span class="${remain < 0 ? 'neg' : ''}">残り ${yen(remain)}</span>
        </div>
        ${perDay}` : '<p class="sub">⚙ 設定から1か月の予算を決められます</p>'}
      <div class="stat3">
        <div><small>うち食費</small><b>${yen(foodSum)}</b></div>
        <div><small>収入</small><b>${yen(inSum)}</b></div>
        <div><small>収支</small><b class="${inSum - outSum < 0 ? 'neg' : ''}">${inSum - outSum < 0 ? '-' : ''}${yen(Math.abs(inSum - outSum))}</b></div>
      </div>
    </section>

    ${catRows ? `<section class="card"><div class="card-head"><h2>内訳</h2></div>${catRows}</section>` : ''}

    ${groups || '<p class="empty">まだ記録がありません。右下の ＋ から記録しよう</p>'}

    <button class="fab" data-act="newMoney" aria-label="記録する">＋</button>
  `;
}

/* ---- 記録画面 ---- */
function catGrid(kind, selected) {
  return catsOf(kind).map(c => `
    <button type="button" class="cat-btn ${c.id === selected ? 'on' : ''}" data-act="pickCat" data-v="${c.id}">
      <span>${c.icon}</span>${esc(c.name)}
    </button>`).join('');
}

function openMoneySheet(opts) {
  const x = opts.id ? DB.money.find(m => m.id === opts.id) : null;
  const kind = x ? x.kind : 'out';
  const cat = x ? x.cat : DB.settings.lastCat[kind];
  const date = x ? x.date : opts.date || todayStr();
  openSheet(`
    <h2 class="sheet-title">${x ? '記録を編集' : 'お金の記録'}</h2>
    <form class="form" data-submit="saveMoney">
      <input type="hidden" name="id" value="${x ? x.id : ''}">
      <input type="hidden" name="kind" value="${kind}">
      <input type="hidden" name="cat" value="${cat}">
      <div class="seg">
        <button type="button" class="${kind === 'out' ? 'on' : ''}" data-act="moneyKind" data-v="out">支出</button>
        <button type="button" class="${kind === 'in' ? 'on' : ''}" data-act="moneyKind" data-v="in">収入</button>
      </div>
      <div class="amount-box">
        <span>¥</span>
        <input name="amount" inputmode="numeric" placeholder="0" autocomplete="off" value="${x ? x.amount : ''}">
      </div>
      <div class="cat-grid">${catGrid(kind, cat)}</div>
      <label class="field"><span>メモ（なくてもOK）</span>
        <input name="memo" placeholder="例：スーパーで夕飯の材料" value="${x ? esc(x.memo) : ''}" autocomplete="off">
      </label>
      <label class="field"><span>日付</span><input type="date" name="date" value="${date}" required></label>
      <button class="btn primary block">${x ? '保存' : '記録する'}</button>
      ${x ? `<button type="button" class="btn danger-soft block" data-act="deleteMoney" data-id="${x.id}">削除</button>` : ''}
    </form>`, sheet => {
    if (!x) sheet.querySelector('[name=amount]').focus();
  });
}

Object.assign(ACTIONS, {
  moneyMove(el) { ui.moneyMonth = addMonths(ui.moneyMonth, Number(el.dataset.n)); render(); },
  newMoney(el) { openMoneySheet({ date: el.dataset.date }); },
  editMoney(el) { openMoneySheet({ id: el.dataset.id }); },

  moneyKind(el) {
    const form = el.closest('form');
    const kind = el.dataset.v;
    form.elements.namedItem('kind').value = kind;
    form.elements.namedItem('cat').value = DB.settings.lastCat[kind];
    for (const b of $$('.seg button', form)) b.classList.toggle('on', b === el);
    $('.cat-grid', form).innerHTML = catGrid(kind, DB.settings.lastCat[kind]);
  },

  pickCat(el) {
    const form = el.closest('form');
    form.elements.namedItem('cat').value = el.dataset.v;
    for (const b of $$('.cat-btn', form)) b.classList.toggle('on', b === el);
  },

  deleteMoney(el) {
    if (!confirm('この記録を削除しますか？')) return;
    DB.money = DB.money.filter(m => m.id !== el.dataset.id);
    save();
    closeSheet();
    render();
  },
});

SUBMITS.saveMoney = (form, fd) => {
  // 全角数字やカンマが入っても大丈夫なように数字だけ取り出す
  const raw = fd.get('amount').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  const amount = Number(raw.replace(/[^0-9]/g, ''));
  if (!amount) { toast('金額を入れてください'); return; }
  const kind = fd.get('kind');
  const id = fd.get('id');
  const rec = {
    id: id || uid(), date: fd.get('date') || todayStr(), kind, cat: fd.get('cat'),
    amount, memo: fd.get('memo').trim(), createdAt: Date.now(),
  };
  const old = id && DB.money.find(m => m.id === id);
  if (old) Object.assign(old, rec, { createdAt: old.createdAt });
  else DB.money.push(rec);
  DB.settings.lastCat[kind] = rec.cat;
  save();
  closeSheet();
  render();
  if (!old && kind === 'out') {
    const total = sum(moneyOn(rec.date).filter(x => x.kind === 'out'), x => x.amount);
    toast(`記録しました（${rec.date === todayStr() ? '今日' : fmtShort(rec.date)}の出費 ${yen(total)}）`);
  } else {
    toast('保存しました');
  }
};
