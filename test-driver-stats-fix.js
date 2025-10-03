const { GoogleAuth } = require('google-auth-library');
const { google } = require('googleapis');
const SheetsManager = require('./sheetsManager');

// Test untuk memverifikasi perbaikan sistem statistik driver
async function testDriverStatsFix() {
    console.log('🧪 [TEST] Memulai test perbaikan sistem statistik driver...\n');

    try {
        // Inisialisasi SheetsManager
        const auth = new GoogleAuth({
            keyFile: './credentials.json',
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });

        const sheets = google.sheets({ version: 'v4', auth });
        const sheetsManager = new SheetsManager();
        sheetsManager.setSheetsInstance(sheets);

        // Test Case 1: Test parsing angka yang robust
        console.log('📊 [TEST CASE 1] Test parsing angka yang robust...');
        
        const testData = [
            '0',           // Normal
            '5',           // Normal
            '1,500',       // Dengan koma
            '2.500',       // Dengan titik
            'Rp 3,000',    // Dengan currency
            '4,000.50',    // Decimal dengan koma
            '5.000,75',    // Decimal dengan titik dan koma
            '',            // Kosong
            null,          // Null
            undefined,     // Undefined
            'abc123def',   // Mixed
            '123abc456'    // Mixed
        ];

        testData.forEach((value, index) => {
            const parsed = parseInt(String(value || '0').replace(/[^\d]/g, ''), 10) || 0;
            const parsedFloat = parseFloat(String(value || '0').replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;
            console.log(`  ${index + 1}. "${value}" → parseInt: ${parsed}, parseFloat: ${parsedFloat}`);
        });

        // Test Case 2: Test update stats dengan data kosong
        console.log('\n📊 [TEST CASE 2] Test update stats dengan data kosong...');
        
        const testWaNumber = '6281234567890'; // Nomor WA test
        console.log(`  Testing dengan WA: ${testWaNumber}`);
        
        try {
            await sheetsManager.updateDriverStats(testWaNumber, 1, 2250, 15000);
            console.log('  ✅ Update stats berhasil (jika driver ditemukan)');
        } catch (error) {
            console.log(`  ⚠️ Update stats gagal: ${error.message}`);
        }

        // Test Case 3: Test update stats dengan data existing
        console.log('\n📊 [TEST CASE 3] Test update stats dengan data existing...');
        
        // Ambil data driver untuk test
        const drivers = await sheetsManager.getDrivers();
        if (drivers.length > 0) {
            const firstDriver = drivers[0];
            const driverWa = firstDriver[3]; // Kolom D (WA)
            
            if (driverWa) {
                console.log(`  Testing dengan driver existing: ${driverWa}`);
                
                // Simulasi data current
                const currentOrders = parseInt(String(firstDriver[6] || '0').replace(/[^\d]/g, ''), 10) || 0;
                const currentKomisi = parseFloat(String(firstDriver[7] || '0').replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;
                const currentTotal = parseInt(String(firstDriver[11] || '0').replace(/[^\d]/g, ''), 10) || 0;
                const currentPendapatan = parseFloat(String(firstDriver[12] || '0').replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;
                
                console.log(`  Current stats: ${currentOrders} orders, ${currentKomisi} komisi, ${currentTotal} total, ${currentPendapatan} pendapatan`);
                
                // Test increment
                const increment = 1;
                const komisiIncrement = 2250;
                const pendapatanIncrement = 15000;
                
                const expectedOrders = currentOrders + increment;
                const expectedKomisi = currentKomisi + komisiIncrement;
                const expectedTotal = currentTotal + increment;
                const expectedPendapatan = currentPendapatan + pendapatanIncrement;
                
                console.log(`  Expected after increment: ${expectedOrders} orders, ${expectedKomisi} komisi, ${expectedTotal} total, ${expectedPendapatan} pendapatan`);
                
                try {
                    await sheetsManager.updateDriverStats(driverWa, increment, komisiIncrement, pendapatanIncrement);
                    console.log('  ✅ Update stats berhasil');
                    
                    // Verifikasi hasil
                    const updatedDrivers = await sheetsManager.getDrivers();
                    const updatedDriver = updatedDrivers.find(d => String(d[3] || '').trim() === String(driverWa).trim());
                    
                    if (updatedDriver) {
                        const actualOrders = parseInt(String(updatedDriver[6] || '0').replace(/[^\d]/g, ''), 10) || 0;
                        const actualKomisi = parseFloat(String(updatedDriver[7] || '0').replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;
                        const actualTotal = parseInt(String(updatedDriver[11] || '0').replace(/[^\d]/g, ''), 10) || 0;
                        const actualPendapatan = parseFloat(String(updatedDriver[12] || '0').replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;
                        
                        console.log(`  Actual after update: ${actualOrders} orders, ${actualKomisi} komisi, ${actualTotal} total, ${actualPendapatan} pendapatan`);
                        
                        // Verifikasi increment
                        if (actualOrders === expectedOrders && 
                            actualKomisi === expectedKomisi && 
                            actualTotal === expectedTotal && 
                            actualPendapatan === expectedPendapatan) {
                            console.log('  ✅ Increment berhasil dan akurat!');
                        } else {
                            console.log('  ❌ Increment tidak akurat!');
                            console.log(`    Orders: expected ${expectedOrders}, got ${actualOrders}`);
                            console.log(`    Komisi: expected ${expectedKomisi}, got ${actualKomisi}`);
                            console.log(`    Total: expected ${expectedTotal}, got ${actualTotal}`);
                            console.log(`    Pendapatan: expected ${expectedPendapatan}, got ${actualPendapatan}`);
                        }
                    } else {
                        console.log('  ❌ Driver tidak ditemukan setelah update');
                    }
                    
                } catch (error) {
                    console.log(`  ❌ Update stats gagal: ${error.message}`);
                }
            } else {
                console.log('  ⚠️ Driver pertama tidak memiliki nomor WA');
            }
        } else {
            console.log('  ⚠️ Tidak ada data driver untuk test');
        }

        // Test Case 4: Test string comparison yang konsisten
        console.log('\n📊 [TEST CASE 4] Test string comparison yang konsisten...');
        
        const testWaNumbers = [
            '6285961195820',
            ' 6285961195820 ',
            '6285961195820',
            '6285961195820',
            '6285961195820'
        ];
        
        testWaNumbers.forEach((wa, index) => {
            const normalized = String(wa || '').trim();
            console.log(`  ${index + 1}. "${wa}" → normalized: "${normalized}"`);
        });

        // Test Case 5: Test error handling
        console.log('\n📊 [TEST CASE 5] Test error handling...');
        
        try {
            await sheetsManager.updateDriverStats('', 1, 2250, 15000);
            console.log('  ⚠️ Update dengan WA kosong tidak throw error');
        } catch (error) {
            console.log(`  ✅ Error handling berfungsi: ${error.message}`);
        }

        console.log('\n🎉 [TEST] Test perbaikan sistem statistik driver selesai!');

    } catch (error) {
        console.error('❌ [TEST ERROR]:', error);
    }
}

// Jalankan test jika file dijalankan langsung
if (require.main === module) {
    testDriverStatsFix();
}

module.exports = { testDriverStatsFix }; 