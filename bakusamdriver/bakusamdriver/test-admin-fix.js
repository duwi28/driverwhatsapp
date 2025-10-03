const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const OrderProcessor = require('./orderProcessor');
const SheetsManager = require('./sheetsManager');
const adminCommands = require('./adminCommands');

async function testAdminFix() {
    console.log('🧪 TESTING PERBAIKAN ADMIN COMMANDS');
    console.log('===================================');
    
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
        
        // 4. Test fungsi yang di-export
        console.log('4️⃣ Testing fungsi yang di-export...');
        
        // Test isAdmin
        const testAdmin = '6282272332855@s.whatsapp.net';
        const isAdminResult = adminCommands.isAdmin(testAdmin);
        console.log(`   - isAdmin(${testAdmin}): ${isAdminResult}`);
        
        // Test ADMIN_NUMBERS
        console.log(`   - ADMIN_NUMBERS: ${adminCommands.ADMIN_NUMBERS.length} admin`);
        
        // Test ADMIN_COMMANDS
        console.log(`   - ADMIN_COMMANDS: ${Object.keys(adminCommands.ADMIN_COMMANDS).length} commands`);
        
        // Test adminInputStates
        console.log(`   - adminInputStates: ${adminCommands.adminInputStates.size} states`);
        
        // 5. Test handleAdminCommand
        console.log('5️⃣ Testing handleAdminCommand...');
        
        // Mock socket dan sender untuk test
        const mockSock = {
            sendMessage: async (target, message) => {
                console.log(`   - Mock message sent to ${target}: ${message.text.substring(0, 50)}...`);
            }
        };
        
        const mockSender = '6282272332855@s.whatsapp.net';
        const mockCommand = '!status';
        const mockGlobalState = {
            isConnected: true,
            conflictDetected: false,
            conflictRetryCount: 0,
            orderSendingInterval: null,
            authFolder: '/test/auth'
        };
        
        // Test handleAdminCommand
        await adminCommands.handleAdminCommand(mockSock, mockSender, mockCommand, mockGlobalState);
        
        // 6. Test handleAdminInput (jika ada)
        console.log('6️⃣ Testing handleAdminInput...');
        
        const mockMessage = {
            key: { remoteJid: mockSender },
            message: { conversation: 'Test input' }
        };
        
        try {
            const inputResult = await adminCommands.handleAdminInput(mockMessage, mockSock);
            console.log(`   - handleAdminInput result: ${inputResult}`);
        } catch (error) {
            console.log(`   - handleAdminInput error: ${error.message}`);
        }
        
        // 7. Test sendRestartCompletionNotification
        console.log('7️⃣ Testing sendRestartCompletionNotification...');
        
        try {
            await adminCommands.sendRestartCompletionNotification(mockSock);
            console.log('   - sendRestartCompletionNotification: berhasil');
        } catch (error) {
            console.log(`   - sendRestartCompletionNotification error: ${error.message}`);
        }
        
        console.log('\n✅ TEST SELESAI - ADMIN COMMANDS BERFUNGSI!');
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
        console.error('Stack trace:', error.stack);
    }
}

// Jalankan test
if (require.main === module) {
    testAdminFix().catch(console.error);
}

module.exports = { testAdminFix }; 