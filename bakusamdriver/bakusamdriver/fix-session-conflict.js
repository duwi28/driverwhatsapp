/**
 * Script untuk Fix Session Conflict WhatsApp
 * 
 * Script ini mengatasi masalah session conflict yang menyebabkan
 * bot tidak bisa terhubung ke WhatsApp
 */

const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);

console.log('🔧 WhatsApp Session Conflict Fixer');
console.log('===================================\n');

const authFolder = path.join(__dirname, 'auth_info_baileys');
const sessionFiles = [
    'creds.json',
    'session.json',
    'store.json',
    'app-state-sync-key',
    'app-state-sync-version',
    'auth_info_baileys'
];

async function checkPM2Status() {
    try {
        console.log('📊 Checking PM2 status...');
        const { stdout } = await execAsync('pm2 status');
        console.log(stdout);
        return true;
    } catch (error) {
        console.log('❌ PM2 not found or error:', error.message);
        return false;
    }
}

async function stopAllBots() {
    try {
        console.log('🛑 Stopping all WhatsApp bots...');
        await execAsync('pm2 stop all');
        console.log('✅ All bots stopped');
        return true;
    } catch (error) {
        console.log('⚠️ Error stopping bots:', error.message);
        return false;
    }
}

async function deleteAllBots() {
    try {
        console.log('🗑️ Deleting all bot processes...');
        await execAsync('pm2 delete all');
        console.log('✅ All bot processes deleted');
        return true;
    } catch (error) {
        console.log('⚠️ Error deleting bots:', error.message);
        return false;
    }
}

async function clearSessionFiles() {
    try {
        console.log('🧹 Clearing session files...');
        
        // Hapus folder auth_info_baileys
        if (fs.existsSync(authFolder)) {
            const files = fs.readdirSync(authFolder);
            console.log(`📄 Found ${files.length} session files in auth_info_baileys:`);
            
            for (const file of files) {
                const filePath = path.join(authFolder, file);
                fs.unlinkSync(filePath);
                console.log(`   ✅ Deleted: ${file}`);
            }
            
            fs.rmdirSync(authFolder);
            console.log('   ✅ Deleted: auth_info_baileys folder');
        } else {
            console.log('ℹ️ auth_info_baileys folder not found');
        }
        
        // Hapus file session lain yang mungkin ada
        for (const file of sessionFiles) {
            const filePath = path.join(__dirname, file);
            if (fs.existsSync(filePath)) {
                if (fs.statSync(filePath).isDirectory()) {
                    fs.rmSync(filePath, { recursive: true, force: true });
                } else {
                    fs.unlinkSync(filePath);
                }
                console.log(`   ✅ Deleted: ${file}`);
            }
        }
        
        console.log('✅ Session files cleared successfully');
        return true;
    } catch (error) {
        console.error('❌ Error clearing session files:', error);
        return false;
    }
}

async function clearPM2Logs() {
    try {
        console.log('🧹 Clearing PM2 logs...');
        await execAsync('pm2 flush');
        console.log('✅ PM2 logs cleared');
        return true;
    } catch (error) {
        console.log('⚠️ Error clearing PM2 logs:', error.message);
        return false;
    }
}

async function restartBot() {
    try {
        console.log('🚀 Restarting WhatsApp bot...');
        
        // Cek apakah ecosystem.config.js ada
        const ecosystemPath = path.join(__dirname, 'ecosystem.config.js');
        if (fs.existsSync(ecosystemPath)) {
            await execAsync('pm2 start ecosystem.config.js');
            console.log('✅ Bot restarted using ecosystem.config.js');
        } else {
            // Fallback ke package.json
            await execAsync('pm2 start index.js --name whatsapp-bot');
            console.log('✅ Bot restarted using index.js');
        }
        
        return true;
    } catch (error) {
        console.error('❌ Error restarting bot:', error);
        return false;
    }
}

async function showQRInstructions() {
    console.log('\n📱 QR CODE INSTRUCTIONS');
    console.log('========================');
    console.log('1. Wait for QR code to appear in terminal');
    console.log('2. Open WhatsApp on your phone');
    console.log('3. Go to Settings > Linked Devices');
    console.log('4. Tap "Link a Device"');
    console.log('5. Scan the QR code shown in terminal');
    console.log('6. Wait for "Bot berhasil terhubung!" message');
    console.log('');
    console.log('⚠️  IMPORTANT:');
    console.log('- Make sure no other WhatsApp Web is active');
    console.log('- Close WhatsApp Web in browser if open');
    console.log('- Don\'t scan QR code multiple times');
    console.log('');
}

async function fixSessionConflict() {
    try {
        console.log('🔍 Starting session conflict fix...\n');
        
        // Step 1: Check PM2 status
        await checkPM2Status();
        console.log('');
        
        // Step 2: Stop all bots
        await stopAllBots();
        console.log('');
        
        // Step 3: Delete all bot processes
        await deleteAllBots();
        console.log('');
        
        // Step 4: Clear session files
        await clearSessionFiles();
        console.log('');
        
        // Step 5: Clear PM2 logs
        await clearPM2Logs();
        console.log('');
        
        // Step 6: Wait a moment
        console.log('⏳ Waiting 5 seconds before restart...');
        await new Promise(resolve => setTimeout(resolve, 5000));
        console.log('');
        
        // Step 7: Restart bot
        await restartBot();
        console.log('');
        
        // Step 8: Show instructions
        await showQRInstructions();
        
        console.log('✅ Session conflict fix completed!');
        console.log('📋 Next steps:');
        console.log('1. Monitor bot logs: pm2 logs whatsapp-bot');
        console.log('2. Check bot status: pm2 status');
        console.log('3. If issues persist, run this script again');
        
    } catch (error) {
        console.error('❌ Error during session conflict fix:', error);
        console.log('\n💡 Manual steps:');
        console.log('1. Stop all PM2 processes: pm2 stop all && pm2 delete all');
        console.log('2. Delete auth folder: rm -rf auth_info_baileys');
        console.log('3. Restart bot: pm2 start ecosystem.config.js');
        console.log('4. Scan QR code to login');
    }
}

// Run the fix
fixSessionConflict(); 