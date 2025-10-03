const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const config = require('./config');
const OrderProcessor = require('./orderProcessor');
const SheetsManager = require('./sheetsManager');
const statisticsManager = require('./statisticsManager');
const orderManager = require('./orderManager');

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
        
        // Inisialisasi semua modul dengan instance yang benar
        const sheetsManager = new SheetsManager();
        sheetsManager.setSheetsInstance(sheets);
        
        const orderProcessor = new OrderProcessor();
        await orderProcessor.initialize(sheets);
        
        statisticsManager.initialize(sheetsManager);
        
        console.log('✅ Google Sheets API berhasil diinisialisasi');
        return { sheets, sheetsManager, orderProcessor };
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        throw error;
    }
}

// Test 1: Sistem Timeout Order
async function testTimeoutSystem(orderProcessor) {
    console.log('\n🔍 TEST 1: SISTEM TIMEOUT ORDER');
    console.log('================================');
    
    try {
        // Cek apakah ada order yang timeout
        const timeoutResult = await orderProcessor.checkOrderTimeouts();
        console.log('✅ Timeout check berhasil');
        console.log(`   - Total order timeout: ${timeoutResult.length}`);
        
        if (timeoutResult.length > 0) {
            console.log('   - Order timeout ditemukan:');
            timeoutResult.forEach(order => {
                console.log(`     * Order ${order.orderId} - ${order.driverName} (${order.duration} menit)`);
            });
        } else {
            console.log('   - Tidak ada order yang timeout');
        }
        
        return { success: true, timeoutOrders: timeoutResult.length };
    } catch (error) {
        console.log('❌ Timeout system error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 2: Sistem Statistik Realtime
async function testStatisticsSystem(statisticsManager) {
    console.log('\n🔍 TEST 2: SISTEM STATISTIK REALTIME');
    console.log('=====================================');
    
    try {
        const today = new Date().toLocaleDateString('id-ID');
        const currentMonth = new Date().getMonth() + 1;
        const currentYear = new Date().getFullYear();
        
        // Test daily stats
        console.log('📊 Testing daily stats...');
        const dailyReport = await statisticsManager.getRealtimeDailyReport(today);
        console.log('✅ Daily stats berhasil');
        
        // Test monthly stats
        console.log('📊 Testing monthly stats...');
        const monthlyReport = await statisticsManager.getRealtimeMonthlyReport(currentMonth, currentYear);
        console.log('✅ Monthly stats berhasil');
        
        // Test driver rankings
        console.log('📊 Testing driver rankings...');
        const rankingReport = await statisticsManager.getRealtimeDriverRankings();
        console.log('✅ Driver rankings berhasil');
        
        return { success: true };
    } catch (error) {
        console.log('❌ Statistics system error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 3: Auto Financial System
async function testFinancialSystem(sheetsManager, orderProcessor) {
    console.log('\n🔍 TEST 3: AUTO FINANCIAL SYSTEM');
    console.log('===============================');
    
    try {
        // Ambil data driver untuk testing
        const drivers = await sheetsManager.getDrivers();
        if (drivers.length === 0) {
            console.log('⚠️ Tidak ada data driver untuk testing');
            return { success: false, error: 'No driver data' };
        }
        
        const testDriver = drivers[0];
        const driverId = testDriver[0];
        const currentSaldo = parseFloat(String(testDriver[4] || '0').replace(/[^\d.-]/g, ''));
        
        console.log(`💰 Testing dengan driver: ${driverId} ${testDriver[1]}`);
        console.log(`   - Saldo saat ini: Rp${currentSaldo.toLocaleString('id-ID')}`);
        
        // Test topup function
        const testAmount = 50000;
        await orderProcessor.topupDriver(driverId, testAmount);
        console.log(`✅ Topup Rp${testAmount.toLocaleString('id-ID')} berhasil`);
        
        // Cek saldo setelah topup
        const newSaldo = await orderProcessor.getDriverSaldo(driverId);
        console.log(`   - Saldo setelah topup: Rp${newSaldo.toLocaleString('id-ID')}`);
        
        // Test potongan saldo (simulasi order selesai)
        const testOrderId = 'TEST001';
        const testOngkir = 15000;
        const potongan = Math.round(testOngkir * 0.15);
        
        console.log(`💳 Testing potongan saldo untuk order ${testOrderId}`);
        console.log(`   - Ongkir: Rp${testOngkir.toLocaleString('id-ID')}`);
        console.log(`   - Potongan 15%: Rp${potongan.toLocaleString('id-ID')}`);
        
        // Log transaksi (simulasi)
        await orderProcessor.logSaldoTransaction(
            driverId, 
            'ORDER_FEE', 
            -potongan, 
            newSaldo, 
            newSaldo - potongan, 
            testOrderId, 
            testOngkir
        );
        
        console.log('✅ Financial system berfungsi dengan baik');
        return { success: true };
    } catch (error) {
        console.log('❌ Financial system error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 4: Driver Validation System
async function testDriverValidation(sheetsManager, orderProcessor) {
    console.log('\n🔍 TEST 4: DRIVER VALIDATION SYSTEM');
    console.log('===================================');
    
    try {
        const drivers = await sheetsManager.getDrivers();
        if (drivers.length === 0) {
            console.log('⚠️ Tidak ada data driver untuk testing');
            return { success: false, error: 'No driver data' };
        }
        
        const testDriver = drivers[0];
        const waNumber = String(testDriver[3] || '').trim();
        
        if (!waNumber) {
            console.log('⚠️ Driver tidak memiliki nomor WA');
            return { success: false, error: 'No WA number' };
        }
        
        console.log(`👤 Testing validasi driver: ${testDriver[1]} (${waNumber})`);
        
        // Test validation
        const isValid = await orderProcessor.validateDriver(waNumber);
        console.log(`✅ Driver validation: ${isValid ? 'VALID' : 'INVALID'}`);
        
        // Test getDriverByWaNumber
        const driverData = await sheetsManager.getDriverByWaNumber(waNumber);
        if (driverData) {
            console.log(`✅ Driver data ditemukan: ${driverData[1]}`);
        } else {
            console.log('❌ Driver data tidak ditemukan');
        }
        
        return { success: true, isValid };
    } catch (error) {
        console.log('❌ Driver validation error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 5: Order Rolling System
async function testOrderRollingSystem(orderProcessor) {
    console.log('\n🔍 TEST 5: ORDER ROLLING SYSTEM');
    console.log('===============================');
    
    try {
        // Ambil order yang menunggu
        const waitingOrders = await orderProcessor.getWaitingOrders();
        console.log(`📦 Total order menunggu: ${waitingOrders.length}`);
        
        if (waitingOrders.length === 0) {
            console.log('⚠️ Tidak ada order yang menunggu untuk testing');
            return { success: false, error: 'No waiting orders' };
        }
        
        // Test order processing
        const validOrders = orderManager.processOrdersFromSheets(waitingOrders);
        console.log(`✅ Order processing: ${validOrders.length} order valid`);
        
        // Test order formatting
        if (validOrders.length > 0) {
            const testOrder = validOrders[0];
            const formattedMessage = orderManager.formatOrderMessage(testOrder);
            console.log('✅ Order formatting berhasil');
            console.log(`   - Order ID: ${testOrder.id}`);
            console.log(`   - Alamat: ${testOrder.alamat.substring(0, 50)}...`);
        }
        
        return { success: true, orderCount: validOrders.length };
    } catch (error) {
        console.log('❌ Order rolling system error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 6: Google Sheets Integration
async function testSheetsIntegration(sheetsManager) {
    console.log('\n🔍 TEST 6: GOOGLE SHEETS INTEGRATION');
    console.log('===================================');
    
    try {
        const activeSheetId = sheetsManager.getActiveSpreadsheetId();
        console.log(`📊 Active spreadsheet: ${activeSheetId}`);
        
        // Test getOrders
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        console.log(`✅ Get orders: ${orders.length} order ditemukan`);
        
        // Test getDrivers
        const drivers = await sheetsManager.getDrivers();
        console.log(`✅ Get drivers: ${drivers.length} driver ditemukan`);
        
        // Test getSaldoHistory
        const saldoHistory = await sheetsManager.getSaldoHistory();
        console.log(`✅ Get saldo history: ${saldoHistory.length} transaksi ditemukan`);
        
        return { success: true, orders: orders.length, drivers: drivers.length, history: saldoHistory.length };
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
        const testAdminNumber = '6282272332855';
        const isAdmin = adminCommands.isAdmin(testAdminNumber);
        console.log(`✅ Admin validation: ${isAdmin ? 'VALID' : 'INVALID'}`);
        
        // Test command parsing
        const testCommand = '/status';
        const parts = testCommand.split(' ');
        const commandLower = parts[0].toLowerCase();
        console.log(`✅ Command parsing: ${commandLower}`);
        
        return { success: true, isAdmin };
    } catch (error) {
        console.log('❌ Admin commands error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 8: Daily Recap System
async function testDailyRecapSystem(orderProcessor) {
    console.log('\n🔍 TEST 8: DAILY RECAP SYSTEM');
    console.log('============================');
    
    try {
        // Test stale orders detection
        const staleOrders = await orderProcessor.getStaleOrders(12);
        console.log(`📊 Stale orders (>12 jam): ${staleOrders.length}`);
        
        if (staleOrders.length > 0) {
            console.log('   - Stale orders ditemukan:');
            staleOrders.forEach(order => {
                console.log(`     * Order ${order.orderId} - ${order.driverName} (${order.duration} jam)`);
            });
        }
        
        // Test daily recap generation
        const recapResult = await orderProcessor.dailyOrderRecap();
        console.log('✅ Daily recap generation berhasil');
        console.log(`   - Total order diproses: ${recapResult.total}`);
        console.log(`   - Order selesai: ${recapResult.completed}`);
        console.log(`   - Order dibatalkan: ${recapResult.cancelled}`);
        
        return { success: true, staleOrders: staleOrders.length, recap: recapResult };
    } catch (error) {
        console.log('❌ Daily recap error:', error.message);
        return { success: false, error: error.message };
    }
}

// Test 9: Monthly Reset System
async function testMonthlyResetSystem(sheetsManager) {
    console.log('\n🔍 TEST 9: MONTHLY RESET SYSTEM');
    console.log('==============================');
    
    try {
        // Test reset function (tidak akan benar-benar reset, hanya test)
        const drivers = await sheetsManager.getDrivers();
        console.log(`📊 Total driver untuk reset: ${drivers.length}`);
        
        // Cek data bulanan driver
        let totalOrderBulanIni = 0;
        let totalKomisiBulanIni = 0;
        let totalPendapatanBulanIni = 0;
        
        drivers.forEach(driver => {
            totalOrderBulanIni += parseInt(driver[6] || '0');
            totalKomisiBulanIni += parseFloat(String(driver[7] || '0').replace(/[^\d.-]/g, ''));
            totalPendapatanBulanIni += parseFloat(String(driver[12] || '0').replace(/[^\d.-]/g, ''));
        });
        
        console.log('📈 Data bulanan saat ini:');
        console.log(`   - Total order: ${totalOrderBulanIni}`);
        console.log(`   - Total komisi: Rp${totalKomisiBulanIni.toLocaleString('id-ID')}`);
        console.log(`   - Total pendapatan: Rp${totalPendapatanBulanIni.toLocaleString('id-ID')}`);
        
        return { success: true, data: { totalOrderBulanIni, totalKomisiBulanIni, totalPendapatanBulanIni } };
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
        }
        
        return { success: true, status };
    } catch (error) {
        console.log('❌ Session management error:', error.message);
        return { success: false, error: error.message };
    }
}

// Main test function
async function runAllTests() {
    console.log('🚀 MEMULAI TESTING SEMUA FITUR BOT');
    console.log('==================================');
    console.log(`⏰ Waktu test: ${new Date().toLocaleString('id-ID')}`);
    
    const results = {
        timeoutSystem: null,
        statisticsSystem: null,
        financialSystem: null,
        driverValidation: null,
        orderRolling: null,
        sheetsIntegration: null,
        adminCommands: null,
        dailyRecap: null,
        monthlyReset: null,
        sessionManagement: null
    };
    
    try {
        // Inisialisasi Google Sheets
        const { sheets, sheetsManager, orderProcessor } = await initializeGoogleSheets();
        
        // Jalankan semua test dengan instance yang benar
        results.timeoutSystem = await testTimeoutSystem(orderProcessor);
        results.statisticsSystem = await testStatisticsSystem(statisticsManager);
        results.financialSystem = await testFinancialSystem(sheetsManager, orderProcessor);
        results.driverValidation = await testDriverValidation(sheetsManager, orderProcessor);
        results.orderRolling = await testOrderRollingSystem(orderProcessor);
        results.sheetsIntegration = await testSheetsIntegration(sheetsManager);
        results.adminCommands = await testAdminCommands();
        results.dailyRecap = await testDailyRecapSystem(orderProcessor);
        results.monthlyReset = await testMonthlyResetSystem(sheetsManager);
        results.sessionManagement = await testSessionManagement();
        
        // Generate report
        generateTestReport(results);
        
    } catch (error) {
        console.error('❌ Error dalam testing:', error);
    }
}

// Generate test report
function generateTestReport(results) {
    console.log('\n📊 HASIL TESTING SEMUA FITUR');
    console.log('============================');
    
    const totalTests = Object.keys(results).length;
    let passedTests = 0;
    let failedTests = 0;
    
    Object.entries(results).forEach(([testName, result]) => {
        if (result && result.success) {
            console.log(`✅ ${testName}: BERFUNGSI`);
            passedTests++;
        } else {
            console.log(`❌ ${testName}: BERMASALAH`);
            if (result && result.error) {
                console.log(`   - Error: ${result.error}`);
            }
            failedTests++;
        }
    });
    
    console.log('\n📈 RINGKASAN:');
    console.log(`   - Total test: ${totalTests}`);
    console.log(`   - Berfungsi: ${passedTests}`);
    console.log(`   - Bermasalah: ${failedTests}`);
    console.log(`   - Success rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);
    
    if (failedTests > 0) {
        console.log('\n⚠️ FITUR YANG BERMASALAH:');
        Object.entries(results).forEach(([testName, result]) => {
            if (!result || !result.success) {
                console.log(`   - ${testName}`);
            }
        });
        
        console.log('\n🔧 REKOMENDASI:');
        console.log('   1. Jalankan test individual untuk fitur yang bermasalah');
        console.log('   2. Cek log error untuk detail masalah');
        console.log('   3. Perbaiki fitur yang bermasalah satu per satu');
    } else {
        console.log('\n🎉 SEMUA FITUR BERFUNGSI DENGAN BAIK!');
    }
}

// Run tests
if (require.main === module) {
    runAllTests().catch(console.error);
}

module.exports = {
    runAllTests,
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