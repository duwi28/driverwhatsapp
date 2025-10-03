/**
 * Bot Monitor - Auto Restart on Session Conflict
 * 
 * Script ini memonitor bot dan auto-restart jika terjadi session conflict
 */

const { exec } = require('child_process');
const util = require('util');
const fs = require('fs');
const path = require('path');
const execAsync = util.promisify(exec);

// Configuration
const BOT_NAME = 'whatsapp-bot';
const CHECK_INTERVAL = 30000; // 30 detik
const MAX_RESTART_ATTEMPTS = 3;
const RESTART_COOLDOWN = 5 * 60 * 1000; // 5 menit

let restartAttempts = 0;
let lastRestartTime = 0;
let isMonitoring = false;

console.log('🔍 WhatsApp Bot Monitor Started');
console.log('================================');

async function checkBotStatus() {
    try {
        const { stdout } = await execAsync('pm2 status');
        const lines = stdout.split('\n');
        
        // Cari baris yang berisi nama bot
        const botLine = lines.find(line => line.includes(BOT_NAME));
        
        if (!botLine) {
            console.log('❌ Bot tidak ditemukan dalam PM2');
            return { status: 'not_found', error: 'Bot not found' };
        }
        
        // Parse status dari output PM2
        const statusMatch = botLine.match(/\s+(\w+)\s+/);
        if (statusMatch) {
            const status = statusMatch[1];
            return { status, error: null };
        }
        
        return { status: 'unknown', error: 'Cannot parse status' };
        
    } catch (error) {
        console.error('❌ Error checking bot status:', error.message);
        return { status: 'error', error: error.message };
    }
}

async function checkBotLogs() {
    try {
        const { stdout } = await execAsync(`pm2 logs ${BOT_NAME} --lines 20 --nostream`);
        const logs = stdout.toLowerCase();
        
        // Cek error patterns
        const errorPatterns = [
            'stream errored (conflict)',
            'connection failure',
            'statuscode: 440',
            'statuscode: 401',
            'session conflict',
            'bad mac',
            'no matching sessions'
        ];
        
        const hasError = errorPatterns.some(pattern => logs.includes(pattern));
        
        if (hasError) {
            console.log('🚨 Error detected in bot logs');
            return { hasError: true, logs: stdout };
        }
        
        return { hasError: false, logs: stdout };
        
    } catch (error) {
        console.error('❌ Error checking bot logs:', error.message);
        return { hasError: false, error: error.message };
    }
}

async function restartBot() {
    try {
        const now = Date.now();
        
        // Cek cooldown
        if (now - lastRestartTime < RESTART_COOLDOWN) {
            console.log('⏳ Restart cooldown active, skipping restart');
            return false;
        }
        
        // Cek max attempts
        if (restartAttempts >= MAX_RESTART_ATTEMPTS) {
            console.log('❌ Max restart attempts reached');
            console.log('💡 Manual intervention required');
            return false;
        }
        
        console.log('🔄 Restarting bot...');
        
        // Stop bot
        await execAsync(`pm2 stop ${BOT_NAME}`);
        console.log('✅ Bot stopped');
        
        // Clear session files
        const authFolder = path.join(__dirname, 'auth_info_baileys');
        if (fs.existsSync(authFolder)) {
            fs.rmSync(authFolder, { recursive: true, force: true });
            console.log('✅ Session files cleared');
        }
        
        // Wait a moment
        await new Promise(resolve => setTimeout(resolve, 5000));
        
        // Start bot
        await execAsync('pm2 start ecosystem.config.js');
        console.log('✅ Bot restarted');
        
        restartAttempts++;
        lastRestartTime = now;
        
        console.log(`📊 Restart attempt ${restartAttempts}/${MAX_RESTART_ATTEMPTS}`);
        
        return true;
        
    } catch (error) {
        console.error('❌ Error restarting bot:', error.message);
        return false;
    }
}

async function monitorBot() {
    if (isMonitoring) return;
    isMonitoring = true;
    
    console.log('🔍 Starting bot monitoring...');
    
    while (isMonitoring) {
        try {
            // Check bot status
            const status = await checkBotStatus();
            
            if (status.status === 'error' || status.status === 'stopped') {
                console.log(`❌ Bot status: ${status.status}`);
                
                // Check if it's a session conflict
                const logs = await checkBotLogs();
                
                if (logs.hasError) {
                    console.log('🚨 Session conflict detected, attempting restart...');
                    await restartBot();
                } else {
                    console.log('⚠️ Bot stopped but no session conflict detected');
                }
            } else if (status.status === 'online') {
                // Bot is running, reset restart attempts
                if (restartAttempts > 0) {
                    console.log('✅ Bot is running normally, resetting restart attempts');
                    restartAttempts = 0;
                }
            }
            
            // Wait before next check
            await new Promise(resolve => setTimeout(resolve, CHECK_INTERVAL));
            
        } catch (error) {
            console.error('❌ Error in monitoring loop:', error.message);
            await new Promise(resolve => setTimeout(resolve, CHECK_INTERVAL));
        }
    }
}

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Stopping bot monitor...');
    isMonitoring = false;
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n🛑 Stopping bot monitor...');
    isMonitoring = false;
    process.exit(0);
});

// Start monitoring
monitorBot(); 