import * as http from 'http';
import express, { Request, Response, NextFunction } from 'express';
import * as vscode from 'vscode';

// Rate limiting state
const requestCounts = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 60; // requests per minute
const RATE_WINDOW = 60 * 1000; // 1 minute in ms

export interface ServerConfig {
    port: number;
    authToken: string;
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
        // JSON body parser
        this.app.use(express.json());

        // Rate limiting middleware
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

        // Auth middleware (skip for health check)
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
        // Health check endpoint
        this.app.get('/health', (_req: Request, res: Response) => {
            res.json({
                status: 'ok',
                version: '0.0.1',
                timestamp: new Date().toISOString()
            });
        });

        // Execute predefined action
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

        // Eval endpoint - execute arbitrary JS with VS Code API access
        this.app.post('/eval', async (req: Request, res: Response) => {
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

    private async executeAction(action: string, args?: unknown): Promise<unknown> {
        switch (action) {
            case 'run-all':
                await vscode.commands.executeCommand('jupyter.runallcells');
                return { action: 'run-all', executed: true };

            case 'restart-kernel':
                await vscode.commands.executeCommand('jupyter.restartkernel');
                return { action: 'restart-kernel', executed: true };

            case 'add-cell-and-run': {
                const activeEditor = vscode.window.activeNotebookEditor;
                if (!activeEditor) {
                    throw new Error('No active notebook found');
                }

                const notebook = activeEditor.notebook;
                const codeContent = typeof args === 'object' && args !== null && 'code' in args
                    ? String((args as { code: unknown }).code)
                    : 'print("Hello from AI Bridge!")';

                const cell = new vscode.NotebookCellData(
                    vscode.NotebookCellKind.Code,
                    codeContent,
                    'python'
                );
                const edit = new vscode.WorkspaceEdit();
                const lastIndex = notebook.cellCount;
                edit.set(notebook.uri, [
                    vscode.NotebookEdit.insertCells(lastIndex, [cell])
                ]);
                await vscode.workspace.applyEdit(edit);

                // Execute the new cell after a short delay
                await new Promise(resolve => setTimeout(resolve, 500));
                await vscode.commands.executeCommand('notebook.cell.execute', {
                    start: lastIndex,
                    end: lastIndex + 1
                });

                return { action: 'add-cell-and-run', executed: true, cellIndex: lastIndex };
            }

            default:
                throw new Error(`Unknown action: ${action}`);
        }
    }

    private async evalCode(code: string): Promise<unknown> {
        // Create a function with VS Code API available in scope
        const AsyncFunction = Object.getPrototypeOf(async function () { }).constructor;

        try {
            // The eval function has access to vscode and context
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
                // Bind only to localhost for security
                const srv = this.app.listen(this.config.port, '127.0.0.1', () => {
                    console.log(`AI Bridge Server listening on http://127.0.0.1:${this.config.port}`);
                    vscode.window.showInformationMessage(
                        `AI Bridge Server started on port ${this.config.port}`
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
}
