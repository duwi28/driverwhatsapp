const { google } = require('googleapis');
const config = require('./config');
const sheetsManager = require('./sheetsManager');
const path = require('path');
const fs = require('fs');

async function testNewSpreadsheet() {
    console.log('🧪 TESTING NEW SPREADSHEET CONNECTION');
    console.log('=====================================\n');

    try {
        // 1. Test config
        console.log('1️⃣ Testing Configuration...');
        console.log(`   Use New Sheet: ${config.googleSheet.useNewSheet}`);
        console.log(`   Old Sheet ID: ${config.googleSheet.sheetId}`);
        console.log(`   New Sheet ID: ${config.googleSheet.newSheetId}`);
        
        if (!config.googleSheet.newSheetId) {
            throw new Error('NEW_GOOGLE_SHEET_ID not configured in .env file');
        }
        
        console.log('   ✅ Configuration OK\n');

        // 2. Initialize Google Sheets API
        console.log('2️⃣ Initializing Google Sheets API...');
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
        
        // Set sheets instance
        sheetsManager.setSheetsInstance(sheets);
        console.log('   ✅ Google Sheets API initialized\n');

        // 3. Test active spreadsheet ID
        console.log('3️⃣ Testing Active Spreadsheet ID...');
        const activeSheetId = sheetsManager.getActiveSpreadsheetId();
        console.log(`   Active Sheet ID: ${activeSheetId}`);
        console.log(`   Expected Sheet ID: ${config.googleSheet.newSheetId}`);
        
        if (activeSheetId !== config.googleSheet.newSheetId) {
            throw new Error('Active spreadsheet ID does not match expected new sheet ID');
        }
        console.log('   ✅ Active spreadsheet ID correct\n');

        // 4. Test basic sheet access
        console.log('4️⃣ Testing Basic Sheet Access...');
        
        // Test Data Order Driver 1
        console.log('   Testing Data Order Driver 1...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        console.log(`   Orders found: ${orders.length}`);
        
        if (orders.length > 0) {
            console.log(`   Sample order: ${JSON.stringify(orders[0])}`);
        }
        console.log('   ✅ Data Order Driver 1 accessible\n');

        // Test Data Driver
        console.log('   Testing Data Driver...');
        const drivers = await sheetsManager.getDrivers();
        console.log(`   Drivers found: ${drivers.length}`);
        
        if (drivers.length > 0) {
            console.log(`   Sample driver: ${JSON.stringify(drivers[0])}`);
        }
        console.log('   ✅ Data Driver accessible\n');

        // Test History_Saldo
        console.log('   Testing History_Saldo...');
        const saldoHistory = await sheetsManager.getSaldoHistory();
        console.log(`   Saldo history entries: ${saldoHistory.length}`);
        console.log('   ✅ History_Saldo accessible\n');

        // 5. Test driver lookup
        console.log('5️⃣ Testing Driver Lookup...');
        if (drivers.length > 0) {
            const sampleDriver = drivers[0];
            const waNumber = sampleDriver[3]; // Kolom D adalah nomor WA
            
            if (waNumber) {
                const driverByWa = await sheetsManager.getDriverByWaNumber(waNumber);
                if (driverByWa) {
                    console.log(`   Found driver by WA: ${driverByWa.nama} (${driverByWa.id})`);
                    console.log('   ✅ Driver lookup working');
                } else {
                    console.log('   ⚠️ Driver lookup returned null');
                }
            } else {
                console.log('   ⚠️ No WA number in sample driver');
            }
        }
        console.log('   ✅ Driver lookup test completed\n');

        // 6. Test order processing
        console.log('6️⃣ Testing Order Processing...');
        const waitingOrders = orders.filter(order => order[4] === 'Menunggu');
        const claimedOrders = orders.filter(order => order[4] === 'Diklaim');
        const completedOrders = orders.filter(order => order[4] === 'Selesai');
        
        console.log(`   Waiting orders: ${waitingOrders.length}`);
        console.log(`   Claimed orders: ${claimedOrders.length}`);
        console.log(`   Completed orders: ${completedOrders.length}`);
        console.log('   ✅ Order processing test completed\n');

        // 7. Summary
        console.log('📊 TEST SUMMARY');
        console.log('===============');
        console.log(`✅ Configuration: OK`);
        console.log(`✅ Google Sheets API: OK`);
        console.log(`✅ Active Spreadsheet: ${activeSheetId}`);
        console.log(`✅ Data Order Driver 1: ${orders.length} orders`);
        console.log(`✅ Data Driver: ${drivers.length} drivers`);
        console.log(`✅ History_Saldo: ${saldoHistory.length} entries`);
        console.log(`✅ Order Status: ${waitingOrders.length} waiting, ${claimedOrders.length} claimed, ${completedOrders.length} completed`);
        
        console.log('\n🎉 ALL TESTS PASSED! New spreadsheet is ready to use.');
        console.log('\n💡 Next steps:');
        console.log('   1. Set USE_NEW_SHEET=true in your .env file');
        console.log('   2. Restart the bot');
        console.log('   3. Monitor the bot logs for any issues');

    } catch (error) {
        console.error('\n❌ TEST FAILED:', error.message);
        console.error('\n🔧 Troubleshooting:');
        console.error('   1. Check if NEW_GOOGLE_SHEET_ID is set in .env file');
        console.error('   2. Verify the spreadsheet ID is correct');
        console.error('   3. Ensure service account has access to the new spreadsheet');
        console.error('   4. Check if all required sheets exist in the new spreadsheet');
        console.error('   5. Verify credentials.json file is present and valid');
        
        process.exit(1);
    }
}

// Run the test
testNewSpreadsheet(); 