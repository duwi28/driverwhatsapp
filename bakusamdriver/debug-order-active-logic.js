const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const SheetsManager = require('./sheetsManager');

async function debugOrderActiveLogic() {
    console.log('🔍 DEBUG: LOGIKA CEK ORDER AKTIF');
    console.log('=================================');
    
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
        
        // 3. Ambil data
        console.log('3️⃣ Mengambil data...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        const drivers = await sheetsManager.getDrivers();
        const activeDrivers = drivers.filter(d => String(d[2] || '').toLowerCase() === 'aktif');
        
        console.log(`   - Total order: ${orders.length}`);
        console.log(`   - Total driver aktif: ${activeDrivers.length}`);
        
        // 4. Analisis order yang diklaim
        console.log('\n4️⃣ Analisis order yang diklaim...');
        const claimedOrders = orders.filter(o => o[4]?.toLowerCase() === 'diklaim');
        
        console.log(`   - Total order diklaim: ${claimedOrders.length}`);
        
        claimedOrders.forEach((order, index) => {
            const [id, alamat, detail, ongkir, status, driverName, driverId, claimTime] = order;
            console.log(`   ${index + 1}. Order ${id}:`);
            console.log(`      Driver ID dari order: "${driverId}"`);
            console.log(`      Driver Name: "${driverName}"`);
            console.log(`      Status: "${status}"`);
            console.log(`      Claim Time: "${claimTime}"`);
            console.log('');
        });
        
        // 5. Debug logika cek order aktif untuk driver #583
        console.log('5️⃣ Debug logika cek order aktif untuk driver #583...');
        
        const testDriverId = '583';
        const testDriver = activeDrivers.find(d => {
            const driverCode = String(d[0] || '').replace(/^#/, '');
            return driverCode === testDriverId;
        });
        
        if (testDriver) {
            console.log(`   - Driver ditemukan: ${testDriver[1]} (${testDriver[0]})`);
            console.log(`   - Driver WA: ${testDriver[3]}`);
            
            const driverIdForOrder = String(testDriver[0]).trim().toLowerCase();
            const driverWa = String(testDriver[3]).trim();
            
            console.log(`   - Driver ID untuk order (lowercase): "${driverIdForOrder}"`);
            console.log(`   - Driver WA (lowercase): "${driverWa}"`);
            
            // Debug setiap order
            console.log('\n   - Debug setiap order:');
            orders.forEach((order, index) => {
                const [id, alamat, detail, ongkir, status, driverName, orderDriverId, claimTime] = order;
                const orderDriverIdLower = String(orderDriverId || '').trim().toLowerCase();
                const orderStatus = String(status || '').toLowerCase();
                
                console.log(`     Order ${id}:`);
                console.log(`       Order Driver ID: "${orderDriverId}"`);
                console.log(`       Order Driver ID (lowercase): "${orderDriverIdLower}"`);
                console.log(`       Status: "${status}"`);
                console.log(`       Status (lowercase): "${orderStatus}"`);
                
                // Test kondisi filter
                const condition1 = orderDriverIdLower === driverIdForOrder;
                const condition2 = orderDriverIdLower === driverWa.toLowerCase();
                const condition3 = orderStatus !== 'selesai' && orderStatus !== 'dibatalkan';
                
                console.log(`       Condition 1 (ID match): ${condition1}`);
                console.log(`       Condition 2 (WA match): ${condition2}`);
                console.log(`       Condition 3 (status valid): ${condition3}`);
                console.log(`       Should include: ${(condition1 || condition2) && condition3}`);
                console.log('');
            });
            
            // Test filter yang sebenarnya
            console.log('   - Test filter yang sebenarnya:');
            const activeOrders = orders.filter(o => {
                const orderDriverId = String(o[6] || '').trim().toLowerCase();
                const orderStatus = String(o[4] || '').toLowerCase();
                const result = (orderDriverId === driverIdForOrder || orderDriverId === driverWa.toLowerCase()) && 
                              orderStatus !== 'selesai' && orderStatus !== 'dibatalkan';
                
                console.log(`     Order ${o[0]}: ${result ? '✅ INCLUDE' : '❌ EXCLUDE'}`);
                return result;
            });
            
            console.log(`   - Hasil filter: ${activeOrders.length} order aktif`);
            
            if (activeOrders.length > 0) {
                console.log('   - Order yang terdeteksi aktif:');
                activeOrders.forEach(order => {
                    console.log(`     - Order ${order[0]}: ${order[1]} (Driver: ${order[6]})`);
                });
            }
        }
        
        // 6. Test dengan driver lain
        console.log('\n6️⃣ Test dengan driver #001...');
        
        const testDriver2Id = '001';
        const testDriver2 = activeDrivers.find(d => {
            const driverCode = String(d[0] || '').replace(/^#/, '');
            return driverCode === testDriver2Id;
        });
        
        if (testDriver2) {
            console.log(`   - Driver ditemukan: ${testDriver2[1]} (${testDriver2[0]})`);
            
            const driverIdForOrder2 = String(testDriver2[0]).trim().toLowerCase();
            const driverWa2 = String(testDriver2[3]).trim();
            
            console.log(`   - Driver ID untuk order: "${driverIdForOrder2}"`);
            console.log(`   - Driver WA: "${driverWa2}"`);
            
            // Cari order yang diklaim oleh driver ini
            const driverOrders = claimedOrders.filter(o => {
                const orderDriverId = String(o[6] || '').trim();
                return orderDriverId === testDriver2Id;
            });
            
            console.log(`   - Order yang diklaim oleh driver ini: ${driverOrders.length}`);
            driverOrders.forEach(order => {
                console.log(`     - Order ${order[0]}: ${order[1]} (Driver ID: "${order[6]}")`);
            });
            
            // Test filter
            const activeOrders2 = orders.filter(o => {
                const orderDriverId = String(o[6] || '').trim().toLowerCase();
                const orderStatus = String(o[4] || '').toLowerCase();
                return (orderDriverId === driverIdForOrder2 || orderDriverId === driverWa2.toLowerCase()) && 
                       orderStatus !== 'selesai' && orderStatus !== 'dibatalkan';
            });
            
            console.log(`   - Order aktif terdeteksi: ${activeOrders2.length}`);
        }
        
        // 7. Identifikasi masalah
        console.log('\n7️⃣ Identifikasi masalah...');
        
        const issues = [];
        
        // Cek apakah ada perbedaan format driver ID
        claimedOrders.forEach(order => {
            const orderDriverId = String(order[6] || '').trim();
            const driver = activeDrivers.find(d => {
                const driverCode = String(d[0] || '').replace(/^#/, '');
                return driverCode === orderDriverId;
            });
            
            if (driver) {
                const driverIdForOrder = String(driver[0]).trim().toLowerCase();
                const orderDriverIdLower = orderDriverId.toLowerCase();
                
                if (driverIdForOrder !== orderDriverIdLower) {
                    issues.push({
                        orderId: order[0],
                        orderDriverId: orderDriverId,
                        orderDriverIdLower: orderDriverIdLower,
                        driverIdForOrder: driverIdForOrder,
                        difference: `Format berbeda: "${orderDriverId}" vs "${driver[0]}"`
                    });
                }
            }
        });
        
        if (issues.length > 0) {
            console.log('   ⚠️ Masalah format driver ID ditemukan:');
            issues.forEach(issue => {
                console.log(`     - Order ${issue.orderId}: ${issue.difference}`);
            });
        } else {
            console.log('   ✅ Format driver ID konsisten');
        }
        
        // 8. Solusi
        console.log('\n8️⃣ Solusi yang disarankan...');
        
        if (issues.length > 0) {
            console.log('   🔧 Perbaiki logika filter:');
            console.log('      - Normalisasi format driver ID sebelum perbandingan');
            console.log('      - Gunakan format yang konsisten (dengan/tanpa #)');
        }
        
        console.log('   🔧 Perbaiki validasi di orderProcessor.js:');
        console.log('      - Pastikan format driver ID konsisten');
        console.log('      - Tambahkan debug log untuk troubleshooting');
        console.log('      - Perbaiki logika cek order aktif');
        
        console.log('\n✅ DEBUG SELESAI - MASALAH LOGIKA ORDER AKTIF TERIDENTIFIKASI!');
        
    } catch (error) {
        console.error('❌ Error dalam debug:', error);
    }
}

// Jalankan debug
debugOrderActiveLogic(); 