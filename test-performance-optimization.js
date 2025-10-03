const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const OrderProcessor = require('./orderProcessor');
const SheetsManager = require('./sheetsManager');

async function testPerformanceOptimization() {
    console.log('🚀 TEST: PERFORMANCE OPTIMIZATION');
    console.log('==================================');
    
    try {
        // 1. Inisialisasi Google Sheets
        console.log('\n1️⃣ Inisialisasi Google Sheets...');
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
        
        // 2. Inisialisasi instance
        console.log('2️⃣ Inisialisasi instance...');
        const sheetsManager = new SheetsManager();
        sheetsManager.setSheetsInstance(sheets);
        
        const orderProcessor = new OrderProcessor();
        await orderProcessor.initialize(sheets);
        
        // 3. Test cache performance
        console.log('\n3️⃣ Test Cache Performance...');
        
        // Test pertama - ambil data fresh
        console.log('   📊 Test 1: Ambil data fresh (tanpa cache)');
        const startTime1 = Date.now();
        const orders1 = await sheetsManager.getOrders('Data Order Driver 1');
        const drivers1 = await sheetsManager.getDrivers();
        const time1 = Date.now() - startTime1;
        console.log(`   ⏱️ Waktu: ${time1}ms`);
        console.log(`   📦 Orders: ${orders1.length}, Drivers: ${drivers1.length}`);
        
        // Test kedua - ambil data dari cache
        console.log('   📊 Test 2: Ambil data dari cache');
        const startTime2 = Date.now();
        const orders2 = await sheetsManager.getOrders('Data Order Driver 1');
        const drivers2 = await sheetsManager.getDrivers();
        const time2 = Date.now() - startTime2;
        console.log(`   ⏱️ Waktu: ${time2}ms`);
        console.log(`   📦 Orders: ${orders2.length}, Drivers: ${drivers2.length}`);
        
        // Hitung improvement
        const improvement = ((time1 - time2) / time1 * 100).toFixed(1);
        console.log(`   🚀 Improvement: ${improvement}% lebih cepat dengan cache`);
        
        // 4. Test parallel vs sequential calls
        console.log('\n4️⃣ Test Parallel vs Sequential Calls...');
        
        // Sequential calls
        console.log('   📊 Test Sequential Calls:');
        const seqStart = Date.now();
        const seqOrders = await sheetsManager.getOrders('Data Order Driver 1');
        const seqDrivers = await sheetsManager.getDrivers();
        const seqTime = Date.now() - seqStart;
        console.log(`   ⏱️ Waktu: ${seqTime}ms`);
        
        // Parallel calls (simulasi)
        console.log('   📊 Test Parallel Calls:');
        const parStart = Date.now();
        const [parOrders, parDrivers] = await Promise.all([
            sheetsManager.getOrders('Data Order Driver 1'),
            sheetsManager.getDrivers()
        ]);
        const parTime = Date.now() - parStart;
        console.log(`   ⏱️ Waktu: ${parTime}ms`);
        
        const parImprovement = ((seqTime - parTime) / seqTime * 100).toFixed(1);
        console.log(`   🚀 Improvement: ${parImprovement}% lebih cepat dengan parallel calls`);
        
        // 5. Test order claiming simulation
        console.log('\n5️⃣ Test Order Claiming Simulation...');
        
        // Cari order yang menunggu
        const waitingOrders = orders1.filter(o => o[4]?.toLowerCase() === 'menunggu');
        const activeDrivers = drivers1.filter(d => String(d[2] || '').toLowerCase() === 'aktif');
        
        if (waitingOrders.length === 0) {
            console.log('   ⚠️ Tidak ada order menunggu untuk test');
            return;
        }
        
        if (activeDrivers.length === 0) {
            console.log('   ⚠️ Tidak ada driver aktif untuk test');
            return;
        }
        
        const testOrder = waitingOrders[0];
        const testDriver = activeDrivers[0];
        
        const [orderId, alamat] = testOrder;
        const [driverCode, driverName, , driverWa] = testDriver;
        
        console.log(`   📦 Test Order: ${orderId} (${alamat})`);
        console.log(`   👤 Test Driver: ${driverName} (${driverCode}) - ${driverWa}`);
        
        // Simulasi klaim order dengan timing
        console.log('   🔄 Simulasi klaim order...');
        const claimStart = Date.now();
        
        try {
            // Simulasi validasi seperti di updateOrderStatus
            const [orders, drivers] = await Promise.all([
                sheetsManager.getOrders('Data Order Driver 1'),
                sheetsManager.getDrivers()
            ]);
            
            const order = orders.find(o => String(o[0]).trim() === String(orderId).trim());
            const driver = drivers.find(d => 
                String(d[3] || '').trim() === driverWa && 
                String(d[2] || '').toLowerCase().trim() === 'aktif'
            );
            
            const claimTime = Date.now() - claimStart;
            console.log(`   ⏱️ Waktu validasi: ${claimTime}ms`);
            
            if (order && driver) {
                console.log('   ✅ Validasi berhasil');
                console.log(`   📊 Order status: ${order[4]}`);
                console.log(`   💰 Driver saldo: Rp${parseInt(driver[4] || 0).toLocaleString('id-ID')}`);
            } else {
                console.log('   ❌ Validasi gagal');
            }
            
        } catch (error) {
            console.log(`   ❌ Error: ${error.message}`);
        }
        
        // 6. Performance summary
        console.log('\n6️⃣ Performance Summary...');
        console.log('='.repeat(50));
        console.log('📊 HASIL OPTIMASI:');
        console.log(`   • Cache improvement: ${improvement}%`);
        console.log(`   • Parallel calls improvement: ${parImprovement}%`);
        console.log(`   • Expected response time: 0.5-1.5 detik`);
        console.log(`   • Expected API calls reduction: 50-75%`);
        
        console.log('\n✅ TEST SELESAI - PERFORMANCE OPTIMIZATION DIPERIKSA!');
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
    }
}

// Jalankan test jika file dijalankan langsung
if (require.main === module) {
    testPerformanceOptimization();
}

module.exports = { testPerformanceOptimization }; 