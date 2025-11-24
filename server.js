
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;

// Enable CORS for the React App
app.use(cors());
app.use(bodyParser.json());

// Security: Allow running only in specific workspace folder to prevent damaging system
// Change this path to where you want Atlas to work
const WORKSPACE_DIR = path.join(process.cwd(), 'atlas_workspace');

if (!fs.existsSync(WORKSPACE_DIR)){
    fs.mkdirSync(WORKSPACE_DIR);
}

console.log(`\n🤖 ATLAS BRIDGE V2.0 ONLINE`);
console.log(`📂 WORKSPACE: ${WORKSPACE_DIR}`);
console.log(`🔌 PORT: ${PORT}`);

// Middleware to log requests
app.use((req, res, next) => {
    console.log(`[${req.method}] ${req.path}`);
    next();
});

// 1. Health Check
app.get('/health', (req, res) => {
    res.json({ status: 'active', platform: process.platform });
});

// 2. Execute Command
app.post('/execute', (req, res) => {
    const { command } = req.body;
    
    if (!command) return res.status(400).json({ error: 'No command provided' });

    // Prevent extremely dangerous commands (basic filter)
    if (command.includes('rm -rf /') || command.includes(':(){ :|:& };:')) {
        return res.status(403).json({ error: 'Command blocked by Safety Protocol' });
    }

    console.log(`> Executing: ${command}`);

    exec(command, { cwd: WORKSPACE_DIR, maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
        if (error) {
            console.error(`Error: ${error.message}`);
            return res.json({ 
                success: false, 
                output: stderr || error.message,
                code: error.code 
            });
        }
        res.json({ 
            success: true, 
            output: stdout || stderr // Sometimes helpful info is in stderr
        });
    });
});

// 3. Write File
app.post('/write', (req, res) => {
    const { filePath, content } = req.body;
    
    if (!filePath || content === undefined) return res.status(400).json({ error: 'Missing file path or content' });

    const fullPath = path.join(WORKSPACE_DIR, filePath);
    
    // Ensure directory exists
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)){
        fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFile(fullPath, content, (err) => {
        if (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
        console.log(`> File written: ${filePath}`);
        res.json({ success: true, path: fullPath });
    });
});

app.listen(PORT, () => {
    console.log(`✅ Bridge ready. Waiting for Atlas...`);
});
