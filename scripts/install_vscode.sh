#!/bin/bash
# AI Bridge Extension - Install to VS Code Script

EXTENSION_ID="antigravity-demo.ai-bridge-sample"
VSIX_FILE=$(ls *.vsix 2>/dev/null | head -n 1)

if [ -z "$VSIX_FILE" ]; then
    echo "Error: No .vsix file found in the current directory."
    echo "Please run 'npm run rebuild' first."
    exit 1
fi

echo "Installing $VSIX_FILE to VS Code..."

# Uninstall existing extension to ensure a clean update
echo "Uninstalling existing extension ($EXTENSION_ID)..."
code --uninstall-extension $EXTENSION_ID 2>/dev/null

# Install new extension
echo "Installing $VSIX_FILE..."
code --install-extension $VSIX_FILE

echo "Done! Please reload VS Code if it's already running."
