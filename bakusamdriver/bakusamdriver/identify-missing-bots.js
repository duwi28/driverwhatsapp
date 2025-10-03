/**
 * Identify Missing Bots
 * 
 * Script untuk mengidentifikasi bot yang hilang dan memulihkannya
 */

const { exec } = require('child_process');
const util = require('util');
const fs = require('fs');
const path = require('path');
const execAsync = util.promisify(exec);

console.log('🔍 Identify Missing Bots');
console.log('========================\n');

// Daftar bot yang seharusnya ada
const expectedBots = [
    'whatsapp-bot',
    'whatsapp-bot-admin', 
    'whatsapp-bot-driver',
    'whatsapp-customer',
    'bakusam-backend'
];

async function getCurrentPM2Status() {
    try {
        const { stdout } = await execAsync('pm2 status');
        return stdout;
    } catch (error) {
        console.log('❌ Error getting PM2 status:', error.message);
        return null;
    }
}

async function parsePM2Status(statusOutput) {
    if (!statusOutput) return [];
    
    const lines = statusOutput.split('\n');
    const runningBots = [];
    
    for (const line of lines) {
        // Parse PM2 table format
        if (line.includes('│') && !line.includes('┌') && !line.includes('└') && !line.includes('─')) {
            const parts = line.split('│').map(part => part.trim()).filter(part => part);
            if (parts.length >= 4) {
                const botInfo = {
                    id: parts[0],
                    name: parts[1],
                    status: parts[8],
                    uptime: parts[6],
                    restarts: parts[7],
                    memory: parts[10],
                    cpu: parts[9]
                };
                runningBots.push(botInfo);
            }
        }
    }
    
    return runningBots;
}

async function identifyMissingBots() {
    try {
        console.log('📊 Analyzing current PM2 status...\n');
        
        const statusOutput = await getCurrentPM2Status();
        if (!statusOutput) {
            console.log('❌ Cannot get PM2 status');
            return;
        }
        
        console.log('Current PM2 Status:');
        console.log(statusOutput);
        console.log('');
        
        const runningBots = await parsePM2Status(statusOutput);
        
        console.log('🔍 Bot Analysis:');
        console.log('================');
        
        // Check each expected bot
        const missingBots = [];
        const problematicBots = [];
        
        for (const expectedBot of expectedBots) {
            const runningBot = runningBots.find(bot => bot.name === expectedBot);
            
            if (!runningBot) {
                console.log(`❌ MISSING: ${expectedBot}`);
                missingBots.push(expectedBot);
            } else {
                const restarts = parseInt(runningBot.restarts) || 0;
                const status = runningBot.status;
                
                if (restarts > 100 || status !== 'online') {
                    console.log(`⚠️ PROBLEMATIC: ${expectedBot} (Status: ${status}, Restarts: ${restarts})`);
                    problematicBots.push({ name: expectedBot, ...runningBot });
                } else {
                    console.log(`✅ RUNNING: ${expectedBot} (Status: ${status}, Restarts: ${restarts})`);
                }
            }
        }
        
        console.log('');
        console.log('📈 Summary:');
        console.log(`   Total expected bots: ${expectedBots.length}`);
        console.log(`   Currently running: ${runningBots.length}`);
        console.log(`   Missing bots: ${missingBots.length}`);
        console.log(`   Problematic bots: ${problematicBots.length}`);
        
        return { missingBots, problematicBots, runningBots };
        
    } catch (error) {
        console.error('❌ Error identifying missing bots:', error);
        return null;
    }
}

async function checkBotDirectories() {
    console.log('\n📁 Checking Bot Directories:');
    console.log('============================');
    
    const botDirectories = [
        '/root/bakusam-driver2',
        '/root/bakusam-admin',
        '/root/bakusam-customer',
        '/root/bakusam-backend'
    ];
    
    for (const dir of botDirectories) {
        try {
            if (fs.existsSync(dir)) {
                const files = fs.readdirSync(dir);
                const hasIndex = files.includes('index.js');
                const hasEcosystem = files.includes('ecosystem.config.js');
                const hasPackage = files.includes('package.json');
                
                console.log(`✅ ${dir}:`);
                console.log(`   - index.js: ${hasIndex ? '✅' : '❌'}`);
                console.log(`   - ecosystem.config.js: ${hasEcosystem ? '✅' : '❌'}`);
                console.log(`   - package.json: ${hasPackage ? '✅' : '❌'}`);
            } else {
                console.log(`❌ ${dir}: Directory not found`);
            }
        } catch (error) {
            console.log(`❌ ${dir}: Error checking directory`);
        }
    }
}

