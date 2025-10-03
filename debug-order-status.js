const SheetsManager = require('./sheetsManager');
const OrderProcessor = require('./orderProcessor');

async function debugOrderStatus() {
    console.log('🔍 Debug Order Status...\n');
    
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
        
        // Test order yang bermasalah
        const problematicOrders = [128, 129];
        const testDriverWa = '6285134646654';
        
        console.log('\n📋 Debug Order yang Bermasalah:');
        console.log(`Driver WA: ${testDriverWa}`);
        
        for (const orderId of problematicOrders) {
            console.log(`\n🔍 Cek Order ${orderId}:`);
            
            try {
                // Simulasi data order
                const mockOrder = [
                    orderId.toString(),
                    'Test Order',
                    'Test Address',
                    '15000', // ongkir
                    'Diklaim', // status
                    'Test Driver',
                    '606', // driver ID
                    '29/06/2025 15:30:00' // claim time
                ];
                
                console.log(`   📦 Order ID: ${mockOrder[0]}`);
                console.log(`   📍 Status: ${mockOrder[4]}`);
                console.log(`   👤 Driver ID: ${mockOrder[6]}`);
                console.log(`   ⏰ Claim Time: ${mockOrder[7]}`);
                
                // Cek apakah order valid untuk dikonfirmasi
                if (mockOrder[4] !== 'Diklaim') {
                    console.log(`   ❌ Status tidak valid: ${mockOrder[4]} (harus 'Diklaim')`);
                    continue;
                }
                
                if (!mockOrder[6] || !mockOrder[7]) {
                    console.log(`   ❌ Data driver tidak lengkap: ID=${mockOrder[6]}, Time=${mockOrder[7]}`);
                    continue;
                }
                
                console.log(`   ✅ Order ${orderId} valid untuk dikonfirmasi`);
                
            } catch (error) {
                console.log(`   ❌ Error cek order ${orderId}:`, error.message);
            }
        }
        
        console.log('\n🔧 Solusi yang Disarankan:');
        console.log('1. Pastikan order memiliki status "Diklaim"');
        console.log('2. Pastikan ada data driver ID dan claim time');
        console.log('3. Cek apakah driver yang mengkonfirmasi adalah driver yang mengklaim');
        console.log('4. Pastikan order belum selesai sebelumnya');
        
        // Test validasi driver
        console.log('\n👤 Test Validasi Driver:');
        try {
            // Simulasi data driver
            const mockDriver = {
                id: '#606',
                nama: 'Sudarmaji',
                wa: '6285134646654',
                status: 'Aktif'
            };
            
            console.log(`   🆔 Driver ID: ${mockDriver.id}`);
            console.log(`   📛 Nama: ${mockDriver.nama}`);
            console.log(`   📱 WA: ${mockDriver.wa}`);
            console.log(`   🚦 Status: ${mockDriver.status}`);
            
            if (mockDriver.status !== 'Aktif') {
                console.log(`   ❌ Driver tidak aktif: ${mockDriver.status}`);
            } else {
                console.log(`   ✅ Driver valid dan aktif`);
            }
            
        } catch (error) {
            console.log(`   ❌ Error validasi driver:`, error.message);
        }
        
        console.log('\n📝 Kesimpulan:');
        console.log('- Order 128 dan 129 kemungkinan tidak memiliki status "Diklaim"');
        console.log('- Atau data driver ID/claim time tidak lengkap');
        console.log('- Atau order sudah selesai sebelumnya');
        console.log('- Perlu cek data di Google Sheets untuk memastikan');
        
    } catch (error) {
        console.error('❌ Error dalam debug:', error);
    }
}

// Jalankan debug
debugOrderStatus(); 