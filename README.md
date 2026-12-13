# DAYTONE

iPadで今日の予定、授業、提出期限、集中時間をまとめて確認できる個人用ダッシュボードです。学校では時間割を、自宅では未提出の課題と学習時間を先に表示します。

[DAYTONEを開く](https://miyazk-dev.github.io/DAYTONE/) · [iPadの初期設定](https://miyazk-dev.github.io/DAYTONE/?setup=ipad)

## 使用技術

ビルド工程のない静的Webアプリです。HTML・CSS・JavaScriptをGitHub Pagesから配信し、端末内のデータ管理と画面の描画をブラウザで行います。

| 分野 | 使用技術 | DAYTONEでの役割 |
| --- | --- | --- |
| 画面構成 | HTML5・dialog | ダッシュボード、入力フォーム、設定画面 |
| レイアウト | CSS Grid・Flexbox・メディアクエリ | iPadの縦横表示、画面幅に合わせた配置 |
| テーマ | CSSカスタムプロパティ | ミッドナイト、黒コンクリート、白いすりガラス、ダークスモーク |
| アプリ処理 | JavaScript・ES Modules | 予定の集計、期限の計算、モード切り替え |
| 描画 | Canvas 2D・SVG | 集中タイマー、統計グラフ、端末内でのQR生成 |
| PWA | Web App Manifest・Service Worker・Cache Storage | ホーム画面からの起動、静的ファイルのオフライン利用、更新確認 |
| 端末内保存 | localStorage・sessionStorage・IndexedDB | 学習データ、認証セッション、音声メモを用途別に保存 |
| Google連携 | Google Identity Services・OAuth 2.0 | Googleアカウントによるアクセス許可 |
| 予定・タスク | Google Calendar API・Google Tasks API | 予定の読み取り、タスクの取得・追加・完了 |
| 天気 | Geolocation API・気象庁の予報データ | 現在地に対応する予報区を端末内で判定 |
| 時刻 | Fetch API・HTTP Date・Intl.DateTimeFormat | サーバー応答時刻による時計の補正、日本時間での表示 |
| 音声・音楽 | MediaRecorder・YouTube IFrame Player API | ボイスメモの録音、音楽再生 |
| 公開 | GitHub Pages | HTTPS配信とサブディレクトリでの運用 |

## iPadで始める

1. Safariで[初期設定ページ](https://miyazk-dev.github.io/DAYTONE/?setup=ipad)を開きます。位置情報を許可しない場合は長野県北部の予報を表示します。
2. 共有メニューから「ホーム画面に追加」を選び、追加したアイコンから起動します。
3. 「学習管理」で学校・自宅を切り替え、時間割、課題、テスト日、教科別の学習時間、プロジェクトの進捗を登録します。

学習管理と端末内タスクはGoogleアカウントなしで利用できます。

## Google連携とQRセットアップ

初回は「Google連携」の案内に従い、同じGoogle CloudプロジェクトでCalendar APIとTasks APIを有効にします。ウェブアプリ用OAuthクライアントの承認済みJavaScript生成元には `https://miyazk-dev.github.io` を登録します。別の環境で公開する場合は公開先の生成元とQRのリンク先を変更してください。

PCで連携済みの場合は、ホーム画面の「QRコード」を押し、iPadのカメラで読み取ります。クライアントIDが自動入力されたら、接続先を確認してGoogleの許可画面に進みます。Safariとホーム画面版で設定が共有されない場合は「ホーム画面版用にIDをコピー」を使います。

- QRに含まれるのはセットアップURLと、設定済みの場合は公開用クライアントIDです。ログイン状態や学習記録は転送しません。
- アクセストークンは同じタブで有効期限内に限り復元します。期限切れ後は「再接続」を押してください。
- クライアントシークレット、トークン、個人のバックアップファイルはリポジトリに追加しないでください。

## 保存と更新

「学習管理」→「バックアップ」で、学習管理の全項目と端末内タスクをJSONに保存できます。復元すると対象データを置き換えます。Googleのデータ、音声メモ、集中履歴、外観設定は対象外です。端末の変更やサイトデータの削除前にバックアップしてください。

起動時・画面復帰時・使用中は約15分ごとに新版を確認します。「更新」で手動確認もできます。入力画面、録音、集中タイマーなどの使用中は切り替えを保留します。Google同期、天気、音楽、サーバー時刻の取得には通信が必要です。時計の補正には秒単位の誤差があります。

## 開発用ファイル

| ファイル | 担当 |
| --- | --- |
| [index.html](./index.html)・[desk.css](./desk.css) | 画面構成と外観 |
| [app.mjs](./app.mjs)・[model.mjs](./model.mjs) | 画面制御、予定の集計、時刻、天気、QR |
| [progress.mjs](./progress.mjs)・[planner.css](./planner.css) | 学習管理、進捗、バックアップ |
| [google.mjs](./google.mjs) | Google認証とAPI通信 |
| [focus.mjs](./focus.mjs)・[orbit.mjs](./orbit.mjs) | 集中記録とタイマー描画 |
| [sw.js](./sw.js)・[app.webmanifest](./app.webmanifest) | キャッシュとPWA設定 |

画面やスクリプトを変更した場合は、[sw.js](./sw.js) のキャッシュ番号も更新します。オフラインで必要なファイルを追加した場合は、同ファイルの配信対象リストにも追加してください。

## 利用について

既存のDAYTONEキットを個人用に改修しています。元キットの再配布条件は未確認です。コードや素材を再利用する際は、元の提供者の利用条件を確認してください。
