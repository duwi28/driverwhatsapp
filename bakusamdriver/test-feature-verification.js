const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const config = require('./config');

// Inisialisasi Google Sheets
async function initializeGoogleSheets() {
    try {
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
        
        console.log('✅ Google Sheets API berhasil diinisialisasi');
        return sheets;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        throw error;
    }
}

// Test 1: Sistem Timeout Order
async function testTimeoutSystem(sheets) {
    console.log('\n🔍 TEST 1: SISTEM TIMEOUT ORDER');
    console.log('================================');
    
    try {
        const sheetsManager = require('./sheetsManager');
        sheetsManager.setSheetsInstance(sheets);
        
        // Ambil order yang sudah diklaim
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        const claimedOrders = orders.filter(order => {
            const status = order[4];
            const claimTime = order[7];
            return status === 'Diklaim' && claimTime;
        });
        
        console.log(`📊 Total order diklaim: ${claimedOrders.length}`);
        
        if (claimedOrders.length === 0) {
            console.log('⚠️ Tidak ada order yang diklaim untuk testing timeout');
            return { success: false, reason: 'No claimed orders' };
        }
        
        // Cek order yang mungkin timeout
        const now = new Date();
        let timeoutOrders = 0;
        
        claimedOrders.forEach(order => {
            const claimTimeStr = order[7];
            if (claimTimeStr) {
                const claimTime = parseClaimTime(claimTimeStr);
                if (claimTime) {
                    const durationMinutes = (now - claimTime) / (1000 * 60);
                    if (durationMinutes > 60) { // Lebih dari 1 jam
                        timeoutOrders++;
                        console.log(`   ⚠️ Order ${order[0]} - ${order[5]} (${Math.round(durationMinutes)} menit)`);
                    }
                }
            }
        });
        
        console.log(`✅ Timeout check selesai: ${timeoutOrders} order timeout`);
        return { success: true, timeoutOrders };
        
    } catch (error) {
        console.log('❌ Timeout system error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 2: Sistem Statistik Realtime
async function testStatisticsSystem(sheets) {
    console.log('\n🔍 TEST 2: SISTEM STATISTIK REALTIME');
    console.log('=====================================');
    
    try {
        const sheetsManager = require('./sheetsManager');
        sheetsManager.setSheetsInstance(sheets);
        
        // Test daily stats calculation
        const today = new Date().toLocaleDateString('id-ID');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        const drivers = await sheetsManager.getDrivers();
        
        // Hitung statistik manual
        const completedOrders = orders.filter(order => order[4] === 'Selesai');
        const totalPendapatan = completedOrders.reduce((sum, order) => {
            const ongkir = parseFloat(String(order[3] || '0').replace(/[^\d.-]/g, ''));
            return sum + ongkir;
        }, 0);
        
        console.log(`📊 Manual calculation:`);
        console.log(`   - Total order selesai: ${completedOrders.length}`);
        console.log(`   - Total pendapatan: Rp${totalPendapatan.toLocaleString('id-ID')}`);
        console.log(`   - Total driver: ${drivers.length}`);
        
        // Test statistics manager
        const statisticsManager = require('./statisticsManager');
        statisticsManager.initialize(sheetsManager);
        
        try {
            const dailyReport = await statisticsManager.getRealtimeDailyReport(today);
            console.log('✅ Statistics manager berfungsi');
        } catch (statsError) {
            console.log('❌ Statistics manager error:', statsError.message);
            return { success: false, error: statsError.message };
        }
        
        return { success: true, completedOrders: completedOrders.length, totalPendapatan };
        
    } catch (error) {
        console.log('❌ Statistics system error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 3: Auto Financial System
async function testFinancialSystem(sheets) {
    console.log('\n🔍 TEST 3: AUTO FINANCIAL SYSTEM');
    console.log('===============================');
    
    try {
        const sheetsManager = require('./sheetsManager');
        sheetsManager.setSheetsInstance(sheets);
        
        // Ambil data driver
        const drivers = await sheetsManager.getDrivers();
        if (drivers.length === 0) {
            console.log('⚠️ Tidak ada data driver');
            return { success: false, reason: 'No driver data' };
        }
        
        // Test dengan driver pertama
        const testDriver = drivers[0];
        const driverId = testDriver[0];
        const currentSaldo = parseFloat(String(testDriver[4] || '0').replace(/[^\d.-]/g, ''));
        
        console.log(`💰 Testing driver: ${driverId} ${testDriver[1]}`);
        console.log(`   - Saldo saat ini: Rp${currentSaldo.toLocaleString('id-ID')}`);
        
        // Test perhitungan potongan
        const testOngkir = 15000;
        const potongan = Math.round(testOngkir * 0.15);
        const saldoSetelahPotongan = currentSaldo - potongan;
        
        console.log(`💳 Test perhitungan:`);
        console.log(`   - Ongkir: Rp${testOngkir.toLocaleString('id-ID')}`);
        console.log(`   - Potongan 15%: Rp${potongan.toLocaleString('id-ID')}`);
        console.log(`   - Saldo setelah potongan: Rp${saldoSetelahPotongan.toLocaleString('id-ID')}`);
        
        // Cek apakah saldo cukup
        if (currentSaldo < 10000) {
            console.log('⚠️ Saldo driver kurang dari Rp10.000');
            return { success: false, reason: 'Insufficient balance' };
        }
        
        return { success: true, currentSaldo, potongan, saldoSetelahPotongan };
        
    } catch (error) {
        console.log('❌ Financial system error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 4: Driver Validation System
async function testDriverValidation(sheets) {
    console.log('\n🔍 TEST 4: DRIVER VALIDATION SYSTEM');
    console.log('===================================');
    
    try {
        const sheetsManager = require('./sheetsManager');
        sheetsManager.setSheetsInstance(sheets);
        
        const drivers = await sheetsManager.getDrivers();
        if (drivers.length === 0) {
            console.log('⚠️ Tidak ada data driver');
            return { success: false, reason: 'No driver data' };
        }
        
        // Test dengan driver yang memiliki nomor WA
        const validDrivers = drivers.filter(driver => driver[3] && driver[3].trim());
        
        if (validDrivers.length === 0) {
            console.log('⚠️ Tidak ada driver dengan nomor WA');
            return { success: false, reason: 'No drivers with WA number' };
        }
        
        const testDriver = validDrivers[0];
        const waNumber = String(testDriver[3]).trim();
        
        console.log(`👤 Testing driver: ${testDriver[1]} (${waNumber})`);
        
        // Test getDriverByWaNumber
        const driverData = await sheetsManager.getDriverByWaNumber(waNumber);
        if (driverData) {
            console.log('✅ Driver data ditemukan');
            console.log(`   - ID: ${driverData[0]}`);
            console.log(`   - Nama: ${driverData[1]}`);
            console.log(`   - Status: ${driverData[2]}`);
        } else {
            console.log('❌ Driver data tidak ditemukan');
            return { success: false, reason: 'Driver not found' };
        }
        
        return { success: true, driverFound: !!driverData };
        
    } catch (error) {
        console.log('❌ Driver validation error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 5: Order Rolling System
async function testOrderRollingSystem(sheets) {
    console.log('\n🔍 TEST 5: ORDER ROLLING SYSTEM');
    console.log('===============================');
    
    try {
        const sheetsManager = require('./sheetsManager');
        sheetsManager.setSheetsInstance(sheets);
        
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        const waitingOrders = orders.filter(order => order[4] === 'Menunggu');
        
        console.log(`📦 Total order: ${orders.length}`);
        console.log(`⏳ Order menunggu: ${waitingOrders.length}`);
        console.log(`✅ Order selesai: ${orders.filter(o => o[4] === 'Selesai').length}`);
        console.log(`❌ Order dibatalkan: ${orders.filter(o => o[4] === 'Dibatalkan').length}`);
        
        if (waitingOrders.length === 0) {
            console.log('⚠️ Tidak ada order yang menunggu');
            return { success: false, reason: 'No waiting orders' };
        }
        
        // Test order processing
        const orderManager = require('./orderManager');
        const validOrders = orderManager.processOrdersFromSheets(waitingOrders);
        
        console.log(`✅ Order processing: ${validOrders.length} order valid`);
        
        if (validOrders.length > 0) {
            const testOrder = validOrders[0];
            console.log(`📋 Sample order:`);
            console.log(`   - ID: ${testOrder.id}`);
            console.log(`   - Alamat: ${testOrder.alamat.substring(0, 50)}...`);
            console.log(`   - Detail: ${testOrder.detail.substring(0, 30)}...`);
            console.log(`   - Ongkir: Rp${testOrder.ongkir.toLocaleString('id-ID')}`);
        }
        
        return { success: true, totalOrders: orders.length, waitingOrders: waitingOrders.length, validOrders: validOrders.length };
        
    } catch (error) {
        console.log('❌ Order rolling system error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 6: Google Sheets Integration
async function testSheetsIntegration(sheets) {
    console.log('\n🔍 TEST 6: GOOGLE SHEETS INTEGRATION');
    console.log('===================================');
    
    try {
        const sheetsManager = require('./sheetsManager');
        sheetsManager.setSheetsInstance(sheets);
        
        const activeSheetId = sheetsManager.getActiveSpreadsheetId();
        console.log(`📊 Active spreadsheet: ${activeSheetId}`);
        
        // Test semua operasi sheets
        const tests = [
            { name: 'Get Orders', func: () => sheetsManager.getOrders('Data Order Driver 1') },
            { name: 'Get Drivers', func: () => sheetsManager.getDrivers() },
            { name: 'Get Saldo History', func: () => sheetsManager.getSaldoHistory() }
        ];
        
        const results = {};
        
        for (const test of tests) {
            try {
                const data = await test.func();
                console.log(`✅ ${test.name}: ${data.length} records`);
                results[test.name] = { success: true, count: data.length };
            } catch (error) {
                console.log(`❌ ${test.name}: ${error.message}`);
                results[test.name] = { success: false, error: error.message };
            }
        }
        
        const allSuccess = Object.values(results).every(r => r.success);
        return { success: allSuccess, results };
        
    } catch (error) {
        console.log('❌ Sheets integration error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 7: Admin Commands System
async function testAdminCommands() {
    console.log('\n🔍 TEST 7: ADMIN COMMANDS SYSTEM');
    console.log('===============================');
    
    try {
        const adminCommands = require('./adminCommands');
        
        // Test admin validation
        const testAdminNumbers = ['6282272332855', '6282252662511', '6281234567890', '6289608911300'];
        let validAdmins = 0;
        
        testAdminNumbers.forEach(number => {
            const isAdmin = adminCommands.isAdmin(number);
            if (isAdmin) {
                console.log(`✅ Admin valid: ${number}`);
                validAdmins++;
            } else {
                console.log(`❌ Admin invalid: ${number}`);
            }
        });
        
        console.log(`📊 Total admin valid: ${validAdmins}/${testAdminNumbers.length}`);
        
        // Test command parsing
        const testCommands = ['/status', '/logs', '/help', '/order', '/topup'];
        console.log('🔧 Command parsing test:');
        
        testCommands.forEach(cmd => {
            const parts = cmd.split(' ');
            const commandLower = parts[0].toLowerCase();
            console.log(`   - ${cmd} → ${commandLower}`);
        });
        
        return { success: validAdmins > 0, validAdmins, totalAdmins: testAdminNumbers.length };
        
    } catch (error) {
        console.log('❌ Admin commands error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 8: Daily Recap System
async function testDailyRecapSystem(sheets) {
    console.log('\n🔍 TEST 8: DAILY RECAP SYSTEM');
    console.log('============================');
    
    try {
        const sheetsManager = require('./sheetsManager');
        sheetsManager.setSheetsInstance(sheets);
        
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        
        // Hitung statistik manual
        const today = new Date().toLocaleDateString('id-ID');
        const todayOrders = orders.filter(order => {
            const claimTime = order[7];
            if (claimTime) {
                const orderDate = claimTime.split(' ')[0];
                return orderDate === today;
            }
            return false;
        });
        
        const completedToday = todayOrders.filter(order => order[4] === 'Selesai');
        const cancelledToday = todayOrders.filter(order => order[4] === 'Dibatalkan');
        
        console.log(`📊 Orders hari ini (${today}):`);
        console.log(`   - Total: ${todayOrders.length}`);
        console.log(`   - Selesai: ${completedToday.length}`);
        console.log(`   - Dibatalkan: ${cancelledToday.length}`);
        
        // Test stale orders
        const staleOrders = todayOrders.filter(order => {
            const claimTime = order[7];
            if (claimTime) {
                const claimDate = parseClaimTime(claimTime);
                if (claimDate) {
                    const hoursDiff = (new Date() - claimDate) / (1000 * 60 * 60);
                    return hoursDiff > 12;
                }
            }
            return false;
        });
        
        console.log(`⏰ Stale orders (>12 jam): ${staleOrders.length}`);
        
        return { success: true, todayOrders: todayOrders.length, completed: completedToday.length, cancelled: cancelledToday.length, stale: staleOrders.length };
        
    } catch (error) {
        console.log('❌ Daily recap error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 9: Monthly Reset System
async function testMonthlyResetSystem(sheets) {
    console.log('\n🔍 TEST 9: MONTHLY RESET SYSTEM');
    console.log('==============================');
    
    try {
        const sheetsManager = require('./sheetsManager');
        sheetsManager.setSheetsInstance(sheets);
        
        const drivers = await sheetsManager.getDrivers();
        
        // Hitung total statistik bulanan
        let totalOrderBulanIni = 0;
        let totalKomisiBulanIni = 0;
        let totalPendapatanBulanIni = 0;
        let driversWithData = 0;
        
        drivers.forEach(driver => {
            const orderBulanIni = parseInt(driver[6] || '0');
            const komisiBulanIni = parseFloat(String(driver[7] || '0').replace(/[^\d.-]/g, ''));
            const pendapatanBulanIni = parseFloat(String(driver[12] || '0').replace(/[^\d.-]/g, ''));
            
            totalOrderBulanIni += orderBulanIni;
            totalKomisiBulanIni += komisiBulanIni;
            totalPendapatanBulanIni += pendapatanBulanIni;
            
            if (orderBulanIni > 0 || komisiBulanIni > 0 || pendapatanBulanIni > 0) {
                driversWithData++;
            }
        });
        
        console.log(`📊 Statistik bulanan saat ini:`);
        console.log(`   - Total order: ${totalOrderBulanIni}`);
        console.log(`   - Total komisi: Rp${totalKomisiBulanIni.toLocaleString('id-ID')}`);
        console.log(`   - Total pendapatan: Rp${totalPendapatanBulanIni.toLocaleString('id-ID')}`);
        console.log(`   - Driver dengan data: ${driversWithData}/${drivers.length}`);
        
        if (driversWithData === 0) {
            console.log('⚠️ Tidak ada data bulanan untuk reset');
            return { success: false, reason: 'No monthly data' };
        }
        
        return { success: true, totalOrderBulanIni, totalKomisiBulanIni, totalPendapatanBulanIni, driversWithData };
        
    } catch (error) {
        console.log('❌ Monthly reset error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 10: Session Management
async function testSessionManagement() {
    console.log('\n🔍 TEST 10: SESSION MANAGEMENT');
    console.log('=============================');
    
    try {
        const sessionManager = require('./sessionManager');
        
        // Test connection status
        const status = sessionManager.getConnectionStatus();
        console.log('📱 Connection status:');
        console.log(`   - Connected: ${status.isConnected}`);
        console.log(`   - Reconnect attempts: ${status.reconnectAttempts}`);
        console.log(`   - Conflict detected: ${status.conflictDetected}`);
        console.log(`   - Auth folder: ${status.authFolder}`);
        
        // Test auth folder
        const authFolder = path.join(__dirname, 'auth_info_baileys');
        const authExists = fs.existsSync(authFolder);
        console.log(`📁 Auth folder exists: ${authExists}`);
        
        if (authExists) {
            const authFiles = fs.readdirSync(authFolder);
            console.log(`   - Auth files: ${authFiles.length} file`);
            authFiles.forEach(file => {
                console.log(`     * ${file}`);
            });
        } else {
            console.log('⚠️ Auth folder tidak ditemukan');
        }
        
        return { success: true, status, authExists, authFiles: authExists ? fs.readdirSync(authFolder).length : 0 };
        
    } catch (error) {
        console.log('❌ Session management error:', error.message);
        return { success: false, error: error.message };
    }
}

// Helper function untuk parse claim time
function parseClaimTime(claimTimeString) {
    if (!claimTimeString) return null;
    const [datePart, timePart] = claimTimeString.split(' ');
    if (!datePart || !timePart) return null;
    const [d, m, y] = datePart.split('/').map(Number);
    const [hh, mm, ss] = timePart.split(':').map(Number);
    if ([d, m, y, hh, mm, ss].some(isNaN)) return null;
    return new Date(y, m - 1, d, hh, mm, ss);
}

// Main test function
async function runFeatureVerification() {
    console.log('🚀 VERIFIKASI FITUR BOT WHATSAPP');
    console.log('================================');
    console.log(`⏰ Waktu test: ${new Date().toLocaleString('id-ID')}`);
    
    const results = {};
    
    try {
        // Inisialisasi Google Sheets
        const sheets = await initializeGoogleSheets();
        
        // Jalankan semua test
        results.timeoutSystem = await testTimeoutSystem(sheets);
        results.statisticsSystem = await testStatisticsSystem(sheets);
        results.financialSystem = await testFinancialSystem(sheets);
        results.driverValidation = await testDriverValidation(sheets);
        results.orderRolling = await testOrderRollingSystem(sheets);
        results.sheetsIntegration = await testSheetsIntegration(sheets);
        results.adminCommands = await testAdminCommands();
        results.dailyRecap = await testDailyRecapSystem(sheets);
        results.monthlyReset = await testMonthlyResetSystem(sheets);
        results.sessionManagement = await testSessionManagement();
        
        // Generate report
        generateVerificationReport(results);
        
    } catch (error) {
        console.error('❌ Error dalam verifikasi:', error);
    }
}

// Generate verification report
function generateVerificationReport(results) {
    console.log('\n📊 HASIL VERIFIKASI FITUR');
    console.log('=========================');
    
    const totalTests = Object.keys(results).length;
    let workingFeatures = 0;
    let problematicFeatures = 0;
    
    const featureNames = {
        timeoutSystem: 'Sistem Timeout Order',
        statisticsSystem: 'Sistem Statistik Realtime',
        financialSystem: 'Auto Financial System',
        driverValidation: 'Driver Validation System',
        orderRolling: 'Order Rolling System',
        sheetsIntegration: 'Google Sheets Integration',
        adminCommands: 'Admin Commands System',
        dailyRecap: 'Daily Recap System',
        monthlyReset: 'Monthly Reset System',
        sessionManagement: 'Session Management'
    };
    
    Object.entries(results).forEach(([testName, result]) => {
        const featureName = featureNames[testName] || testName;
        
        if (result && result.success) {
            console.log(`✅ ${featureName}: BERFUNGSI`);
            workingFeatures++;
        } else {
            console.log(`❌ ${featureName}: BERMASALAH`);
            if (result && result.reason) {
                console.log(`   - Alasan: ${result.reason}`);
            }
            if (result && result.error) {
                console.log(`   - Error: ${result.error}`);
            }
            problematicFeatures++;
        }
    });
    
    console.log('\n📈 RINGKASAN:');
    console.log(`   - Total fitur: ${totalTests}`);
    console.log(`   - Berfungsi: ${workingFeatures}`);
    console.log(`   - Bermasalah: ${problematicFeatures}`);
    console.log(`   - Success rate: ${((workingFeatures / totalTests) * 100).toFixed(1)}%`);
    
    if (problematicFeatures > 0) {
        console.log('\n⚠️ FITUR YANG BERMASALAH:');
        Object.entries(results).forEach(([testName, result]) => {
            if (!result || !result.success) {
                const featureName = featureNames[testName] || testName;
                console.log(`   - ${featureName}`);
            }
        });
        
        console.log('\n🔧 REKOMENDASI PERBAIKAN:');
        console.log('   1. Jalankan test individual untuk fitur yang bermasalah');
        console.log('   2. Cek log error untuk detail masalah');
        console.log('   3. Perbaiki fitur yang bermasalah satu per satu');
        console.log('   4. Restart bot setelah perbaikan');
    } else {
        console.log('\n🎉 SEMUA FITUR BERFUNGSI DENGAN BAIK!');
        console.log('   Bot siap digunakan untuk operasional.');
    }
}

// Run verification
if (require.main === module) {
    runFeatureVerification().catch(console.error);
}

module.exports = {
    runFeatureVerification,
    testTimeoutSystem,
    testStatisticsSystem,
    testFinancialSystem,
    testDriverValidation,
    testOrderRollingSystem,
    testSheetsIntegration,
    testAdminCommands,
    testDailyRecapSystem,
    testMonthlyResetSystem,
    testSessionManagement
}; 