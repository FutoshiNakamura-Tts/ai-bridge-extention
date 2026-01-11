#!/bin/bash
# AI Bridge Extension - Rebuild and Package Script

# 1. Clean up intermediate artifacts
echo "Cleaning up..."
rm -rf out *.vsix

# 2. Compile source code
echo "Compiling..."
npm run compile

# 3. Package extension
echo "Packaging..."
# --no-dependencies is used because we bundle dependencies with esbuild
# --allow-missing-repository is used to skip repository check
# --no-rewrite-relative-links prevents vsce from trying to resolve absolute URLs for local MD files
npx vsce package --no-dependencies --allow-missing-repository --no-rewrite-relative-links

echo "Done! .vsix file has been generated."
ls *.vsix
