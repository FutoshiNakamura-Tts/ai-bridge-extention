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
   (最新版: `v1.2.1`)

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
- `POST /execute`: プリセットされたアクション（ノートブック操作等）の実行
- `POST /eval`: 任意の JavaScript (VS Code API) の実行

---

### 動的コード実行 (Eval) の有効化

`/eval` エンドポイントは強力な機能を提供するため、初期設定では無効化されています。利用するには以下の手順で設定を有効にする必要があります。

1. VS Code の設定 (`settings.json`) を開きます。
2. `aiBridge.enableUnsafeEval` を `true` に設定します。
   > [!WARNING]
   > この設定を有効にすると、外部から任意のコードが実行可能になります。信頼できる環境でのみ使用してください。

---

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

**5. VS Code API の直接実行 (Eval)**
```bash
# 情報メッセージを表示し、結果を返す
curl -X POST http://127.0.0.1:<PORT>/eval \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"code": "vscode.window.showInformationMessage(\"Hello from API!\"); return \"Message Shown\";"}'
```

詳細は [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) を確認してください。

## ⚠️ トラブルシューティング

- **接続できない場合**: コマンドパレットから `AI Bridge: Restart Server` を実行してサーバーを再起動してください。
- **ログ確認**: `Help` > `Toggle Developer Tools` の Console タブでサーバーの稼働状況を確認できます。

## 💻 Windows での利用
Windows (PowerShell) で環境変数を設定してスクリプトを実行する場合は、以下の形式を使用してください。

```powershell
$env:AI_BRIDGE_PORT="34567"; $env:AI_BRIDGE_TOKEN="..."; python verify_notebook_actions.py
```

拡張機能の「Show Port Info」コマンドを実行すると、お使いの OS に合わせた実行例が表示されます。

## 🛠 開発者向け

### Windows でのビルド & インストール (PowerShell)
Windows 環境では、より便利な PowerShell スクリプトも用意されています。

```powershell
# ビルドとパッケージ化
.\scripts\rebuild_and_package.ps1

# インストール (Antigravity)
.\scripts\install_antigravity.ps1

# インストール (VS Code)
.\scripts\install_vscode.ps1
```

### Linux/Unix でのビルド & インストール (Bash)
```bash
# ビルドとパッケージ化
./scripts/rebuild_and_package.sh

# インストール (Antigravity)
./scripts/install_antigravity.sh

# インストール (VS Code)
./scripts/install_vscode.sh
```

### 個別コマンド
```bash
npm install
npm run compile
npm run package
```

## 📜 ライセンス

MIT License
