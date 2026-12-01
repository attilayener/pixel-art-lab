# ドット絵比較ラボ

> Türkçe arayüz: [README_TR.md](README_TR.md) — `node build.cjs` ile üretilen uygulamada sağ üstten `Türkçe / 日本語` geçişi yapılabilir. Kaynak algoritmalar değiştirilmemiştir. Canlı demo: https://attilayener.github.io/pixel-art-lab/

画像の縮小・減色、従来の局所整理、画像全体の境界と色面を参照する汎用整理を比較するブラウザーアプリです。実際に比較した候補の採用・取り消しを制作リプレイで再生し、PNGとMP4／WebMを保存できます。

画像処理はブラウザー内で完結します。外部AI APIや学習モデルによる推論は使っていません。候補を生成し、色差・境界・接続・保護条件などのルールで評価する方式です。

完成品の表示には「完成品にテレビ風の走査線」に加え、機種別PAR（1:1 正方形／8:7 SFC横長／7:9 CPS縦長）、NTSC横滲み、発光膨張、視認性QAビュー（グレースケール明度差／単色シルエット）、検証背景（市松／暗／中間／明）、および診断ヒートマップ（孤立ドット候補／L字二重線候補／8×8タイル15色超）を切り替えられます。すべて表示・診断専用のプレビューであり、原寸PNGの画素は変えません。

## 境界表現の追加処理

「境界を、線・光・陰・色差で仕上げる。」の「境界表現をオン」で利用できます。初期値はオフです。全体方針（くっきり／柔らかく／固定背景になじませる）を選び、元画像上のブラシで部分の表現を優先・固定したり、変更を保護したりできます。既存の結果と適用後を同じ条件で比較し、専用の原寸PNGを保存できます。制作動画には実際に評価した候補の採用・戻しを抜粋します。

追加処理は汎用・人物・用途別の小サイズモード向けです。PC-98固定解像度では非適用です。背景指定は現時点では単色のみです。境界の意味や照明を自動認識せず、既存パレット内の局所的な色替えを試します。

詳細：[実装メモ](docs/knowledge/boundary-procedural.txt)／[元の仕様案](docs/knowledge/boundary-expression-spec.txt)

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

- AIなしの用途別ルール：小キャラ／大きな人物画／背景／メカ・小物。
- 現在の汎用整理／重要箇所への画素配分／用途別の形・色面整理を、同じ寸法とパレットで比較。
- 重要箇所ブラシと画像の細線・角を使い、サンプリング点の配分を検討。採用・取り消しを制作映像へ反映。

上部の「用途別の手続きルール」で用途を選び、「この用途の推奨サイズにする」「この用途の作例を読み込む」で試せます。[用途別処理の仕様と限界](docs/knowledge/genre-procedural.txt)を記録しています。

- 現在の結果／密度・継ぎ目整理／少数ドットの仕上げの3案を、同じパレットで比較。
- 柔らかい色の境界で共通の4×4順位を使い、周囲も読んで採否を判定。少数ドットは面積比を保つ交換で調整。
- 遷移帯の幅と交換の操作数上限を設定。各工程の実候補の採用・取り消しを抜粋して動画へ反映。

「現在の結果と配置整理を比較」で開始できます。ギャルゲーCGの配色・陰影処理を併用すると、その仕上がりを左側の比較元にします。[配置整理の仕様と限界](docs/knowledge/dither-placement.txt)を記録しています。

- 肌・髪・瞳をブラシで指定し、部位ごとの色数を予約するギャルゲーCG比較。
- 現在のディザ／部位への色数配分／素材・柔らかい陰・硬い影の整理の3段階比較。
- 部位と陰影を別々に指定し、広い色対・隣接色・単色の実候補を評価。部位別の配色と採用・戻しを動画に反映。
- 部位指定済みのオリジナル作例。「部位指定済みの作例で試す」で開始できます。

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
| `galgame-core.js` / `galgame-ui.js` | 部位別パレット予約、意味の指定ブラシ、素材・陰影候補の比較 |
| `galgame-study.js` | 図形と一緒に部位・陰影マスクを描くオリジナル作例 |
| `placement-core.js` / `placement-ui.js` | 密度の接続、周辺を含む継ぎ目評価、少数画素の交換、実履歴の抜粋再生 |
| `genre-core.js` / `genre-ui.js` | 用途別ルール、重要度付きサンプリング配分、復元誤差・線・色面の候補評価 |
| `general-core.js` / `general-ui.js` | 汎用の参照解析、候補評価、モードと領域指定 |
| `character-core.js` / `character.js` | 人物の位置指定と目・口の補正 |
| `feature-relations.js` / `relation-ui.js` | 目・眼鏡・口の関係の補助補正 |
| `hair-core.js` / `hair-ui.js` | 髪の範囲、外形、毛束の整理 |
| `part-planner.js` | 描画順と実際の判断履歴を再生イベントへ変換 |
| `camera-director.js` | 拡大・全体表示のタイミングとカメラ |
| `replay-scene.js` | 元絵と作業中の画像を並べた映像の描画 |
| `replay.js` / `recording-formats.js` | 再生操作と動画保存 |
| `study-samples.js` | Canvasで描く検証用サンプル |
| `qa-core.js` / `tv-filter.js` | 機種別PAR、NTSC横滲み・発光膨張、視認性QAビュー、診断ヒートマップ（表示専用） |
| `hardware-core.js` / `hardware-ui.js` | ハードウェア色空間スナップ（R33）、色相シフト（R40）、8×8タイル色数上限（R34）、機種固有半透明確認（R41） |
| `showcase-core.js` / `showcase-ui.js` | 動画パターン切替（解説フル版・ハード仕上げ連携・短尺ダイジェスト・レトロハード横断ショーケース）とプロセスHUD |
| `layout-ui.js` | 元画像・基本設定・比較結果の並列レイアウトと詳細パネルのタブ集約 |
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
node galgame-check.cjs
node placement-check.cjs
node genre-check.cjs
node boundary-check.cjs
node qa-check.cjs
node hardware-check.cjs
node showcase-check.cjs
node knowledge-check.cjs
```

色数上限、透明度、保護領域、線や隙間の維持条件、候補の採用・取り消し、履歴の整合、リプレイの最終画像との一致などを確認します。

## 設計資料

- `GENERAL-NOTES.txt`：汎用モードの設計と確認範囲。
- `RELATION-NOTES.txt`：目・眼鏡・口の候補評価。
- `HAIR-NOTES.txt`：髪の外形・毛束の候補評価。
- `docs/knowledge/research-ja.txt`：日本のレトロゲームを中心とした調査メモ。
- `docs/knowledge/sfc-ps1-era-knowledge.md`：SFC〜PS1世代（7機種）のハードウェア制約・技法と追加ルール（R33〜R42）の補足資料。
- `docs/knowledge/knowledge.json`：出典・ハードウェア仕様プロファイルと条件付きルールの整理。

知識資料は設計の参考資料です。アプリが実行時に自動で読み込む推論用データベースではありません。

## 現状

試作段階です。画像の意味や人物らしさを理解して描き直すモデルではなく、汎用整理と任意の補助ルールを組み合わせています。複雑な画像では、表現設定や保護領域を調整し、縮小・減色の結果と見比べてください。

画面側には共有のグローバル変数が残っており、今後の拡張では状態管理とUIの整理が課題です。
