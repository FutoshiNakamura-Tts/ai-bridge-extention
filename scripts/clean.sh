#!/bin/bash
# AI Bridge Extension - Cleanup Script

echo "Cleaning up build artifacts and temporary files..."

# Remove build output
rm -rf out

# Remove packaged extensions
rm -f *.vsix

# Remove node_modules (optional: uncomment if you want a full deep clean)
# echo "Removing node_modules..."
# rm -rf node_modules

echo "Cleanup complete."
