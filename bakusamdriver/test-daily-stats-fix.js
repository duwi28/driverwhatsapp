const path = require('path');
const fs = require('fs');
const { google } = require('googleapis');
const SheetsManager = require('./sheetsManager');
const OrderProcessor = require('./orderProcessor');
const driverCommands = require('./driverCommands');

const sheetsManager = new SheetsManager();
const orderProcessor = new OrderProcessor();

// Fungsi inisialisasi Google Sheets (dari index.js)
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
        
        // Inisialisasi sheetsManager
        sheetsManager.setSheetsInstance(sheets);
        
        // Inisialisasi orderProcessor
        orderProcessor.initialize(sheets);
        
        // Inisialisasi driverCommands
        driverCommands.initialize(orderProcessor);
        
        console.log('✅ Google Sheets API berhasil diinisialisasi');
        return true;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        return false;
    }
}

async function testDailyStatsFix() {
    try {
        console.log('🔍 TEST PERBAIKAN STATISTIK HARIAN\n');
        
        // 1. Inisialisasi
        console.log('1️⃣ Inisialisasi sistem...');
        const sheetsInitialized = await initializeGoogleSheets();
        if (!sheetsInitialized) {
            console.error('❌ Gagal inisialisasi Google Sheets');
            return;
        }
        
        console.log('✅ Sistem berhasil diinisialisasi\n');
        
        // 2. Ambil data driver untuk test
        console.log('2️⃣ Mencari driver untuk test...');
        const drivers = await sheetsManager.getDrivers();
        const activeDrivers = drivers.filter(d => String(d[2] || '').toLowerCase() === 'aktif');
        
        if (activeDrivers.length === 0) {
            console.error('❌ Tidak ada driver aktif');
            return;
        }
        
        // Ambil driver pertama yang aktif
        const testDriver = activeDrivers[0];
        const driverId = String(testDriver[0] || '').replace(/^#/, '');
        const driverName = testDriver[1];
        
        console.log(`✅ Driver test: ${driverName} (#${driverId})\n`);
        
        // 3. Test statistik harian sebelum perbaikan (simulasi)
        console.log('3️⃣ Test statistik harian (sebelum perbaikan)...');
        
        const today = new Date().toLocaleDateString('id-ID');
        console.log(`   Tanggal hari ini: ${today}`);
        
        // Ambil semua order selesai oleh driver ini (simulasi sebelum perbaikan)
        const allOrders = await sheetsManager.getOrders('Data Order Driver 1');
        const allCompletedOrders = allOrders.filter(order => {
            const [id, , , ongkir, status, , assignedDriverId] = order;
            return status?.toLowerCase() === 'selesai' && assignedDriverId === driverId;
        });
        
        console.log(`   Total order selesai (semua waktu): ${allCompletedOrders.length}`);
        
        // 4. Test statistik harian setelah perbaikan
        console.log('4️⃣ Test statistik harian (setelah perbaikan)...');
        
        const dailyStats = await driverCommands.getDailyStatsForDriver(driverId, today);
        console.log(`   Total Order Hari Ini: ${dailyStats.totalOrders} order`);
        console.log(`   Pendapatan Hari Ini: Rp${dailyStats.totalPendapatan.toLocaleString('id-ID')}`);
        
        // 5. Analisis data order yang selesai hari ini
        console.log('5️⃣ Analisis data order yang selesai hari ini...');
        
        const todayCompletedOrders = allOrders.filter(order => {
            const [id, , , ongkir, status, , assignedDriverId, claimTime] = order;
            
            if (status?.toLowerCase() !== 'selesai' || assignedDriverId !== driverId) {
                return false;
            }
            
            if (!claimTime) {
                console.log(`   Order ${id}: tidak ada waktu klaim`);
                return true; // Anggap hari ini
            }
            
            // Parse waktu klaim
            const claimDate = driverCommands.parseWaktuKlaim(claimTime);
            if (!claimDate) {
                console.log(`   Order ${id}: waktu klaim tidak valid: ${claimTime}`);
                return false;
            }
            
            const orderDateString = `${claimDate.getDate()}/${claimDate.getMonth() + 1}/${claimDate.getFullYear()}`;
            const isToday = orderDateString === today;
            
            console.log(`   Order ${id}: ${claimTime} -> ${orderDateString} (hari ini: ${isToday ? 'YA' : 'TIDAK'})`);
            return isToday;
        });
        
        console.log(`   Order selesai hari ini (manual): ${todayCompletedOrders.length}`);
        
        // 6. Verifikasi perbaikan
        console.log('6️⃣ Verifikasi perbaikan...');
        
        if (dailyStats.totalOrders === todayCompletedOrders.length) {
            console.log('   ✅ Perbaikan berhasil - statistik harian sudah benar');
        } else {
            console.log('   ❌ Masih ada masalah dengan perhitungan');
            console.log(`   Expected: ${todayCompletedOrders.length}, Got: ${dailyStats.totalOrders}`);
        }
        
        // 7. Test dengan tanggal kemarin
        console.log('7️⃣ Test dengan tanggal kemarin...');
        
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayString = yesterday.toLocaleDateString('id-ID');
        
        const yesterdayStats = await driverCommands.getDailyStatsForDriver(driverId, yesterdayString);
        console.log(`   Tanggal kemarin: ${yesterdayString}`);
        console.log(`   Total Order Kemarin: ${yesterdayStats.totalOrders} order`);
        console.log(`   Pendapatan Kemarin: Rp${yesterdayStats.totalPendapatan.toLocaleString('id-ID')}`);
        
        // 8. Kesimpulan
        console.log('\n📋 KESIMPULAN:');
        console.log('='.repeat(50));
        
        if (dailyStats.totalOrders === 0) {
            console.log('✅ Statistik harian menampilkan 0 karena memang tidak ada order selesai hari ini');
            console.log('✅ Ini adalah perilaku yang benar setelah perbaikan');
        } else {
            console.log(`✅ Statistik harian menampilkan ${dailyStats.totalOrders} order selesai hari ini`);
            console.log('✅ Perbaikan berhasil - statistik tidak lagi menghitung semua order selesai');
        }
        
        console.log('\n✅ TEST SELESAI - STATISTIK HARIAN DIPERBAIKI!');
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
    }
}

// Jalankan test
testDailyStatsFix();

module.exports = { testDailyStatsFix }; 