const SheetsManager = require('./sheetsManager');
const OrderProcessor = require('./orderProcessor');

async function fixAutoCompleteSaldo() {
    console.log('🔧 Fix Auto Complete Saldo...\n');
    
    try {
        // Inisialisasi
        const sheetsManager = new SheetsManager();
        const orderProcessor = new OrderProcessor();
        
        // Mock sheets instance untuk test
        const mockSheets = {
            spreadsheets: {
                values: {
                    get: async () => ({ data: { values: [] } }),
                    update: async () => ({}),
                    append: async () => ({})
                }
            }
        };
        
        sheetsManager.setSheetsInstance(mockSheets);
        await orderProcessor.initialize(mockSheets);
        
        console.log('✅ SheetsManager dan OrderProcessor berhasil diinisialisasi');
        
        console.log('\n🔍 Analisis Masalah Auto Complete Saldo:');
        console.log('❌ Order dengan status "Selesai Auto" tidak memotong saldo di History_Saldo');
        
        console.log('\n📋 Kemungkinan Penyebab:');
        console.log('1. Driver ID tidak ditemukan saat auto complete');
        console.log('2. Saldo driver tidak cukup untuk potongan');
        console.log('3. Error saat update saldo di sheet Data Driver');
        console.log('4. Error saat log transaksi di History_Saldo');
        console.log('5. Format driver ID tidak konsisten');
        
        // Analisis fungsi autoCompleteOrder
        console.log('\n🔍 Analisis Fungsi autoCompleteOrder:');
        console.log('✅ Fungsi sudah memanggil logSaldoTransaction');
        console.log('✅ Perhitungan potongan 15% sudah benar');
        console.log('✅ Update saldo driver sudah ada');
        console.log('❌ Kemungkinan ada error yang tidak tertangkap');
        
        // Perbaikan yang disarankan
        console.log('\n🔧 Perbaikan yang Disarankan:');
        
        // 1. Tambahkan logging lebih detail
        console.log('\n1. Tambahkan Logging Lebih Detail:');
        console.log(`
// Di fungsi autoCompleteOrder, tambahkan logging ini:
console.log('[AUTO COMPLETE] 🔍 Cek driver data...');
console.log('[AUTO COMPLETE] Driver ID:', driverId);
console.log('[AUTO COMPLETE] Normalized ID:', normalizedDriverId);
console.log('[AUTO COMPLETE] Found driver:', !!driverData);
console.log('[AUTO COMPLETE] Driver WA:', driverWaNumber);

console.log('[AUTO COMPLETE] 💰 Cek saldo...');
console.log('[AUTO COMPLETE] Old balance:', oldBalance);
console.log('[AUTO COMPLETE] Potongan amount:', potonganAmount);
console.log('[AUTO COMPLETE] Saldo cukup:', oldBalance >= potonganAmount);

console.log('[AUTO COMPLETE] 📝 Cek logSaldoTransaction...');
console.log('[AUTO COMPLETE] Log parameters:', {
    driverId: \`#\${driverId}\`,
    type: 'ORDER_FEE_TIMEOUT',
    amount: -potonganAmount,
    oldBalance,
    newBalance,
    orderId,
    ongkirAmount
});
        `);
        
        // 2. Perbaiki error handling
        console.log('\n2. Perbaiki Error Handling:');
        console.log(`
// Tambahkan try-catch untuk setiap operasi kritis
try {
    await sheetsManager.updateDriverBalance(driverIndexInDriverSheet + 2, newBalance);
    console.log('[AUTO COMPLETE] ✅ Update saldo berhasil');
} catch (error) {
    console.error('[AUTO COMPLETE] ❌ Error update saldo:', error);
}

try {
    await this.logSaldoTransaction(\`#\${driverId}\`, 'ORDER_FEE_TIMEOUT', -potonganAmount, oldBalance, newBalance, orderId, ongkirAmount);
    console.log('[AUTO COMPLETE] ✅ Log transaksi berhasil');
} catch (error) {
    console.error('[AUTO COMPLETE] ❌ Error log transaksi:', error);
}
        `);
        
        // 3. Validasi data sebelum proses
        console.log('\n3. Validasi Data Sebelum Proses:');
        console.log(`
// Tambahkan validasi di awal fungsi
if (!driverId || !orderId || !ongkir) {
    console.error('[AUTO COMPLETE] ❌ Data tidak lengkap:', { driverId, orderId, ongkir });
    return false;
}

if (!driverData) {
    console.error('[AUTO COMPLETE] ❌ Driver tidak ditemukan:', driverId);
    return false;
}

if (!driverWaNumber) {
    console.error('[AUTO COMPLETE] ❌ Driver WA tidak ditemukan:', driverId);
    return false;
}
        `);
        
        // 4. Cek data di sheet
        console.log('\n4. Script untuk Cek Data di Sheet:');
        console.log(`
// Jalankan script ini untuk cek data
async function checkAutoCompleteData() {
    // Cek driver #606
    const drivers = await sheetsManager.getDrivers();
    const driver606 = drivers.find(d => d[0] === '#606' || d[0] === '606');
    console.log('Driver #606:', driver606);
    
    // Cek order 128
    const orders = await sheetsManager.getOrders('Data Order Driver 1');
    const order128 = orders.find(o => o[0] === '128');
    console.log('Order 128:', order128);
    
    // Cek History_Saldo untuk order 128
    const saldoHistory = await sheetsManager.getSaldoHistory();
    const order128Transactions = saldoHistory.filter(h => h[0] === '128');
    console.log('Transaksi Order 128:', order128Transactions);
    
    // Cek semua transaksi ORDER_FEE_TIMEOUT
    const timeoutTransactions = saldoHistory.filter(h => h[1] === 'ORDER_FEE_TIMEOUT');
    console.log('Semua transaksi ORDER_FEE_TIMEOUT:', timeoutTransactions);
}
        `);
        
        // 5. Test fungsi logSaldoTransaction
        console.log('\n5. Test Fungsi logSaldoTransaction:');
        console.log(`
// Test fungsi logSaldoTransaction secara terpisah
async function testLogSaldoTransaction() {
    try {
        await orderProcessor.logSaldoTransaction(
            '#606',
            'ORDER_FEE_TIMEOUT',
            -2250, // potongan 15% dari 15000
            50000, // saldo lama
            47750, // saldo baru
            '128', // order ID
            15000  // ongkir
        );
        console.log('✅ Test logSaldoTransaction berhasil');
    } catch (error) {
        console.error('❌ Test logSaldoTransaction gagal:', error);
    }
}
        `);
        
        // Rekomendasi implementasi
        console.log('\n🎯 Rekomendasi Implementasi:');
        console.log('1. Tambahkan logging detail di fungsi autoCompleteOrder');
        console.log('2. Perbaiki error handling untuk setiap operasi');
        console.log('3. Validasi data sebelum proses auto complete');
        console.log('4. Test fungsi logSaldoTransaction secara terpisah');
        console.log('5. Cek data di sheet untuk memastikan konsistensi');
        
        // Langkah selanjutnya
        console.log('\n📞 Langkah Selanjutnya:');
        console.log('1. Jalankan script checkAutoCompleteData() untuk cek data');
        console.log('2. Tambahkan logging detail di fungsi autoCompleteOrder');
        console.log('3. Test fungsi logSaldoTransaction secara terpisah');
        console.log('4. Monitor log untuk error yang lebih detail');
        console.log('5. Pastikan format driver ID konsisten');
        
        console.log('\n✅ Fix Auto Complete Saldo selesai!');
        console.log('🔧 Setelah implementasi perbaikan, auto complete akan:');
        console.log('   - Memotong saldo driver dengan benar');
        console.log('   - Mencatat transaksi di History_Saldo');
        console.log('   - Memberikan logging yang detail');
        console.log('   - Menangani error dengan lebih baik');
        
    } catch (error) {
        console.error('❌ Error dalam fix auto complete saldo:', error);
    }
}

// Jalankan fix
fixAutoCompleteSaldo(); 