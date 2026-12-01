# テストの道具

アプリの見た目と動きを、自動で確かめるためのスクリプト。Node.js と Google Chrome を使う。

| ファイル | 役割 |
|---|---|
| `make-test-page.js` | テスト用データ（Todo・家計簿など）を入れた状態で開くテスト用ページを作る |
| `screenshot.js` | Chrome を iPhone サイズ（390×844）で動かして画面を撮影する。中で JS を実行することもできる |
| `flow-test.js` | ボタンを自動で押して、34項目の動作（Todo⇄今日のタスクの連動、家計簿の保存、くりかえしの自動追加など）を確かめる |

## 使い方（Claude が実行する）

作業用フォルダ `$OUT`（一時フォルダ）に出力する。

```sh
node tests/make-test-page.js "<プロジェクトのフォルダ>" "$OUT/test.html"
URL="file:///$OUT/test.html"
CH="C:/Program Files/Google/Chrome/Application/chrome.exe"

# 画面の撮影（名前|URLの後ろ|高さ|実行するJS）
# ※ 同じページの # だけ変えると再読み込みされないので、?s=1 などをつけて毎回URLを変える
node tests/screenshot.js "$CH" "$URL" "$OUT" "today|?s=1#today|1900" "money|?s=2#money|1500"

# シートを開いた状態：?open=money / workout / settings / pick、カレンダーで前日を選択：?open=cal、週間カレンダー：?open=week、くりかえしの編集／追加：?open=repeat / newrepeat
# 動作テスト（結果は OK / NG で表示される）
node tests/screenshot.js "$CH" "$URL" "$OUT" "flow|?s=flow#today|900|@tests/flow-test.js"
```
