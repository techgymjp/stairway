# iOS 版をビルドして App Store に出す手順（Mac での作業）

「運命の階段　須賀神社の奇跡」の iOS 版は、Android 版と同じ Capacitor で作っています（`ios/` フォルダ）。JET STRIKE（techgymjp/jet-fighter）と同じ構成です。
コードの準備はできているので、Mac では「ビルドして App Store Connect にアップロードする」作業だけを行います。

- Bundle ID：`jp.techgym.stairway`（Android のパッケージ名と同じ）
- チーム：Team ID `GNM3VTX9YG`（Xcode の設定に入れてあります）。Apple Developer には**個人で登録**しています（App Store の販売元は個人名になります）
- 対応端末：iPhone（**縦画面固定**）。iPad では iPhone 用の画面で動きます
- 言語：ゲーム本体は 15 言語。ホーム画面のアプリ名とトラッキング確認の文も 15 言語（`ios/App/App/<言語>.lproj/InfoPlist.strings`）
- 広告：AdMob（iOS 用のアプリと広告ユニット）。起動時に「トラッキングの許可」の確認画面が出ます

---

## 0. 先にブラウザでやること（ゲームごとに 1 回）

1. **Apple Developer**（developer.apple.com）→「Certificates, Identifiers & Profiles」→「Identifiers」→「＋」→「App IDs」→「App」
   - Description：`Stairway of Fate`
   - Bundle ID：「Explicit」で `jp.techgym.stairway`
   - Capabilities：何もチェックしない
2. **App Store Connect**（appstoreconnect.apple.com）→「マイ App」→「＋」→「新規 App」
   - プラットフォーム：iOS ／ 名前：`運命の階段 須賀神社の奇跡` ／ プライマリ言語：日本語
   - バンドル ID：1 で登録したもの ／ SKU：`stairway`（あとから変更不可）／ ユーザアクセス：アクセス制限なし
3. **AdMob**
   - 「アプリを追加」→ **iOS** →「ストアに掲載されていない」で登録し、**バナー・インタースティシャル・リワード**の広告ユニットを作る
   - アプリ ID と広告ユニット ID 3 つを Claude Code に渡す（`ios/App/App/Info.plist` の `GADApplicationIdentifier` と `ads.js` の `UNITS.ios.production` に入れます。ID が空の種類の広告は、本番では出ません）
   - 登録済み：アプリ ID・バナー・インタースティシャル・リワード（すべてそろっている）
   - 「プライバシーとメッセージ」→「欧州の規制」のメッセージに iOS アプリも追加する

---

## 1. Mac の準備（最初の1回だけ）

1. **Xcode** を App Store からインストールする（数十 GB あるので時間がかかります）。インストール後に一度起動し、追加コンポーネントのインストールを済ませる
2. Xcode の「Settings…」→「Accounts」→「＋」で、Apple Developer に登録している Apple ID でサインインする（チームが個人名で表示されれば OK）
3. **Node.js**（LTS 版）を https://nodejs.org/ からインストールする
4. ターミナルでリポジトリを取得する
   ```bash
   cd ~/Desktop   # 置きたい場所（どこでもよい）
   git clone https://github.com/techgymjp/stairway.git
   cd stairway
   npm ci
   ```
   `git` がないと言われたら、表示に従って「コマンドライン・デベロッパツール」をインストールしてから、もう一度実行します。

2回目以降は、`cd stairway` のあと `git pull` と `npm ci` で最新にします。

---

## 2. 自分の iPhone で動作確認する（テスト広告）

```bash
npm run ios:sync    # ゲームのファイルを iOS のプロジェクトにコピー（テスト広告）
npm run ios:open    # Xcode で開く
```

1. iPhone を USB ケーブルで Mac につなぎ、iPhone で「このコンピュータを信頼」を許可する
2. iPhone の「設定」→「プライバシーとセキュリティ」→「デベロッパモード」をオンにする（再起動を求められます。項目がない場合は、Xcode で一度 iPhone を選ぶと表示されます）
3. Xcode の上部で、実行先に自分の iPhone を選ぶ
4. 左の「App」→「Signing & Capabilities」で、「Automatically manage signing」がオン、Team に自分（個人名）のチームが選ばれていることを確認する
5. ▶（Run）を押すと、iPhone にアプリが入って起動する

確認すること：

- 縦画面の全画面で表示され、上の文字や ♪ ボタンが Dynamic Island（画面上部の黒い部分）に隠れない。下の操作ボタンがホームバーに重ならない
- トラッキングの確認画面が出る（iPhone の言語で表示される）
- 操作できる、音が鳴る、雨や虹の日がある
- 失恋したあとの「もう一度」の案内、ゲーム開始・もう一度・タイトルへ戻るときに**テスト広告**が出る
- 結果のシェアができる
- iPhone の言語を変えると、ゲームの文字とホーム画面のアプリ名がその言語になる

