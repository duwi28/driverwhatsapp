/**
 * Server Status Checker
 * 
 * Script untuk mengecek status server dan memberikan diagnosis lengkap
 */

const { exec } = require('child_process');
const util = require('util');
const fs = require('fs');
const path = require('path');
const execAsync = util.promisify(exec);

console.log('🔍 Server Status Checker');
console.log('========================\n');

async function checkSystemResources() {
    try {
        console.log('💻 System Resources Check');
        console.log('-------------------------');
        
        // Check disk space
        const { stdout: diskSpace } = await execAsync('df -h');
        console.log('💾 Disk Space:');
        console.log(diskSpace);
        
        // Check memory
        const { stdout: memory } = await execAsync('free -h');
        console.log('🧠 Memory Usage:');
        console.log(memory);
        
        // Check CPU load
        const { stdout: cpuLoad } = await execAsync('uptime');
        console.log('⚡ CPU Load:');
        console.log(cpuLoad);
        
        // Check running processes
        const { stdout: processes } = await execAsync('ps aux | grep -E "(node|pm2)" | head -5');
        console.log('🔄 Node/PM2 Processes:');
        console.log(processes || 'No Node/PM2 processes found');
        
    } catch (error) {
        console.log('❌ Error checking system resources:', error.message);
    }
}

async function checkPM2Status() {
    try {
        console.log('\n📊 PM2 Status Check');
        console.log('-------------------');
        
        const { stdout } = await execAsync('pm2 status');
        console.log(stdout);
        
        // Parse PM2 output to count processes
        const lines = stdout.split('\n');
        const processLines = lines.filter(line => line.includes('│') && !line.includes('┌') && !line.includes('└') && !line.includes('─'));
        
        console.log(`\n📈 Summary: ${processLines.length} PM2 processes found`);
        
        return processLines.length;
        
    } catch (error) {
        console.log('❌ PM2 not running or error:', error.message);
        return 0;
    }
}

async function checkBotFiles() {
    try {
        console.log('\n📁 Bot Files Check');
        console.log('------------------');
        
        const requiredFiles = [
            'index.js',
            'ecosystem.config.js',
            'package.json',
            'config.js',
            'credentials.json'
        ];
        
        const optionalFiles = [
            'auth_info_baileys',
            'logs',
            'node_modules'
        ];
        
        console.log('✅ Required files:');
        for (const file of requiredFiles) {
            const filePath = path.join(__dirname, file);
            if (fs.existsSync(filePath)) {
                const stats = fs.statSync(filePath);
                const size = stats.isDirectory() ? 'DIR' : `${(stats.size / 1024).toFixed(2)} KB`;
                console.log(`   ✅ ${file} (${size})`);
            } else {
                console.log(`   ❌ ${file} (MISSING)`);
            }
        }
        
        console.log('\n📂 Optional files:');
        for (const file of optionalFiles) {
            const filePath = path.join(__dirname, file);
            if (fs.existsSync(filePath)) {
                const stats = fs.statSync(filePath);
                const size = stats.isDirectory() ? 'DIR' : `${(stats.size / 1024).toFixed(2)} KB`;
                console.log(`   ✅ ${file} (${size})`);
            } else {
                console.log(`   ⚠️ ${file} (not found)`);
            }
        }
        
    } catch (error) {
        console.log('❌ Error checking bot files:', error.message);
    }
}

async function checkNetworkStatus() {
    try {
        console.log('\n🌐 Network Status Check');
        console.log('----------------------');
        
        // Check internet connectivity
        try {
            await execAsync('ping -c 1 8.8.8.8');
            console.log('✅ Internet connectivity: OK');
        } catch (error) {
            console.log('❌ Internet connectivity: FAILED');
        }
        
        // Check DNS
        try {
            await execAsync('nslookup google.com');
            console.log('✅ DNS resolution: OK');
        } catch (error) {
            console.log('❌ DNS resolution: FAILED');
        }
        
        // Check open ports
        try {
            const { stdout } = await execAsync('netstat -tlnp | grep :80');
            console.log('🌐 Web server port 80:', stdout ? 'OPEN' : 'CLOSED');
        } catch (error) {
            console.log('🌐 Web server port 80: CLOSED');
        }
        
    } catch (error) {
        console.log('❌ Error checking network status:', error.message);
    }
}

async function checkRecentLogs() {
    try {
        console.log('\n📋 Recent Logs Check');
        console.log('--------------------');
        
        // Check PM2 logs
        try {
            const { stdout } = await execAsync('pm2 logs --lines 10 --nostream');
            console.log('📊 Recent PM2 logs:');
            console.log(stdout);
        } catch (error) {
            console.log('⚠️ No PM2 logs available');
        }
        
        // Check system logs
        try {
            const { stdout } = await execAsync('tail -n 10 /var/log/syslog 2>/dev/null || tail -n 10 /var/log/messages 2>/dev/null || echo "No system logs available"');
            console.log('\n📋 Recent system logs:');
            console.log(stdout);
        } catch (error) {
            console.log('⚠️ No system logs available');
        }
        
    } catch (error) {
        console.log('❌ Error checking logs:', error.message);
    }
}

async function generateRecommendations(pm2ProcessCount) {
    console.log('\n💡 Recommendations');
    console.log('------------------');
    
    if (pm2ProcessCount === 0) {
        console.log('🚨 CRITICAL: No PM2 processes running!');
        console.log('   → Run: node quick-restore-bots.js');
        console.log('   → Or: pm2 start ecosystem.config.js');
    } else if (pm2ProcessCount < 1) {
        console.log('⚠️ WARNING: Few PM2 processes running');
        console.log('   → Check if all bots are started');
        console.log('   → Run: pm2 status');
    } else {
        console.log('✅ PM2 processes are running');
    }
    
    // Check for common issues
    const ecosystemPath = path.join(__dirname, 'ecosystem.config.js');
    if (!fs.existsSync(ecosystemPath)) {
        console.log('❌ Missing ecosystem.config.js');
        console.log('   → Run: node quick-restore-bots.js');
    }
    
    const authFolder = path.join(__dirname, 'auth_info_baileys');
    if (!fs.existsSync(authFolder)) {
        console.log('⚠️ No WhatsApp session found');
        console.log('   → Bot will need QR code scan');
    }
    
    console.log('\n🔧 Quick Fix Commands:');
    console.log('1. Restore bots: node quick-restore-bots.js');
    console.log('2. Check status: pm2 status');
    console.log('3. View logs: pm2 logs');
    console.log('4. Monitor: pm2 monit');
    console.log('5. Restart all: pm2 restart all');
}

async function runFullCheck() {
    try {
        console.log('🔍 Starting comprehensive server check...\n');
        
        // Check system resources
        await checkSystemResources();
        
        // Check PM2 status
        const pm2ProcessCount = await checkPM2Status();
        
        // Check bot files
        await checkBotFiles();
        
        // Check network status
        await checkNetworkStatus();
        
        // Check recent logs
        await checkRecentLogs();
        
        // Generate recommendations
        await generateRecommendations(pm2ProcessCount);
        
        console.log('\n✅ Server status check completed!');
        
    } catch (error) {
        console.error('❌ Error during server check:', error);
    }
}

// Run the check
runFullCheck(); 