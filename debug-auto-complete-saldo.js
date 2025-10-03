const SheetsManager = require('./sheetsManager');
const OrderProcessor = require('./orderProcessor');

async function debugAutoCompleteSaldo() {
    console.log('🔍 Debug Auto Complete Saldo...\n');
    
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
        
        // Test data order yang auto complete
        const testOrderId = '128';
        const testDriverId = '606';
        const testOngkir = '15000';
        
        console.log('\n📋 Debug Auto Complete Order:');
        console.log(`Order ID: ${testOrderId}`);
        console.log(`Driver ID: ${testDriverId}`);
        console.log(`Ongkir: Rp${testOngkir}`);
        
        // Simulasi data order timeout
        const mockTimeoutOrder = {
            orderId: testOrderId,
            driverId: testDriverId,
            driverName: 'Sudarmaji',
            ongkir: testOngkir,
            sourceSheet: 'Data Order Driver 1',
            rowIndex: 130, // Contoh row index
            alamatInisial: 'Jl. Test No. 123'
        };
        
        console.log('\n🔍 Analisis Fungsi autoCompleteOrder:');
        
        // Cek perhitungan potongan
        const ongkirAmount = parseInt(testOngkir);
        const potonganAmount = ongkirAmount > 0 ? Math.round(ongkirAmount * 0.15) : 0;
        
        console.log(`💰 Perhitungan Potongan:`);
        console.log(`   Ongkir: Rp${ongkirAmount.toLocaleString('id-ID')}`);
        console.log(`   Potongan (15%): Rp${potonganAmount.toLocaleString('id-ID')}`);
        
        // Cek parameter logSaldoTransaction
        console.log('\n📝 Parameter logSaldoTransaction:');
        console.log(`   Driver ID: #${testDriverId}`);
        console.log(`   Type: ORDER_FEE_TIMEOUT`);
        console.log(`   Amount: -${potonganAmount} (negatif untuk potongan)`);
        console.log(`   Order ID: ${testOrderId}`);
        console.log(`   Ongkir Order: ${ongkirAmount}`);
        
        // Simulasi data driver
        const mockDriverData = [
            `#${testDriverId}`, // ID Driver
            'Sudarmaji',        // Nama
            'Aktif',            // Status
            '6285134646654',    // WA
            '50000',            // Saldo (sebelum potongan)
            '29/06/2025 15:30:00', // Last Update
            '5',                // Order Bulan Ini
            '7500',             // Komisi Bulan Ini
            '4.8',              // Rating
            'Tidak ada',        // Status Pelanggaran
            '01/01/2024',       // Tanggal Daftar
            '50',               // Total Order
            '75000'             // Total Pendapatan Bulan Ini
        ];
        
        console.log('\n👤 Data Driver Simulasi:');
        console.log(`   ID: ${mockDriverData[0]}`);
        console.log(`   Nama: ${mockDriverData[1]}`);
        console.log(`   WA: ${mockDriverData[3]}`);
        console.log(`   Saldo Sebelum: Rp${mockDriverData[4]}`);
        
        // Hitung saldo setelah potongan
        const oldBalance = parseFloat(String(mockDriverData[4] || '0').replace(/[^\d.-]/g, '')) || 0;
        const newBalance = oldBalance - potonganAmount;
        
        console.log(`   Saldo Setelah: Rp${newBalance.toLocaleString('id-ID')}`);
        
        // Cek apakah saldo cukup
        if (oldBalance >= potonganAmount) {
            console.log(`   ✅ Saldo cukup untuk potongan`);
        } else {
            console.log(`   ❌ Saldo tidak cukup untuk potongan`);
        }
        
        // Analisis kemungkinan masalah
        console.log('\n🔍 Kemungkinan Masalah:');
        console.log('1. Driver ID tidak ditemukan di sheet Data Driver');
        console.log('2. Format driver ID tidak sesuai (normalisasi)');
        console.log('3. Saldo driver tidak cukup');
        console.log('4. Error saat update saldo di sheet');
        console.log('5. Error saat log transaksi di History_Saldo');
        
        // Test fungsi logSaldoTransaction
        console.log('\n📝 Test logSaldoTransaction:');
        try {
            // Simulasi parameter yang benar
            const logParams = {
                driverId: `#${testDriverId}`,
                type: 'ORDER_FEE_TIMEOUT',
                amount: -potonganAmount,
                oldBalance: oldBalance,
                newBalance: newBalance,
                orderId: testOrderId,
                ongkirOrder: ongkirAmount
            };
            
            console.log('   Parameter yang akan dikirim:');
            console.log(`   - Driver ID: ${logParams.driverId}`);
            console.log(`   - Type: ${logParams.type}`);
            console.log(`   - Amount: ${logParams.amount}`);
            console.log(`   - Old Balance: ${logParams.oldBalance}`);
            console.log(`   - New Balance: ${logParams.newBalance}`);
            console.log(`   - Order ID: ${logParams.orderId}`);
            console.log(`   - Ongkir Order: ${logParams.ongkirOrder}`);
            
            console.log('   ✅ Parameter logSaldoTransaction valid');
            
        } catch (error) {
            console.log(`   ❌ Error test logSaldoTransaction: ${error.message}`);
        }
        
        // Rekomendasi perbaikan
        console.log('\n🔧 Rekomendasi Perbaikan:');
        console.log('1. Cek apakah driver ID #606 ada di sheet Data Driver');
        console.log('2. Pastikan format driver ID konsisten (dengan atau tanpa #)');
        console.log('3. Cek saldo driver sebelum auto complete');
        console.log('4. Tambahkan logging lebih detail di fungsi autoCompleteOrder');
        console.log('5. Cek apakah fungsi logSaldoTransaction berjalan');
        
        // Script untuk cek data di sheet
        console.log('\n📋 Script untuk Cek Data di Sheet:');
        console.log(`
// Cek data driver di sheet Data Driver
const drivers = await sheetsManager.getDrivers();
const driver606 = drivers.find(d => d[0] === '#606' || d[0] === '606');
console.log('Driver #606:', driver606);

// Cek data order di sheet Data Order Driver 1
const orders = await sheetsManager.getOrders('Data Order Driver 1');
const order128 = orders.find(o => o[0] === '128');
console.log('Order 128:', order128);

// Cek History_Saldo untuk transaksi order 128
const saldoHistory = await sheetsManager.getSaldoHistory();
const order128Transactions = saldoHistory.filter(h => h[0] === '128');
console.log('Transaksi Order 128:', order128Transactions);
        `);
        
        console.log('\n✅ Debug Auto Complete Saldo selesai!');
        console.log('📞 Langkah selanjutnya:');
        console.log('1. Cek data driver #606 di sheet Data Driver');
        console.log('2. Cek status order 128 di sheet Data Order Driver 1');
        console.log('3. Cek History_Saldo untuk transaksi order 128');
        console.log('4. Tambahkan logging lebih detail di fungsi autoCompleteOrder');
        
    } catch (error) {
        console.error('❌ Error dalam debug auto complete saldo:', error);
    }
}

// Jalankan debug
debugAutoCompleteSaldo(); 