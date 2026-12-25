# 運命の階段　須賀神社の奇跡

東京・四谷 **須賀神社の男坂** を舞台にした 3D 恋愛アクションゲーム（ブラウザ・Android アプリで動作。日本語／英語）。

## 遊び方（詳しくはタイトル画面の「遊び方」）
- **▲ 上る / ▼ 下る**：石段を一段ずつ移動（長押しで連続）
- **● アクション**：声をかける・合図する・拾う
- **Ⅱ**：ポーズ
- キーボード：↑↓ / W S、スペースでアクション、Esc でポーズ

石段には大勢の人が行き交っています。その中に一人だけ「運命の人」がいて、
**すれ違った瞬間だけカメラのアングルが変わり**、その子が運命の人だと気づきます。
そこから30秒、ボタン捌きで恋を成就させましょう（1ゲーム＝1すれ違い）。

- 運命の人は全10名。それぞれ攻略法（アプローチの型）、歩き方の癖（まっすぐ／ときどき立ち止まる／ときどき走り出す／行ったり来たり）、好感度ハートの数、制限時間が決まっています。
- 開始時のおみくじが良いほど、目印・来る方向・攻略法などの手がかりが増えます（運試し）。
- 結ばれた子だけが「縁帳」に載り、攻略法も確認できます。
- 結果画面の「結果をシェア」で、結果を LINE や X などに送れます。

## 言語
日本語と英語に対応しています。最初は端末の言語に合わせ、タイトル画面左上の「日本語／English」で切り替えられます（選んだ言語は保存されます）。
文言は `i18n.js` にまとめています（運命の女の子たちの英語の設定も同じファイル）。

## 時間帯
景色は遊んでいる時刻（端末の時計）に合わせて、朝・昼・夕方・夜に変わります。`index.html?hour=18.5` のように時刻を指定して試すこともできます。

## キャラクター
すべてオリジナルです。髪型11種・服装11種を組み合わせて、同じ場面に同じ髪型・服装の子は出ません。アニメ調のセル塗りで、時間帯に合わせて色味が変わります。

## カメラ
- 上る時：プレイヤーの後ろから階段の上を見るアングル
- 下る時：階段の上から下を見るアングル
- 運命の人とすれ違う時：プレイヤーの向こうを彼女が通るアングル（スロー＋シネマスコープ）

## 構成
- `index.html` / `main.js` / `style.css`：ゲーム本体（Three.js。`lib/` に同梱、MIT License）。遊び方も `index.html` の中の画面
- `howto.html`：以前のリンク用（ゲーム内の「遊び方」画面へ移動）
- `i18n.js`：日本語・英語の文言
- `ads.js` / `ads-config.js` / `build-info.js`：広告（アプリのみ）とバージョン表示
- `chars.js`：キャラクター、`audio.js`：BGM・効果音（Web Audio でその場で合成）
- `data/world.bin` / `data/world.json`：地形・建物・道路の実データ（`tools/build_data.py` で生成）

## 地形・街並みのデータ
男坂（45段・高低差 約7.4m）と周辺の地形・建物・道路は、次の公開データから作っています。
- 国土地理院 標高タイル（基盤地図情報 数値標高モデル 5mメッシュ）
- 国土交通省 Project PLATEAU 3D都市モデル（新宿区・千代田区・港区の建築物 LOD1、新宿区の道路 LOD1）

石段・石垣・提灯などの細部は写真をもとにした再現です。登場人物はすべてオリジナルです。

Web 版は GitHub Pages（`main` ブランチ / ルート）で公開しています：https://techgymjp.github.io/stairway/
ゲーム内の「結果をシェア」で共有する URL もこの Web 版です（共有文には #techgym が入ります）。
`vercel.json` は Vercel 用の設定です（`npm run build` で `www/` を作って公開）。Google Play・AdMob に登録済みの URL が Vercel を指している場合に切れないよう、残しています。

## Android 版（Google Play 配布用）

