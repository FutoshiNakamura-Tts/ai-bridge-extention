# AI Bridge Extension - 設計仕様書 (Architecture)

## 1. 設計思想

AI Bridge Extension は、外部の AI エージェント（例: Antigravity, AutoGPT 等）が VS Code の豊かなエコシステム（特に Jupyter Notebook）を安全かつ低遅延で制御できるように設計されています。

主な目的：
- **正確性**: 座標ベースのマウスクリックではなく、API ベースの確実な操作。
- **柔軟性**: 任意の JavaScript (VS Code API) を実行可能。
- **セキュリティ**: ローカルホスト限定、トークン認証、レート制限による保護。

## 2. システム構成

```mermaid
graph LR
  AI[AI Agent] -- HTTP/JSON --> Server[Express Server]
  Server -- call --> VSCodeAPI[VS Code API]
  VSCodeAPI -- control --> Jupyter[Jupyter Extension]
  VSCodeAPI -- control --> Workspace[Workspace / File System]
```

### コンポーネント
- **HTTP Server (Express)**: 外部からの指令を受け取るゲートウェイ。
- **Authentication Layer**: Token ベースの認可。
- **Action Executor**: 頻繁に利用される Jupyter 操作のマッピング。
- **Dynamic Evaluator (Eval)**: VS Code API をフルに活用した動的コード実行環境。

## 3. セキュリティ設計

### ローカルネットワークへの制限
サーバーは `127.0.0.1` (localhost) にのみバインドされます。外部ネットワークからのアクセスはデフォルトで拒否されます。

### 認証 (Token-based Auth)
- 拡張機能の初回起動時に、ランダムな 64 文字のトークン（16進数）が生成され、VS Code の `User Settings (settings.json)` に保存されます。
- クライアントは HTTP Header `Authorization: Bearer <TOKEN>` を含める必要があります。

### レート制限 (Rate Limiting)
- ブルートフォース攻撃や過剰なリクエストから保護するため、1分間あたり 60 リクエストの制限を設けています（デフォルト）。

## 4. 主要機能の技術詳細

### 動的コード実行 (Eval)
`/eval` エンドポイントは、JavaScript `AsyncFunction` コンストラクタを使用して、受け取ったコードを実行します。
実行時には `vscode` (API) および `context` (ExtensionContext) が引数として渡されるため、標準的な VS Code 拡張機能ができることのほぼすべてが外部から実行可能です。

### Jupyter 操作の抽象化
`jupyter.notebook.run` や `jupyter.notebook.restartKernel` などの内部コマンドをラップし、外部から簡潔な `action` 名で呼び出せるようにしています。

## 5. 拡張性

新しいプリセットアクションの追加は、`src/server.ts` の `executeAction` メソッドに case を追加するだけで完了します。
複雑な操作が必要な場合は、`/eval` を使用してクライアントサイドでロジックを構成することも可能です。
