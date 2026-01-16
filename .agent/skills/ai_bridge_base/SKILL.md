---
name: ai_bridge_base
description: AI Bridge Extensionの基本操作（接続確認、認証、ヘルスチェック）
---

# ai_bridge_base

このスキルは、AI Bridge Extensionへの接続確認、認証設定、および基本的なサーバー情報の取得を管理します。

## 概要

AI Bridge Extensionは、VS Codeと外部エージェント間の「架け橋」として機能します。すべての通信は `127.0.0.1:3000` (デフォルト) を通じて行われ、Bearer Tokenによる認証が必要です。

## 認証設定

リクエストを送信する際は、HTTPヘッダーに以下の形式でトークンを含める必要があります。

```http
Authorization: Bearer <TOKEN>
```

> [!NOTE]
> トークンはVS Codeの `settings.json` 内の `aiBridge.authToken` に保存されています。

## 基本的な操作

### 1. 稼働確認 (Health Check)
サーバーが起動し、リクエストを受け入れ可能な状態か確認します。このエンドポイントは認証不要です。

**エンドポイント**: `GET /health`

**実行例 (bash)**:
```bash
curl http://127.0.0.1:3000/health
```

### 2. 接続と認証の検証
トークンが正しく設定されており、サーバーとの疎通が取れているか確認します。

**エンドポイント**: `GET /verify`

**実行例 (bash)**:
```bash
curl -H "Authorization: Bearer <TOKEN>" http://127.0.0.1:3000/verify
```

## トラブルシューティング

- **Connection Refused**: サーバーが起動していないか、ポート番号が異なります。VS Codeのコマンドパレットから `AI Bridge: Start Server` を実行してください。
- **401 Unauthorized**: `Authorization` ヘッダーが不足しているか、形式が正しくありません。
- **403 Forbidden**: トークンが一致していません。
