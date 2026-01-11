# AI Bridge Extension

VS Code および Jupyter Notebook を外部の AI エージェントからプログラム経由で制御するための拡張機能です。

## 🚀 主な機能

- **HTTP API**: 外部から HTTP リクエストを通じて VS Code の操作が可能。
- **Jupyter 連携**: ノートブックのセル実行、カーネル再起動、動的なセル追加と実行。
- **動的コード実行 (Eval)**: VS Code API を用いた任意の JavaScript を実行。
- **セキュリティ**:
  - `127.0.0.1` 固定バインド
  - Bearer Token 認証
  - レート制限 (Rate Limiting)

## 📦 インストール

1. [docs/INSTALL_GUIDE.md](docs/INSTALL_GUIDE.md) を参照して、`.vsix` ファイルからインストールしてください。
　
## 📖 使い方

1. VS Code を起動し、Jupyter ノートブック (`.ipynb`) を開きます。
2. 設定 (`settings.json`) の `aiBridge.authToken` を確認し、トークンを取得します。接続確認にはコマンドパレットから `AI Bridge: Check Connection` を利用できます。
3. 外部エージェントから以下のエンドポイントにリクエストを送信します。

- **URL**: `http://127.0.0.1:3000`
- **Endpoints**:
  - `GET /health`: 稼働確認
  - `POST /execute`: アクション実行 (`run-all`, `restart-kernel`, `add-cell-and-run`)
  - `POST /eval`: 任意の JS 実行

詳細は [docs/HANDOVER.md](docs/HANDOVER.md) および [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) を確認してください。

## ⚠️ トラブルシューティング

- **接続できない場合**: コマンドパレットから `AI Bridge: Restart Server` を実行してサーバーを再起動してください。
- **ログ確認**: `Help` > `Toggle Developer Tools` の Console タブでサーバーの稼働状況を確認できます。

## 🛠 開発者向け

### ビルド & パッケージ化 (一括)
```bash
# 全てのクリーン、コンパイル、パッケージ化を自動で行います
npm run rebuild
```

### クリーンアップ
```bash
# ビルド生成物や .vsix ファイルを削除します
npm run clean
```

### 個別コマンド
```bash
npm install
npm run compile
npm run package
```

## 📜 ライセンス

MIT License
