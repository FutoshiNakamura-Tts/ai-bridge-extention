---
name: ai_bridge_jupyter
description: Jupyter Notebookの操作（セル実行、挿入、取得、削除、保存）
---

# ai_bridge_jupyter

このスキルは、VS Code上で開かれているJupyter Notebookを制御するための操作を提供します。

## 主要な操作

すべての操作は `POST /execute` エンドポイントを使用し、JSON形式の `action` と `args` を送信します。

### 1. セルの実行 (execute-cell)
特定の範囲のセルを実行します。実行が完了するまでブロックされます。

**引数**:
- `start`: 開始インデックス (0始まり)
- `end`: 終了インデックス (排他的、省略時は `start + 1`)

**実行例**:
```bash
curl -X POST http://127.0.0.1:3000/execute \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"action": "notebook.execute-cell", "args": {"start": 0, "end": 2}}'
```

### 2. セルの挿入 (insert-cell)
新しいセルを指定した位置に挿入します。

**引数**:
- `code`: セルの内容
- `index`: 挿入位置 (省略時は末尾)
- `type`: `code` または `markdown` (デフォルト: `code`)
- `language`: 言語 (デフォルト: `python`)

**実行例**:
```bash
curl -X POST http://127.0.0.1:3000/execute \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"action": "notebook.insert-cell", "args": {"code": "print('hello')", "index": 0}}'
```

### 3. ノートブック情報の取得 (get-active-notebook)
現在アクティブなノートブックの全セルの内容、出力、実行状態を取得します。

**実行例**:
```bash
curl -X POST http://127.0.0.1:3000/execute \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"action": "get.active-notebook"}'
```

### 4. その他の操作
- `notebook.run-all`: すべてのセルを実行
- `notebook.save`: ノートブックを保存
- `notebook.delete-cell`: 指定したインデックスのセルを削除
- `restart-kernel`: カーネルを再起動

## ヒント

- **エラー検知**: `get.active-notebook` を使用して、各セルの `executionSummary.success` を確認することで、実行が成功したかどうかを判断できます。
- **長時間実行**: 重い処理を実行する場合、APIのタイムアウトに注意してください。
