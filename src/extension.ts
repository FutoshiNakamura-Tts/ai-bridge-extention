import * as vscode from 'vscode';
import { AIBridgeServer, ServerConfig } from './server';
import * as crypto from 'crypto';
import * as path from 'path';
import * as fs from 'fs';
import { findAvailablePort, isPortAvailable } from './portManager';

let server: AIBridgeServer | null = null;
let outputChannel: vscode.OutputChannel | null = null;

/**
 * 認証用のランダムトークンを生成
 */
function generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
}

/**
 * AI Bridge 拡張機能
 */
export function activate(context: vscode.ExtensionContext) {
    console.log('AI Bridge Extension is now active!');

    // 設定の取得
    const configData = vscode.workspace.getConfiguration('aiBridge');
    let authToken = configData.get<string>('authToken');

    if (!authToken) {
        authToken = generateToken();
        // グローバル設定（ユーザー設定）に保存
        configData.update('authToken', authToken, vscode.ConfigurationTarget.Global).then(() => {
            vscode.window.showInformationMessage('AI Bridge: 新しい認証トークンを生成し、グローバル設定に保存しました。');
        });
    }

    // ポート割り当てロジック
    const assignPortAndStartServer = async () => {
        // 0. ポートチェックの前に既存サーバーを確実に停止
        if (server) {
            await server.stop();
        }

        const configPort = configData.get<number>('port', 0);
        let assignedPort = context.workspaceState.get<number>('aiBridge.assignedPort');

        // ワークスペースに基づいたポートオフセットを取得するヘルパー（ポート 0 以外の場合のみ使用）
        const getWorkspacePortOffset = () => {
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            if (!workspaceFolder) return 0;
            const hash = crypto.createHash('md5').update(workspaceFolder.uri.toString()).digest('hex');
            return parseInt(hash.substring(0, 4), 16) % 1000;
        };

        // 1. 使用するポートの決定
        if (configPort === 0) {
            // ポート 0 は OS に任せる（findAvailablePort は不要）
            assignedPort = 0;
        } else if (!assignedPort) {
            const startPort = configPort + getWorkspacePortOffset();
            try {
                assignedPort = await findAvailablePort(startPort);
                await context.workspaceState.update('aiBridge.assignedPort', assignedPort);
                console.log(`AI Bridge: このワークスペースに新しいポート ${assignedPort} を割り当てました`);
            } catch (error) {
                vscode.window.showErrorMessage(`AI Bridge: 利用可能なポートの検索に失敗しました: ${error}`);
                return;
            }
        } else {
            // 以前割り当てられたポートがまだ利用可能か確認
            const available = await isPortAvailable(assignedPort);
            if (!available) {
                console.log(`AI Bridge: 以前割り当てられたポート ${assignedPort} は使用中です。リセットして再検索します...`);
                assignedPort = undefined;
                return assignPortAndStartServer(); // 即座にリトライ
            }
            console.log(`AI Bridge: 以前割り当てられたポート ${assignedPort} を使用します`);
        }

        // サーバー設定
        const config: ServerConfig = {
            port: assignedPort!,
            authToken: authToken!,
            enableUnsafeEval: configData.get('enableUnsafeEval', false)
        };

        // サーバー生成
        server = new AIBridgeServer(context, config);

        try {
            await server.start();
            // 正常に起動した後、発見用に接続情報を保存
            const actualPort = server.getPort();
            await saveConnectionInfo(actualPort, authToken!);
        } catch (error: any) {
            if (error.code === 'EADDRINUSE' && assignedPort !== 0) {
                console.warn(`AI Bridge: 起動中にポート ${assignedPort} が塞がれました。新しいポートでリトライします...`);
                await context.workspaceState.update('aiBridge.assignedPort', undefined);
                const jitter = Math.floor(Math.random() * 200) + 50;
                await new Promise(r => setTimeout(r, jitter));
                return assignPortAndStartServer();
            }
            vscode.window.showErrorMessage(`AI Bridge サーバーの起動に失敗しました: ${error}`);
        }
    };

    /**
     * 接続情報を .vscode/ai-bridge.json に保存
     */
    async function saveConnectionInfo(port: number, token: string) {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) return;

        const vscodeDir = path.join(workspaceFolder.uri.fsPath, '.vscode');
        const infoFile = path.join(vscodeDir, 'ai-bridge.json');

        try {
            if (!fs.existsSync(vscodeDir)) {
                fs.mkdirSync(vscodeDir, { recursive: true });
            }

            const info = {
                port,
                token,
                url: `http://127.0.0.1:${port}`,
                updatedAt: new Date().toISOString()
            };

            fs.writeFileSync(infoFile, JSON.stringify(info, null, 4));
            console.log(`AI Bridge: 接続情報を ${infoFile} に保存しました`);
        } catch (error) {
            console.error('AI Bridge: 接続情報の保存に失敗しました', error);
        }
    }

    // Start server immediately
    assignPortAndStartServer().then(() => {
        console.log('AI Bridge Server startup initiated');
    }).catch(err => {
        console.error('AI Bridge Server startup failed', err);
    });

    // Command: Show Port Info
    const showPortInfoCommand = vscode.commands.registerCommand('ai-bridge.showPortInfo', async () => {
        if (!server || !server.isRunning()) {
            vscode.window.showWarningMessage('AI Bridge Server is not running');
            return;
        }

        const port = server.getPort();
        const token = authToken || 'NOT_SET';

        const pythonExample = process.platform === 'win32'
            ? `$env:AI_BRIDGE_PORT="${port}"; $env:AI_BRIDGE_TOKEN="${token}"; python verify_notebook_actions.py`
            : `AI_BRIDGE_TOKEN='${token}' \\\n  AI_BRIDGE_PORT=${port} \\\n  python verify_notebook_actions.py`;

        const info = `AI Bridge Server Information
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Port: ${port}
Status: Running
Auth Token: ${token}
Connection URL: http://127.0.0.1:${port}

Python Example:
  ${pythonExample}`;

        vscode.window.showInformationMessage('AI Bridge Server Info (see Output)', 'Copy to Clipboard').then(selection => {
            if (selection === 'Copy to Clipboard') {
                const envCmd = process.platform === 'win32'
                    ? `$env:AI_BRIDGE_PORT="${port}"; $env:AI_BRIDGE_TOKEN="${token}"`
                    : `export AI_BRIDGE_PORT=${port}\nexport AI_BRIDGE_TOKEN='${token}'`;
                vscode.env.clipboard.writeText(envCmd);
                vscode.window.showInformationMessage('Connection info copied to clipboard!');
            }
        });

        // Also log to output channel
        if (!outputChannel) {
            outputChannel = vscode.window.createOutputChannel('AI Bridge');
        }
        outputChannel.appendLine(info);
        outputChannel.show();
    });

    // Command: Copy Connection Info
    const copyConnectionInfoCommand = vscode.commands.registerCommand('ai-bridge.copyConnectionInfo', async () => {
        if (!server || !server.isRunning()) {
            vscode.window.showWarningMessage('AI Bridge Server is not running');
            return;
        }

        const port = server.getPort();
        const token = authToken || 'NOT_SET';
        const connectionInfo = process.platform === 'win32'
            ? `$env:AI_BRIDGE_PORT="${port}"; $env:AI_BRIDGE_TOKEN="${token}"`
            : `export AI_BRIDGE_PORT=${port}\nexport AI_BRIDGE_TOKEN='${token}'`;

        await vscode.env.clipboard.writeText(connectionInfo);
        vscode.window.showInformationMessage(`Connection info copied! (Port: ${port})`);
    });

    // Command: Reset Port Assignment
    const resetPortCommand = vscode.commands.registerCommand('ai-bridge.resetPort', async () => {
        await context.workspaceState.update('aiBridge.assignedPort', undefined);
        vscode.window.showInformationMessage('Port assignment reset. Please reload the window to reassign.', 'Reload Window').then(selection => {
            if (selection === 'Reload Window') {
                vscode.commands.executeCommand('workbench.action.reloadWindow');
            }
        });
    });

    // Command to check connection and authentication
    const checkConnectionCommand = vscode.commands.registerCommand('ai-bridge.checkConnection', async () => {
        try {
            const port = server?.getPort() || configData.get('port', 3000);

            const response = await fetch(`http://127.0.0.1:${port}/verify`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            });

            if (response.ok) {
                vscode.window.showInformationMessage(`AI Bridge: Connection Successful! (Port: ${port})`);
            } else {
                vscode.window.showErrorMessage(`AI Bridge: Connection Failed. Status: ${response.status} ${response.statusText}`);
            }
        } catch (error) {
            vscode.window.showErrorMessage(`AI Bridge: Connection Error: ${error}`);
        }
    });

    // Command to restart server
    const restartServerCommand = vscode.commands.registerCommand('ai-bridge.restartServer', async () => {
        if (server) {
            await server.stop();
            await assignPortAndStartServer();
            vscode.window.showInformationMessage('AI Bridge Server restarted');
        }
    });

    // Listner for configuration changes
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration('aiBridge')) {
            vscode.window.showInformationMessage('AI Bridge settings changed. Restarting server...');
            vscode.commands.executeCommand('ai-bridge.restartServer');
        }
    }));

    context.subscriptions.push(showPortInfoCommand);
    context.subscriptions.push(copyConnectionInfoCommand);
    context.subscriptions.push(resetPortCommand);
    context.subscriptions.push(checkConnectionCommand);
    context.subscriptions.push(restartServerCommand);
}

export async function deactivate() {
    if (server) {
        await server.stop();
        server = null;
    }
}
