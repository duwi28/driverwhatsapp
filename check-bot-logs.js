/**
 * Check Bot Logs
 * 
 * Script untuk mengecek log bot yang bermasalah dan memberikan diagnosis
 */

const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);

console.log('📋 Bot Logs Checker');
console.log('===================\n');

async function checkWhatsAppBotLogs() {
    try {
        console.log('🔍 Checking whatsapp-bot logs...\n');
        
        // Get recent logs
        const { stdout } = await execAsync('pm2 logs whatsapp-bot --lines 50 --nostream');
        
        console.log('📊 Recent whatsapp-bot logs:');
        console.log('============================');
        console.log(stdout);
        
        // Analyze logs for common issues
        const logs = stdout.toLowerCase();
        
        console.log('\n🔍 Log Analysis:');
        console.log('================');
        
        // Check for session conflicts
        if (logs.includes('conflict') || logs.includes('440')) {
            console.log('🚨 SESSION CONFLICT DETECTED');
            console.log('   - Error 440: Stream Errored (conflict)');
            console.log('   - Multiple WhatsApp sessions detected');
            console.log('   - Solution: Clear session and restart');
        }
        
        // Check for connection failures
        if (logs.includes('connection failure') || logs.includes('401')) {
            console.log('🚨 CONNECTION FAILURE DETECTED');
            console.log('   - Error 401: Unauthorized');
            console.log('   - Session authentication failed');
            console.log('   - Solution: Re-authenticate with QR code');
        }
        
        // Check for memory issues
        if (logs.includes('memory') || logs.includes('heap') || logs.includes('out of memory')) {
            console.log('⚠️ MEMORY ISSUES DETECTED');
            console.log('   - Possible memory leaks or high usage');
            console.log('   - Solution: Restart bot or increase memory limit');
        }
        
        // Check for restart loops
        const restartCount = (logs.match(/restart/g) || []).length;
        if (restartCount > 10) {
            console.log('🔄 RESTART LOOP DETECTED');
            console.log(`   - ${restartCount} restart mentions in logs`);
            console.log('   - Bot keeps crashing and restarting');
            console.log('   - Solution: Fix underlying issue or clear session');
        }
        
        // Check for successful connections
        if (logs.includes('connected') || logs.includes('berhasil terhubung')) {
            console.log('✅ SUCCESSFUL CONNECTION DETECTED');
            console.log('   - Bot has successfully connected at some point');
        }
        
        // Check for QR code requests
        if (logs.includes('qr') || logs.includes('scan')) {
            console.log('📱 QR CODE REQUEST DETECTED');
            console.log('   - Bot is requesting QR code scan');
            console.log('   - Solution: Scan QR code with WhatsApp');
        }
        
        // Check for Google Sheets issues
        if (logs.includes('google') || logs.includes('sheets') || logs.includes('spreadsheet')) {
            console.log('📊 GOOGLE SHEETS ISSUES DETECTED');
            console.log('   - Possible Google Sheets API problems');
            console.log('   - Check credentials and permissions');
        }
        
        // Check for timeout issues
        if (logs.includes('timeout') || logs.includes('timed out')) {
            console.log('⏰ TIMEOUT ISSUES DETECTED');
            console.log('   - Network or API timeouts detected');
            console.log('   - Check internet connection and API endpoints');
        }
        
        // If no specific issues found
        if (!logs.includes('conflict') && !logs.includes('401') && !logs.includes('memory') && restartCount <= 10) {
            console.log('✅ No major issues detected in recent logs');
            console.log('   - Logs appear normal');
            console.log('   - Check older logs for historical issues');
        }
        
    } catch (error) {
        console.log('❌ Error checking whatsapp-bot logs:', error.message);
    }
}

