const orderProcessor = require('./orderProcessor');

// Simulasi variabel tracking yang sama dengan index.js
let lastSentOrderIndex = -1;
let lastWaitingOrdersCount = 0;
let sentOrdersInCycle = new Set();

async function debugRollingSystem() {
    console.log('🔍 DEBUG ROLLING SYSTEM');
    console.log('========================');
    
    try {
        const waitingOrders = await orderProcessor.getWaitingOrders();
        
        console.log(`📊 Jumlah order menunggu: ${waitingOrders.length}`);
        console.log(`📋 Order IDs: ${waitingOrders.map(o => o[0]).join(', ')}`);
        console.log(`📍 Current lastSentOrderIndex: ${lastSentOrderIndex}`);
        console.log(`📈 Current lastWaitingOrdersCount: ${lastWaitingOrdersCount}`);
        console.log(`🔄 Current sentOrdersInCycle: ${Array.from(sentOrdersInCycle).join(', ')}`);
        
        if (waitingOrders.length > 0) {
            // Reset index jika jumlah order berubah
            if (lastWaitingOrdersCount !== waitingOrders.length) {
                console.log(`🔄 Jumlah order berubah dari ${lastWaitingOrdersCount} ke ${waitingOrders.length}, reset index`);
                lastSentOrderIndex = -1;
                sentOrdersInCycle.clear();
                lastWaitingOrdersCount = waitingOrders.length;
            }
            
            // Jika semua order dalam cycle sudah dikirim, reset cycle
            if (sentOrdersInCycle.size >= waitingOrders.length) {
                console.log('🔄 Semua order dalam cycle sudah dikirim, reset cycle');
                sentOrdersInCycle.clear();
            }
            
            // Cari order yang belum dikirim dalam cycle ini
            let attempts = 0;
            let selectedOrder = null;
            let selectedIndex = -1;
            
            console.log('🔍 Mencari order yang belum dikirim dalam cycle...');
            while (attempts < waitingOrders.length) {
                lastSentOrderIndex = (lastSentOrderIndex + 1) % waitingOrders.length;
                const order = waitingOrders[lastSentOrderIndex];
                
                console.log(`  - Cek order ID: ${order[0]}, sudah dikirim: ${sentOrdersInCycle.has(order[0])}`);
                
                // Jika order ini belum dikirim dalam cycle ini
                if (!sentOrdersInCycle.has(order[0])) {
                    selectedOrder = order;
                    selectedIndex = lastSentOrderIndex;
                    console.log(`✅ Order ID ${order[0]} dipilih (belum dikirim dalam cycle)`);
                    break;
                }
                attempts++;
            }
            
            // Jika tidak ada order yang belum dikirim, ambil order pertama
            if (!selectedOrder) {
                selectedOrder = waitingOrders[0];
                selectedIndex = 0;
                lastSentOrderIndex = 0;
                sentOrdersInCycle.clear();
                console.log('🔄 Tidak ada order baru, mulai cycle baru');
            }
            
            // Tandai order ini sudah dikirim dalam cycle
            sentOrdersInCycle.add(selectedOrder[0]);
            
            console.log(`📤 AKAN MENGIRIM: Order ID ${selectedOrder[0]}, Index: ${selectedIndex}`);
            console.log(`📝 Order yang sudah dikirim dalam cycle: ${Array.from(sentOrdersInCycle).join(', ')}`);
            
            // Simulasi pengiriman
            console.log(`✅ SIMULASI: Order ID ${selectedOrder[0]} berhasil dikirim`);
            
        } else {
            lastSentOrderIndex = -1;
            lastWaitingOrdersCount = 0;
            sentOrdersInCycle.clear();
            console.log('❌ Tidak ada order yang Menunggu');
        }
        
        console.log('\n📊 STATUS AKHIR:');
        console.log(`  - lastSentOrderIndex: ${lastSentOrderIndex}`);
        console.log(`  - lastWaitingOrdersCount: ${lastWaitingOrdersCount}`);
        console.log(`  - sentOrdersInCycle: ${Array.from(sentOrdersInCycle).join(', ')}`);
        
    } catch (error) {
        console.error('❌ Error saat debug rolling system:', error);
    }
}

// Jalankan debug beberapa kali untuk simulasi interval
async function runDebugSimulation() {
    console.log('🚀 MULAI SIMULASI ROLLING SYSTEM');
    console.log('==================================\n');
    
    for (let i = 1; i <= 5; i++) {
        console.log(`\n🔄 ITERASI ${i}:`);
        console.log('----------------');
        await debugRollingSystem();
        
        if (i < 5) {
            console.log('\n⏳ Menunggu 2 detik sebelum iterasi berikutnya...');
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }
    
    console.log('\n✅ SIMULASI SELESAI');
}

// Jalankan simulasi
runDebugSimulation().catch(console.error); 