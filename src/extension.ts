import * as vscode from 'vscode';
import { AIBridgeServer, ServerConfig } from './server';
import * as crypto from 'crypto';
import * as path from 'path';
import * as fs from 'fs';
import { findAvailablePort, isPortAvailable } from './portManager';

let server: AIBridgeServer | null = null;
let outputChannel: vscode.OutputChannel | null = null;

/**
 * Generate a random token for authentication
 */
function generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
}

/**
 * AI Bridge Extension
 */
export function activate(context: vscode.ExtensionContext) {
    console.log('AI Bridge Extension is now active!');

    // Get configuration
    const configData = vscode.workspace.getConfiguration('aiBridge');
    let authToken = configData.get<string>('authToken');

    if (!authToken) {
        authToken = generateToken();
        // Save to Global settings (User Settings)
        configData.update('authToken', authToken, vscode.ConfigurationTarget.Global).then(() => {
            vscode.window.showInformationMessage('AI Bridge: Generated new Auth Token and saved to Global Settings.');
        });
    }

    // Port assignment logic
    const assignPortAndStartServer = async () => {
        // 0. Ensure existing server is stopped before checking ports
        if (server) {
            await server.stop();
        }

        const configPort = configData.get<number>('port', 0);
        let assignedPort = context.workspaceState.get<number>('aiBridge.assignedPort');

        // Helper to get hash-based port offset (only used if configPort is not 0)
        const getWorkspacePortOffset = () => {
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            if (!workspaceFolder) return 0;
            const hash = crypto.createHash('md5').update(workspaceFolder.uri.toString()).digest('hex');
            return parseInt(hash.substring(0, 4), 16) % 1000;
        };

        // 1. Determine which port to use
        if (configPort === 0) {
            // Port 0 means let OS choose. We don't need to findAvailablePort here.
            assignedPort = 0;
        } else if (!assignedPort) {
            const startPort = configPort + getWorkspacePortOffset();
            try {
                assignedPort = await findAvailablePort(startPort);
                await context.workspaceState.update('aiBridge.assignedPort', assignedPort);
                console.log(`AI Bridge: Assigned new port ${assignedPort} to this workspace`);
            } catch (error) {
                vscode.window.showErrorMessage(`AI Bridge: Failed to find available port: ${error}`);
                return;
            }
        } else {
            // Verify if previously assigned port is still available
            const available = await isPortAvailable(assignedPort);
            if (!available) {
                console.log(`AI Bridge: Previously assigned port ${assignedPort} is in use. Resetting and finding new port...`);
                assignedPort = undefined;
                return assignPortAndStartServer(); // Retry immediately
            }
            console.log(`AI Bridge: Using previously assigned port ${assignedPort}`);
        }

        // Server configuration
        const config: ServerConfig = {
            port: assignedPort!,
            authToken: authToken!,
            enableUnsafeEval: configData.get('enableUnsafeEval', false)
        };

        // Create server
        server = new AIBridgeServer(context, config);

        try {
            await server.start();
            // After successful start, save connection info for discovery
            const actualPort = server.getPort();
            await saveConnectionInfo(actualPort, authToken!);
        } catch (error: any) {
            if (error.code === 'EADDRINUSE' && assignedPort !== 0) {
                console.warn(`AI Bridge: Port ${assignedPort} became busy during startup. Retrying with new port...`);
                await context.workspaceState.update('aiBridge.assignedPort', undefined);
                const jitter = Math.floor(Math.random() * 200) + 50;
                await new Promise(r => setTimeout(r, jitter));
                return assignPortAndStartServer();
            }
            vscode.window.showErrorMessage(`Failed to start AI Bridge Server: ${error}`);
        }
    };

    /**
     * Save connection info to .vscode/ai-bridge.json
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
            console.log(`AI Bridge: Connection info saved to ${infoFile}`);
        } catch (error) {
            console.error('AI Bridge: Failed to save connection info', error);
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

        const info = `AI Bridge Server Information
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Port: ${port}
Status: Running
Auth Token: ${token}
Connection URL: http://127.0.0.1:${port}

Python Example:
  AI_BRIDGE_TOKEN='${token}' \\
  AI_BRIDGE_PORT=${port} \\
  python verify_notebook_actions.py`;

        vscode.window.showInformationMessage('AI Bridge Server Info (see Output)', 'Copy to Clipboard').then(selection => {
            if (selection === 'Copy to Clipboard') {
                vscode.env.clipboard.writeText(`export AI_BRIDGE_PORT=${port}\nexport AI_BRIDGE_TOKEN='${token}'`);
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
        const connectionInfo = `export AI_BRIDGE_PORT=${port}\nexport AI_BRIDGE_TOKEN='${token}'`;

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