async function checkAllBotLogs() {
    try {
        console.log('📊 Checking all bot logs...\n');
        
        // Get PM2 status to see all bots
        const { stdout: statusOutput } = await execAsync('pm2 status');
        const lines = statusOutput.split('\n');
        
        const bots = [];
        for (const line of lines) {
            if (line.includes('│') && !line.includes('┌') && !line.includes('└') && !line.includes('─')) {
                const parts = line.split('│').map(part => part.trim()).filter(part => part);
                if (parts.length >= 4) {
                    bots.push({
                        id: parts[0],
                        name: parts[1],
                        status: parts[8],
                        restarts: parts[7]
                    });
                }
            }
        }
        
        console.log('🤖 All Bots Status:');
        console.log('===================');
        
        for (const bot of bots) {
            const restarts = parseInt(bot.restarts) || 0;
            const status = bot.status;
            
            console.log(`${bot.name}:`);
            console.log(`   - Status: ${status}`);
            console.log(`   - Restarts: ${restarts}`);
            
            if (restarts > 100 || status !== 'online') {
                console.log(`   - ⚠️ PROBLEMATIC`);
            } else {
                console.log(`   - ✅ NORMAL`);
            }
            console.log('');
        }
        
        // Check logs for each bot
        for (const bot of bots) {
            try {
                console.log(`📋 Checking logs for ${bot.name}...`);
                const { stdout } = await execAsync(`pm2 logs ${bot.name} --lines 10 --nostream`);
                
                const logs = stdout.toLowerCase();
                const hasErrors = logs.includes('error') || logs.includes('failed') || logs.includes('crash');
                
                if (hasErrors) {
                    console.log(`   ⚠️ ${bot.name} has errors in recent logs`);
                } else {
                    console.log(`   ✅ ${bot.name} logs appear normal`);
                }
                
            } catch (error) {
                console.log(`   ❌ Error checking ${bot.name} logs: ${error.message}`);
            }
        }
        
    } catch (error) {
        console.log('❌ Error checking all bot logs:', error.message);
    }
}

async function generateRecommendations() {
    console.log('\n💡 Recommendations:');
    console.log('===================');
    
    console.log('1. For Session Conflicts:');
    console.log('   - Stop the problematic bot: pm2 stop whatsapp-bot');
    console.log('   - Delete the bot: pm2 delete whatsapp-bot');
    console.log('   - Clear session: rm -rf auth_info_baileys');
    console.log('   - Restart: pm2 start ecosystem.config.js');
    console.log('   - Scan QR code when prompted');
    
    console.log('\n2. For Connection Failures:');
    console.log('   - Check internet connection');
    console.log('   - Verify WhatsApp Web is not active in browser');
    console.log('   - Clear session and re-authenticate');
    
    console.log('\n3. For Restart Loops:');
    console.log('   - Check for memory issues');
    console.log('   - Review recent code changes');
    console.log('   - Check Google Sheets API credentials');
    console.log('   - Monitor system resources');
    
    console.log('\n4. For Missing Bots:');
    console.log('   - Run: node recover-all-missing-bots.js');
    console.log('   - Check if bot directories exist');
    console.log('   - Verify ecosystem.config.js files');
    
    console.log('\n5. General Maintenance:');
    console.log('   - Monitor logs regularly: pm2 logs');
    console.log('   - Check system resources: htop');
    console.log('   - Backup important data');
    console.log('   - Update dependencies if needed');
}

async function runLogCheck() {
    try {
        // Check whatsapp-bot logs specifically
        await checkWhatsAppBotLogs();
        
        console.log('\n' + '='.repeat(50) + '\n');
        
        // Check all bot logs
        await checkAllBotLogs();
        
        // Generate recommendations
        await generateRecommendations();
        
        console.log('\n✅ Log analysis completed!');
        
    } catch (error) {
        console.error('❌ Error during log check:', error);
    }
}

// Check command line arguments
const args = process.argv.slice(2);
if (args.includes('--all')) {
    // Check all bots
    checkAllBotLogs();
} else {
    // Check whatsapp-bot specifically
    runLogCheck();
} 