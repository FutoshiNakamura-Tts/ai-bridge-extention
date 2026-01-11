import * as vscode from 'vscode';
import { AIBridgeServer, ServerConfig } from './server';
import * as crypto from 'crypto';

let server: AIBridgeServer | null = null;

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

    // Get or generate auth token
    let authToken = context.globalState.get<string>('authToken');
    if (!authToken) {
        authToken = generateToken();
        context.globalState.update('authToken', authToken);
    }

    // Server configuration
    const config: ServerConfig = {
        port: vscode.workspace.getConfiguration('aiBridge').get('port', 3000),
        authToken: authToken
    };

    // Create and start server
    server = new AIBridgeServer(context, config);
    server.start().catch((error) => {
        vscode.window.showErrorMessage(`Failed to start AI Bridge Server: ${error}`);
    });

    // Command to show auth token
    const showTokenCommand = vscode.commands.registerCommand('ai-bridge.showToken', () => {
        vscode.window.showInformationMessage(`AI Bridge Auth Token: ${authToken}`, 'Copy').then((selection) => {
            if (selection === 'Copy') {
                vscode.env.clipboard.writeText(authToken!);
                vscode.window.showInformationMessage('Token copied to clipboard');
            }
        });
    });

    // Command to restart server
    const restartServerCommand = vscode.commands.registerCommand('ai-bridge.restartServer', async () => {
        if (server) {
            await server.stop();
            await server.start();
            vscode.window.showInformationMessage('AI Bridge Server restarted');
        }
    });

    // Keep legacy command for backward compatibility
    const executeJupyterAction = vscode.commands.registerCommand('ai-bridge.executeJupyterAction', async (action: string, args?: unknown) => {
        vscode.window.showInformationMessage(`AI executing action: ${action}`);

        try {
            switch (action) {
                case 'run-all':
                    await vscode.commands.executeCommand('jupyter.notebook.run');
                    break;

                case 'restart-kernel':
                    await vscode.commands.executeCommand('jupyter.notebook.restartKernel');
                    break;

                case 'add-cell-and-run':
                    const activeEditor = vscode.window.activeNotebookEditor;
                    if (activeEditor) {
                        const notebook = activeEditor.notebook;
                        const cell = new vscode.NotebookCellData(
                            vscode.NotebookCellKind.Code,
                            'print("Hello from AI Bridge!")',
                            'python'
                        );
                        const edit = new vscode.WorkspaceEdit();
                        const lastIndex = notebook.cellCount;
                        edit.set(notebook.uri, [
                            vscode.NotebookEdit.insertCells(lastIndex, [cell])
                        ]);
                        await vscode.workspace.applyEdit(edit);

                        // Wait a short time for UI sync
                        setTimeout(async () => {
                            await vscode.commands.executeCommand('notebook.cell.execute', {
                                start: lastIndex,
                                end: lastIndex + 1
                            });
                        }, 500);
                    } else {
                        vscode.window.showErrorMessage('No active notebook found.');
                    }
                    break;

                default:
                    vscode.window.showErrorMessage(`Unknown action: ${action}`);
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to execute ${action}: ${error}`);
        }
    });

    context.subscriptions.push(showTokenCommand);
    context.subscriptions.push(restartServerCommand);
    context.subscriptions.push(executeJupyterAction);
}

export async function deactivate() {
    if (server) {
        await server.stop();
        server = null;
    }
}
