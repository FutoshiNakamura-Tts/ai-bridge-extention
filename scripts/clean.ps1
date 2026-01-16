Write-Host "Cleaning up build artifacts and temporary files..."
if (Test-Path "out") { Remove-Item -Recurse -Force "out" }
Get-ChildItem -Filter "*.vsix" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
Write-Host "Done!"
