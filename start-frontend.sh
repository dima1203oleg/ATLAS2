#!/bin/bash

# ATLAS v2.0 Frontend Startup Script
# This starts the React UI (the "brain" of the system)

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

echo ""
echo "🧠 ATLAS FRONTEND v2.0"
echo "======================"
echo ""
echo "Starting React frontend on port 5173..."
echo "Open http://localhost:5173 in your browser"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "❌ Dependencies not installed. Run ./setup.sh first"
    exit 1
fi

# Check if .env exists
if [ ! -f ".env" ]; then
    echo "❌ .env file not found. Run ./setup.sh first"
    exit 1
fi

# Start the frontend
npm run dev
