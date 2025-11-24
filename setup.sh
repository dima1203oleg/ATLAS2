#!/bin/bash

# ATLAS v2.0 Deployment Script
# This script sets up the entire system for local development

set -e  # Exit on error

echo "🚀 ATLAS v2.0 DEPLOYMENT SCRIPT"
echo "================================"
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ from https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js version: $(node --version)"
echo ""

# Navigate to project directory
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

echo "📂 Project directory: $PROJECT_DIR"
echo ""

# Step 1: Install dependencies
echo "📦 Installing dependencies..."
npm install --legacy-peer-deps

# Step 2: Install backend bridge dependencies
echo "📦 Installing backend bridge dependencies..."
npm install express cors body-parser --legacy-peer-deps

# Step 3: Create workspace directory
echo "📁 Creating workspace directory..."
mkdir -p atlas_workspace

# Step 4: Verify .env file
if [ ! -f .env ]; then
    echo "⚠️  .env file not found. Creating template..."
    cat > .env << EOF
VITE_API_KEY=your_gemini_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
EOF
    echo "⚠️  Please update .env with your Gemini API key"
else
    echo "✅ .env file found"
fi

echo ""
echo "✅ DEPLOYMENT COMPLETE!"
echo ""
echo "Next steps:"
echo "1. Open Terminal 1 and run: ./start-bridge.sh"
echo "2. Open Terminal 2 and run: ./start-frontend.sh"
echo "3. Open http://localhost:5173 in your browser"
echo ""
