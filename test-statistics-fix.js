const path = require('path');
const fs = require('fs');
const { google } = require('googleapis');
const SheetsManager = require('./sheetsManager');
const OrderProcessor = require('./orderProcessor');
const driverCommands = require('./driverCommands');

const sheetsManager = new SheetsManager();
const orderProcessor = new OrderProcessor();

// Fungsi inisialisasi Google Sheets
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
        orderProcessor.initialize(sheets);
        driverCommands.initialize(orderProcessor);
        
        console.log('✅ Google Sheets API berhasil diinisialisasi');
        return true;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        return false;
    }
}

async function testStatisticsFix() {
    try {
        console.log('🔍 TEST PERBAIKAN STATISTIK HARIAN\n');
        
        // 1. Inisialisasi
        console.log('1️⃣ Inisialisasi sistem...');
        const sheetsInitialized = await initializeGoogleSheets();
        if (!sheetsInitialized) return;
        console.log('✅ Sistem berhasil diinisialisasi\n');
        
        // 2. Cari driver untuk test
        console.log('2️⃣ Mencari driver untuk test...');
        const drivers = await sheetsManager.getDrivers();
        const activeDrivers = drivers.filter(d => String(d[2] || '').toLowerCase() === 'aktif');
        
        if (activeDrivers.length === 0) {
            console.error('❌ Tidak ada driver aktif');
            return;
        }
        
        const testDriver = activeDrivers[0];
        const driverId = String(testDriver[0] || '').replace(/^#/, '');
        const driverName = testDriver[1];
        
        console.log(`✅ Driver test: ${driverName} (#${driverId})\n`);
        
        // 3. Cek statistik harian sebelum test
        console.log('3️⃣ Cek statistik harian sebelum test...');
        const today = new Date().toLocaleDateString('id-ID');
        const statsBefore = await driverCommands.getDailyStatsForDriver(driverId, today);
        console.log(`   Statistik sebelum: ${statsBefore.totalOrders} order, Rp${statsBefore.totalPendapatan.toLocaleString('id-ID')}\n`);
        
        // 4. Cari order yang bisa di-test
        console.log('4️⃣ Cari order yang bisa di-test...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        const claimedOrders = orders.filter(order => {
            const [id, , , , status, , assignedDriverId] = order;
            return status?.toLowerCase() === 'diklaim' && assignedDriverId === driverId;
        });
        
        if (claimedOrders.length === 0) {
            console.log('❌ Tidak ada order yang diklaim oleh driver ini');
            return;
        }
        
        const testOrder = claimedOrders[0];
        const [orderId, , , ongkir] = testOrder;
        console.log(`✅ Order test: ${orderId} (ongkir: Rp${parseInt(ongkir || 0).toLocaleString('id-ID')})\n`);
        
        // 5. Simulasi confirmOrderCompleted
        console.log('5️⃣ Simulasi confirmOrderCompleted...');
        const waNumber = testDriver[3]; // Nomor WA driver
        console.log(`   📦 Order yang akan diselesaikan: ${orderId}`);
        console.log(`   🔄 Simulasi selesai Order ${orderId} (ongkir: Rp${parseInt(ongkir || 0).toLocaleString('id-ID')})`);
        
        // 6. Proses confirmOrderCompleted
        console.log('6️⃣ Proses confirmOrderCompleted...');
        const result = await orderProcessor.confirmOrderCompleted(orderId, waNumber);
        console.log(`   ✅ ${result.message}`);
        console.log(`   💰 Potongan: Rp${result.ongkirDipotong.toLocaleString('id-ID')}`);
        console.log(`   💵 Saldo baru: Rp${result.saldoBaru.toLocaleString('id-ID')}\n`);
        
        // 7. Cek statistik harian setelah order selesai
        console.log('7️⃣ Cek statistik harian setelah order selesai...');
        const statsAfter = await driverCommands.getDailyStatsForDriver(driverId, today);
        console.log(`   Statistik setelah: ${statsAfter.totalOrders} order, Rp${statsAfter.totalPendapatan.toLocaleString('id-ID')}\n`);
        
        // 8. Verifikasi perbaikan
        console.log('8️⃣ Verifikasi perbaikan...');
        const expectedOrders = statsBefore.totalOrders + 1;
        const expectedPendapatan = statsBefore.totalPendapatan + parseInt(ongkir || 0);
        
        console.log(`   Expected: ${expectedOrders} order, Rp${expectedPendapatan.toLocaleString('id-ID')}`);
        console.log(`   Actual: ${statsAfter.totalOrders} order, Rp${statsAfter.totalPendapatan.toLocaleString('id-ID')}`);
        
        if (statsAfter.totalOrders === expectedOrders && statsAfter.totalPendapatan === expectedPendapatan) {
            console.log('   ✅ Statistik terupdate dengan benar!');
        } else {
            console.log('   ❌ Statistik tidak terupdate dengan benar');
        }
        
        // 9. Kesimpulan
        console.log('\n📋 KESIMPULAN:');
        console.log('='.repeat(50));
        
        if (statsAfter.totalOrders === expectedOrders && statsAfter.totalPendapatan === expectedPendapatan) {
            console.log('✅ PERBAIKAN BERHASIL!');
            console.log('✅ Statistik harian terupdate real-time setelah order selesai');
            console.log('✅ Cache invalidate berfungsi dengan benar');
        } else {
            console.log('❌ Masih ada masalah dengan statistik harian');
            console.log('❌ Perlu investigasi lebih lanjut');
        }
        
        console.log('\n✅ TEST SELESAI!');
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
    }
}

// Jalankan test
testStatisticsFix(); 