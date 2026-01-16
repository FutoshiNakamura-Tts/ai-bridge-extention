# 引き継ぎ事項：Windows互換性検証 (fix/windows-compatibility)

## 概要
AI Bridge 拡張機能が Windows 環境で正常に動作しない問題に対処するため、OS判定による環境変数設定コマンドの動的生成と、クロスプラットフォームなビルドスクリプトの導入を行いました。

## 修正内容
1.  **接続情報表示の改善 (`src/extension.ts`)**:
    *   `process.platform` を使用して OS を判定。
    *   Windows (win32) の場合は `$env:PORT="..."; $env:TOKEN="..."` 形式で出力。
    *   コピー用クリップボードの中身も同様に切り替え。
2.  **ビルドスクリプトのクロスプラットフォーム化 (`package.json`)**:
    *   Unix シェルスクリプト (`.sh`) への依存を排除。
    *   `clean` コマンドを Node.js のインラインスクリプトに置き換え。
    *   `rebuild`, `install:vscode`, `install:antigravity` を npm スクリプトの組み合わせで再定義。
3.  **ドキュメント更新**:
    *   `README.md` に Windows 利用者向けの注記を追加。

## 検証依頼事項 (Windows 環境)
Windows マシンにて以下の手順で検証をお願いします。

1.  **ビルド検証**:
    *   `npm install` 実行後、`npm run rebuild` がエラーなく完了し、`.vsix` が生成されるか。
2.  **UI/表示検証**:
    *   コマンドパレット `AI Bridge: Show Port Info` を実行し、出力された Python 実行例が PowerShell 用になっているか。
    *   「Copy to Clipboard」でコピーされた内容が PowerShell でそのまま使えるか。
3.  **動作検証**:
    *   提示された PowerShell コマンドを実行し、`verify_notebook_actions.py` が正常に成功するか。
    *   ノートブックの操作（セル実行、保存など）が Windows のファイルシステム上でも問題なく機能するか。

## 備考
現在、`scripts/` 内の `.sh` ファイルは残っていますが、`package.json` からは利用されなくなっています。検証完了後に削除を検討してください。
