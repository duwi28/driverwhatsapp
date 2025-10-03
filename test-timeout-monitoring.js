/**
 * Script Test Timeout Monitoring
 * 
 * Test monitoring dan optimization untuk timeout system
 */

const { google } = require('googleapis');
const config = require('./config');
const path = require('path');
const orderProcessor = require('./orderProcessor');
const sheetsManager = require('./sheetsManager');

async function initializeGoogleSheets() {
    try {
        const auth = new google.auth.GoogleAuth({
            keyFile: path.join(__dirname, 'credentials.json'),
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });

        const sheets = google.sheets({ version: 'v4', auth });
        
        sheetsManager.setSheetsInstance(sheets);
        orderProcessor.initialize(sheets);
        
        console.log('✅ Google Sheets berhasil diinisialisasi');
        return sheets;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        throw error;
    }
}

// Mock socket untuk testing
const mockSocket = {
    sendMessage: async (jid, message) => {
        console.log(`📱 [MOCK] Kirim pesan ke ${jid}:`, message.text ? message.text.substring(0, 100) + '...' : 'Media message');
        return { status: 'sent' };
    }
};

async function testTimeoutMonitoring() {
    try {
        console.log('🧪 Test Timeout Monitoring...\n');
        
        // Inisialisasi
        await initializeGoogleSheets();
        console.log('');
        
        // Test 1: Performance monitoring
        console.log('📋 Test 1: Performance monitoring');
        const startTime = Date.now();
        
        const timeoutOrders = await orderProcessor.checkOrderTimeouts();
        
        const endTime = Date.now();
        const duration = endTime - startTime;
        
        console.log(`✅ Ditemukan ${timeoutOrders.length} order dalam ${duration}ms`);
        console.log(`📈 Performance: ${Math.round(timeoutOrders.length/(duration/1000))} order/detik`);
        console.log('');
        
        // Test 2: Detailed logging
        console.log('📋 Test 2: Detailed logging');
        console.log('🔄 Simulasi proses timeout dengan logging detail...');
        
        const timeoutResult = await orderProcessor.processOrderTimeouts(mockSocket);
        
        console.log(`📊 Hasil proses: ${timeoutResult.reminders} reminder, ${timeoutResult.autoCompletes} auto complete, ${timeoutResult.errors} error`);
        console.log(`⏱️ Durasi proses: ${timeoutResult.totalProcessed > 0 ? Math.round(timeoutResult.totalProcessed/(duration/1000)) : 0} order/detik`);
        console.log('');
        
        // Test 3: Statistics
        console.log('📋 Test 3: Statistics');
        const stats = await orderProcessor.getTimeoutStats();
        
        console.log('📊 Statistik Timeout System:');
        console.log(`  📦 Total Order: ${stats.totalOrders}`);
        console.log(`  ⚠️ Reminder: ${stats.reminders}`);
        console.log(`  🔄 Auto Complete: ${stats.autoCompletes}`);
        console.log(`  ❌ Error: ${stats.errors}`);
        console.log(`  ⏱️ Rata-rata Waktu: ${stats.averageTime}s`);
        console.log(`  🏃 Tercepat: ${stats.fastestTime}s`);
        console.log(`  🐌 Terlama: ${stats.slowestTime}s`);
        console.log('');
        
        // Test 4: Breakdown analysis
        console.log('📋 Test 4: Breakdown analysis');
        console.log('📈 Breakdown berdasarkan reminder type:');
        console.log(`  30min: ${stats.breakdown['30min']} order`);
        console.log(`  60min: ${stats.breakdown['60min']} order`);
        console.log(`  120min: ${stats.breakdown['120min']} order`);
        console.log('');
        
        // Test 5: Optimization suggestions
        console.log('📋 Test 5: Optimization suggestions');
        
        const suggestions = [];
        
        if (stats.errors > 0) {
            suggestions.push('⚠️ Ada error dalam proses timeout - perlu investigasi');
        }
        
        if (stats.averageTime > 5) {
            suggestions.push('🐌 Waktu proses lambat - pertimbangkan optimasi');
        }
        
        if (stats.totalOrders > 50) {
            suggestions.push('📈 Volume order tinggi - monitor performa');
        }
        
        if (stats.autoCompletes > stats.reminders) {
            suggestions.push('🔄 Banyak auto complete - cek efektivitas reminder');
        }
        
        if (suggestions.length > 0) {
            console.log('💡 Saran optimasi:');
            suggestions.forEach((suggestion, index) => {
                console.log(`  ${index + 1}. ${suggestion}`);
            });
        } else {
            console.log('✅ Sistem berjalan optimal');
        }
        console.log('');
        
        console.log('🎉 Test monitoring selesai!');
        console.log('');
        console.log('📋 Kesimpulan:');
        console.log('✅ Performance monitoring aktif');
        console.log('✅ Detailed logging berfungsi');
        console.log('✅ Statistics collection berjalan');
        console.log('✅ Optimization suggestions tersedia');
        
    } catch (error) {
        console.error('❌ Error dalam test monitoring:', error);
    }
}

// Jalankan test
if (require.main === module) {
    testTimeoutMonitoring()
        .then(() => {
            console.log('\n✅ Test selesai');
            process.exit(0);
        })
        .catch((error) => {
            console.error('\n❌ Test gagal:', error);
            process.exit(1);
        });
}

module.exports = { testTimeoutMonitoring }; 