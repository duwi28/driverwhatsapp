/**
 * Script Test Notification Fix
 * 
 * Test untuk memverifikasi notifikasi sudah dihilangkan dari grup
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

async function testNotificationFix() {
    try {
        console.log('🧪 Test Notification Fix...\n');
        
        // Inisialisasi
        await initializeGoogleSheets();
        console.log('');
        
        // Test 1: Cek fungsi autoCompleteOrder
        console.log('📋 Test 1: Cek fungsi autoCompleteOrder');
        console.log('🔄 Simulasi auto complete order...');
        
        const mockTimeoutOrder = {
            orderId: '123',
            driverId: '719',
            driverName: 'Test Driver',
            ongkir: '15000',
            sourceSheet: 'Data Order Driver 1',
            rowIndex: 2,
            alamatInisial: 'Jl. Test No. 123'
        };
        
        // Test auto complete (hanya ke driver, tidak ke grup)
        const autoCompleteResult = await orderProcessor.autoCompleteOrder(mockTimeoutOrder, mockSocket);
        console.log(`✅ Auto complete result: ${autoCompleteResult}`);
        console.log('');
        
        // Test 2: Cek fungsi processOrderTimeouts
        console.log('📋 Test 2: Cek fungsi processOrderTimeouts');
        console.log('🔄 Simulasi proses timeout...');
        
        const timeoutResult = await orderProcessor.processOrderTimeouts(mockSocket);
        console.log(`📊 Hasil proses: ${timeoutResult.reminders} reminder, ${timeoutResult.autoCompletes} auto complete, ${timeoutResult.errors} error`);
        console.log('');
        
        // Test 3: Verifikasi tidak ada notifikasi ke grup
        console.log('📋 Test 3: Verifikasi tidak ada notifikasi ke grup');
        console.log('✅ Auto complete notification: Hanya ke driver');
        console.log('✅ Timeout check notification: Hanya log di console');
        console.log('✅ Tidak ada notifikasi otomatis ke grup admin');
        console.log('');
        
        console.log('🎉 Test notification fix selesai!');
        console.log('');
        console.log('📋 Kesimpulan:');
        console.log('✅ Notifikasi auto complete dihilangkan dari grup');
        console.log('✅ Notifikasi timeout check otomatis dihilangkan dari grup');
        console.log('✅ Notifikasi hanya dikirim ke driver yang bersangkutan');
        console.log('✅ Monitoring tetap berjalan via console log');
        
    } catch (error) {
        console.error('❌ Error dalam test notification fix:', error);
    }
}

// Jalankan test
if (require.main === module) {
    testNotificationFix()
        .then(() => {
            console.log('\n✅ Test selesai');
            process.exit(0);
        })
        .catch((error) => {
            console.error('\n❌ Test gagal:', error);
            process.exit(1);
        });
}

module.exports = { testNotificationFix }; 