const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const OrderProcessor = require('./orderProcessor');
const SheetsManager = require('./sheetsManager');

async function testDriverClaimValidation() {
    console.log('🧪 TEST: VALIDASI DRIVER KLAIM ORDER');
    console.log('====================================');
    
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
        
        // 4. Analisis data order
        console.log('\n4️⃣ Analisis data order...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        
        console.log(`   - Total order: ${orders.length}`);
        
        // Kategorikan order berdasarkan status
        const orderByStatus = {};
        orders.forEach(order => {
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
        
        // 5. Test validasi driver untuk order yang diklaim
        console.log('\n5️⃣ Test validasi driver untuk order yang diklaim...');
        const claimedOrders = orders.filter(o => o[4]?.toLowerCase() === 'diklaim');
        
        console.log(`   - Total order diklaim: ${claimedOrders.length}`);
        
        if (claimedOrders.length > 0) {
            console.log('   - Detail order diklaim:');
            claimedOrders.forEach((order, index) => {
                const [id, alamat, detail, ongkir, status, driverName, driverId, claimTime] = order;
                console.log(`     ${index + 1}. Order ${id}:`);
                console.log(`        Alamat: ${alamat}`);
                console.log(`        Driver: ${driverName} (#${driverId})`);
                console.log(`        Waktu klaim: ${claimTime}`);
                console.log('');
            });
            
            // 6. Test validasi driver untuk setiap order diklaim
            console.log('6️⃣ Test validasi driver untuk setiap order diklaim...');
            
            for (const order of claimedOrders) {
                const [orderId, alamat, detail, ongkir, status, driverName, driverId, claimTime] = order;
                
                console.log(`   - Testing Order ${orderId} (Driver: #${driverId} ${driverName}):`);
                
                // Cari driver berdasarkan driver ID
                const driver = activeDrivers.find(d => {
                    const driverCode = String(d[0] || '').replace(/^#/, '');
                    return driverCode === String(driverId || '').trim();
                });
                
                if (driver) {
                    console.log(`     ✅ Driver ditemukan: ${driver[1]} (${driver[0]})`);
                    console.log(`     ✅ Status driver: ${driver[2]}`);
                    console.log(`     ✅ WA driver: ${driver[3]}`);
                    
                    // Test validasi seperti di updateOrderStatus
                    const driverIdForOrder = String(driver[0]).trim().toLowerCase();
                    const driverWa = String(driver[3]).trim();
                    
                    const activeOrders = orders.filter(o => {
                        const orderDriverId = String(o[6] || '').trim().toLowerCase();
                        const orderStatus = (o[4] || '').toLowerCase();
                        return (orderDriverId === driverIdForOrder || orderDriverId === driverWa.toLowerCase()) && 
                               orderStatus !== 'selesai' && orderStatus !== 'dibatalkan';
                    });
                    
                    console.log(`     📦 Order aktif driver ini: ${activeOrders.length}`);
                    
                    if (activeOrders.length >= 3) {
                        console.log(`     ⚠️ Driver sudah memiliki ${activeOrders.length} order aktif`);
                    } else {
                        console.log(`     ✅ Driver masih bisa klaim order (${activeOrders.length}/3)`);
                    }
                    
                } else {
                    console.log(`     ❌ Driver #${driverId} tidak ditemukan di data driver aktif`);
                    
                    // Cek apakah driver ada tapi tidak aktif
                    const inactiveDriver = drivers.find(d => {
                        const driverCode = String(d[0] || '').replace(/^#/, '');
                        return driverCode === String(driverId || '').trim();
                    });
                    
                    if (inactiveDriver) {
                        console.log(`     ⚠️ Driver ditemukan tapi tidak aktif: ${inactiveDriver[1]} (status: ${inactiveDriver[2]})`);
                    } else {
                        console.log(`     ❌ Driver #${driverId} tidak ada di data driver sama sekali`);
                    }
                }
                console.log('');
            }
        }
        
        // 7. Test simulasi klaim order
        console.log('7️⃣ Test simulasi klaim order...');
        
        const waitingOrders = orders.filter(o => o[4]?.toLowerCase() === 'menunggu');
        console.log(`   - Total order menunggu: ${waitingOrders.length}`);
        
        if (waitingOrders.length > 0 && activeDrivers.length > 0) {
            const testOrder = waitingOrders[0];
            const testDriver = activeDrivers[0];
            
            const [orderId, alamat, detail, ongkir, status] = testOrder;
            const [driverCode, driverName, driverStatus, driverWa] = testDriver;
            
            console.log(`   - Test order: ${orderId} (${alamat})`);
            console.log(`   - Test driver: ${driverName} (${driverCode}) - ${driverWa}`);
            
            // Simulasi validasi seperti di updateOrderStatus
            console.log('   - Simulasi validasi:');
            
            // 1. Validasi driver aktif
            if (String(driverStatus).toLowerCase() !== 'aktif') {
                console.log('     ❌ Driver tidak aktif');
            } else {
                console.log('     ✅ Driver aktif');
            }
            
            // 2. Cek saldo minimum
            const saldo = parseFloat(String(testDriver[4] || '0').replace(/[^\d.-]/g, '')) || 0;
            if (saldo < 10000) {
                console.log(`     ❌ Saldo kurang dari Rp10.000 (saldo: Rp${saldo.toLocaleString('id-ID')})`);
            } else {
                console.log(`     ✅ Saldo cukup: Rp${saldo.toLocaleString('id-ID')}`);
            }
            
            // 3. Cek order aktif
            const driverIdForOrder = String(driverCode).trim().toLowerCase();
            const activeOrders = orders.filter(o => {
                const orderDriverId = String(o[6] || '').trim().toLowerCase();
                const orderStatus = (o[4] || '').toLowerCase();
                return (orderDriverId === driverIdForOrder || orderDriverId === driverWa.toLowerCase()) && 
                       orderStatus !== 'selesai' && orderStatus !== 'dibatalkan';
            });
            
            console.log(`     📦 Order aktif saat ini: ${activeOrders.length}`);
            
            if (activeOrders.length >= 3) {
                console.log('     ❌ Driver sudah memiliki 3 order aktif');
            } else {
                console.log(`     ✅ Driver masih bisa klaim order (${activeOrders.length}/3)`);
            }
            
            // 4. Cek rate limiting
            const canClaim = orderProcessor.checkDriverRateLimit(driverWa);
            if (canClaim) {
                console.log('     ✅ Rate limiting: Driver bisa klaim');
            } else {
                console.log('     ❌ Rate limiting: Driver terlalu sering klaim');
            }
        }
        
        // 8. Identifikasi masalah validasi
        console.log('\n8️⃣ Identifikasi masalah validasi...');
        
        const validationIssues = [];
        
        // Cek inkonsistensi format driver ID
        claimedOrders.forEach(order => {
            const driverId = String(order[6] || '').trim();
            const driver = activeDrivers.find(d => {
                const driverCode = String(d[0] || '').replace(/^#/, '');
                return driverCode === driverId;
            });
            
            if (!driver) {
                validationIssues.push({
                    type: 'Driver tidak ditemukan',
                    orderId: order[0],
                    driverId: driverId,
                    description: `Order ${order[0]} diklaim oleh driver #${driverId} yang tidak ada di data driver aktif`
                });
            }
        });
        
        if (validationIssues.length > 0) {
            console.log('   ⚠️ Masalah validasi ditemukan:');
            validationIssues.forEach(issue => {
                console.log(`     - ${issue.type}: ${issue.description}`);
            });
        } else {
            console.log('   ✅ Tidak ada masalah validasi yang ditemukan');
        }
        
        // 9. Rekomendasi perbaikan
        console.log('\n9️⃣ Rekomendasi perbaikan validasi...');
        
        if (validationIssues.length > 0) {
            console.log('   🔧 Perbaiki data driver:');
            console.log('      - Pastikan semua driver yang mengklaim order ada di data driver aktif');
            console.log('      - Perbaiki format driver ID agar konsisten');
        }
        
        console.log('   🔧 Perbaiki validasi di kode:');
        console.log('      - Gunakan format driver ID yang konsisten (dengan/tanpa #)');
        console.log('      - Tambahkan validasi driver sebelum update order');
        console.log('      - Perbaiki logika cek order aktif');
        
        console.log('\n✅ TEST SELESAI - VALIDASI DRIVER KLAIM ORDER DIPERIKSA!');
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
    }
}

// Jalankan test
testDriverClaimValidation(); 