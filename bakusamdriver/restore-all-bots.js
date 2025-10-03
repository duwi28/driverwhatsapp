/**
 * Restore All Bots - Server Recovery Script
 * 
 * Script ini memulihkan semua bot yang hilang dan hancur di server
 */

const { exec } = require('child_process');
const util = require('util');
const fs = require('fs');
const path = require('path');
const execAsync = util.promisify(exec);

console.log('🔄 Server Bot Recovery Tool');
console.log('============================\n');

// Daftar bot yang perlu dipulihkan
const botsToRestore = [
    {
        name: 'whatsapp-bot',
        script: 'index.js',
        ecosystem: 'ecosystem.config.js'
    },
    {
        name: 'whatsapp-bot-admin',
        script: 'index.js',
        ecosystem: 'ecosystem.config.js'
    },
    {
        name: 'whatsapp-bot-driver',
        script: 'index.js',
        ecosystem: 'ecosystem.config.js'
    }
];

async function checkPM2Status() {
    try {
        console.log('📊 Checking PM2 status...');
        const { stdout } = await execAsync('pm2 status');
        console.log(stdout);
        return stdout;
    } catch (error) {
        console.log('❌ PM2 not found or error:', error.message);
        return null;
    }
}

async function checkSystemStatus() {
    try {
        console.log('🔍 Checking system status...');
        
        // Check disk space
        const { stdout: diskSpace } = await execAsync('df -h');
        console.log('💾 Disk space:');
        console.log(diskSpace);
        
        // Check memory
        const { stdout: memory } = await execAsync('free -h');
        console.log('🧠 Memory usage:');
        console.log(memory);
        
        // Check running processes
        const { stdout: processes } = await execAsync('ps aux | grep -E "(node|pm2)" | head -10');
        console.log('⚙️ Running Node/PM2 processes:');
        console.log(processes);
        
    } catch (error) {
        console.log('⚠️ Error checking system status:', error.message);
    }
}

async function backupExistingData() {
    try {
        console.log('💾 Creating backup of existing data...');
        
        const backupDir = path.join(__dirname, 'backup_' + new Date().toISOString().replace(/[:.]/g, '-'));
        fs.mkdirSync(backupDir, { recursive: true });
        
        // Backup important files
        const filesToBackup = [
            'auth_info_baileys',
            'session.json',
            'store.json',
            'creds.json',
            'ecosystem.config.js',
            'package.json',
            'config.js'
        ];
        
        for (const file of filesToBackup) {
            const filePath = path.join(__dirname, file);
            if (fs.existsSync(filePath)) {
                if (fs.statSync(filePath).isDirectory()) {
                    // Copy directory
                    await execAsync(`cp -r "${filePath}" "${backupDir}/"`);
                } else {
                    // Copy file
                    await execAsync(`cp "${filePath}" "${backupDir}/"`);
                }
                console.log(`   ✅ Backed up: ${file}`);
            }
        }
        
        console.log(`✅ Backup created in: ${backupDir}`);
        return backupDir;
        
    } catch (error) {
        console.error('❌ Error creating backup:', error);
        return null;
    }
}

async function restoreBot(botConfig) {
    try {
        console.log(`🔄 Restoring bot: ${botConfig.name}`);
        
        // Check if ecosystem file exists
        const ecosystemPath = path.join(__dirname, botConfig.ecosystem);
        if (fs.existsSync(ecosystemPath)) {
            console.log(`   📁 Using ecosystem: ${botConfig.ecosystem}`);
            await execAsync(`pm2 start ${botConfig.ecosystem}`);
        } else {
            console.log(`   📁 Using script: ${botConfig.script}`);
            await execAsync(`pm2 start ${botConfig.script} --name ${botConfig.name}`);
        }
        
        console.log(`   ✅ Bot ${botConfig.name} restored successfully`);
        return true;
        
    } catch (error) {
        console.error(`   ❌ Error restoring bot ${botConfig.name}:`, error.message);
        return false;
    }
}

