$EXTENSION_ID = "antigravity-demo.ai-bridge-sample"
$VSIX_FILE = Get-ChildItem -Filter "*.vsix" | Select-Object -First 1

if (-not $VSIX_FILE) {
    Write-Error "Error: No .vsix file found in the current directory."
    Write-Host "Please run '.\scripts\rebuild_and_package.ps1' first."
    exit 1
}

Write-Host "Installing $($VSIX_FILE.Name) to Antigravity..."

# Uninstall existing extension to ensure a clean update
Write-Host "Uninstalling existing extension ($EXTENSION_ID)..."
& antigravity --uninstall-extension $EXTENSION_ID 2>$null

# Install new extension
Write-Host "Installing $($VSIX_FILE.Name)..."
& antigravity --install-extension $($VSIX_FILE.FullName)

Write-Host "Done! Please reload Antigravity if it's already running."