---

## 3. App Store 用にビルドしてアップロードする（本番広告）

```bash
git pull && npm ci
npm run ios:release   # 本番の広告 ID でコピーする（ここが ios:sync と違う）
npm run ios:open
```

1. Xcode の左で「App」→「General」→「Identity」を開き、**Build の番号を前回より大きくする**（初回は 1。アップロードのたびに 2、3…と上げる。同じ番号は二度アップロードできない）。Version はストアに表示されるバージョン（1.0.0）
2. 上部の実行先を「**Any iOS Device (arm64)**」にする
3. メニューの「Product」→「**Archive**」（「Product」は画面最上部のメニューバー。全画面表示のときは、マウスを画面の上端に動かすと出る）
4. 終わると Organizer が開くので、「**Distribute App**」→「**App Store Connect**」→「Upload」で進める（途中の確認は既定のまま「Next」でよい）
5. 10〜30 分ほどで、App Store Connect の「TestFlight」タブにビルドが表示される

輸出コンプライアンス（暗号化）の質問は、Info.plist で「独自の暗号化は使っていない」と設定済みなので、聞かれません。

**注意**：`ios:release` でビルドしたアプリは本番の広告が出ます。TestFlight で確認するときも、**本番の広告はタップしない**でください（AdMob のアカウント停止の対象）。Xcode から iPhone に直接入れて試すときは、`npm run ios:sync` でテスト広告に戻してから実行します。

---

## 4. TestFlight で確認する

1. App Store Connect の「TestFlight」→「内部テスト」でグループを作り、自分を追加する
2. iPhone に「TestFlight」アプリを App Store から入れ、届いた招待から「運命の階段」をインストールする

---

## 5. App Store Connect で審査に出す

「配信」タブ（iOS App のバージョン 1.0.0）で入力します。名前・サブタイトル・キーワードなどの文章は `docs/store/ios/listing.md` にまとめてあります。

| 項目 | 入力内容 |
| --- | --- |
| スクリーンショット | 「Dynamic Island 搭載 iPhone（中型ディスプレイ）」の欄に、`docs/store/ios/6.3inch/` の画像を入れる。15 言語 各 4 枚（ファイル名の頭が言語。ja-・en-・es-・pt-・de-・fr-・it-・ko-・zh-TW-・id-・ru-・vi-・tr-・th-・ar-）。**このゲームは縦画面なので 1206 × 2622（縦向き）**。言語ごとの掲載情報に、その言語の 4 枚を入れる |
| ヘッダ・検索結果 | 「ヘッダと検索結果」タブに `docs/store/ios/appstore-header-3840x1646.jpg` と `appstore-search-3840x2560.jpg`（文字なし。App Store がアプリ名を重ねる）。ヘッダを入れたら検索結果も入れる |
| 名前・サブタイトル・キーワード | `docs/store/ios/listing.md`（15 言語） |
| プロモーション用テキスト・概要 | `docs/store/listing/<言語コード>.txt` の「簡単な説明」「詳しい説明」をそのまま |
| サポート URL | https://techgym.jp/ |
| プライバシーポリシー URL（App 情報） | https://techgym.jp/privacy-policy/ |
| カテゴリ（App 情報） | ゲーム（サブカテゴリ：カジュアル、アドベンチャー） |
| コンテンツの配信権（App 情報） | 第三者のコンテンツ：「いいえ」（地形・建物の形は国のオープンデータから作ったもので、タイトル画面に出典を表示している） |
| 著作権 | 2026 TECH GYM K.K. |
| 価格 | 無料 |
| ビルド | TestFlight で確認したビルドを選ぶ（出てこないときは、バージョンのページの「バージョン」が 1.0.0 になっているか確認） |
| 年齢制限 | 質問に答える（暴力・性的表現なし。軽い恋愛の表現のみ） |
| App のプライバシー | AdMob が収集するデータを申告する（下記） |
| App Review に関する情報 | ログイン不要。連絡先を入力。メモに下の「審査へのメモ」を貼る |

**App のプライバシー（AdMob を使うアプリの目安）**
Google の「Apple の App Store のデータ開示要件への準備」（AdMob のヘルプ）に、AdMob が収集するデータの一覧があります。必ずそちらを見て最終確認してください。目安は次のとおりです。

- 収集する：ID（デバイス ID）、使用状況データ（広告データ、製品の操作）、診断（クラッシュデータ、パフォーマンスデータ、その他の診断データ）、位置情報（おおよその場所）
- 目的：サードパーティ広告、アナリティクス
- ユーザーに関連付け：しない
- トラッキングに使用：デバイス ID と広告データは「する」

