/**
 * Quick Restore Bots - Fast Recovery Script
 * 
 * Script cepat untuk memulihkan bot yang hilang tanpa backup kompleks
 */

const { exec } = require('child_process');
const util = require('util');
const fs = require('fs');
const path = require('path');
const execAsync = util.promisify(exec);

console.log('⚡ Quick Bot Restore Tool');
console.log('=========================\n');

async function quickRestore() {
    try {
        console.log('🔍 Checking current status...');
        
        // Check PM2 status
        try {
            const { stdout } = await execAsync('pm2 status');
            console.log('📊 Current PM2 status:');
            console.log(stdout);
        } catch (error) {
            console.log('⚠️ PM2 not running or error:', error.message);
        }
        
        console.log('');
        
        // Check if ecosystem file exists
        const ecosystemPath = path.join(__dirname, 'ecosystem.config.js');
        if (!fs.existsSync(ecosystemPath)) {
            console.log('❌ ecosystem.config.js not found!');
            console.log('💡 Creating new ecosystem.config.js...');
            
            const ecosystemContent = `module.exports = {
  apps: [{
    name: "whatsapp-bot",
    script: "index.js",
    watch: true,
    ignore_watch: ["node_modules", "auth_info_baileys", "*.log", "logs"],
    watch_options: {
      followSymlinks: false
    },
    env: {
      NODE_ENV: "production",
    },
    error_file: "logs/error.log",
    out_file: "logs/output.log",
    log_file: "logs/combined.log",
    time: true,
    max_memory_restart: "2G",
    exp_backoff_restart_delay: 100,
    autorestart: true,
    restart_delay: 10000,
    max_restarts: 50,
    min_uptime: "30s",
    kill_timeout: 5000,
    listen_timeout: 8000,
    cron_restart: "0 2 * * *",
    log_date_format: "YYYY-MM-DD HH:mm:ss Z",
    merge_logs: true,
    node_args: "--max-old-space-size=2048"
  }]
}`;
            
            fs.writeFileSync(ecosystemPath, ecosystemContent);
            console.log('✅ ecosystem.config.js created');
        } else {
            console.log('✅ ecosystem.config.js found');
        }
        
        console.log('');
        
        // Create logs directory if not exists
        const logsDir = path.join(__dirname, 'logs');
        if (!fs.existsSync(logsDir)) {
            fs.mkdirSync(logsDir, { recursive: true });
            console.log('✅ Created logs directory');
        }
        
        // Stop all processes first
        console.log('🛑 Stopping all PM2 processes...');
        try {
            await execAsync('pm2 stop all');
            await execAsync('pm2 delete all');
            console.log('✅ All processes stopped');
        } catch (error) {
            console.log('⚠️ Error stopping processes (might be already stopped)');
        }
        
        console.log('');
        
        // Wait a moment
        console.log('⏳ Waiting 3 seconds...');
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        // Start the bot
        console.log('🚀 Starting WhatsApp bot...');
        try {
            await execAsync('pm2 start ecosystem.config.js');
            console.log('✅ Bot started successfully');
        } catch (error) {
            console.log('❌ Error starting bot:', error.message);
            console.log('💡 Trying alternative method...');
            
            try {
                await execAsync('pm2 start index.js --name whatsapp-bot');
                console.log('✅ Bot started with alternative method');
            } catch (error2) {
                console.log('❌ Alternative method also failed:', error2.message);
                throw error2;
            }
        }
        
        console.log('');
        
        // Check final status
        console.log('📊 Final status check...');
        try {
            const { stdout } = await execAsync('pm2 status');
            console.log(stdout);
        } catch (error) {
            console.log('⚠️ Error checking final status:', error.message);
        }
        
        console.log('');
        console.log('🎉 Quick restore completed!');
        console.log('');
        console.log('📋 Next steps:');
        console.log('1. Check bot logs: pm2 logs whatsapp-bot');
        console.log('2. Monitor bot: pm2 monit');
        console.log('3. If QR code needed, scan it');
        console.log('4. Check if bot is working properly');
        
    } catch (error) {
        console.error('❌ Quick restore failed:', error);
        console.log('');
        console.log('💡 Manual steps:');
        console.log('1. pm2 start index.js --name whatsapp-bot');
        console.log('2. pm2 status');
        console.log('3. pm2 logs whatsapp-bot');
    }
}

// Run quick restore
quickRestore(); 