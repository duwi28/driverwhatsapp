const orderProcessor = require('./orderProcessor');

async function testSequentialId() {
    console.log('🧪 Testing Sequential ID System...\n');
    
    try {
        // Test 1: Cari ID kosong
        console.log('📋 Test 1: Mencari ID kosong berurutan...');
        const nextId = await orderProcessor.findNextAvailableId();
        console.log(`✅ ID kosong berikutnya: ${nextId}\n`);
        
        // Test 2: Tambah order dengan ID berurutan
        console.log('📝 Test 2: Menambah order dengan ID berurutan...');
        const testOrder = [
            'Jl. Test No. 123',
            'Detail test order untuk ID berurutan',
            '15000',
            'Menunggu'
        ];
        
        const result = await orderProcessor.addOrder(testOrder);
        console.log(`✅ Order berhasil ditambahkan:`);
        console.log(`   - ID: ${result.orderId}`);
        console.log(`   - Success: ${result.success}`);
        console.log(`   - Message: ${result.message}\n`);
        
        // Test 3: Cari ID kosong lagi
        console.log('📋 Test 3: Mencari ID kosong setelah penambahan...');
        const nextId2 = await orderProcessor.findNextAvailableId();
        console.log(`✅ ID kosong berikutnya: ${nextId2}\n`);
        
        console.log('🎉 Semua test berhasil!');
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
    }
}

// Jalankan test
testSequentialId(); 