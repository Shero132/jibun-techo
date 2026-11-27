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
  // 保存されているか
  const saved = JSON.parse(localStorage.getItem('jibun-techo-v1'));
  ok('すべて保存されている', saved.money.length === DB.money.length && saved.todos.length === DB.todos.length);
  console.log('\n' + out.join('\n'));
})().catch(e => console.log('ERROR ' + e.stack));
