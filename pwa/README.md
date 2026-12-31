# PhisiLog v2(PWA)

目標と友達との差を見える化する筋トレ記録アプリ。

Vue 3 / TypeScript / Vite / Tailwind CSS / Pinia / Firebase(Auth・Firestore・Hosting)。Node 22 以上。

## 開発

開発では Firebase Emulator だけを使うので、本物のプロジェクトは要らない。Emulator には Java 21 以上が必要。

```bash
npm install
npm run emulators   # 別のターミナルで動かしておく
npm run seed        # 許可リストを入れる
npm run dev         # http://localhost:5180 →「開発用ログイン」
```

| コマンド | 内容 |
|---|---|
| `npm test` | 計算とメニューのルールのテスト |
| `npm run test:rules` | セキュリティルールのテスト(Emulator は自動で起動する) |
| `npm run typecheck` / `npm run lint` | 型検査 / lint |

- `src/domain/` … 計算とルール。Firebase にも画面にも依存しない
- `src/services/` … Firebase の呼び出し
- `src/stores/app.ts` … 購読しているデータと、表示用の計算
- `src/style.css` … 見た目の決まり(先頭のコメントを参照)

## 公開手順(はじめの1回)

すべて無料の Spark プランで足りる。

1. [Firebase コンソール](https://console.firebase.google.com)でプロジェクトを作る(アナリティクスは不要)
2. プロジェクトの設定 → マイアプリ → ウェブ(`</>`)でアプリを登録する。「Firebase Hosting も設定する」にチェックを入れる
3. `cp .env.example .env.production.local` を実行し、表示された `firebaseConfig` の値を書く。
   `VITE_FIREBASE_AUTH_DOMAIN` だけは **`<project-id>.web.app`** にする(iPhone のログイン対策)
4. Authentication →「始める」→ Google を有効にする
5. Google Cloud コンソール → API とサービス → 認証情報 → OAuth 2.0 クライアント(Web client)の
   承認済みリダイレクト URI に `https://<project-id>.web.app/__/auth/handler` を足す
6. Firestore Database を作る。ID は `(default)`、場所は `asia-northeast1`、本番環境モード
7. Firestore の「データ」で、コレクション `config` → ドキュメント `app` → フィールド `allowedEmails`(array)を作り、
   ログインに使う Gmail アドレスを入れる。ここに無い人は使えない
8. `.firebaserc` に `"prod": "<project-id>"` を足し、公開する

```bash
npx firebase login
npm run deploy
```

9. iPhone の Safari で `https://<project-id>.web.app` を開き、共有 →「ホーム画面に追加」

## v1(Laravel)の記録を移す

```bash
npm run export:v1
```

`.migration/phisilog-v1.json` ができる(Git には入らない)。Mac のブラウザで公開したアプリを開き、
設定 →「前の PhisiLog から記録を移す」でこのファイルを選ぶ。セット数・日付・総重量は自動で照合される。
