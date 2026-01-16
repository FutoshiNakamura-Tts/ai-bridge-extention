Write-Host "Cleaning up..."
& powershell -File .\scripts\clean.ps1

Write-Host "Compiling..."
# 既に package.json に esbuild のコマンドがあるため、npm 経由で呼び出す想定
if (Get-Command npm -ErrorAction SilentlyContinue) {
    npm run compile
}
else {
    Write-Warning "npm not found. Please ensure Node.js is installed."
}

Write-Host "Packaging..."
if (Get-Command npx -ErrorAction SilentlyContinue) {
    npx vsce package --no-dependencies --allow-missing-repository --no-rewrite-relative-links
}
else {
    Write-Warning "npx not found. Please ensure Node.js is installed."
}

Write-Host "Done!"
