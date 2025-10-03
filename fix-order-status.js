const { OrderProcessor } = require('./orderProcessor');
const { SheetsManager } = require('./sheetsManager');

async function diagnoseOrderStatus() {
    console.log('🔍 DIAGNOSIS: Masalah Status Order\n');
    
    try {
        // Inisialisasi
        const sheetsManager = new SheetsManager();
        await sheetsManager.initialize();
        
        const orderProcessor = new OrderProcessor();
        orderProcessor.initialize(sheetsManager);
        
        // 1. Cek semua order di kedua sheet
        console.log('1️⃣ Cek semua order di kedua sheet...');
        const orders1 = await sheetsManager.getOrders('Data Order Driver 1');
        const orders2 = await sheetsManager.getOrders('Data Order Driver 2');
        
        console.log(`   Data Order Driver 1: ${orders1.length} order`);
        console.log(`   Data Order Driver 2: ${orders2.length} order`);
        console.log('');
        
        // 2. Analisis status order
        console.log('2️⃣ Analisis status order...');
        const statusCount1 = {};
        const statusCount2 = {};
        
        orders1.forEach(order => {
            const status = order[4] || 'Unknown';
            statusCount1[status] = (statusCount1[status] || 0) + 1;
        });
        
        orders2.forEach(order => {
            const status = order[4] || 'Unknown';
            statusCount2[status] = (statusCount2[status] || 0) + 1;
        });
        
        console.log('   Status di Data Order Driver 1:');
        Object.entries(statusCount1).forEach(([status, count]) => {
            console.log(`      ${status}: ${count} order`);
        });
        
        console.log('   Status di Data Order Driver 2:');
        Object.entries(statusCount2).forEach(([status, count]) => {
            console.log(`      ${status}: ${count} order`);
        });
        console.log('');
        
        // 3. Cari order dengan ID 1
        console.log('3️⃣ Cari order dengan ID 1...');
        const order1InSheet1 = orders1.find(o => o[0] === '1');
        const order1InSheet2 = orders2.find(o => o[0] === '1');
        
        if (order1InSheet1) {
            console.log('   Order 1 ditemukan di Data Order Driver 1:');
            console.log(`      ID: ${order1InSheet1[0]}`);
            console.log(`      Alamat: ${order1InSheet1[1]}`);
            console.log(`      Detail: ${order1InSheet1[2]}`);
            console.log(`      Ongkir: ${order1InSheet1[3]}`);
            console.log(`      Status: ${order1InSheet1[4]}`);
            console.log(`      Driver Name: ${order1InSheet1[5]}`);
            console.log(`      Driver ID: ${order1InSheet1[6]}`);
            console.log(`      Claim Time: ${order1InSheet1[7]}`);
            console.log(`      Reminder Status: ${order1InSheet1[8]}`);
        }
        
        if (order1InSheet2) {
            console.log('   Order 1 ditemukan di Data Order Driver 2:');
            console.log(`      ID: ${order1InSheet2[0]}`);
            console.log(`      Status: ${order1InSheet2[4]}`);
        }
        
        if (!order1InSheet1 && !order1InSheet2) {
            console.log('   ❌ Order 1 tidak ditemukan di kedua sheet!');
        }
        console.log('');
        
        // 4. Cek driver yang mencoba konfirmasi
        console.log('4️⃣ Cek driver yang mencoba konfirmasi...');
        const driverWa = '6281241186102';
        const driverData = await sheetsManager.getDriverByWaNumber(driverWa);
        
        if (driverData) {
            console.log(`   Driver ${driverWa}:`);
            console.log(`      ID: ${driverData.id}`);
            console.log(`      Nama: ${driverData.nama}`);
            console.log(`      Status: ${driverData.status}`);
            console.log(`      Saldo: Rp${driverData.saldo.toLocaleString('id-ID')}`);
        } else {
            console.log(`   ❌ Driver ${driverWa} tidak ditemukan!`);
        }
        console.log('');
        
        // 5. Cek order yang diklaim oleh driver ini
        console.log('5️⃣ Cek order yang diklaim oleh driver ini...');
        const driverId = driverData?.id?.replace(/^#/, '') || '';
        
        const claimedByDriver1 = orders1.filter(o => 
            o[4] === 'Diklaim' && o[6] === driverId
        );
        
        const claimedByDriver2 = orders2.filter(o => 
            o[4] === 'Diklaim' && o[6] === driverId
        );
        
        console.log(`   Order diklaim oleh ${driverData?.id || 'Unknown'} di sheet 1: ${claimedByDriver1.length}`);
        claimedByDriver1.forEach(order => {
            console.log(`      Order ${order[0]} - Status: ${order[4]} - Claim Time: ${order[7]}`);
        });
        
        console.log(`   Order diklaim oleh ${driverData?.id || 'Unknown'} di sheet 2: ${claimedByDriver2.length}`);
        claimedByDriver2.forEach(order => {
            console.log(`      Order ${order[0]} - Status: ${order[4]} - Claim Time: ${order[7]}`);
        });
        console.log('');
        
        // 6. Analisis masalah
        console.log('6️⃣ Analisis masalah...');
        
        if (order1InSheet1) {
            const status = order1InSheet1[4];
            const assignedDriver = order1InSheet1[6];
            
            if (status === 'Selesai') {
                console.log('   ❌ Order 1 sudah selesai - driver tidak bisa konfirmasi lagi');
            } else if (status === 'Menunggu') {
                console.log('   ❌ Order 1 belum diklaim - driver harus klaim dulu');
            } else if (status === 'Diklaim') {
                if (assignedDriver === driverId) {
                    console.log('   ✅ Order 1 sudah diklaim oleh driver yang benar');
                    console.log('   💡 Kemungkinan ada masalah di fungsi confirmOrderCompleted');
                } else {
                    console.log(`   ❌ Order 1 diklaim oleh driver lain: ${assignedDriver}`);
                }
            } else {
                console.log(`   ⚠️ Order 1 memiliki status tidak dikenal: ${status}`);
            }
        } else {
            console.log('   ❌ Order 1 tidak ditemukan di database');
        }
        console.log('');
        
        // 7. Rekomendasi perbaikan
        console.log('7️⃣ Rekomendasi perbaikan...');
        
        if (order1InSheet1 && order1InSheet1[4] === 'Selesai') {
            console.log('   🔧 Order 1 sudah selesai, tidak perlu perbaikan');
        } else if (order1InSheet1 && order1InSheet1[4] === 'Diklaim' && order1InSheet1[6] === driverId) {
            console.log('   🔧 Order 1 sudah benar, cek fungsi confirmOrderCompleted');
        } else {
            console.log('   🔧 Perlu perbaikan data order');
        }
        
        console.log('\n✅ Diagnosis selesai!');
        
    } catch (error) {
        console.error('❌ Error dalam diagnosis:', error);
    }
}

// Jalankan diagnosis
diagnoseOrderStatus(); 