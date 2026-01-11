#!/bin/bash

# AI Bridge API Test Script
# Usage: ./api_test.sh <AUTH_TOKEN>

TOKEN=$1
HOST="http://127.0.0.1:3000"

if [ -z "$TOKEN" ]; then
    echo "Usage: ./api_test.sh <AUTH_TOKEN>"
    echo "To get the token, run 'AI Bridge: Show Auth Token' in the Extension Development Host."
    exit 1
fi

echo "--- 1. Health Check ---"
curl -s $HOST/health | jq . || curl -s $HOST/health
echo -e "\n"

echo "--- 2. Add Cell and Run ---"
curl -s -X POST $HOST/execute \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"action": "add-cell-and-run", "args": {"code": "print(\"Hello from API test script!\")"}}' | jq . || echo "Request failed"
echo -e "\n"

echo "--- 3. Eval (Show Message) ---"
curl -s -X POST $HOST/eval \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"code": "return vscode.window.showInformationMessage(\"Eval test successful!\")"}' | jq . || echo "Request failed"
echo -e "\n"

echo "--- 4. Run All ---"
echo "Check your Notebook while this runs..."
curl -s -X POST $HOST/execute \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"action": "run-all"}' | jq . || echo "Request failed"
echo -e "\n"
