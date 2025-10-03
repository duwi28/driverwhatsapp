/**
 * Script Test untuk Sistem Timeout Order
 * 
 * Script ini akan menguji fungsi-fungsi timeout yang telah diimplementasi
 */

const orderProcessor = require('./orderProcessor');
const sheetsManager = require('./sheetsManager');
const { google } = require('googleapis');
const config = require('./config');
const path = require('path');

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

async function testTimeoutSystem() {
    try {
        console.log('🧪 Memulai test sistem timeout...\n');
        
        // Inisialisasi Google Sheets terlebih dahulu
        console.log('📋 Setup: Inisialisasi Google Sheets');
        await initializeGoogleSheets();
        console.log('');
        
        // Test 1: Cek order timeout
        console.log('📋 Test 1: Cek order timeout');
        const timeoutResult = await orderProcessor.checkTimeoutOrders();
        console.log('✅ Hasil cek timeout:', timeoutResult);
        console.log('');
        
        // Test 2: Cek parse waktu klaim
        console.log('📋 Test 2: Parse waktu klaim');
        const testTimes = [
            '22/06/2025 09:30:00',
            '22/06/2025 10:00:00',
            '22/06/2025 11:00:00',
            'invalid time',
            ''
        ];
        
        testTimes.forEach(timeStr => {
            const parsed = orderProcessor.parseClaimTime(timeStr);
            console.log(`"${timeStr}" -> ${parsed ? parsed.toLocaleString('id-ID') : 'null'}`);
        });
        console.log('');
        
        // Test 3: Cek reminder type
        console.log('📋 Test 3: Tentukan jenis reminder');
        const testCases = [
            { duration: 25, status: 'none' },
            { duration: 35, status: 'none' },
            { duration: 65, status: '30min' },
            { duration: 125, status: '60min' },
            { duration: 125, status: 'completed' }
        ];
        
        testCases.forEach(testCase => {
            const reminderType = orderProcessor.getReminderType(testCase.duration, testCase.status);
            console.log(`${testCase.duration} menit, status: ${testCase.status} -> ${reminderType || 'none'}`);
        });
        console.log('');
        
        // Test 4: Cek order yang diklaim dengan waktu
        console.log('📋 Test 4: Cek order yang diklaim');
        const claimedOrders1 = await sheetsManager.getClaimedOrdersWithTime('Data Order Driver 1');
        const claimedOrders2 = await sheetsManager.getClaimedOrdersWithTime('Data Order Driver 2');
        
        console.log(`Data Order Driver 1: ${claimedOrders1.length} order diklaim`);
        console.log(`Data Order Driver 2: ${claimedOrders2.length} order diklaim`);
        
        if (claimedOrders1.length > 0) {
            console.log('Contoh order Driver 1:', claimedOrders1[0]);
        }
        if (claimedOrders2.length > 0) {
            console.log('Contoh order Driver 2:', claimedOrders2[0]);
        }
        console.log('');
        
        // Test 5: Cek struktur data order
        console.log('📋 Test 5: Cek struktur data order');
        const orders1 = await sheetsManager.getOrders('Data Order Driver 1');
        const orders2 = await sheetsManager.getOrders('Data Order Driver 2');
        
        console.log(`Data Order Driver 1: ${orders1.length} baris, ${orders1[0] ? orders1[0].length : 0} kolom`);
        console.log(`Data Order Driver 2: ${orders2.length} baris, ${orders2[0] ? orders2[0].length : 0} kolom`);
        
        if (orders1.length > 0) {
            console.log('Struktur kolom Driver 1:');
            console.log('A: Order ID');
            console.log('B: Alamat Inisial');
            console.log('C: Alamat Lengkap');
            console.log('D: Ongkir');
            console.log('E: Status');
            console.log('F: Nama Driver');
            console.log('G: ID Driver');
            console.log('H: Waktu Klaim');
            console.log('I: Status Reminder');
            console.log('J: Note');
        }
        console.log('');
        
        // Test 6: Cek konfigurasi timeout
        console.log('📋 Test 6: Cek konfigurasi timeout');
        const { TIMEOUT_CONFIG, REMINDER_MESSAGES } = require('./config');
        console.log('Konfigurasi timeout:', TIMEOUT_CONFIG);
        console.log('Template pesan reminder tersedia:', Object.keys(REMINDER_MESSAGES));
        console.log('');
        
        console.log('🎉 Test sistem timeout selesai!');
        
    } catch (error) {
        console.error('❌ Error dalam test timeout:', error);
    }
}

// Jalankan test jika script dijalankan langsung
if (require.main === module) {
    testTimeoutSystem()
        .then(() => {
            console.log('\n✅ Test selesai');
            process.exit(0);
        })
        .catch((error) => {
            console.error('\n❌ Test gagal:', error);
            process.exit(1);
        });
}

module.exports = { testTimeoutSystem }; 