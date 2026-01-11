# AI Bridge Extension - 引き継ぎドキュメント

## プロジェクト概要
**AI Bridge Extension** は、外部のAIエージェントが VS Code および Jupyter Notebook の内部機能をプログラム経由で直接制御できるようにするための VS Code 拡張機能です。
HTTPサーバーを通じて、AIは「セル実行」「カーネル再起動」「動的コード実行」などの操作を、確実かつ高速に行うことが可能です。

## 1. プロジェクトの場所
このプロジェクトは **WSL2 (Ubuntu-24.04)** 上に配置されています。
*   **Path**: `/home/nakamura/git/ai-bridge-extension`

## 2. 環境構築 & ビルド

### 必須要件
*   WSL2 (Ubuntu 24.04 recommended)
*   Node.js v20+

### セットアップ
WSLターミナルで以下を実行：
```bash
cd /home/nakamura/git/ai-bridge-extension
npm install
```

### ビルド & パッケージング
*   一括実行 (推奨):
    ```bash
    npm run rebuild
    ```
*   クリーンアップ:
    ```bash
    npm run clean
    ```
*   個別実行:
    *   コンパイル: `npm run compile`
    *   VSIX作成: `npm run package`
*   動作確認 (開発時):
    *   F5キー を押下してデバッグモードを開始。
    *   自動的に `test/` フォルダが開いた状態で「拡張機能開発ホスト」が起動します。
    *   `sample.ipynb` を開いて動作確認に使用できます。

## 3. HTTPサーバー API

拡張機能起動時に自動的にHTTPサーバーが `http://127.0.0.1:3000` で起動します。

### エンドポイント

| メソッド | パス | 認証 | 説明 |
|----------|------|------|------|
| `GET` | `/health` | 不要 | ヘルスチェック |
| `POST` | `/execute` | 必要 | 定義済みアクションを実行 |
| `POST` | `/eval` | 必要 | 任意のJavaScriptを実行 |

### 認証トークンの取得
コマンドパレット (`Ctrl+Shift+P`) から `AI Bridge: Show Auth Token` を実行すると、認証トークンが表示されます。

### 使用例

```bash
# ヘルスチェック
curl http://127.0.0.1:3000/health

# セルを追加して実行 (Bearer Token は環境に合わせて置換)
curl -X POST http://127.0.0.1:3000/execute \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"action": "add-cell-and-run", "args": {"code": "print(\"Hello from AI\")"}}'
```

## 4. 利用可能なアクション

| アクション | 説明 | 引数 |
|------------|------|------|
| `run-all` | ノートブックの全セルを実行 | なし |
| `restart-kernel` | カーネルを再起動 | なし |
| `add-cell-and-run` | 末尾にセルを追加して実行 | `args.code`: 実行するPythonコード |

## 5. 設計とセキュリティ

詳細な設計仕様は [ARCHITECTURE.md](file:///home/nakamura/git/ai-bridge-extension/ARCHITECTURE.md) を参照してください。

## 6. 成果物
- **VSIX ファイル**: `ai-bridge-sample-1.0.0.vsix`
- **インストール手順**: [INSTALL_GUIDE.md](file:///home/nakamura/git/ai-bridge-extension/INSTALL_GUIDE.md) を参照。
