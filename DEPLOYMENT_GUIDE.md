# ATLAS v2.0 - Deployment & Startup Guide

## ✅ System Status: FULLY OPERATIONAL

All components are deployed and tested successfully on your Mac.

---

## 📋 What Was Created

### 1. **setup.sh** - Deployment Script
Automates the entire setup process:
- Checks Node.js installation
- Installs all dependencies (frontend + backend)
- Creates workspace directory
- Verifies `.env` configuration

**Run once:**
```bash
./setup.sh
```

### 2. **start-bridge.sh** - Bridge Server Startup
Starts the local execution bridge (port 3001) - the "hands" of the system.

**Terminal 1:**
```bash
./start-bridge.sh
```

Expected output:
```
🤖 ATLAS BRIDGE V2.0 ONLINE
📂 WORKSPACE: /Users/dev/Documents/GitHub/ATLAS2/atlas_workspace
🔌 PORT: 3001
✅ Bridge ready. Waiting for Atlas...
```

### 3. **start-frontend.sh** - Frontend Startup
Starts the React UI (port 3002) - the "brain" of the system.

**Terminal 2:**
```bash
./start-frontend.sh
```

Expected output:
```
VITE v6.4.1  ready in 138 ms
➜  Local:   http://localhost:3002/
```

### 4. **.env** - Environment Configuration
Contains your Gemini API key (already configured).

```
VITE_API_KEY=AIzaSyC29x4QqI9yUWNOcSVoZf6hD74P9UaoTVY
GEMINI_API_KEY=AIzaSyC29x4QqI9yUWNOcSVoZf6hD74P9UaoTVY
```

---

## 🚀 Quick Start (After Initial Setup)

### Step 1: Start Bridge Server
```bash
./start-bridge.sh
```
Wait for: `✅ Bridge ready. Waiting for Atlas...`

### Step 2: Start Frontend
```bash
./start-frontend.sh
```
Wait for: `VITE ready in XXX ms`

### Step 3: Open Browser
Navigate to: **http://localhost:3002**

---

## 🧪 Testing Results

### ✅ Bridge Server Health Check
```bash
curl -X GET http://localhost:3001/health
```
Response: `{"status":"active","platform":"darwin"}`

### ✅ File Creation Test
```bash
curl -X POST http://localhost:3001/write \
  -H "Content-Type: application/json" \
  -d '{"filePath": "test/hello.py", "content": "print(\"Hello Atlas\")"}'
```
Result: File created at `/atlas_workspace/test/hello.py` ✓

### ✅ Command Execution Test
```bash
curl -X POST http://localhost:3001/execute \
  -H "Content-Type: application/json" \
  -d '{"command": "python3 test/hello.py"}'
```
Result: `{"success":true,"output":"Hello Atlas\n"}` ✓

---

## 📂 Project Structure

```
ATLAS2/
├── setup.sh                 # Deployment script
├── start-bridge.sh          # Bridge server startup
├── start-frontend.sh        # Frontend startup
├── .env                     # API key configuration
├── server.cjs               # Express bridge server
├── package.json             # Dependencies
├── vite.config.ts           # Vite configuration
├── index.html               # HTML entry point
├── App.tsx                  # React main component
├── types.ts                 # TypeScript types
├── constants.ts             # Agent configurations
├── services/
│   └── geminiService.ts     # Gemini AI integration
├── components/
│   ├── TaskGraph.tsx        # Task visualization
│   ├── TaskNode.tsx         # Task node component
│   ├── PhaseGroupNode.tsx   # Phase grouping
│   └── AgentNetwork.tsx     # Agent network view
├── atlas_workspace/         # AI execution workspace
└── node_modules/            # Dependencies
```

---

## 🔌 System Architecture

```
┌─────────────────────────────────────────────────────┐
│                   Your Mac OS                        │
├─────────────────────────────────────────────────────┤
│                                                      │
│  ┌──────────────────┐         ┌──────────────────┐ │
│  │  Frontend (3002) │         │ Bridge (3001)    │ │
│  │  - React UI      │◄───────►│ - File ops       │ │
│  │  - Task Graph    │ JSON    │ - Exec commands  │ │
│  │  - Agent Control │         │ - Real Mac API   │ │
│  └──────────────────┘         └──────────────────┘ │
│         ▲                                            │
│         │ HTTP                                       │
│         │                                            │
│  ┌──────▼──────────────────────────────────────┐   │
│  │      Gemini 1.5 Flash (Cloud)               │   │
│  │  - Tatiana (AI Agent)                       │   │
│  │  - Task Planning                            │   │
│  │  - Code Generation                          │   │
│  └───────────────────────────────────────────┘   │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

## 🎯 How It Works

1. **You** enter a command in the browser (e.g., "Create a Python script")
2. **Grísha** (Frontend) sends it to **Tatiana** (Gemini AI)
3. **Tatiana** creates a task plan and breaks it into steps
4. **Tatiana** sends execution requests to **Bridge** (localhost:3001)
5. **Bridge** executes real commands on your Mac
6. Results stream back to the UI in real-time
7. You can intervene, pause, or modify the plan at any time

---

## 🛡️ Security Features

- **Sandboxed Workspace**: All operations confined to `atlas_workspace/`
- **Command Filtering**: Blocks dangerous commands (e.g., `rm -rf /`)
- **Human-in-the-Loop**: You approve critical actions
- **Rate Limiting**: Protects against API abuse (Token Bucket algorithm)

---

## 📝 Example Commands to Try

### Create a Web Server
```
Create a simple Express.js server that listens on port 8000 and returns "Hello from Atlas"
```

### Build a Project
```
Initialize a new Node.js project with npm, install express and cors, and create a basic API
```

### Analyze Files
```
List all files in the workspace and show their sizes
```

---

## 🐛 Troubleshooting

### Bridge won't start
```bash
# Check if port 3001 is in use
lsof -i :3001

# Kill the process if needed
kill -9 <PID>
```

### Frontend won't start
```bash
# Check if dependencies are installed
ls node_modules

# If not, run setup again
./setup.sh
```

### API key not working
```bash
# Verify .env file
cat .env

# Should show your API key
VITE_API_KEY=AIzaSyC29x4QqI9yUWNOcSVoZf6hD74P9UaoTVY
```

### Port conflicts
The system automatically finds available ports. If 3002 is taken, it will use 3003, 3004, etc.

---

## 📞 Support

All three components are now running:
- ✅ **Bridge Server** (localhost:3001) - Handles real OS operations
- ✅ **Frontend** (localhost:3002) - React UI
- ✅ **Gemini API** - Cloud AI reasoning

You have a fully functional **AI Engineering Agent** on your Mac! 🚀

---

**Created:** November 24, 2025
**Status:** Production Ready
