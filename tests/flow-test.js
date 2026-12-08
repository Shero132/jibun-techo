(async () => {
  const out = [];
  const ok = (name, cond) => out.push((cond ? 'OK  ' : 'NG  ') + name);
  const click = sel => { const el = document.querySelector(sel); if (!el) throw new Error('no ' + sel); el.click(); };
  const submit = (name, values) => { const f = document.querySelector(`[data-submit="${name}"]`); for (const [k, v] of Object.entries(values)) f.elements.namedItem(k).value = v; f.requestSubmit(); };
  const t = todayStr();
  // 今日のタスクを達成 → Todoも完了
  click('[data-act="toggleTask"][data-id="a3"]');
  ok('今日のタスク達成でTodoも完了', todoById('t1').done === true);
  // 引き継ぎ
  const before = DB.days[t].tasks.length;
  click('[data-act="carryOver"]');
  ok('前日の残りを引き継ぎ(+2)', DB.days[t].tasks.length === before + 2);
  ok('引き継ぎボタンが消える', !document.querySelector('[data-act="carryOver"]'));
  // タスク追加
  submit('addTask', { title: 'テストのタスク' });
  ok('タスク追加', DB.days[t].tasks.some(x => x.title === 'テストのタスク'));
  // ジャーナル入力 → 保存
  const ta = document.querySelector('[data-input="journal"]');
  ta.value = '日記テスト'; ta.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 700));
  ok('ジャーナル自動保存', JSON.parse(localStorage.getItem('jibun-techo-v1')).days[t].journal.text === '日記テスト');
  // 気分
  click('[data-act="setMood"][data-v="5"]');
  ok('気分を記録', DB.days[t].journal.mood === 5);
  // Todo画面でチェックを外す → 今日のタスクも未達成に
  go('todo');
  ui.showDoneTodos = true; render();
  click('[data-act="toggleTodo"][data-id="t1"]');
  ok('Todoのチェックを外すと今日のタスクも戻る', DB.days[t].tasks.find(x => x.id === 'a3').done === false);
  // Todo追加（締切つき）
  submit('addTodo', { title: '新しい課題', due: addDays(t, 5) });
  ok('Todo追加', DB.todos.some(x => x.title === '新しい課題' && x.due === addDays(t, 5)));
  // Todoから今日へ
  const nt = DB.todos.find(x => x.title === '新しい課題');
  click(`[data-act="todoToToday"][data-id="${nt.id}"]`);
  ok('Todo→今日やる', DB.days[t].tasks.some(x => x.todoId === nt.id));
  // 家計簿：全角・カンマ入りの金額
  go('money');
  click('.fab');
  click('[data-act="pickCat"][data-v="gaishoku"]');
  submit('saveMoney', { amount: '１,２００', memo: 'テスト外食' });
  const m = DB.money.find(x => x.memo === 'テスト外食');
  ok('出費の記録（全角・カンマOK）', m && m.amount === 1200 && m.cat === 'gaishoku' && m.date === t);
  ok('シートが閉じる', document.querySelector('#sheet-wrap').hidden);
  // 収入に切り替え
  click('.fab');
  click('[data-act="moneyKind"][data-v="in"]');
  ok('収入の種類に切り替わる', document.querySelectorAll('.cat-btn').length === 3);
  submit('saveMoney', { amount: '5000' });
  ok('収入の記録', DB.money.some(x => x.kind === 'in' && x.amount === 5000 && x.cat === 'baito'));
  // 予定の追加
  go('calendar');
  submit('addEvent', { title: 'テスト予定', time: '10:00' });
  ok('予定の追加', DB.events.some(x => x.title === 'テスト予定' && x.date === ui.calSel));
  // メモ → Todo
  go('memo');
  submit('addMemo', { text: 'あとで調べる\n2行目' });
  const memo = DB.memos.find(x => x.text.startsWith('あとで調べる'));
  click(`[data-act="memoToTodo"][data-id="${memo.id}"]`);
  ok('メモ→Todo（1行目が名前）', DB.todos.some(x => x.title === 'あとで調べる') && memo.done);
  // 筋トレ
  go('today');
  openWorkoutSheet(t);
  click('[data-act="workoutName"][data-v="ベンチプレス"]');
  submit('saveWorkout', { weight: '42.5', reps: '8', sets: '3' });
  ok('筋トレ記録', DB.days[t].workout.some(w => w.name === 'ベンチプレス' && w.weight === '42.5'));
  // 前日のページへ移動して編集できる
  click('[data-act="dayMove"][data-n="-1"]');
  ok('前の日に移動', ui.day === addDays(t, -1) && document.querySelector('.daynav-title').textContent.includes(fmtDate(addDays(t, -1))));
  // HTMLが混ざっても安全か
  go('memo');
  submit('addMemo', { text: '<img src=x onerror=alert(1)>' });
  ok('入力した記号がそのまま文字として出る', !document.querySelector('.memo img'));
  // メモをAIに整理してもらう文章
  click('[data-act="openAiMemo"]');
  const aiText = () => document.querySelector('#ai-memo-text').value;
  ok('AI用の文章にまだのメモが入る', aiText().includes('NotionとObsidianの違い') && aiText().includes('   あとで調べる') && aiText().includes('<img src=x'));
  ok('AI用の文章に済みのメモは入らない（最初）', !aiText().includes('シャンプー切れそう'));
  click('[data-act="aiMemoDone"][data-v="1"]');
  ok('「済みのメモも入れる」で済みも入る', aiText().includes('（済み）\n   シャンプー切れそう'));
  click('[data-act="aiMemoDone"][data-v="0"]');
  click('[data-act="closeSheet"]');
  // ---- くりかえし ----
  ok('くりかえしタスクが今日に自動で入る', DB.days[t].tasks.filter(x => x.repeatId === 'r1').length === 1);
  const r2todos = () => DB.todos.filter(x => x.repeatId === 'r2');
  ok('課題が締切の前からTodoに入る', r2todos().length === 1 && r2todos()[0].due === addDays(t, 3) && r2todos()[0].genre === '課題');
  render(); render();
  ok('何度表示しても二重に入らない', r2todos().length === 1 && DB.days[t].tasks.filter(x => x.repeatId === 'r1').length === 1);
  ui.day = t;
  go('today');
  const rt =DB.days[t].tasks.find(x => x.repeatId === 'r1');
  click(`[data-act="deleteTask"][data-id="${rt.id}"]`);
  render();
  ok('消したくりかえしタスクは戻ってこない', !DB.days[t].tasks.some(x => x.repeatId === 'r1'));
  ok('くりかえしタスクは前日から引き継がない', !carryCandidates(t).some(x => x.repeatId));
  ok('メモだけのくりかえしが今日のページに出る', [...document.querySelectorAll('.note-chip')].some(e => e.textContent.includes('燃えるゴミの日')));
  // 週間カレンダー
  go('calendar');
  click('[data-act="calMode"][data-v="week"]');
  const wk = [...document.querySelectorAll('.wk-day')];
  const wkRow = d => wk.find(e => e.dataset.date === d);
  ok('週間カレンダーに7日分出る', wk.length === 7 && wk.some(e => e.dataset.date === t));
  ok('週間カレンダーに今日のくりかえしが出る', wkRow(t).textContent.includes('寝る前に部屋を整える') && wkRow(t).textContent.includes('燃えるゴミの日'));
  click('[data-act="weekMove"][data-n="7"]');
  ok('次の週に移動できる', ui.calWeek === addDays(weekStart(t), 7) && document.querySelector('[data-act="weekThis"]'));
  click('[data-act="weekThis"]');
  // 画面からくりかえしの課題を追加（今日が締切）
  click('[data-act="newRepeat"]');
  const rf = document.querySelector('[data-submit="saveRepeat"]');
  click('[data-act="repeatKind"][data-v="kadai"]');
  ok('課題を選ぶとTodoの設定が出る', !document.querySelector('#kadai-opts').hidden);
  submit('saveRepeat', { title: '曜日なしの課題' });
  ok('曜日を選ばないと保存されない', !DB.repeats.some(r => r.title === '曜日なしの課題'));
  rf.querySelector(`[name="days"][value="${parseYmd(t).getDay()}"]`).checked = true;
  submit('saveRepeat', { title: 'ゼミの週報', lead: '2' });
  const zr = DB.repeats.find(r => r.title === 'ゼミの週報');
  const zt = DB.todos.find(x => x.repeatId === (zr && zr.id) && x.due === t);
  ok('締切が今日の課題はTodoと今日のタスクの両方に入る', zr && zr.kind === 'kadai' && zt && DB.days[t].tasks.some(x => x.todoId === zt.id));
  ok('週間カレンダーに登録したくりかえしが出る', [...document.querySelectorAll('[data-act="editRepeat"]')].some(e => e.textContent.includes('ゼミの週報')));
  go('today');
  click(`[data-act="toggleTask"][data-id="${DB.days[t].tasks.find(x => x.todoId === zt.id).id}"]`);
  ok('くりかえしの課題を達成するとTodoも完了', zt.done === true);
  // 毎日にするボタン
  go('calendar');
  click('[data-act="newRepeat"]');
  click('[data-act="repeatAllDays"]');
  submit('saveRepeat', { title: '日記を書く' });
  const dr = DB.repeats.find(r => r.title === '日記を書く');
  ok('「毎日にする」で7曜日すべて', dr && dr.days.length === 7 && dr.kind === 'task' && DB.days[t].tasks.some(x => x.repeatId === dr.id));
  // 保存されているか
  const saved = JSON.parse(localStorage.getItem('jibun-techo-v1'));
  ok('すべて保存されている', saved.money.length === DB.money.length && saved.todos.length === DB.todos.length);
  console.log('\n' + out.join('\n'));
})().catch(e => console.log('ERROR ' + e.stack));