[Capacitor](https://capacitorjs.com/) でゲームのファイルをアプリ内に同梱しているため、ネットにつながっていなくても遊べます。

- 縦画面固定・全画面表示（ステータスバー／ナビゲーションバーを隠す）
- プレイ中は画面が暗くならない
- Android の戻るボタンでポーズ（ポーズ中は再開、遊び方はタイトルへ、タイトル・結果画面ではアプリを終了）
- 別のアプリに切り替えると自動でポーズし、音も止まる
- 「結果をシェア」は Android の共有メニューから LINE や X などを選べる
- タイトル画面にバージョン（`v1.0.0 (build 12)` など）とプライバシーポリシーへのリンク

パッケージ名は `jp.techgym.stairway` です（Google Play に一度公開すると変更できません）。
アプリ名はホーム画面で「運命の階段」（日本語の端末）／「Stairway of Fate」（それ以外）です。

### 動作確認用 APK

既定ブランチ（`main`）に push すると、GitHub Actions（`.github/workflows/android.yml`）が動作確認用の APK を作り、Release（`android-latest`）に載せます。
Android 端末でリリース画面を開くか、QR コードを読み取ってください。

- リリース画面：https://github.com/techgymjp/stairway/releases/tag/android-latest
- APK を直接：https://github.com/techgymjp/stairway/releases/latest/download/stairway.apk

<img src="docs/apk-qr.png" alt="リリース画面の QR コード" width="180">

ダウンロードした `stairway.apk` を開き、「提供元不明のアプリ」のインストールを許可するとインストールできます。
動作確認用の署名鍵（`android/app/debug.keystore`）はリポジトリで固定しているので、新しいビルドもアンインストールせずに上書きインストールできます。
（Release に載る APK はデバッグ版でテスト広告です。Google Play には下の手順で作る署名済み .aab を使います）

### 広告（Google AdMob）

アプリでのみ広告を表示します（Web 版には広告は出ません）。

| 広告 | タイミング |
| --- | --- |
| バナー | タイトル・遊び方・ポーズ・結果画面の下中央だけ（プレイ中は操作ボタンと重なるので出さない）。画面の下にバナーの高さぶんの余白を取る |
| インタースティシャル（全画面） | プレイを始める（タイトル・遊び方から）、タイトルへ戻る（遊び方・ポーズ・結果画面から）、ポーズからの再開、結果画面の「もう一度」のたびに毎回 |
| リワード | 失恋（ゲームオーバー）したとき、後ろ姿を見届けた後に「広告を見てやり直す？」を 6 秒だけ出す。最後まで見ると、同じ運命の人・同じ場面で最初からやり直せる（1 ゲーム 3 回まで。結果画面とシェア文に「やり直し N 回」と出る） |

- 起動時に Google の同意確認（UMP）を行います。EU・英国など同意が必要な地域では、タイトル画面の「広告の設定」から同意内容を変更できます。
- 広告ユニット ID は `ads.js`、AdMob のアプリ ID は `android/app/src/main/res/values/strings.xml` にあります。本番の ID が空の種類の広告は、本番ビルドでは出しません。
- 動作確認用 APK は常に **Google のテスト広告** を表示します。Google Play 用の .aab をビルドするときだけ、CI が `ADMOB_MODE=production` で本番の広告に切り替えます。
- 本番の広告を自分でタップするとアカウント停止の対象になるので注意してください。

### ビルド方法

手元の PC（Android Studio）で作る場合：

```bash
npm ci
npm run android:sync   # Web ファイルを www/ にまとめて Android プロジェクトへコピー
npm run android:open   # Android Studio で開く
```

アイコンと起動画面は `assets/` の元画像から `npx @capacitor/assets generate --android` で作っています。

### Google Play へ公開する手順

1. GitHub のリポジトリの Settings → Secrets and variables → Actions に次の 4 つを登録する（アップロード鍵 upload.jks は他のゲームと同じものでよい）
   | 名前 | 内容 |
   | --- | --- |
   | `ANDROID_KEYSTORE_BASE64` | upload.jks を base64 にしたもの |
   | `ANDROID_KEYSTORE_PASSWORD` | キーストアのパスワード |
   | `ANDROID_KEY_ALIAS` | `upload` |
   | `ANDROID_KEY_PASSWORD` | 鍵のパスワード |
2. Actions の「Android build」を実行すると、署名済みの `stairway-release-aab`（.aab）ができる
3. [Google Play Console](https://play.google.com/console) でアプリを作成し、.aab をアップロードする

ストアの掲載文の下書きは `docs/store/listing.md` にあります。
バージョン番号（versionCode）は Actions の実行回数が自動で使われます。表示用のバージョン名は `package.json` の `version` です。

## ライセンス

`LICENSE` を参照してください。
