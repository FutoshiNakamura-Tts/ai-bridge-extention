Write-Host "Cleaning up build artifacts and temporary files..."
if (Test-Path "out") { Remove-Item -Recurse -Force "out" }
Get-ChildItem -Filter "*.vsix" | Remove-Item -Force
Write-Host "Done!"
