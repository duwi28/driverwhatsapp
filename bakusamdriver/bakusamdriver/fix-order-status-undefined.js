const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const SheetsManager = require('./sheetsManager');

async function fixOrderStatusUndefined() {
    console.log('🔧 FIX: ORDER DENGAN STATUS UNDEFINED');
    console.log('=====================================');
    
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
        
        // 2. Inisialisasi SheetsManager
        console.log('2️⃣ Inisialisasi SheetsManager...');
        const sheetsManager = new SheetsManager();
        sheetsManager.setSheetsInstance(sheets);
        
        // 3. Ambil data order
        console.log('3️⃣ Mengambil data order...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        
        console.log(`   - Total order: ${orders.length}`);
        
        // 4. Identifikasi order dengan status undefined
        console.log('\n4️⃣ Identifikasi order dengan status undefined...');
        const undefinedOrders = [];
        const validOrders = [];
        
        orders.forEach((order, index) => {
            const [id, alamat, detail, ongkir, status, driverName, driverId, claimTime, reminderStatus, note] = order;
            const rowNumber = index + 2;
            
            if (!status || status === 'undefined' || status === '') {
                undefinedOrders.push({
                    row: rowNumber,
                    orderId: id,
                    alamat: alamat,
                    detail: detail,
                    ongkir: ongkir,
                    currentStatus: status
                });
            } else {
                validOrders.push({
                    row: rowNumber,
                    orderId: id,
                    status: status
                });
            }
        });
        
        console.log(`   - Order dengan status undefined: ${undefinedOrders.length}`);
        console.log(`   - Order dengan status valid: ${validOrders.length}`);
        
        if (undefinedOrders.length === 0) {
            console.log('   ✅ Tidak ada order dengan status undefined');
            return;
        }
        
        // 5. Tampilkan detail order undefined
        console.log('\n5️⃣ Detail order dengan status undefined:');
        undefinedOrders.forEach((order, index) => {
            console.log(`   ${index + 1}. Row ${order.row}:`);
            console.log(`      ID: ${order.orderId}`);
            console.log(`      Alamat: ${order.alamat}`);
            console.log(`      Detail: ${order.detail}`);
            console.log(`      Ongkir: ${order.ongkir}`);
            console.log(`      Status: "${order.currentStatus}"`);
            console.log('');
        });
        
        // 6. Analisis untuk menentukan status yang benar
        console.log('6️⃣ Analisis untuk menentukan status yang benar...');
        
        const statusRecommendations = undefinedOrders.map(order => {
            let recommendedStatus = 'Menunggu';
            let reason = 'Default: order baru';
            
            // Jika ada driver ID, kemungkinan sudah diklaim
            if (order.driverId && order.driverId.trim() !== '') {
                recommendedStatus = 'Diklaim';
                reason = 'Ada driver ID';
            }
            
            // Jika ada waktu klaim, sudah diklaim
            if (order.claimTime && order.claimTime.trim() !== '') {
                recommendedStatus = 'Diklaim';
                reason = 'Ada waktu klaim';
            }
            
            // Jika ada note yang menunjukkan selesai
            if (order.note && order.note.toLowerCase().includes('selesai')) {
                recommendedStatus = 'Selesai';
                reason = 'Note menunjukkan selesai';
            }
            
            // Jika ada note yang menunjukkan dibatalkan
            if (order.note && order.note.toLowerCase().includes('dibatalkan')) {
                recommendedStatus = 'Dibatalkan';
                reason = 'Note menunjukkan dibatalkan';
            }
            
            return {
                ...order,
                recommendedStatus,
                reason
            };
        });
        
        // 7. Tampilkan rekomendasi
        console.log('7️⃣ Rekomendasi perbaikan status:');
        statusRecommendations.forEach((order, index) => {
            console.log(`   ${index + 1}. Order ${order.orderId}:`);
            console.log(`      Status saat ini: "${order.currentStatus}"`);
            console.log(`      Status yang direkomendasikan: "${order.recommendedStatus}"`);
            console.log(`      Alasan: ${order.reason}`);
            console.log('');
        });
        
        // 8. Konfirmasi dan perbaiki
        console.log('8️⃣ Memperbaiki status order...');
        
        let fixedCount = 0;
        let errorCount = 0;
        
        for (const order of statusRecommendations) {
            try {
                // Update status order
                await sheetsManager.updateOrderStatus('Data Order Driver 1', order.row, order.recommendedStatus);
                
                console.log(`   ✅ Row ${order.row}: Order ${order.orderId} diperbaiki dari "${order.currentStatus}" ke "${order.recommendedStatus}"`);
                fixedCount++;
                
            } catch (error) {
                console.log(`   ❌ Row ${order.row}: Gagal memperbaiki order ${order.orderId} - ${error.message}`);
                errorCount++;
            }
        }
        
        // 9. Verifikasi hasil
        console.log('\n9️⃣ Verifikasi hasil perbaikan...');
        const updatedOrders = await sheetsManager.getOrders('Data Order Driver 1');
        
        const updatedUndefinedOrders = updatedOrders.filter(order => {
            const status = order[4];
            return !status || status === 'undefined' || status === '';
        });
        
        console.log(`   - Order dengan status undefined setelah perbaikan: ${updatedUndefinedOrders.length}`);
        
        if (updatedUndefinedOrders.length === 0) {
            console.log('   ✅ Semua order undefined berhasil diperbaiki!');
        } else {
            console.log('   ⚠️ Masih ada order undefined yang perlu diperbaiki manual');
        }
        
        // 10. Statistik setelah perbaikan
        console.log('\n10️⃣ Statistik setelah perbaikan...');
        const orderByStatus = {};
        
        updatedOrders.forEach(order => {
            const status = order[4] || 'undefined';
            if (!orderByStatus[status]) {
                orderByStatus[status] = [];
            }
            orderByStatus[status].push(order);
        });
        
        console.log('   - Distribusi status order:');
        Object.entries(orderByStatus).forEach(([status, orders]) => {
            console.log(`      ${status}: ${orders.length} order`);
        });
        
        // 11. Cek order selesai
        const completedOrders = updatedOrders.filter(o => o[4]?.toLowerCase() === 'selesai');
        console.log(`   - Total order selesai: ${completedOrders.length}`);
        
        if (completedOrders.length > 0) {
            console.log('   ✅ Sekarang ada order selesai untuk statistik!');
        } else {
            console.log('   ⚠️ Masih belum ada order selesai');
        }
        
        console.log('\n📊 RINGKASAN PERBAIKAN:');
        console.log(`   - Order yang diperbaiki: ${fixedCount}`);
        console.log(`   - Error saat perbaikan: ${errorCount}`);
        console.log(`   - Order undefined tersisa: ${updatedUndefinedOrders.length}`);
        
        console.log('\n✅ FIX SELESAI - ORDER STATUS UNDEFINED DIPERBAIKI!');
        
    } catch (error) {
        console.error('❌ Error dalam fix:', error);
    }
}

// Jalankan fix
fixOrderStatusUndefined(); 