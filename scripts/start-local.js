#!/usr/bin/env node

/**
 * Local Development Server Starter
 * 
 * This script starts a local development server for testing the app
 * while hosting is down. It uses the 'serve' package to serve static files.
 * 
 * Usage:
 *   node scripts/start-local.js
 *   or
 *   npm run dev
 */

const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 Starting local development server...');
console.log('📁 Serving from:', path.resolve(__dirname, '..'));
console.log('🌐 Server will be available at: http://localhost:8000');
console.log('');
console.log('💡 To switch back to hosted mode:');
console.log('   1. Edit config/environment.js');
console.log('   2. Change ENVIRONMENT from "local" to "hosted"');
console.log('   3. Update baseUrl with your hosted URL');
console.log('');

// Start the serve command
const serve = spawn('npx', ['serve', '-s', '-l', '8000', '.'], {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit',
    shell: true
});

serve.on('error', (error) => {
    console.error('❌ Failed to start server:', error.message);
    console.log('');
    console.log('💡 Make sure you have installed dependencies:');
    console.log('   npm install');
    process.exit(1);
});

serve.on('exit', (code) => {
    if (code !== 0) {
        console.error(`❌ Server exited with code ${code}`);
        process.exit(code);
    }
});

// Handle Ctrl+C gracefully
process.on('SIGINT', () => {
    console.log('\n\n👋 Shutting down server...');
    serve.kill();
    process.exit(0);
});