**審査へのメモ（App Review に関する情報の「メモ」に貼る。約 3,900 文字で、上限の 4,000 文字に収まる。初回に「Guideline 2.1 - Information Needed」が来たら、同じ文を返信する）**

デザインスパム（Guideline 4.3）、Web サイトを包んだだけのアプリ（4.2）、審査で見えない機能（5.6）への先回りの説明を入れてあります。

```
1. Purpose and audience: Stairway of Fate (運命の階段 須賀神社の奇跡) is a free, casual 3D romance action game for ages 13+. The player walks the Otokozaka stone stairs of Suga Shrine in Yotsuya, Tokyo, finds the "destined one" among the passers-by and wins her heart in a few seconds with the right moves.

2. How to use: No login or account. On the title screen tap "To the Stairs" (石段へ), read the fortune slip, then tap "To the Stairs" again. Use Up / Down to walk and Action to talk; "How to Play" explains the rest. 15 languages: device language by default, changeable on the title screen.

3. External services: Google AdMob (banner, interstitial and rewarded ads) with Google's consent form (UMP) and App Tracking Transparency, and the iOS share sheet. No other services, no in-app purchases, no user-generated content.

4. Regional differences: None, except that the ad consent form and the "Ad settings" link appear only where required (e.g. EEA/UK).

5. Regulated content / third-party material: Not a regulated industry. Characters, effects, music and sounds are original (3D characters built in code, sounds synthesized in real time). The shape of the stairs, terrain and buildings comes from Japanese government open data (GSI elevation tiles, MLIT PLATEAU 3D city models), used under their open-data terms and credited on the title screen. The only third-party code is three.js (MIT License). No real people, brands, or names or images from any film or anime. Light, all-ages romance: no sexual content or violence.

6. Originality (Guideline 4.3): This app is not spam, a re-skin or a repackaged template.
- We designed and programmed it ourselves for this app. It does not copy any other app and was not made from a template, an app generator or purchased code. Its characters, 3D scene and sounds are not used in our other apps.
- Our other apps are different games, each with its own rules, controls and content, built separately. None can be turned into another by swapping images or text.
- Only this game has: a 3D recreation of a real Tokyo shrine stairway; slow motion when you pass someone; 10 "destined" characters, each won by a different move pattern; a fortune slip that gives hints; time of day that follows the device clock; random rain (with umbrellas) and rainbows; a collection book.
- Shared parts are only standard infrastructure used by many unrelated apps (Capacitor app shell, Google Mobile Ads SDK, build scripts).
- One app, one Bundle ID: no other versions (free/paid, regional or re-skinned) and no other accounts.
- If one of our apps seems too similar, please tell us which one; we can provide videos or source code.

7. App functionality (Guideline 4.2): Not a website wrapper. All content, including the 3D city data, is bundled and playable offline (only ads and sharing need a network). Uses native iOS features (share sheet, App Tracking Transparency).

8. Conditional features (Guideline 5.6): No hidden, dormant or remotely enabled features; the app behaves the same during review and downloads no code. Parts that appear only in some situations:
- Fortune slip before each game: random; better luck shows more hints.
- Scenery: morning, day, evening or night follows the device clock; weather is random (clear, rain, or a rainbow after rain).
- "Try again" panel: after a heartbreak (game over), only if a rewarded ad can be shown, up to 3 times per game; it closes by itself after 6 seconds. Watching the whole ad restarts with the same character.
- Interstitial ad: when starting a game, retrying, returning to the title or resuming from pause, only if an ad has loaded.
- Banner ad: title, pause and results screens only, never during play.
- "Ad settings" link: only where Google's consent form is required (e.g. EEA/UK).
- Switching apps pauses the game.
The app contains no debug menu, no test switches and no links to other app stores.
```

入力が終わったら「審査用に追加」→「審査へ提出」。

### ガイドライン 4.3・5.6 のために、このリポジトリでしていること

- **アプリに入れるファイルから、Web 版だけのものを取り除く**（`npm run build:app` = `scripts/build-web.js --app`）。非表示にしただけで同梱すると「審査で見えない機能」として 5.6 で却下されるため
  - Google Play へのリンク（`index.html` と `main.js` の `@web-only` の行）と、その文言（全言語の `title.play`）
  - 撮影・テスト用の `window.__stairway`
  - Web 版で時刻と天気を指定して確かめるための `?hour=` `?weather=`（URL で切り替える仕組み自体をアプリに入れない）
  - 取り除いたあと、`www/` に `Google Play`・`play.google.com`・`__stairway`・`URLSearchParams`・`@web-only` が残っていたらビルドを止める
