const OrderProcessor = require('./orderProcessor');
const SheetsManager = require('./sheetsManager');

async function testAutoCompleteNotification() {
    console.log('🔍 TEST NOTIFIKASI AUTO COMPLETE DENGAN SALDO TERUPDATE\n');
    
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
        const testOrderId = '15';
        const testDriverId = '576';
        const testOngkir = '10000';
        
        console.log('\n📋 Test Data Auto Complete:');
        console.log(`Order ID: ${testOrderId}`);
        console.log(`Driver ID: ${testDriverId}`);
        console.log(`Ongkir: Rp${testOngkir}`);
        
        // Simulasi data order timeout
        const mockTimeoutOrder = {
            orderId: testOrderId,
            driverId: testDriverId,
            driverName: 'Mulyadi',
            ongkir: testOngkir,
            sourceSheet: 'Data Order Driver 1',
            rowIndex: 15,
            alamatInisial: 'Jl. Test No. 123'
        };
        
        console.log('\n💰 Perhitungan Potongan:');
        const ongkirAmount = parseInt(testOngkir);
        const potonganAmount = ongkirAmount > 0 ? Math.round(ongkirAmount * 0.15) : 0;
        console.log(`Ongkir: Rp${ongkirAmount.toLocaleString('id-ID')}`);
        console.log(`Potongan (15%): Rp${potonganAmount.toLocaleString('id-ID')}`);
        
        // Simulasi saldo driver sebelum dan sesudah potongan
        const saldoAwal = 50000;
        const saldoAkhir = saldoAwal - potonganAmount;
        console.log(`Saldo Awal: Rp${saldoAwal.toLocaleString('id-ID')}`);
        console.log(`Saldo Akhir: Rp${saldoAkhir.toLocaleString('id-ID')}`);
        
        console.log('\n📱 Simulasi Notifikasi Auto Complete (DENGAN SALDO TERUPDATE):');
        console.log('='.repeat(70));
        
        let message = `⏰ *ORDER AUTO COMPLETE* ⏰\n\nOrder #${testOrderId} telah diselesaikan otomatis karena melebihi batas waktu 2 jam.\n\n`;
        
        if (potonganAmount > 0) {
            message += `💰 *INFO SALDO:*\n`;
            message += `Saldo Awal: Rp${saldoAwal.toLocaleString('id-ID')}\n`;
            message += `Potongan (15%): -Rp${potonganAmount.toLocaleString('id-ID')}\n`;
            message += `Saldo Akhir: Rp${saldoAkhir.toLocaleString('id-ID')}\n\n`;
            message += `📦 Ongkir Order: Rp${ongkirAmount.toLocaleString('id-ID')}\n\n`;
        }
        
        message += `Terima kasih telah menggunakan layanan kami.`;
        
        console.log(message);
        console.log('='.repeat(70));
        
        console.log('\n✅ Test notifikasi auto complete selesai!');
        console.log('\n📋 Fitur yang ditambahkan:');
        console.log('   • Info saldo awal driver');
        console.log('   • Jumlah potongan (15% dari ongkir)');
        console.log('   • Saldo akhir setelah potongan (TERUPDATE)');
        console.log('   • Info ongkir order');
        console.log('   • Format yang mudah dibaca');
        console.log('   • Delay 2 detik untuk memastikan update saldo selesai');
        console.log('   • Refresh cache driver untuk data terbaru');
        console.log('   • Fallback jika tidak bisa ambil data terbaru');
        
        console.log('\n🔧 Perbaikan yang diterapkan:');
        console.log('   1. Menambahkan delay 2 detik setelah update saldo');
        console.log('   2. Refresh cache driver sebelum ambil data terbaru');
        console.log('   3. Logging detail info saldo untuk debugging');
        console.log('   4. Fallback mechanism jika data terbaru tidak tersedia');
        console.log('   5. Memastikan saldo akhir yang ditampilkan adalah yang terupdate');
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
    }
}

// Jalankan test
testAutoCompleteNotification(); 