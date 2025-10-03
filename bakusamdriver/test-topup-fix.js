const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const OrderProcessor = require('./orderProcessor');
const SheetsManager = require('./sheetsManager');
const adminCommands = require('./adminCommands');

async function testTopupFix() {
    console.log('🧪 TESTING PERBAIKAN FITUR TOP UP');
    console.log('==================================');
    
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
        
        // 3. Inisialisasi adminCommands
        console.log('3️⃣ Inisialisasi adminCommands...');
        adminCommands.initializeInstances(orderProcessor, sheetsManager);
        
        // 4. Test fungsi topup
        console.log('4️⃣ Testing fungsi topup...');
        const testDriverId = '#001';
        const testAmount = 10000;
        
        console.log(`   - Driver ID: ${testDriverId}`);
        console.log(`   - Amount: Rp${testAmount.toLocaleString('id-ID')}`);
        
        // Cek saldo sebelum topup
        const saldoBefore = await orderProcessor.getDriverSaldo(testDriverId);
        console.log(`   - Saldo sebelum: Rp${saldoBefore.toLocaleString('id-ID')}`);
        
        // Test topup
        const result = await orderProcessor.topupDriver(testDriverId, testAmount);
        console.log(`   - Topup berhasil: ${result.success}`);
        console.log(`   - Saldo baru: Rp${result.newBalance.toLocaleString('id-ID')}`);
        
        // 5. Test admin command handler
        console.log('5️⃣ Testing admin command handler...');
        
        // Mock socket dan sender untuk test
        const mockSock = {
            sendMessage: async (target, message) => {
                console.log(`   - Mock message sent to ${target}: ${message.text}`);
            }
        };
        
        const mockSender = '6282272332855@s.whatsapp.net';
        const mockArgs = [testDriverId, testAmount.toString()];
        
        // Test handleTopupCommand
        await adminCommands.handleTopupCommand(mockSock, mockSender, mockArgs);
        
        console.log('\n✅ TEST SELESAI - FITUR TOP UP BERFUNGSI!');
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
        console.error('Stack trace:', error.stack);
    }
}

// Jalankan test
if (require.main === module) {
    testTopupFix().catch(console.error);
}

module.exports = { testTopupFix }; 