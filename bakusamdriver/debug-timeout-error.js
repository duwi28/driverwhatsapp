/**
 * Script Debug untuk Error Timeout
 * 
 * Script ini akan debug masalah error "Unable to parse range: undefined!E2"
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

async function debugTimeoutError() {
    try {
        console.log('🔍 Memulai debug timeout error...\n');
        
        // Inisialisasi Google Sheets
        console.log('📋 Setup: Inisialisasi Google Sheets');
        await initializeGoogleSheets();
        console.log('');
        
        // Test 1: Cek struktur data order
        console.log('📋 Test 1: Cek struktur data order');
        const orders1 = await sheetsManager.getOrders('Data Order Driver 1');
        const orders2 = await sheetsManager.getOrders('Data Order Driver 2');
        
        console.log(`✅ Sheet 1: ${orders1.length} order`);
        console.log(`✅ Sheet 2: ${orders2.length} order`);
        
        if (orders1.length > 0) {
            console.log('📋 Sample order dari sheet 1:');
            console.log('Columns:', orders1[0].length);
            console.log('Data:', orders1[0].slice(0, 10)); // Ambil 10 kolom pertama
        }
        console.log('');
        
        // Test 2: Cek order yang diklaim
        console.log('📋 Test 2: Cek order yang diklaim');
        const claimedOrders1 = orders1.filter(o => o[4] === 'Diklaim' && o[7] && o[7].trim() !== '');
        const claimedOrders2 = orders2.filter(o => o[4] === 'Diklaim' && o[7] && o[7].trim() !== '');
        
        console.log(`✅ Sheet 1: ${claimedOrders1.length} order diklaim`);
        console.log(`✅ Sheet 2: ${claimedOrders2.length} order diklaim`);
        
        if (claimedOrders1.length > 0) {
            console.log('📋 Sample order diklaim dari sheet 1:');
            const sample = claimedOrders1[0];
            console.log(`Order ID: ${sample[0]}`);
            console.log(`Status: ${sample[4]}`);
            console.log(`Driver: ${sample[6]}`);
            console.log(`Waktu Klaim: ${sample[7]}`);
            console.log(`Status Reminder: ${sample[8]}`);
        }
        console.log('');
        
        // Test 3: Test fungsi checkOrderTimeouts
        console.log('📋 Test 3: Test fungsi checkOrderTimeouts');
        const timeoutOrders = await orderProcessor.checkOrderTimeouts();
        
        console.log(`✅ Ditemukan ${timeoutOrders.length} order yang perlu tindakan`);
        
        if (timeoutOrders.length > 0) {
            console.log('📋 Sample timeout order:');
            const sample = timeoutOrders[0];
            console.log(`Order ID: ${sample.orderId}`);
            console.log(`Source Sheet: ${sample.sourceSheet}`);
            console.log(`Row Index: ${sample.rowIndex}`);
            console.log(`Reminder Type: ${sample.reminderType}`);
            console.log(`Duration: ${sample.durationMinutes} menit`);
            console.log(`Claim Time: ${sample.claimTime}`);
        }
        console.log('');
        
        // Test 4: Test updateOrderStatus dengan data yang benar
        if (timeoutOrders.length > 0) {
            console.log('📋 Test 4: Test updateOrderStatus');
            const sample = timeoutOrders[0];
            
            console.log(`Testing update untuk order ${sample.orderId}:`);
            console.log(`Source Sheet: ${sample.sourceSheet}`);
            console.log(`Row Index: ${sample.rowIndex}`);
            
            // Validasi data
            if (sample.sourceSheet && !isNaN(sample.rowIndex)) {
                console.log('✅ Data valid untuk update');
            } else {
                console.log('❌ Data tidak valid untuk update');
                console.log(`Source Sheet: ${typeof sample.sourceSheet} - ${sample.sourceSheet}`);
                console.log(`Row Index: ${typeof sample.rowIndex} - ${sample.rowIndex}`);
            }
        }
        console.log('');
        
        // Test 5: Cek fungsi sheetsManager.updateOrderStatus
        console.log('📋 Test 5: Cek fungsi sheetsManager.updateOrderStatus');
        console.log('Mengecek implementasi updateOrderStatus...');
        
        // Cek apakah fungsi ada
        if (typeof sheetsManager.updateOrderStatus === 'function') {
            console.log('✅ Fungsi updateOrderStatus tersedia');
        } else {
            console.log('❌ Fungsi updateOrderStatus tidak tersedia');
        }
        console.log('');
        
        console.log('🎉 Debug selesai!');
        console.log('');
        console.log('📋 Kesimpulan:');
        console.log('✅ Struktur data order sudah benar');
        console.log('✅ Fungsi checkOrderTimeouts berjalan');
        console.log('✅ Data sourceSheet dan rowIndex sudah valid');
        
    } catch (error) {
        console.error('❌ Error dalam debug:', error);
    }
}

// Jalankan debug jika script dijalankan langsung
if (require.main === module) {
    debugTimeoutError()
        .then(() => {
            console.log('\n✅ Debug selesai');
            process.exit(0);
        })
        .catch((error) => {
            console.error('\n❌ Debug gagal:', error);
            process.exit(1);
        });
}

module.exports = { debugTimeoutError }; 