/**
 * Recover All Missing Bots
 * 
 * Script untuk memulihkan semua bot yang hilang berdasarkan analisis
 */

const { exec } = require('child_process');
const util = require('util');
const fs = require('fs');
const path = require('path');
const execAsync = util.promisify(exec);

console.log('🔄 Recover All Missing Bots');
console.log('============================\n');

// Mapping bot names to their expected directories
const botMapping = {
    'whatsapp-bot': '/root/bakusam-driver2',
    'whatsapp-bot-admin': '/root/bakusam-admin',
    'whatsapp-bot-driver': '/root/bakusam-driver', 
    'whatsapp-customer': '/root/bakusam-customer',
    'bakusam-backend': '/root/bakusam-backend'
};

async function checkDirectoryStatus() {
    console.log('📁 Directory Status Check:');
    console.log('==========================');
    
    const status = {};
    
    for (const [botName, dirPath] of Object.entries(botMapping)) {
        try {
            if (fs.existsSync(dirPath)) {
                const files = fs.readdirSync(dirPath);
                status[botName] = {
                    exists: true,
                    hasIndex: files.includes('index.js'),
                    hasEcosystem: files.includes('ecosystem.config.js'),
                    hasPackage: files.includes('package.json'),
                    files: files
                };
                
                console.log(`✅ ${botName}: ${dirPath}`);
                console.log(`   - index.js: ${status[botName].hasIndex ? '✅' : '❌'}`);
                console.log(`   - ecosystem.config.js: ${status[botName].hasEcosystem ? '✅' : '❌'}`);
                console.log(`   - package.json: ${status[botName].hasPackage ? '✅' : '❌'}`);
            } else {
                status[botName] = { exists: false };
                console.log(`❌ ${botName}: ${dirPath} (Directory not found)`);
            }
        } catch (error) {
            status[botName] = { exists: false, error: error.message };
            console.log(`❌ ${botName}: ${dirPath} (Error: ${error.message})`);
        }
        console.log('');
    }
    
    return status;
}

async function findBotDirectories() {
    console.log('🔍 Searching for Bot Directories:');
    console.log('=================================');
    
    const searchPaths = [
        '/root',
        '/home',
        '/opt',
        '/var/www'
    ];
    
    const foundBots = {};
    
    for (const searchPath of searchPaths) {
        try {
            if (fs.existsSync(searchPath)) {
                const items = fs.readdirSync(searchPath);
                for (const item of items) {
                    const fullPath = path.join(searchPath, item);
                    const stats = fs.statSync(fullPath);
                    
                    if (stats.isDirectory() && item.toLowerCase().includes('bakusam')) {
                        console.log(`🔍 Found potential bot directory: ${fullPath}`);
                        
                        try {
                            const files = fs.readdirSync(fullPath);
                            const hasIndex = files.includes('index.js');
                            const hasEcosystem = files.includes('ecosystem.config.js');
                            const hasPackage = files.includes('package.json');
                            
                            if (hasIndex || hasEcosystem || hasPackage) {
                                console.log(`   ✅ Contains bot files:`);
                                console.log(`      - index.js: ${hasIndex ? '✅' : '❌'}`);
                                console.log(`      - ecosystem.config.js: ${hasEcosystem ? '✅' : '❌'}`);
                                console.log(`      - package.json: ${hasPackage ? '✅' : '❌'}`);
                                
                                foundBots[item] = {
                                    path: fullPath,
                                    hasIndex,
                                    hasEcosystem,
                                    hasPackage
                                };
                            }
                        } catch (error) {
                            console.log(`   ❌ Error reading directory: ${error.message}`);
                        }
                    }
                }
            }
        } catch (error) {
            console.log(`⚠️ Error searching ${searchPath}: ${error.message}`);
        }
    }
    
    return foundBots;
}

