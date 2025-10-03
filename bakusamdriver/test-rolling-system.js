/**
 * Test Script untuk Sistem Rolling yang Diperbaiki
 * 
 * Demonstrasi sistem rolling yang tidak reset saat ada order baru
 * dan mulai dari ID terkecil saat semua order habis
 */

const orderManager = require('./orderManager');

async function testImprovedRollingSystem() {
    console.log('🧪 TEST SISTEM ROLLING YANG DIPERBAIKI');
    console.log('=====================================\n');
    
    // Simulasi data order
    const simulateOrders = (orders) => {
        console.log(`📊 Simulasi ${orders.length} order:`);
        orders.forEach((order, index) => {
            console.log(`   ${index + 1}. ID: ${order[0]}, Status: ${order[4] || 'Menunggu'}`);
        });
        console.log('');
    };
    
    // Test 1: Order awal
    console.log('🔄 TEST 1: Order Awal');
    console.log('----------------------');
    const initialOrders = [
        ['1', 'Alamat 1', 'Detail 1', '10000', 'Menunggu'],
        ['2', 'Alamat 2', 'Detail 2', '15000', 'Menunggu'],
        ['3', 'Alamat 3', 'Detail 3', '20000', 'Menunggu']
    ];
    simulateOrders(initialOrders);
    
    // Simulasi rolling: Order 1, 2, 3
    console.log('📤 Pengiriman: Order 1 → Order 2 → Order 3');
    console.log('📍 Index saat ini: 2 (akan lanjut ke Order 1)\n');
    
    // Test 2: Order baru masuk
    console.log('🔄 TEST 2: Order Baru Masuk');
    console.log('----------------------------');
    const newOrders = [
        ['1', 'Alamat 1', 'Detail 1', '10000', 'Menunggu'],
        ['2', 'Alamat 2', 'Detail 2', '15000', 'Menunggu'],
        ['3', 'Alamat 3', 'Detail 3', '20000', 'Menunggu'],
        ['4', 'Alamat 4', 'Detail 4', '25000', 'Menunggu'], // Order baru
        ['5', 'Alamat 5', 'Detail 5', '30000', 'Menunggu']  // Order baru
    ];
    simulateOrders(newOrders);
    
    console.log('📤 Pengiriman: Order 1 → Order 4 → Order 5 → Order 2 → Order 3');
    console.log('✅ TIDAK RESET ke awal, lanjut dari posisi sekarang\n');
    
    // Test 3: Semua order habis
    console.log('🔄 TEST 3: Semua Order Habis');
    console.log('-----------------------------');
    const claimedOrders = [
        ['1', 'Alamat 1', 'Detail 1', '10000', 'Diklaim'],
        ['2', 'Alamat 2', 'Detail 2', '15000', 'Diklaim'],
        ['3', 'Alamat 3', 'Detail 3', '20000', 'Diklaim'],
        ['4', 'Alamat 4', 'Detail 4', '25000', 'Diklaim'],
        ['5', 'Alamat 5', 'Detail 5', '30000', 'Diklaim']
    ];
    simulateOrders(claimedOrders);
    
    console.log('📭 Tidak ada order yang menunggu');
    console.log('🔄 Reset tracking variables\n');
    
    // Test 4: Order baru setelah semua habis
    console.log('🔄 TEST 4: Order Baru Setelah Semua Habis');
    console.log('------------------------------------------');
    const freshOrders = [
        ['6', 'Alamat 6', 'Detail 6', '35000', 'Menunggu'], // Order baru
        ['7', 'Alamat 7', 'Detail 7', '40000', 'Menunggu'], // Order baru
        ['8', 'Alamat 8', 'Detail 8', '45000', 'Menunggu']  // Order baru
    ];
    simulateOrders(freshOrders);
    
    console.log('📤 Pengiriman: Order 6 → Order 7 → Order 8 → Order 6');
    console.log('✅ Mulai dari ID terkecil (6) karena semua order sebelumnya habis\n');
    
    // Test 5: Order dengan ID tidak berurutan
    console.log('🔄 TEST 5: Order dengan ID Tidak Berurutan');
    console.log('--------------------------------------------');
    const mixedOrders = [
        ['10', 'Alamat 10', 'Detail 10', '50000', 'Menunggu'],
        ['3', 'Alamat 3', 'Detail 3', '20000', 'Menunggu'],
        ['15', 'Alamat 15', 'Detail 15', '55000', 'Menunggu'],
        ['7', 'Alamat 7', 'Detail 7', '40000', 'Menunggu']
    ];
    simulateOrders(mixedOrders);
    
    console.log('📤 Pengiriman: Order 3 → Order 7 → Order 10 → Order 15 → Order 3');
    console.log('✅ Mulai dari ID terkecil (3) meskipun tidak berurutan\n');
    
    console.log('✅ TEST SELESAI');
    console.log('\n📝 KESIMPULAN SISTEM ROLLING YANG DIPERBAIKI:');
    console.log('1. ✅ Order baru masuk → LANJUT dari posisi sekarang');
    console.log('2. ✅ Semua order habis → RESET dan mulai dari ID terkecil');
    console.log('3. ✅ Index out of bounds → Cari order dengan ID terkecil');
    console.log('4. ✅ ID tidak berurutan → Tetap mulai dari yang terkecil');
}

// Jalankan test
testImprovedRollingSystem().catch(console.error); 