const sheetsManager = require('./sheetsManager');
const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');

// Inisialisasi Google Sheets API
async function initializeGoogleSheets() {
    try {
        const credentialsPath = path.join(__dirname, 'credentials.json');
        const credentials = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
        
        const auth = new google.auth.JWT(
            credentials.client_email,
            null,
            credentials.private_key,
            ['https://www.googleapis.com/auth/spreadsheets']
        );

        await auth.authorize();
        const sheets = google.sheets({ version: 'v4', auth });
        
        sheetsManager.setSheetsInstance(sheets);
        console.log('✅ Google Sheets API berhasil diinisialisasi');
        return true;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        return false;
    }
}

async function debugOrderMenunggu() {
    try {
        console.log('🔍 DEBUG ORDER MENUNGGU\n');
        
        // Inisialisasi Google Sheets
        const sheetsInitialized = await initializeGoogleSheets();
        if (!sheetsInitialized) {
            console.error('❌ Gagal inisialisasi Google Sheets');
            return;
        }
        
        // Ambil semua data order
        const allOrders = await sheetsManager.getOrders('Data Order Driver 1');
        console.log(`📊 Total order di sheet: ${allOrders.length}\n`);
        
        // Filter order dengan status "Menunggu"
        const menungguOrders = allOrders.filter(order => {
            const status = (order[4] || '').toLowerCase();
            return status === 'menunggu';
        });
        
        console.log(`⏰ Order dengan status "Menunggu": ${menungguOrders.length}\n`);
        
        if (menungguOrders.length === 0) {
            console.log('❌ TIDAK ADA ORDER DENGAN STATUS "MENUNGGU"!');
            console.log('💡 Ini menjelaskan mengapa statistik menampilkan 0 order menunggu.');
            return;
        }
        
        // Tampilkan detail order menunggu
        console.log('📋 DETAIL ORDER MENUNGGU:');
        console.log('='.repeat(80));
        
        menungguOrders.forEach((order, index) => {
            console.log(`\nOrder ${index + 1}:`);
            console.log(`  A (ID): ${order[0] || 'KOSONG'}`);
            console.log(`  B (Alamat): ${order[1] || 'KOSONG'}`);
            console.log(`  C (Detail): ${order[2] || 'KOSONG'}`);
            console.log(`  D (Ongkir): ${order[3] || 'KOSONG'}`);
            console.log(`  E (Status): ${order[4] || 'KOSONG'}`);
            console.log(`  F (Driver Name): ${order[5] || 'KOSONG'}`);
            console.log(`  G (Driver ID): ${order[6] || 'KOSONG'}`);
            console.log(`  H (Waktu Klaim): ${order[7] || 'KOSONG'}`);
            console.log(`  I (Status Reminder): ${order[8] || 'KOSONG'}`);
            console.log(`  J (Note): ${order[9] || 'KOSONG'}`);
            console.log(`  K (Waktu Pembuatan): ${order[10] || 'KOSONG'}`);
            console.log('---');
        });
        
        // Cek tanggal hari ini
        const today = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
        console.log(`\n📅 Tanggal hari ini (WITA): ${today}`);
        
        // Test filter untuk order menunggu hari ini
        const todayMenungguOrders = menungguOrders.filter(order => {
            const waktuBuat = order[10]; // Kolom K - Waktu Pembuatan
            if (!waktuBuat) {
                console.log(`❌ Order ${order[0]} tidak memiliki Waktu Pembuatan`);
                return false;
            }
            
            // Parse tanggal dari waktu pembuatan
            const [datePart] = waktuBuat.split(' ');
            const [d, m, y] = datePart.split('/').map(Number);
            const orderDate = new Date(y, m - 1, d);
            const orderDateString = orderDate.toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
            
            console.log(`📅 Order ${order[0]}: ${waktuBuat} → ${orderDateString} vs ${today}`);
            
            return orderDateString === today;
        });
        
        console.log(`\n✅ Order menunggu untuk hari ini (${today}): ${todayMenungguOrders.length}`);
        
        // Kesimpulan
        console.log('\n📋 KESIMPULAN:');
        console.log('='.repeat(50));
        
        if (menungguOrders.length === 0) {
            console.log('❌ TIDAK ADA ORDER DENGAN STATUS "MENUNGGU" DI SHEET');
            console.log('💡 Statistik menampilkan 0 karena memang tidak ada order menunggu.');
        } else if (todayMenungguOrders.length === 0) {
            console.log('⚠️ Ada order menunggu, tapi bukan untuk hari ini');
            console.log(`   Total order menunggu: ${menungguOrders.length}`);
            console.log(`   Order menunggu hari ini: ${todayMenungguOrders.length}`);
        } else {
            console.log('✅ Ada order menunggu untuk hari ini');
            console.log(`   Total: ${todayMenungguOrders.length} order`);
        }
        
    } catch (error) {
        console.error('❌ Error dalam debug:', error);
    }
}

// Jalankan debug
debugOrderMenunggu(); 