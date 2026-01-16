import * as http from 'http';
import express, { Request, Response, NextFunction } from 'express';
import * as vscode from 'vscode';

// レート制限の状態
const requestCounts = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 60; // 1分あたりのリクエスト数
const RATE_WINDOW = 60 * 1000; // 1分 (ミリ秒)

export interface ServerConfig {
    port: number;
    authToken: string;
    enableUnsafeEval: boolean;
}

export class AIBridgeServer {
    private app: express.Application;
    private server: http.Server | null = null;
    private config: ServerConfig;
    private context: vscode.ExtensionContext;

    constructor(context: vscode.ExtensionContext, config: ServerConfig) {
        this.context = context;
        this.config = config;
        this.app = express();
        this.setupMiddleware();
        this.setupRoutes();
    }

    private setupMiddleware(): void {
        // JSON ボディパーサー
        this.app.use(express.json());

        // レート制限ミドルウェア
        this.app.use((req: Request, res: Response, next: NextFunction) => {
            const ip = req.ip || 'unknown';
            const now = Date.now();

            let record = requestCounts.get(ip);
            if (!record || now > record.resetTime) {
                record = { count: 0, resetTime: now + RATE_WINDOW };
                requestCounts.set(ip, record);
            }

            record.count++;

            if (record.count > RATE_LIMIT) {
                res.status(429).json({ error: 'Rate limit exceeded' });
                return;
            }

            next();
        });

        // 認証ミドルウェア (ヘルスチェックはスキップ)
        this.app.use((req: Request, res: Response, next: NextFunction) => {
            if (req.path === '/health') {
                return next();
            }

            const authHeader = req.headers.authorization;
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                res.status(401).json({ error: 'Missing or invalid Authorization header' });
                return;
            }

            const token = authHeader.substring(7);
            if (token !== this.config.authToken) {
                res.status(403).json({ error: 'Invalid token' });
                return;
            }

            next();
        });
    }

    private setupRoutes(): void {
        // ヘルスチェックエンドポイント
        this.app.get('/health', (_req: Request, res: Response) => {
            res.json({
                status: 'ok',
                version: this.context.extension.packageJSON.version,
                timestamp: new Date().toISOString()
            });
        });

        // 定義済みアクションの実行
        this.app.post('/execute', async (req: Request, res: Response) => {
            const { action, args } = req.body;

            if (!action || typeof action !== 'string') {
                res.status(400).json({ error: 'Missing or invalid action parameter' });
                return;
            }

            try {
                const result = await this.executeAction(action, args);
                res.json({ success: true, result });
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                res.status(500).json({ success: false, error: message });
            }
        });

        // Eval エンドポイント - VS Code API へのアクセスを伴う任意の JS を実行
        this.app.post('/eval', async (req: Request, res: Response) => {
            if (!this.config.enableUnsafeEval) {
                res.status(403).json({ error: 'Unsafe eval is disabled by configuration' });
                return;
            }

            const { code } = req.body;

            if (!code || typeof code !== 'string') {
                res.status(400).json({ error: 'Missing or invalid code parameter' });
                return;
            }

            try {
                const result = await this.evalCode(code);
                res.json({ success: true, result });
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                res.status(500).json({ success: false, error: message });
            }
        });

        // Verification endpoint - check if token is valid
        this.app.get('/verify', (_req: Request, res: Response) => {
            res.json({ status: 'ok', message: 'Connection and authentication successful' });
        });
    }

    private async executeAction(action: string, args?: any): Promise<unknown> {
        switch (action) {
            // --- Notebook 操作 ---
            case 'notebook.run-all':
                await vscode.commands.executeCommand('jupyter.notebookeditor.runallcells');
                return { action: 'notebook.run-all', executed: true };

            case 'restart-kernel': // レガシーサポート
                await vscode.commands.executeCommand('jupyter.restartkernel');
                return { action: 'restart-kernel', executed: true };

            case 'notebook.execute-cell': {
                const activeEditor = vscode.window.activeNotebookEditor;
                if (!activeEditor) throw new Error('No active notebook found');
                const start = args?.start || 0;
                const end = args?.end || start + 1;
                await vscode.commands.executeCommand('notebook.cell.execute', { start, end });
                return { action: 'notebook.execute-cell', executed: true, range: { start, end } };
            }

            case 'notebook.execute-selected': {
                const activeEditor = vscode.window.activeNotebookEditor;
                if (!activeEditor) throw new Error('No active notebook found');

                // Execute all selected ranges
                const selections = activeEditor.selections;
                for (const selection of selections) {
                    await vscode.commands.executeCommand('notebook.cell.execute', {
                        start: selection.start,
                        end: selection.end
                    });
                }

                return {
                    action: 'notebook.execute-selected',
                    executed: true,
                    selections: selections.map(s => ({ start: s.start, end: s.end }))
                };
            }

            case 'add-cell-and-run': // レガシーサポート (暫定的に維持、notebook.insert-cell を推奨)
            case 'notebook.insert-cell': {
                const activeEditor = vscode.window.activeNotebookEditor;
                if (!activeEditor) throw new Error('アクティブなノートブックが見つかりません');

                const notebook = activeEditor.notebook;
                const codeContent = args?.code || '# New cell';
                const index = args?.index ?? notebook.cellCount; // デフォルトは末尾
                const kind = args?.type === 'markdown' ? vscode.NotebookCellKind.Markup : vscode.NotebookCellKind.Code;
                const language = args?.language || 'python';

                const cell = new vscode.NotebookCellData(kind, codeContent, kind === vscode.NotebookCellKind.Code ? language : 'markdown');
                const edit = new vscode.WorkspaceEdit();
                edit.set(notebook.uri, [vscode.NotebookEdit.insertCells(index, [cell])]);
                await vscode.workspace.applyEdit(edit);

                return { action: 'notebook.insert-cell', executed: true, index };
            }

            case 'notebook.delete-cell': {
                const activeEditor = vscode.window.activeNotebookEditor;
                if (!activeEditor) throw new Error('No active notebook found');

                const index = args?.index;
                if (typeof index !== 'number') throw new Error('Index is required for delete-cell');

                const notebook = activeEditor.notebook;
                const edit = new vscode.WorkspaceEdit();
                edit.set(notebook.uri, [vscode.NotebookEdit.deleteCells(new vscode.NotebookRange(index, index + 1))]);
                await vscode.workspace.applyEdit(edit);

                return { action: 'notebook.delete-cell', executed: true, index };
            }

            case 'notebook.save': {
                const activeEditor = vscode.window.activeNotebookEditor;
                if (!activeEditor) throw new Error('No active notebook found');
                await activeEditor.notebook.save();
                return { action: 'notebook.save', executed: true };
            }

            // --- Context Operations (Read-Only) ---
            case 'get.active-notebook': {
                const activeEditor = vscode.window.activeNotebookEditor;
                if (!activeEditor) return { active: false };

                const cells = activeEditor.notebook.getCells().map(cell => {
                    const simplifiedOutputs = cell.outputs.map(output => {
                        return output.items.map(item => {
                            // テキストベースの MIME タイプを確認
                            const isText = item.mime.startsWith('text/') ||
                                item.mime.includes('json') ||
                                item.mime.includes('xml') ||
                                item.mime === 'application/vnd.code.notebook.stdout' ||
                                item.mime === 'application/vnd.code.notebook.stderr' ||
                                item.mime === 'application/vnd.code.notebook.error';

                            if (isText) {
                                const text = Buffer.from(item.data).toString('utf8');
                                return {
                                    mime: item.mime,
                                    text: text.length > 5000 ? text.substring(0, 5000) + '... (truncated)' : text
                                };
                            } else {
                                return {
                                    mime: item.mime,
                                    text: '[Binary data]'
                                };
                            }
                        });
                    }).flat();

                    return {
                        index: cell.index,
                        kind: cell.kind === vscode.NotebookCellKind.Code ? 'code' : 'markdown',
                        documentText: cell.document.getText(),
                        languageId: cell.document.languageId,
                        outputs: simplifiedOutputs,
                        executionSummary: cell.executionSummary ? {
                            success: cell.executionSummary.success,
                            executionOrder: cell.executionSummary.executionOrder,
                            timing: cell.executionSummary.timing
                        } : undefined
                    };
                });

                // フォーカスされているセルのインデックスを取得
                const focusedIndex = activeEditor.selections.length > 0 ? activeEditor.selections[0].start : -1;

                return {
                    active: true,
                    uri: activeEditor.notebook.uri.toString(),
                    cellCount: activeEditor.notebook.cellCount,
                    focusedCellIndex: focusedIndex,
                    cells
                };
            }

            case 'get.file-content': {
                let uri: vscode.Uri;
                if (args?.uri) {
                    uri = vscode.Uri.parse(args.uri);
                } else if (vscode.window.activeTextEditor) {
                    uri = vscode.window.activeTextEditor.document.uri;
                } else {
                    throw new Error('URI が指定されておらず、アクティブなエディタもありません');
                }

                const doc = await vscode.workspace.openTextDocument(uri);
                return {
                    uri: uri.toString(),
                    languageId: doc.languageId,
                    content: doc.getText(),
                    lineCount: doc.lineCount
                };
            }

            case 'get.diagnostics': {
                const diagnostics = vscode.languages.getDiagnostics();
                // 循環参照を避けサイズを削減するため、構造をフィルタリングして簡略化
                const simplified = diagnostics.map(([uri, diags]) => ({
                    uri: uri.toString(),
                    diagnostics: diags.map(d => ({
                        message: d.message,
                        severity: d.severity,
                        range: {
                            startLine: d.range.start.line,
                            startChar: d.range.start.character,
                            endLine: d.range.end.line,
                            endChar: d.range.end.character
                        },
                        source: d.source,
                        code: typeof d.code === 'object' ? String(d.code?.value) : String(d.code)
                    }))
                })).filter(item => item.diagnostics.length > 0);

                return { diagnostics: simplified };
            }

            // --- UI Operations ---
            case 'ui.show-message': {
                const message = args?.message;
                if (!message) throw new Error('Message is required');
                const type = args?.type || 'info';

                if (type === 'error') {
                    vscode.window.showErrorMessage(message);
                } else if (type === 'warning') {
                    vscode.window.showWarningMessage(message);
                } else {
                    vscode.window.showInformationMessage(message);
                }
                return { action: 'ui.show-message', executed: true };
            }

            case 'ui.focus-editor': {
                const uriString = args?.uri;
                if (!uriString) throw new Error('URI is required');

                const uri = vscode.Uri.parse(uriString);
                const doc = await vscode.workspace.openTextDocument(uri);
                await vscode.window.showTextDocument(doc, {
                    preview: false,
                    preserveFocus: false
                });

                return { action: 'ui.focus-editor', executed: true, uri: uriString };
            }

            default:
                throw new Error(`Unknown action: ${action}`);
        }
    }

    private async evalCode(code: string): Promise<unknown> {
        // スコープ内で VS Code API が利用可能な関数を作成
        const AsyncFunction = Object.getPrototypeOf(async function () { }).constructor;

        try {
            // eval 関数は vscode と context にアクセス可能
            const fn = new AsyncFunction('vscode', 'context', `
                return (async () => {
                    ${code}
                })();
            `);

            const result = await fn(vscode, this.context);
            return result;
        } catch (error) {
            throw error;
        }
    }

    public start(): Promise<void> {
        return new Promise((resolve, reject) => {
            try {
                // セキュリティのため localhost にのみバインド
                const srv = this.app.listen(this.config.port, '127.0.0.1', () => {
                    const addr = srv.address();
                    const actualPort = typeof addr === 'string' ? addr : addr?.port || this.config.port;
                    console.log(`AI Bridge Server listening on http://127.0.0.1:${actualPort}`);
                    vscode.window.showInformationMessage(
                        `AI Bridge Server started on port ${actualPort}`
                    );
                    resolve();
                });

                srv.on('error', (error) => {
                    console.error('AI Bridge Server error:', error);
                    reject(error);
                });

                this.server = srv;
            } catch (error) {
                reject(error);
            }
        });
    }

    public stop(): Promise<void> {
        return new Promise((resolve) => {
            if (this.server) {
                this.server.close(() => {
                    console.log('AI Bridge Server stopped');
                    this.server = null;
                    resolve();
                });
            } else {
                resolve();
            }
        });
    }

    public isRunning(): boolean {
        return this.server !== null;
    }

    public getPort(): number {
        return this.config.port;
    }
}
