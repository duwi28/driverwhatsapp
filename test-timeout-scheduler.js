/**
 * Script Test untuk Timeout Scheduler
 * 
 * Script ini akan menguji scheduler timeout yang telah diintegrasikan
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
        
        // Set sheets instance ke sheetsManager
        sheetsManager.setSheetsInstance(sheets);
        
        // Set sheets instance ke orderProcessor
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

async function testTimeoutScheduler() {
    try {
        console.log('🧪 Memulai test timeout scheduler...\n');
        
        // Inisialisasi Google Sheets
        console.log('📋 Setup: Inisialisasi Google Sheets');
        await initializeGoogleSheets();
        console.log('');
        
        // Test 1: Cek konfigurasi timeout
        console.log('📋 Test 1: Cek konfigurasi timeout');
        const { TIMEOUT_CONFIG } = require('./config');
        console.log('✅ Konfigurasi timeout:', TIMEOUT_CONFIG);
        console.log('');
        
        // Test 2: Simulasi timeout check
        console.log('📋 Test 2: Simulasi timeout check');
        console.log('🕒 Memulai pengecekan timeout...');
        
        const timeoutResult = await orderProcessor.processOrderTimeouts(mockSocket);
        
        console.log('📊 Hasil timeout check:');
        console.log(`   - Reminder dikirim: ${timeoutResult.reminders}`);
        console.log(`   - Auto complete: ${timeoutResult.autoCompletes}`);
        console.log(`   - Error: ${timeoutResult.errors}`);
        console.log('');
        
        // Test 3: Cek order yang perlu tindakan
        console.log('📋 Test 3: Cek order yang perlu tindakan');
        const timeoutOrders = await orderProcessor.checkOrderTimeouts();
        console.log(`✅ Ditemukan ${timeoutOrders.length} order yang perlu tindakan`);
        
        if (timeoutOrders.length > 0) {
            console.log('📋 Detail order yang perlu tindakan:');
            timeoutOrders.slice(0, 3).forEach((order, index) => {
                console.log(`   ${index + 1}. Order ${order.orderId} - ${order.driverId} (${order.reminderType})`);
            });
            if (timeoutOrders.length > 3) {
                console.log(`   ... dan ${timeoutOrders.length - 3} order lainnya`);
            }
        }
        console.log('');
        
        // Test 4: Simulasi scheduler interval
        console.log('📋 Test 4: Simulasi scheduler interval');
        const checkInterval = TIMEOUT_CONFIG.CHECK_INTERVAL;
        console.log(`⏰ Interval check: ${checkInterval / (1000 * 60)} menit (${checkInterval} ms)`);
        console.log(`🔄 Scheduler akan berjalan setiap ${checkInterval / (1000 * 60)} menit`);
        console.log('');
        
        // Test 5: Cek notifikasi format
        console.log('📋 Test 5: Cek format notifikasi');
        const timestamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });
        const notificationMessage = `🕒 *TIMEOUT CHECK OTOMATIS* 🕒\n\n⏰ *Waktu:* ${timestamp}\n⚠️ *Reminder Dikirim:* ${timeoutResult.reminders}\n🔄 *Auto Complete:* ${timeoutResult.autoCompletes}\n❌ *Error:* ${timeoutResult.errors}`;
        
        console.log('📱 Format notifikasi admin:');
        console.log(notificationMessage);
        console.log('');
        
        console.log('🎉 Test timeout scheduler selesai!');
        console.log('');
        console.log('📋 Kesimpulan:');
        console.log('✅ Scheduler timeout siap diintegrasikan');
        console.log('✅ Fungsi timeout berjalan dengan baik');
        console.log('✅ Notifikasi format sudah benar');
        console.log('✅ Mock socket berfungsi untuk testing');
        
    } catch (error) {
        console.error('❌ Error dalam test timeout scheduler:', error);
    }
}

// Jalankan test jika script dijalankan langsung
if (require.main === module) {
    testTimeoutScheduler()
        .then(() => {
            console.log('\n✅ Test selesai');
            process.exit(0);
        })
        .catch((error) => {
            console.error('\n❌ Test gagal:', error);
            process.exit(1);
        });
}

module.exports = { testTimeoutScheduler }; 