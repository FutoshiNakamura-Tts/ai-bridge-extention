---
name: ai_bridge_eval
description: VS Code APIを用いた任意のJavaScript実行 (Eval)
---

# ai_bridge_eval

このスキルは、AI Bridge Extensionの `/eval` エンドポイントを使用して、VS Code APIを直接操作する高度な機能を提供します。

## 概要

`/eval` エンドポイントでは、受け取ったJavaScriptコードをVS Codeの拡張機能のコンテキスト内で実行します。
実行時には以下の2つの変数が利用可能です：
- `vscode`: VS Code APIオブジェクト
- `context`: ExtensionContextオブジェクト

## 前提条件

セキュリティ上の理由から、この機能はデフォルトで無効になっています。使用するには以下の設定を行う必要があります。

1. VS Code の設定 (`settings.json`) を開く。
2. `"aiBridge.enableUnsafeEval": true` を追加または変更する。

> [!WARNING]
> Eval機能を有効にすると、外部からVS Codeの全機能にアクセス可能になります。信頼できる環境でのみ有効にしてください。

## 主要な操作

**エンドポイント**: `POST /eval`

### 1. 情報メッセージの表示
VS Codeの通知機能を使用します。

**実行例**:
```bash
curl -X POST http://127.0.0.1:<PORT>/eval \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"code": "vscode.window.showInformationMessage(\"Hello from AI Bridge!\"); return \"OK\";"}'
```

### 2. ワークスペース情報の取得
現在開いているフォルダやファイルの一覧を取得します。

**実行例**:
```bash
curl -X POST http://127.0.0.1:<PORT>/eval \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"code": "return vscode.workspace.workspaceFolders.map(f => f.uri.fsPath);"}'
```

### 3. 高度なエディタ制御
特定の設定を取得したり、コマンドを組み合わせて実行したりします。

**実行例 (エディタのフォントサイズ取得)**:
```bash
curl -X POST http://127.0.0.1:<PORT>/eval \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"code": "return vscode.workspace.getConfiguration(\"editor\").get(\"fontSize\");"}'
```

## トラブルシューティング

- **403 Forbidden**: 設定 `"aiBridge.enableUnsafeEval"` が `true` になっているか確認してください。設定変更後はサーバーの再起動が必要な場合があります。
- **Syntax Error**: 送信するJavaScriptコードの構文を確認してください。
- **非同期処理**: コードは非同期関数内で実行されるため、Promiseを返す処理には `await` が使用可能です。