async function restoreAllBots() {
    try {
        console.log('🚀 Starting bot restoration process...\n');
        
        // Step 1: Check current status
        await checkPM2Status();
        console.log('');
        
        // Step 2: Check system status
        await checkSystemStatus();
        console.log('');
        
        // Step 3: Create backup
        const backupDir = await backupExistingData();
        console.log('');
        
        // Step 4: Stop all existing processes
        try {
            console.log('🛑 Stopping all existing PM2 processes...');
            await execAsync('pm2 stop all');
            await execAsync('pm2 delete all');
            console.log('✅ All processes stopped and deleted');
        } catch (error) {
            console.log('⚠️ Error stopping processes (might be already stopped):', error.message);
        }
        console.log('');
        
        // Step 5: Clear PM2 logs
        try {
            console.log('🧹 Clearing PM2 logs...');
            await execAsync('pm2 flush');
            console.log('✅ PM2 logs cleared');
        } catch (error) {
            console.log('⚠️ Error clearing logs:', error.message);
        }
        console.log('');
        
        // Step 6: Wait a moment
        console.log('⏳ Waiting 5 seconds before restoration...');
        await new Promise(resolve => setTimeout(resolve, 5000));
        console.log('');
        
        // Step 7: Restore each bot
        console.log('🔄 Restoring bots...');
        let successCount = 0;
        
        for (const bot of botsToRestore) {
            const success = await restoreBot(bot);
            if (success) successCount++;
            console.log('');
        }
        
        // Step 8: Check final status
        console.log('📊 Final status check...');
        await checkPM2Status();
        console.log('');
        
        // Step 9: Show results
        console.log('🎉 Bot restoration completed!');
        console.log(`✅ Successfully restored: ${successCount}/${botsToRestore.length} bots`);
        console.log('');
        
        if (backupDir) {
            console.log('💾 Backup location:', backupDir);
        }
        
        console.log('📋 Next steps:');
        console.log('1. Check bot logs: pm2 logs');
        console.log('2. Monitor specific bot: pm2 logs whatsapp-bot');
        console.log('3. Check bot status: pm2 status');
        console.log('4. If bots need QR code, scan them one by one');
        console.log('');
        
        if (successCount < botsToRestore.length) {
            console.log('⚠️ Some bots failed to restore. Check logs for details.');
            console.log('💡 You may need to manually start failed bots.');
        }
        
    } catch (error) {
        console.error('❌ Error during bot restoration:', error);
        console.log('\n💡 Manual recovery steps:');
        console.log('1. pm2 start ecosystem.config.js');
        console.log('2. pm2 status');
        console.log('3. pm2 logs');
    }
}

// Emergency recovery function
async function emergencyRecovery() {
    try {
        console.log('🚨 EMERGENCY RECOVERY MODE');
        console.log('==========================\n');
        
        // Force kill all node processes
        console.log('🛑 Force killing all Node.js processes...');
        try {
            await execAsync('pkill -f node');
            console.log('✅ All Node.js processes killed');
        } catch (error) {
            console.log('⚠️ Error killing processes:', error.message);
        }
        
        // Clear PM2 completely
        console.log('🧹 Clearing PM2 completely...');
        try {
            await execAsync('pm2 kill');
            await execAsync('pm2 cleardump');
            console.log('✅ PM2 cleared');
        } catch (error) {
            console.log('⚠️ Error clearing PM2:', error.message);
        }
        
        // Wait
        console.log('⏳ Waiting 10 seconds...');
        await new Promise(resolve => setTimeout(resolve, 10000));
        
        // Restart PM2
        console.log('🔄 Restarting PM2...');
        await execAsync('pm2 resurrect');
        
        // Try to restore bots
        await restoreAllBots();
        
    } catch (error) {
        console.error('❌ Emergency recovery failed:', error);
    }
}

// Check command line arguments
const args = process.argv.slice(2);
if (args.includes('--emergency')) {
    emergencyRecovery();
} else {
    restoreAllBots();
} 