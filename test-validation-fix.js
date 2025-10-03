const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const OrderProcessor = require('./orderProcessor');
const SheetsManager = require('./sheetsManager');

async function testValidationFix() {
    console.log('🧪 TEST: IDENTIFIKASI MASALAH VALIDASI YANG MEMPENGARUHI STATISTIK');
    console.log('==================================================================');
    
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
        
        // 2. Inisialisasi instance
        console.log('2️⃣ Inisialisasi instance...');
        const sheetsManager = new SheetsManager();
        sheetsManager.setSheetsInstance(sheets);
        
        const orderProcessor = new OrderProcessor();
        await orderProcessor.initialize(sheets);
        
        // 3. Analisis data driver
        console.log('\n3️⃣ Analisis data driver...');
        const drivers = await sheetsManager.getDrivers();
        const activeDrivers = drivers.filter(d => String(d[2] || '').toLowerCase() === 'aktif');
        
        console.log(`   - Total driver: ${drivers.length}`);
        console.log(`   - Driver aktif: ${activeDrivers.length}`);
        
        // Cek inkonsistensi format driver ID
        console.log('\n4️⃣ Cek inkonsistensi format driver ID...');
        const driverIdIssues = [];
        
        activeDrivers.forEach((driver, index) => {
            const driverId = String(driver[0] || '').trim();
            const driverName = String(driver[1] || '').trim();
            const driverStatus = String(driver[2] || '').trim();
            const driverWa = String(driver[3] || '').trim();
            
            // Cek format ID
            const hasHash = driverId.startsWith('#');
            const cleanId = driverId.replace(/^#/, '');
            
            if (!cleanId || cleanId === '') {
                driverIdIssues.push({
                    row: index + 2,
                    issue: 'ID kosong',
                    driver: driverName,
                    data: { id: driverId, wa: driverWa }
                });
            }
            
            if (!driverWa || driverWa === '') {
                driverIdIssues.push({
                    row: index + 2,
                    issue: 'WA kosong',
                    driver: driverName,
                    data: { id: driverId, wa: driverWa }
                });
            }
            
            console.log(`   ${index + 1}. ${driverName}:`);
            console.log(`      ID: "${driverId}" (${hasHash ? 'dengan #' : 'tanpa #'})`);
            console.log(`      WA: "${driverWa}"`);
            console.log(`      Status: "${driverStatus}"`);
        });
        
        if (driverIdIssues.length > 0) {
            console.log('\n   ⚠️ Masalah format driver ID ditemukan:');
            driverIdIssues.forEach(issue => {
                console.log(`      - Row ${issue.row}: ${issue.issue} untuk ${issue.driver}`);
            });
        } else {
            console.log('   ✅ Format driver ID konsisten');
        }
        
        // 5. Analisis data order
        console.log('\n5️⃣ Analisis data order...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        
        console.log(`   - Total order: ${orders.length}`);
        
        // Kategorikan order berdasarkan status
        const orderByStatus = {};
        const orderIssues = [];
        
        orders.forEach((order, index) => {
            const [id, alamat, detail, ongkir, status, driverName, driverId, claimTime, reminderStatus, note] = order;
            
            if (!orderByStatus[status]) {
                orderByStatus[status] = [];
            }
            orderByStatus[status].push(order);
            
            // Cek masalah validasi
            if (status?.toLowerCase() === 'diklaim') {
                if (!driverId || driverId.trim() === '') {
                    orderIssues.push({
                        row: index + 2,
                        issue: 'Order diklaim tanpa driver ID',
                        orderId: id,
                        data: { status, driverName, driverId }
                    });
                }
                
                if (!claimTime || claimTime.trim() === '') {
                    orderIssues.push({
                        row: index + 2,
                        issue: 'Order diklaim tanpa waktu klaim',
                        orderId: id,
                        data: { status, driverId, claimTime }
                    });
                }
            }
            
            if (status?.toLowerCase() === 'selesai') {
                if (!driverId || driverId.trim() === '') {
                    orderIssues.push({
                        row: index + 2,
                        issue: 'Order selesai tanpa driver ID',
                        orderId: id,
                        data: { status, driverName, driverId }
                    });
                }
            }
        });
        
        console.log('   - Distribusi status order:');
        Object.entries(orderByStatus).forEach(([status, orders]) => {
            console.log(`      ${status}: ${orders.length} order`);
        });
        
        if (orderIssues.length > 0) {
            console.log('\n   ⚠️ Masalah data order ditemukan:');
            orderIssues.forEach(issue => {
                console.log(`      - Row ${issue.row}: ${issue.issue} (Order ${issue.orderId})`);
            });
        } else {
            console.log('   ✅ Data order valid');
        }
        
        // 6. Test validasi driver untuk order selesai
        console.log('\n6️⃣ Test validasi driver untuk order selesai...');
        const completedOrders = orders.filter(o => o[4]?.toLowerCase() === 'selesai');
        
        console.log(`   - Total order selesai: ${completedOrders.length}`);
        
        if (completedOrders.length > 0) {
            const driverStats = {};
            
            completedOrders.forEach(order => {
                const driverId = String(order[6] || '').trim();
                const ongkir = parseInt(order[3] || 0);
                
                if (driverId) {
                    if (!driverStats[driverId]) {
                        driverStats[driverId] = { orders: 0, totalOngkir: 0 };
                    }
                    driverStats[driverId].orders++;
                    driverStats[driverId].totalOngkir += ongkir;
                }
            });
            
            console.log('   - Statistik per driver:');
            Object.entries(driverStats).forEach(([driverId, stats]) => {
                const driver = activeDrivers.find(d => 
                    String(d[0]).replace(/^#/, '') === driverId ||
                    String(d[3]).trim() === driverId
                );
                const driverName = driver ? driver[1] : 'Unknown';
                console.log(`      #${driverId} ${driverName}: ${stats.orders} order, Rp${stats.totalOngkir.toLocaleString('id-ID')}`);
            });
        }
        
        // 7. Test simulasi validasi klaim order
        console.log('\n7️⃣ Test simulasi validasi klaim order...');
        
        if (activeDrivers.length > 0) {
            const testDriver = activeDrivers[0];
            const testDriverId = String(testDriver[0]).replace(/^#/, '');
            const testDriverWa = String(testDriver[3]).trim();
            
            console.log(`   - Test dengan driver: ${testDriver[1]} (#${testDriverId})`);
            console.log(`   - WA: ${testDriverWa}`);
            
            // Simulasi validasi seperti di updateOrderStatus
            const waitingOrders = orders.filter(o => o[4]?.toLowerCase() === 'menunggu');
            
            if (waitingOrders.length > 0) {
                const testOrder = waitingOrders[0];
                const testOrderId = testOrder[0];
                
                console.log(`   - Test order: ${testOrderId}`);
                
                // Simulasi validasi driver
                const driver = activeDrivers.find(d => 
                    String(d[3] || '').trim() === testDriverWa && 
                    String(d[2] || '').toLowerCase().trim() === 'aktif'
                );
                
                if (driver) {
                    console.log('   ✅ Validasi driver berhasil');
                    
                    // Simulasi cek order aktif
                    const driverIdForOrder = String(driver[0]).trim().toLowerCase();
                    const activeOrders = orders.filter(o => {
                        const orderDriverId = String(o[6] || '').trim().toLowerCase();
                        const orderStatus = (o[4] || '').toLowerCase();
                        return (orderDriverId === driverIdForOrder || orderDriverId === testDriverWa.toLowerCase()) && 
                               orderStatus !== 'selesai' && orderStatus !== 'dibatalkan';
                    });
                    
                    console.log(`   - Order aktif driver ini: ${activeOrders.length}`);
                    
                    if (activeOrders.length >= 3) {
                        console.log('   ⚠️ Driver sudah memiliki 3 order aktif');
                    } else {
                        console.log('   ✅ Driver masih bisa klaim order');
                    }
                } else {
                    console.log('   ❌ Validasi driver gagal');
                }
            } else {
                console.log('   ⚠️ Tidak ada order menunggu untuk test');
            }
        }
        
        // 8. Rekomendasi perbaikan
        console.log('\n8️⃣ Rekomendasi perbaikan...');
        
        if (driverIdIssues.length > 0) {
            console.log('   🔧 Perbaiki format driver ID:');
            console.log('      - Pastikan semua driver memiliki ID yang konsisten');
            console.log('      - Gunakan format yang sama (dengan/tanpa #)');
            console.log('      - Pastikan nomor WA terisi');
        }
        
        if (orderIssues.length > 0) {
            console.log('   🔧 Perbaiki data order:');
            console.log('      - Pastikan order diklaim memiliki driver ID dan waktu klaim');
            console.log('      - Pastikan order selesai memiliki driver ID');
            console.log('      - Validasi format status order');
        }
        
        console.log('   🔧 Perbaiki validasi di kode:');
        console.log('      - Gunakan format driver ID yang konsisten');
        console.log('      - Tambahkan validasi tanggal untuk statistik harian');
        console.log('      - Perbaiki logika perhitungan statistik');
        
        console.log('\n✅ TEST SELESAI - MASALAH VALIDASI TERIDENTIFIKASI!');
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
    }
}

// Jalankan test
testValidationFix(); 