async function generateRecoveryPlan(missingBots, problematicBots) {
    console.log('\n🔧 Recovery Plan:');
    console.log('=================');
    
    if (missingBots.length > 0) {
        console.log('\n🚨 MISSING BOTS TO RESTORE:');
        for (const bot of missingBots) {
            console.log(`   - ${bot}`);
        }
        
        console.log('\n📋 Recovery Commands:');
        console.log('1. Navigate to bot directory:');
        for (const bot of missingBots) {
            let dir = '';
            switch (bot) {
                case 'whatsapp-bot':
                    dir = '/root/bakusam-driver2';
                    break;
                case 'whatsapp-bot-admin':
                    dir = '/root/bakusam-admin';
                    break;
                case 'whatsapp-bot-driver':
                    dir = '/root/bakusam-driver';
                    break;
                case 'whatsapp-customer':
                    dir = '/root/bakusam-customer';
                    break;
                case 'bakusam-backend':
                    dir = '/root/bakusam-backend';
                    break;
            }
            console.log(`   cd ${dir}`);
            console.log(`   pm2 start ecosystem.config.js`);
        }
    }
    
    if (problematicBots.length > 0) {
        console.log('\n⚠️ PROBLEMATIC BOTS TO FIX:');
        for (const bot of problematicBots) {
            console.log(`   - ${bot.name} (Restarts: ${bot.restarts}, Status: ${bot.status})`);
        }
        
        console.log('\n📋 Fix Commands:');
        console.log('1. Restart problematic bots:');
        for (const bot of problematicBots) {
            console.log(`   pm2 restart ${bot.name}`);
        }
        console.log('\n2. If still problematic, restart with clean session:');
        for (const bot of problematicBots) {
            console.log(`   pm2 stop ${bot.name}`);
            console.log(`   pm2 delete ${bot.name}`);
            console.log(`   cd /path/to/${bot.name}`);
            console.log(`   pm2 start ecosystem.config.js`);
        }
    }
    
    if (missingBots.length === 0 && problematicBots.length === 0) {
        console.log('✅ All bots are running normally!');
    }
}

async function autoRecoverBots(missingBots, problematicBots) {
    console.log('\n🔄 Auto Recovery Process:');
    console.log('=========================');
    
    if (missingBots.length === 0 && problematicBots.length === 0) {
        console.log('✅ No recovery needed');
        return;
    }
    
    // Fix problematic bots first
    for (const bot of problematicBots) {
        try {
            console.log(`🔄 Restarting problematic bot: ${bot.name}`);
            await execAsync(`pm2 restart ${bot.name}`);
            console.log(`✅ ${bot.name} restarted`);
        } catch (error) {
            console.log(`❌ Error restarting ${bot.name}:`, error.message);
        }
    }
    
    // For missing bots, we need to know their directories
    console.log('\n💡 For missing bots, please run these commands manually:');
    for (const bot of missingBots) {
        console.log(`\n📁 To restore ${bot}:`);
        console.log(`1. Find the directory for ${bot}`);
        console.log(`2. cd /path/to/${bot}-directory`);
        console.log(`3. pm2 start ecosystem.config.js`);
    }
}

async function runAnalysis() {
    try {
        // Step 1: Identify missing and problematic bots
        const analysis = await identifyMissingBots();
        if (!analysis) return;
        
        // Step 2: Check bot directories
        await checkBotDirectories();
        
        // Step 3: Generate recovery plan
        await generateRecoveryPlan(analysis.missingBots, analysis.problematicBots);
        
        // Step 4: Ask user if they want auto recovery
        console.log('\n🤔 Do you want to:');
        console.log('1. Auto-recover problematic bots (restart them)');
        console.log('2. Manual recovery (follow the commands above)');
        console.log('3. Just show analysis (no action)');
        
        // For now, just show the analysis
        console.log('\n💡 Run this script again with --auto flag for automatic recovery');
        
    } catch (error) {
        console.error('❌ Error during analysis:', error);
    }
}

// Check command line arguments
const args = process.argv.slice(2);
if (args.includes('--auto')) {
    // Auto recovery mode
    identifyMissingBots().then(analysis => {
        if (analysis) {
            autoRecoverBots(analysis.missingBots, analysis.problematicBots);
        }
    });
} else {
    // Analysis mode
    runAnalysis();
} 