# AI Bridge Extension

VS Code および Jupyter Notebook を外部の AI エージェントからプログラム経由で制御するための拡張機能です。

## 🚀 主な機能

- **HTTP API**: 外部から HTTP リクエストを通じて VS Code の操作が可能.
- **Jupyter 連携**:
  - `notebook.execute-cell`: 範囲指定実行失敗時のエラー検知、長時間実行の待機。
  - `notebook.insert-cell`: 任意の位置へのセル挿入。
  - `notebook.get-active-notebook`: 実行結果（出力）の取得。バイナリデータは自動フィルタリング。
- **Auto-Discovery**: サーバー起動時にポートとトークンを `.vscode/ai-bridge.json` に自動保存。
- **動的コード実行 (Eval)**: VS Code API を用いた任意の JavaScript を実行。
- **セキュリティ**:
  - `127.0.0.1` 固定バインド
  - Bearer Token 認証
  - レート制限 (Rate Limiting)

## 📦 インストール

1. [docs/INSTALL_GUIDE.md](docs/INSTALL_GUIDE.md) を参照して、`.vsix` ファイルからインストールしてください。
   (最新版: `v1.1.5`)

## 📖 使い方

1. VS Code を起動し、Jupyter ノートブック (`.ipynb`) を開きます。
2. サーバーは自動的に空きポートで起動します。
3. **接続情報の取得**: プロジェクトルートの `.vscode/ai-bridge.json` に最新のポートと認証トークンが自動的に書き出されます。
   ```json
   {
       "port": 34567,
       "token": "...",
       "url": "http://127.0.0.1:34567"
   }
   ```
4. 外部エージェントやスクリプトはこのファイルを読み込むことで、複雑な設定なしに接続可能です。

### API エンドポイント
- `GET /health`: 稼働確認（バージョン情報等）
- `POST /execute`: アクション実行
- `POST /eval`: 任意の JS 実行

### 実行例 (curl)

**1. ヘルスチェック**
```bash
curl http://127.0.0.1:<PORT>/health
```

**2. セルを挿入して実行**
```bash
# インデックス 14 にコードを挿入
curl -X POST http://127.0.0.1:<PORT>/execute \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"action": "notebook.insert-cell", "args": {"code": "print(\"Hello\")", "index": 14}}'
```

**3. 特定のセルを実行 (エラー検知付き)**
```bash
# インデックス 14 のセルを実行
curl -X POST http://127.0.0.1:<PORT>/execute \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"action": "notebook.execute-cell", "args": {"start": 14, "end": 15}}'
```

**4. 実行結果の取得**
```bash
curl -X POST http://127.0.0.1:<PORT>/execute \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"action": "get.active-notebook"}'
```

詳細は [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) を確認してください。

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
