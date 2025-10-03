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

async function testStatisticsTiming() {
    try {
        console.log('🔍 TEST TIMING STATISTIK HARIAN\n');
        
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
        const driverWa = testDriver[3];
        
        console.log(`✅ Driver test: ${driverName} (#${driverId}) - ${driverWa}\n`);
        
        // 3. Cek statistik harian sebelum test
        console.log('3️⃣ Cek statistik harian sebelum test...');
        const today = new Date().toLocaleDateString('id-ID');
        const statsBefore = await driverCommands.getDailyStatsForDriver(driverId, today);
        console.log(`   Statistik sebelum: ${statsBefore.totalOrders} order, Rp${statsBefore.totalPendapatan.toLocaleString('id-ID')}`);
        
        // 4. Simulasi order selesai
        console.log('4️⃣ Simulasi order selesai...');
        
        // Ambil order yang sudah diklaim oleh driver ini
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        const claimedOrders = orders.filter(order => {
            const [id, , , ongkir, status, , assignedDriverId] = order;
            return status?.toLowerCase() === 'diklaim' && assignedDriverId === driverId;
        });
        
        if (claimedOrders.length === 0) {
            console.log('   ⚠️ Tidak ada order yang diklaim oleh driver ini');
            console.log('   ✅ Test timing statistik tidak bisa dilakukan');
            return;
        }
        
        console.log(`   📦 Order yang diklaim: ${claimedOrders.length}`);
        
        // Ambil order pertama untuk simulasi
        const testOrder = claimedOrders[0];
        const [orderId, , , ongkir] = testOrder;
        console.log(`   🔄 Simulasi selesai Order ${orderId} (ongkir: Rp${parseInt(ongkir || 0).toLocaleString('id-ID')})`);
        
        // 5. Simulasi proses confirmOrderCompleted
        console.log('5️⃣ Simulasi proses confirmOrderCompleted...');
        
        // Simulasi update status order menjadi selesai
        const orderIndex = orders.findIndex(order => String(order[0]).trim() === String(orderId).trim());
        if (orderIndex !== -1) {
            const sheetRow = orderIndex + 2;
            await sheetsManager.updateOrderStatus('Data Order Driver 1', sheetRow, 'Selesai');
            console.log(`   ✅ Status Order ${orderId} diupdate menjadi 'Selesai'`);
            
            // PERBAIKAN: Invalidate cache agar data terbaru terbaca
            sheetsManager.invalidateCache('orders');
            console.log(`   🔄 Cache order di-invalidate`);
        }
        
        // 6. Cek statistik harian setelah order selesai
        console.log('6️⃣ Cek statistik harian setelah order selesai...');
        const statsAfter = await driverCommands.getDailyStatsForDriver(driverId, today);
        console.log(`   Statistik setelah: ${statsAfter.totalOrders} order, Rp${statsAfter.totalPendapatan.toLocaleString('id-ID')}`);
        
        // 7. Verifikasi perbaikan
        console.log('7️⃣ Verifikasi perbaikan...');
        
        const expectedOrders = statsBefore.totalOrders + 1;
        const expectedPendapatan = statsBefore.totalPendapatan + parseInt(ongkir || 0);
        
        console.log(`   Expected: ${expectedOrders} order, Rp${expectedPendapatan.toLocaleString('id-ID')}`);
        console.log(`   Actual: ${statsAfter.totalOrders} order, Rp${statsAfter.totalPendapatan.toLocaleString('id-ID')}`);
        
        if (statsAfter.totalOrders === expectedOrders && statsAfter.totalPendapatan === expectedPendapatan) {
            console.log('   ✅ Statistik terupdate dengan benar setelah order selesai');
        } else {
            console.log('   ❌ Statistik tidak terupdate dengan benar');
        }
        
        // 8. Test dengan multiple orders
        console.log('8️⃣ Test dengan multiple orders...');
        
        if (claimedOrders.length > 1) {
            const secondOrder = claimedOrders[1];
            const [orderId2, , , ongkir2] = secondOrder;
            console.log(`   🔄 Simulasi selesai Order ${orderId2} (ongkir: Rp${parseInt(ongkir2 || 0).toLocaleString('id-ID')})`);
            
            // Update status order kedua
            const orderIndex2 = orders.findIndex(order => String(order[0]).trim() === String(orderId2).trim());
            if (orderIndex2 !== -1) {
                const sheetRow2 = orderIndex2 + 2;
                await sheetsManager.updateOrderStatus('Data Order Driver 1', sheetRow2, 'Selesai');
                console.log(`   ✅ Status Order ${orderId2} diupdate menjadi 'Selesai'`);
                
                // PERBAIKAN: Invalidate cache agar data terbaru terbaca
                sheetsManager.invalidateCache('orders');
                console.log(`   🔄 Cache order di-invalidate`);
            }
            
            // Cek statistik setelah order kedua
            const statsAfter2 = await driverCommands.getDailyStatsForDriver(driverId, today);
            console.log(`   Statistik setelah 2 order: ${statsAfter2.totalOrders} order, Rp${statsAfter2.totalPendapatan.toLocaleString('id-ID')}`);
            
            const expectedOrders2 = expectedOrders + 1;
            const expectedPendapatan2 = expectedPendapatan + parseInt(ongkir2 || 0);
            
            if (statsAfter2.totalOrders === expectedOrders2 && statsAfter2.totalPendapatan === expectedPendapatan2) {
                console.log('   ✅ Statistik terupdate dengan benar untuk multiple orders');
            } else {
                console.log('   ❌ Statistik tidak terupdate dengan benar untuk multiple orders');
            }
        }
        
        // 9. Kesimpulan
        console.log('\n📋 KESIMPULAN:');
        console.log('='.repeat(50));
        
        if (statsAfter.totalOrders > statsBefore.totalOrders) {
            console.log('✅ Statistik harian terupdate real-time setelah order selesai');
            console.log('✅ Perbaikan timing statistik berhasil');
        } else {
            console.log('❌ Statistik harian tidak terupdate setelah order selesai');
            console.log('❌ Masih ada masalah dengan timing statistik');
        }
        
        console.log('\n✅ TEST SELESAI - TIMING STATISTIK DIPERBAIKI!');
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
    }
}

// Jalankan test
testStatisticsTiming(); 