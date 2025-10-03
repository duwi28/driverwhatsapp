const { StatisticsManager } = require('./statisticsManager');
const sheetsManager = require('./sheetsManager');
const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');

// Buat instance StatisticsManager
const statisticsManager = new StatisticsManager();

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

async function debugStatsData() {
    try {
        console.log('🔍 DEBUG STATISTIK DATA\n');
        
        // Inisialisasi Google Sheets
        const sheetsInitialized = await initializeGoogleSheets();
        if (!sheetsInitialized) {
            console.error('❌ Gagal inisialisasi Google Sheets');
            return;
        }
        
        statisticsManager.initialize(sheetsManager);
        
        // 1. Ambil semua data order
        console.log('📊 1. MENGAMBIL SEMUA DATA ORDER:');
        console.log('='.repeat(60));
        
        const allOrders = await sheetsManager.getOrders('Data Order Driver 1');
        console.log(`Total order di sheet: ${allOrders.length}`);
        
        if (allOrders.length === 0) {
            console.log('❌ Tidak ada order di sheet!');
            return;
        }
        
        // 2. Tampilkan 5 order terbaru
        console.log('\n📋 2. 5 ORDER TERBARU:');
        console.log('='.repeat(60));
        
        const recentOrders = allOrders.slice(-5);
        recentOrders.forEach((order, index) => {
            console.log(`Order ${index + 1}:`);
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
            console.log('---');
        });
        
        // 3. Analisis waktu klaim
        console.log('\n🕐 3. ANALISIS WAKTU KLAIM:');
        console.log('='.repeat(60));
        
        const ordersWithClaimTime = allOrders.filter(order => order[7]);
        const ordersWithoutClaimTime = allOrders.filter(order => !order[7]);
        
        console.log(`Order dengan waktu klaim: ${ordersWithClaimTime.length}`);
        console.log(`Order tanpa waktu klaim: ${ordersWithoutClaimTime.length}`);
        
        if (ordersWithClaimTime.length > 0) {
            console.log('\n📅 Contoh waktu klaim:');
            ordersWithClaimTime.slice(0, 3).forEach((order, index) => {
                console.log(`  ${index + 1}. "${order[7]}"`);
                
                // Coba parse tanggal
                try {
                    const claimDate = new Date(order[7]);
                    const orderDateString = claimDate.toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
                    console.log(`     Parsed: ${orderDateString}`);
                    console.log(`     Valid: ${!isNaN(claimDate.getTime()) ? '✅' : '❌'}`);
                } catch (error) {
                    console.log(`     Parse Error: ${error.message}`);
                }
            });
        }
        
        // 4. Cek tanggal hari ini
        console.log('\n📅 4. TANGGAL HARI INI:');
        console.log('='.repeat(60));
        
        const today = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
        console.log(`Tanggal hari ini (WITA): ${today}`);
        
        // 5. Filter order untuk hari ini
        console.log('\n🔍 5. FILTER ORDER HARI INI:');
        console.log('='.repeat(60));
        
        const todayOrders = allOrders.filter(order => {
            const claimTime = order[7];
            if (!claimTime) return false;
            
            try {
                const claimDate = new Date(claimTime);
                const orderDateString = claimDate.toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
                return orderDateString === today;
            } catch (error) {
                return false;
            }
        });
        
        console.log(`Order hari ini (${today}): ${todayOrders.length}`);
        
        if (todayOrders.length > 0) {
            console.log('\n📋 Detail order hari ini:');
            todayOrders.forEach((order, index) => {
                console.log(`  ${index + 1}. ID: ${order[0]}, Status: ${order[4]}, Driver: ${order[6]}, Waktu: ${order[7]}`);
            });
        }
        
        // 6. Cek format tanggal yang berbeda
        console.log('\n🔄 6. CEK FORMAT TANGGAL ALTERNATIF:');
        console.log('='.repeat(60));
        
        // Coba format DD/MM/YYYY
        const todayDDMMYYYY = new Date().toLocaleDateString('id-ID', { 
            timeZone: 'Asia/Makassar',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
        console.log(`Format DD/MM/YYYY: ${todayDDMMYYYY}`);
        
        // Coba format D/M/YYYY
        const todayDMYYYY = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
        console.log(`Format D/M/YYYY: ${todayDMYYYY}`);
        
        // Test filter dengan format yang berbeda
        const todayOrdersAlt = allOrders.filter(order => {
            const claimTime = order[7];
            if (!claimTime) return false;
            
            try {
                const claimDate = new Date(claimTime);
                const orderDateString = claimDate.toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
                return orderDateString === todayDDMMYYYY || orderDateString === todayDMYYYY;
            } catch (error) {
                return false;
            }
        });
        
        console.log(`Order dengan format alternatif: ${todayOrdersAlt.length}`);
        
        // 7. Kesimpulan
        console.log('\n📋 KESIMPULAN:');
        console.log('='.repeat(60));
        
        if (todayOrders.length > 0) {
            console.log('✅ Data order hari ini ditemukan');
            console.log(`   Total: ${todayOrders.length} order`);
        } else if (todayOrdersAlt.length > 0) {
            console.log('⚠️ Data ditemukan dengan format tanggal alternatif');
            console.log(`   Total: ${todayOrdersAlt.length} order`);
        } else {
            console.log('❌ Tidak ada order untuk hari ini');
            console.log('💡 Kemungkinan penyebab:');
            console.log('   - Order belum diklaim (tidak ada waktu klaim)');
            console.log('   - Format tanggal tidak sesuai');
            console.log('   - Order dibuat hari lain');
        }
        
    } catch (error) {
        console.error('❌ Error dalam debug:', error);
    }
}

// Jalankan debug
debugStatsData(); 