const { google } = require('googleapis');
const config = require('./config');
const sheetsManager = require('./sheetsManager');

async function testHybridValidation() {
    try {
        console.log('🧪 Test: Sistem Hybrid Validation Order Aktif');
        console.log('=============================================\n');
        
        // Inisialisasi Google Sheets
        const auth = new google.auth.GoogleAuth({
            keyFile: 'credentials.json',
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });
        const client = await auth.getClient();
        const sheets = google.sheets({ version: 'v4', auth: client });
        sheetsManager.setSheetsInstance(sheets);

        // Test 1: Cek data driver
        console.log('📋 Test 1: Data Driver');
        console.log('----------------------');
        const drivers = await sheetsManager.getDrivers();
        console.log(`Total driver: ${drivers.length}`);
        
        // Ambil beberapa driver untuk test
        const testDrivers = drivers.slice(0, 3);
        testDrivers.forEach((driver, index) => {
            console.log(`${index + 1}. ID: "${driver[0]}", Nama: "${driver[1]}", WA: "${driver[2]}"`);
        });
        console.log('');

        // Test 2: Cek data order
        console.log('📦 Test 2: Data Order');
        console.log('---------------------');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        console.log(`Total order: ${orders.length}`);
        
        // Filter order yang diklaim
        const claimedOrders = orders.filter(o => {
            const status = (o[4] || '').toLowerCase();
            const driverId = (o[6] || '').trim();
            return status === 'diklaim' && driverId !== '';
        });
        
        console.log(`Order yang diklaim: ${claimedOrders.length}`);
        claimedOrders.slice(0, 5).forEach((order, index) => {
            console.log(`${index + 1}. Order: "${order[0]}", Status: "${order[4]}", DriverID: "${order[6]}"`);
        });
        console.log('');

        // Test 3: Test Hybrid Validation
        console.log('🔍 Test 3: Hybrid Validation');
        console.log('----------------------------');
        
        for (const testDriver of testDrivers) {
            const driverJid = testDriver[2]; // Nomor WA
            const driverId = testDriver[0];  // ID Driver
            
            console.log(`\n🧪 Testing Driver: ${driverId} (${driverJid})`);
            
            // OPSI 1: Cek berdasarkan nomor WhatsApp
            let activeOrders = orders.filter(o => {
                const orderDriverId = (o[6] || '').trim();
                const orderStatus = (o[4] || '').toLowerCase();
                return orderDriverId === driverJid && orderStatus !== 'selesai' && orderStatus !== 'dibatalkan';
            });
            
            console.log(`  📱 Berdasarkan nomor WA: ${activeOrders.length} order aktif`);
            
            // OPSI 2: Jika tidak ada, cek berdasarkan ID Driver
            if (activeOrders.length === 0) {
                activeOrders = orders.filter(o => {
                    const orderDriverId = (o[6] || '').trim();
                    const orderStatus = (o[4] || '').toLowerCase();
                    return orderDriverId === driverId && orderStatus !== 'selesai' && orderStatus !== 'dibatalkan';
                });
                
                console.log(`  🆔 Berdasarkan ID Driver: ${activeOrders.length} order aktif`);
            }
            
            // Validasi batas
            if (activeOrders.length >= 3) {
                console.log(`  ⚠️  DRIVER INI SUDAH MEMILIKI ${activeOrders.length} ORDER AKTIF!`);
                console.log(`  📋 Order aktif:`);
                activeOrders.forEach((order, index) => {
                    console.log(`     ${index + 1}. Order ${order[0]} - ${order[4]}`);
                });
            } else {
                console.log(`  ✅ Driver masih bisa klaim order (${activeOrders.length}/3)`);
            }
        }

        console.log('\n✅ Test selesai!');
        
    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

// Jalankan test
testHybridValidation(); 