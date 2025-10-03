const orderProcessor = require('./orderProcessor');

// Simulasi variabel tracking yang sama dengan index.js
let lastSentOrderIndex = -1;
let lastWaitingOrdersCount = 0;
let sentOrdersInCycle = new Map(); // Ubah ke Map untuk timestamp

async function testSingleOrderLogic() {
    console.log('🧪 TEST SINGLE ORDER LOGIC');
    console.log('==========================\n');
    
    try {
        const waitingOrders = await orderProcessor.getWaitingOrders();
        
        console.log(`📊 Jumlah order menunggu: ${waitingOrders.length}`);
        console.log(`📋 Order IDs: ${waitingOrders.map(o => o[0]).join(', ')}`);
        
        if (waitingOrders.length > 0) {
            // Reset index jika jumlah order berubah
            if (lastWaitingOrdersCount !== waitingOrders.length) {
                console.log(`🔄 Jumlah order berubah dari ${lastWaitingOrdersCount} ke ${waitingOrders.length}, reset index`);
                lastSentOrderIndex = -1;
                sentOrdersInCycle.clear();
                lastWaitingOrdersCount = waitingOrders.length;
            }
            
            // PERBAIKAN: Jika hanya ada 1 order, kirim dengan interval yang lebih lama
            if (waitingOrders.length === 1) {
                const singleOrder = waitingOrders[0];
                
                // Cek apakah order ini sudah dikirim dalam 5 menit terakhir
                const now = Date.now();
                const lastSentTime = sentOrdersInCycle.get(singleOrder[0]) || 0;
                const timeSinceLastSent = now - lastSentTime;
                const MIN_INTERVAL_FOR_SINGLE_ORDER = 5 * 60 * 1000; // 5 menit
                
                console.log(`⏰ Time since last sent: ${Math.round(timeSinceLastSent/1000)} detik`);
                console.log(`⏱️ Min interval: ${Math.round(MIN_INTERVAL_FOR_SINGLE_ORDER/1000)} detik`);
                
                if (timeSinceLastSent < MIN_INTERVAL_FOR_SINGLE_ORDER) {
                    console.log(`⏳ Order ID ${singleOrder[0]} sudah dikirim ${Math.round(timeSinceLastSent/1000)} detik yang lalu`);
                    console.log(`⏳ Tunggu ${Math.round((MIN_INTERVAL_FOR_SINGLE_ORDER - timeSinceLastSent)/1000)} detik lagi`);
                    return false; // Tidak kirim
                }
                
                // Kirim order tunggal
                sentOrdersInCycle.set(singleOrder[0], now);
                console.log(`✅ Mengirim order tunggal ID: ${singleOrder[0]} (setelah ${Math.round(timeSinceLastSent/1000)} detik)`);
                return true; // Kirim
            }
            
            console.log('🔄 Multiple orders logic (tidak digunakan untuk single order)');
            return false;
            
        } else {
            console.log('❌ Tidak ada order yang Menunggu');
            return false;
        }
        
    } catch (error) {
        console.error('❌ Error saat test single order logic:', error);
        return false;
    }
}

// Jalankan test beberapa kali untuk simulasi interval
async function runSingleOrderTest() {
    console.log('🚀 MULAI TEST SINGLE ORDER');
    console.log('==========================\n');
    
    for (let i = 1; i <= 3; i++) {
        console.log(`\n🔄 TEST ${i}:`);
        console.log('----------------');
        const shouldSend = await testSingleOrderLogic();
        
        if (shouldSend) {
            console.log('📤 RESULT: AKAN MENGIRIM ORDER');
        } else {
            console.log('⏸️ RESULT: TIDAK MENGIRIM (menunggu interval)');
        }
        
        if (i < 3) {
            console.log('\n⏳ Menunggu 1 detik sebelum test berikutnya...');
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
    }
    
    console.log('\n✅ TEST SELESAI');
    console.log('\n📝 KESIMPULAN:');
    console.log('- Jika hanya ada 1 order, akan dikirim setiap 5 menit');
    console.log('- Jika ada multiple orders, akan menggunakan rolling system normal');
}

// Jalankan test
runSingleOrderTest().catch(console.error); 