- Android・iOS の sync と GitHub Actions は、すべて `build:app` を使う
- ストアの文章とスクリーンショットに、映画の作品名・画像、ほかのストアの名前を入れない
- 1 つのアプリを 1 つの Bundle ID で出す（無料版・地域版などを別に出さない）
- **4.3(a) で却下されたら**：同じ内容のまま再提出しない。App Review への返信で上のメモの 6 を説明し、それでも変わらなければ App Review Board に異議申し立て（developer.apple.com/contact/app-store/?topic=appeal）。申し立て中は再提出しない（JET STRIKE の `docs/ANDROID_PORTING.md` 7-5）

---

## 6. 公開後にやること

- AdMob で iOS アプリを App Store のアプリに紐づける（「アプリ」→ iOS の「運命の階段」→「アプリの設定」）
- App Store からインストールして、起動・同意画面・トラッキングの確認・広告を確認する

---

## 7. 自動化の準備（2回目以降を GitHub Actions に任せる場合）

JET STRIKE と同じく、push するだけで GitHub Actions（GitHub の Mac 環境）がビルドし、App Store Connect（TestFlight）にアップロードできます（`.github/workflows/ios-release.yml` と `scripts/ios_profile.py`）。
API キーと証明書は Apple Developer のチーム共通なので、**JET STRIKE などで作ったものをそのまま使い回せます**。

このリポジトリの Settings → Secrets and variables → Actions（https://github.com/techgymjp/stairway/settings/secrets/actions）に、次の 5 つを登録します（作り方は JET STRIKE の `docs/IOS_BUILD.md` 7 章）。

| 名前 | 内容 |
| --- | --- |
| `IOS_DIST_CERT_P12_BASE64` | 配布用の証明書（.p12）を base64 にした文字列 |
| `IOS_DIST_CERT_PASSWORD` | .p12 を書き出したときのパスワード |
| `ASC_KEY_ID` | App Store Connect の API キーのキー ID |
| `ASC_ISSUER_ID` | Issuer ID |
| `ASC_KEY_P8_BASE64` | API キー（.p8）を base64 にした文字列 |

```bash
base64 -i 証明書.p12 | tr -d '\n' | pbcopy
```

```bash
base64 -i AuthKey_XXXXXXXXXX.p8 | tr -d '\n' | pbcopy
```

- Secrets が 5 つそろうと、main に push するたびに本番広告の設定でビルドして TestFlight にアップロードします。そろっていなければ何もしません
- 手で動かすとき：GitHub の「Actions」→「iOS release (TestFlight)」→「Run workflow」
- ビルド番号は **100 + 実行回数**（Mac から手でアップロードした 1、2 と重ならない）。Version は `package.json` の version
- 署名なしで「ビルドできるか」だけの確認（`.github/workflows/ios.yml`）は、Secrets がなくても push のたびに動きます

**注意**：証明書（.p12）、そのパスワード、API キー（.p8）は、アップロード鍵と同じく、チャット・AI へのアップロード・リポジトリへのコミットで**絶対に共有しない**でください。値はチャットに貼らず、登録したら「登録した」とだけ伝えてください。

---

## つまずきやすいところ

| 症状 | 対処 |
| --- | --- |
| アップロードで「同じビルド番号がすでにある」 | General の Build の番号を上げてから Archive し直す |
| Signing でエラー（チームが選べない、証明書がない） | Xcode の Accounts で Apple ID にサインインし直し、Team に自分のチームを選ぶ。「Automatically manage signing」をオンにする |
| 実行先に iPhone が出ない | ケーブルをつなぎ直し、iPhone で「信頼」を許可。デベロッパモードをオンにする |
| 実行先に「iOS 26.x Not Installed」と出る | 「Get」で iOS のシミュレーターと部品をダウンロードする（8 GB ほど。Archive にも必要） |
| ビルドが古いゲームのまま | `npm run ios:sync`（または `ios:release`）を実行し忘れている。`git pull` してから実行し直す |
| 起動してすぐ落ちる | `Info.plist` の `GADApplicationIdentifier` が空か形式が違う。AdMob の iOS 用アプリ ID（`ca-app-pub-…~…`）を入れる |
| スクリーンショットがアップロードできない | 欄が「Dynamic Island 搭載 iPhone（中型ディスプレイ）」か確認。サイズは 1206 × 2622（縦）。6.9 インチ（1320 × 2868）は受け付けられなかった（JET STRIKE） |
| 「審査用に追加できません」 | 「App 情報」の「コンテンツの配信権」と、「App のプライバシー」のプライバシーポリシー URL を入力して保存する |
| Archive で「Xcode Cloud can automate…」が出る | 「Remind Me Later」で閉じてよい |
| App Store の審査で「Xcode が古い」と言われる | Xcode を最新版に更新してから Archive し直す |
