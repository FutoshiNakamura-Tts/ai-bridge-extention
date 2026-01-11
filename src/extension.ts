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

    // Server configuration
    const config: ServerConfig = {
        port: configData.get('port', 3000),
        authToken: authToken
    };

    // Create and start server
    server = new AIBridgeServer(context, config);
    server.start().catch((error) => {
        vscode.window.showErrorMessage(`Failed to start AI Bridge Server: ${error}`);
    });

    // Command to check connection and authentication
    const checkConnectionCommand = vscode.commands.registerCommand('ai-bridge.checkConnection', async () => {
        try {
            const port = configData.get('port', 3000);

            // Note: In a real environment, you might need to use node-fetch or axios if fetch is not available globally depending on Node version,
            // but VS Code's extension host environment (Node 16+) supports global fetch.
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
            await server.start();
            vscode.window.showInformationMessage('AI Bridge Server restarted');
        }
    });

    context.subscriptions.push(checkConnectionCommand);
    context.subscriptions.push(restartServerCommand);
}

export async function deactivate() {
    if (server) {
        await server.stop();
        server = null;
    }
}
