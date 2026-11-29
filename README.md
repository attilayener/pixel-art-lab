# ドット絵比較ラボ

画像の縮小・減色、従来の局所整理、画像全体の境界と色面を参照する汎用整理を比較するブラウザーアプリです。実際に比較した候補の採用・取り消しを制作リプレイで再生し、PNGとMP4／WebMを保存できます。

画像処理はブラウザー内で完結します。外部AI APIや学習モデルによる推論は使っていません。候補を生成し、色差・境界・接続・保護条件などのルールで評価する方式です。

## ブラウザーで試す

[公開アプリを開く](https://ishiki-emo.github.io/pixel-art-lab/)

インストールやログインなしで利用できます。読み込んだ画像はブラウザー内で処理します。

`main` へのpush時に、GitHub Actionsが検証・ビルドを実行し、`dist/` をGitHub Pagesへ公開します。
手動で再公開する場合は、Actionsの「Publish GitHub Pages」から「Run workflow」を実行してください。

## 起動

Node.jsでHTMLをビルドします（Node.js 22で動作確認）。追加のnpmパッケージは不要です。

```sh
node build.cjs
```

生成された `dist/index.html` をブラウザーで開きます。JavaScript、CSS、デフォルト画像はHTML内に埋め込まれるため、生成ファイルだけでも利用できます。

動画保存はブラウザーの `MediaRecorder` を使用します。MP4が未対応のブラウザーではWebMを選択してください。

## 主な機能

- 640×480／640×400の固定キャンバスと、最大16色・RGB各4bitのPC-98風ディザ。
- 減色のみ／規則的ディザ／輪郭と色面を評価したディザの3案比較。
- 網点・斜め線、粒の許容度、保護ブラシ、実候補の採用・戻しを抜粋した制作映像。

固定モードは縦横比を保って透明余白を追加します。既存の形整理や人物補正とは別の処理です。[知識・判断ルール・限界・出典](docs/knowledge/pc98-dithering.md)を記録しています。職人の作画を完全に再現するものではありません。

- 顔の位置指定なしで使える汎用モード。
- バランス／線・文字／大きな色面／質感を優先する設定。
- 任意の領域に、保護・特徴優先・色面整理・質感保持を指定。
- 必要な場合だけ使う、人物の目・口・眼鏡・髪の補助補正。
- 同じサイズ・共通パレットでの前後比較とPNG保存。
- 実際の候補履歴を使った制作リプレイ、拡大・全体確認、動画保存。
- 風景・動物・小物・線画などの検証用サンプル。

## ソース構成

| ファイル | 役割 |
| --- | --- |
| `index.template.html` / `replay.css` | 画面の土台とスタイル |
| `app.js` | 画像読み込み、縮小、処理の統合、比較表示、PNG保存 |
| `core.js` | 色差、減色、色の塊、従来の輪郭処理 |
| `dither-core.js` / `dither-ui.js` | 固定キャンバス、少色数混色、模様・輪郭評価、Worker、候補の再生 |
| `general-core.js` / `general-ui.js` | 汎用の参照解析、候補評価、モードと領域指定 |
| `character-core.js` / `character.js` | 人物の位置指定と目・口の補正 |
| `feature-relations.js` / `relation-ui.js` | 目・眼鏡・口の関係の補助補正 |
| `hair-core.js` / `hair-ui.js` | 髪の範囲、外形、毛束の整理 |
| `part-planner.js` | 描画順と実際の判断履歴を再生イベントへ変換 |
| `camera-director.js` | 拡大・全体表示のタイミングとカメラ |
| `replay-scene.js` | 元絵と作業中の画像を並べた映像の描画 |
| `replay.js` / `recording-formats.js` | 再生操作と動画保存 |
| `study-samples.js` | Canvasで描く検証用サンプル |
| `build.cjs` | 単体HTMLの生成 |

`replay-core.js` は初期の再生実装を残したファイルです。現在のビルドは `part-planner.js` を使用しています。

## 検証

```sh
node check.cjs
node character-check.cjs
node relation-check.cjs
node hair-check.cjs
node camera-check.cjs
node general-check.cjs
node dither-check.cjs
```

色数上限、透明度、保護領域、線や隙間の維持条件、候補の採用・取り消し、履歴の整合、リプレイの最終画像との一致などを確認します。

## 設計資料

- `GENERAL-NOTES.txt`：汎用モードの設計と確認範囲。
- `RELATION-NOTES.txt`：目・眼鏡・口の候補評価。
- `HAIR-NOTES.txt`：髪の外形・毛束の候補評価。
- `docs/knowledge/research-ja.txt`：日本のレトロゲームを中心とした調査メモ。
- `docs/knowledge/knowledge.json`：出典と条件付きルールの整理。

知識資料は設計の参考資料です。アプリが実行時に自動で読み込む推論用データベースではありません。

## 現状

試作段階です。画像の意味や人物らしさを理解して描き直すモデルではなく、汎用整理と任意の補助ルールを組み合わせています。複雑な画像では、表現設定や保護領域を調整し、縮小・減色の結果と見比べてください。

画面側には共有のグローバル変数が残っており、今後の拡張では状態管理とUIの整理が課題です。
