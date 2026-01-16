import * as net from 'net';

/**
 * ポート番号が使用可能かチェック
 */
export function isPortAvailable(port: number): Promise<boolean> {
    return new Promise((resolve) => {
        const server = net.createServer();

        server.once('error', (err: NodeJS.ErrnoException) => {
            if (err.code === 'EADDRINUSE') {
                resolve(false);
            } else {
                // その他のエラーも一旦使用不可として扱う（権限エラーなど）
                resolve(false);
            }
        });

        server.once('listening', () => {
            server.close(() => {
                // close が完了してから resolve する
                // 少しだけ待つことで OS がポートを完全に解放するのを助ける
                setImmediate(() => resolve(true));
            });
        });

        server.listen(port, '127.0.0.1');
    });
}

/**
 * 指定されたポートから開始して、利用可能なポートを検索
 */
export async function findAvailablePort(startPort: number, maxAttempts: number = 100): Promise<number> {
    for (let i = 0; i < maxAttempts; i++) {
        const port = startPort + i;
        if (await isPortAvailable(port)) {
            return port;
        }
    }
    throw new Error(`Could not find available port starting from ${startPort} after ${maxAttempts} attempts`);
}