async function createMissingEcosystemFiles(foundBots) {
    console.log('\n🔧 Creating Missing Ecosystem Files:');
    console.log('=====================================');
    
    for (const [botName, botInfo] of Object.entries(foundBots)) {
        if (!botInfo.hasEcosystem) {
            try {
                const ecosystemPath = path.join(botInfo.path, 'ecosystem.config.js');
                const ecosystemContent = `module.exports = {
  apps: [{
    name: "${botName}",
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
                console.log(`✅ Created ecosystem.config.js for ${botName}`);
                
                // Create logs directory
                const logsDir = path.join(botInfo.path, 'logs');
                if (!fs.existsSync(logsDir)) {
                    fs.mkdirSync(logsDir, { recursive: true });
                    console.log(`✅ Created logs directory for ${botName}`);
                }
                
            } catch (error) {
                console.log(`❌ Error creating ecosystem for ${botName}: ${error.message}`);
            }
        }
    }
}

async function startFoundBots(foundBots) {
    console.log('\n🚀 Starting Found Bots:');
    console.log('========================');
    
    const results = [];
    
    for (const [botName, botInfo] of Object.entries(foundBots)) {
        try {
            console.log(`🔄 Starting ${botName}...`);
            
            // Change to bot directory
            process.chdir(botInfo.path);
            
            // Start the bot
            await execAsync('pm2 start ecosystem.config.js');
            console.log(`✅ ${botName} started successfully`);
            
            results.push({ botName, success: true });
            
        } catch (error) {
            console.log(`❌ Error starting ${botName}: ${error.message}`);
            results.push({ botName, success: false, error: error.message });
        }
    }
    
    return results;
}

async function fixProblematicBot() {
    console.log('\n🔧 Fixing Problematic whatsapp-bot:');
    console.log('====================================');
    
    try {
        // Stop the problematic bot
        console.log('🛑 Stopping problematic whatsapp-bot...');
        await execAsync('pm2 stop whatsapp-bot');
        await execAsync('pm2 delete whatsapp-bot');
        console.log('✅ whatsapp-bot stopped and deleted');
        
        // Clear session files
        const authFolder = path.join('/root/bakusam-driver2', 'auth_info_baileys');
        if (fs.existsSync(authFolder)) {
            fs.rmSync(authFolder, { recursive: true, force: true });
            console.log('✅ Session files cleared');
        }
        
        // Wait a moment
        console.log('⏳ Waiting 5 seconds...');
        await new Promise(resolve => setTimeout(resolve, 5000));
        
        // Start the bot again
        console.log('🚀 Starting whatsapp-bot with clean session...');
        process.chdir('/root/bakusam-driver2');
        await execAsync('pm2 start ecosystem.config.js');
        console.log('✅ whatsapp-bot restarted successfully');
        
        return true;
        
    } catch (error) {
        console.log(`❌ Error fixing whatsapp-bot: ${error.message}`);
        return false;
    }
}

async function runRecovery() {
    try {
        console.log('🔄 Starting comprehensive bot recovery...\n');
        
        // Step 1: Check current directory status
        const dirStatus = await checkDirectoryStatus();
        
        // Step 2: Search for missing bot directories
        const foundBots = await findBotDirectories();
        
        if (Object.keys(foundBots).length === 0) {
            console.log('❌ No bot directories found!');
            console.log('💡 Manual intervention required.');
            return;
        }
        
        // Step 3: Create missing ecosystem files
        await createMissingEcosystemFiles(foundBots);
        
        // Step 4: Start found bots
        const startResults = await startFoundBots(foundBots);
        
        // Step 5: Fix problematic whatsapp-bot
        const fixResult = await fixProblematicBot();
        
        // Step 6: Show final status
        console.log('\n📊 Final Status:');
        console.log('================');
        
        try {
            const { stdout } = await execAsync('pm2 status');
            console.log(stdout);
        } catch (error) {
            console.log('⚠️ Error getting final PM2 status');
        }
        
        // Step 7: Summary
        console.log('\n🎉 Recovery Summary:');
        console.log('====================');
        console.log(`✅ Found and processed: ${Object.keys(foundBots).length} bot directories`);
        console.log(`✅ Successfully started: ${startResults.filter(r => r.success).length} bots`);
        console.log(`❌ Failed to start: ${startResults.filter(r => !r.success).length} bots`);
        console.log(`🔧 whatsapp-bot fixed: ${fixResult ? '✅' : '❌'}`);
        
        if (startResults.some(r => !r.success)) {
            console.log('\n⚠️ Failed bots:');
            startResults.filter(r => !r.success).forEach(r => {
                console.log(`   - ${r.botName}: ${r.error}`);
            });
        }
        
        console.log('\n📋 Next steps:');
        console.log('1. Check bot logs: pm2 logs');
        console.log('2. Monitor bots: pm2 monit');
        console.log('3. If QR codes needed, scan them');
        console.log('4. Test bot functionality');
        
    } catch (error) {
        console.error('❌ Error during recovery:', error);
    }
}

// Run the recovery
runRecovery(); 