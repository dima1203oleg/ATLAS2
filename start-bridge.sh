#!/bin/bash

# ATLAS v2.0 Bridge Server Startup Script
# This starts the local execution bridge (the "hands" of the system)

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

echo ""
echo "🤖 ATLAS BRIDGE SERVER v2.0"
echo "============================"
echo ""
echo "Starting local execution bridge on port 3001..."
echo "This server handles real file operations and command execution."
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "❌ Dependencies not installed. Run ./setup.sh first"
    exit 1
fi

# Start the bridge server
node server.cjs
