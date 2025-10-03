const { GoogleAuth } = require('google-auth-library');
const { google } = require('googleapis');
const SheetsManager = require('./sheetsManager');
const OrderProcessor = require('./orderProcessor');

// Test untuk memverifikasi dan memperbaiki masalah reminder yang berulang
async function testReminderDuplicateFix() {
    console.log('🧪 [TEST] Memulai test perbaikan reminder yang berulang...\n');

    try {
        // Inisialisasi Google Sheets
        const auth = new GoogleAuth({
            keyFile: './credentials.json',
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });

        const sheets = google.sheets({ version: 'v4', auth });
        const sheetsManager = new SheetsManager();
        sheetsManager.setSheetsInstance(sheets);
        
        const orderProcessor = new OrderProcessor();
        orderProcessor.initialize(sheetsManager);

        // Test Case 1: Test getReminderType dengan berbagai status
        console.log('📊 [TEST CASE 1] Test getReminderType dengan berbagai status...');
        
        const testCases = [
            { duration: 65, status: 'none', expected: '60min' },
            { duration: 65, status: '60min', expected: null },
            { duration: 65, status: '120min', expected: null },
            { duration: 125, status: 'none', expected: '120min' },
            { duration: 125, status: '60min', expected: '120min' },
            { duration: 125, status: '120min', expected: null },
            { duration: 125, status: 'completed', expected: null },
            { duration: 35, status: 'none', expected: null },
            { duration: 35, status: '60min', expected: null }
        ];

        testCases.forEach((testCase, index) => {
            const result = orderProcessor.getReminderType(testCase.duration, testCase.status);
            const passed = result === testCase.expected;
            console.log(`  ${index + 1}. ${testCase.duration}min, status: "${testCase.status}" → ${result} ${passed ? '✅' : '❌ (expected: ' + testCase.expected + ')'}`);
        });

        // Test Case 2: Test checkOrderTimeouts dengan data real
        console.log('\n📊 [TEST CASE 2] Test checkOrderTimeouts dengan data real...');
        
        const timeoutOrders = await orderProcessor.checkOrderTimeouts();
        console.log(`  Ditemukan ${timeoutOrders.length} order yang perlu reminder`);
        
        if (timeoutOrders.length > 0) {
            console.log('  Detail order yang perlu reminder:');
            timeoutOrders.forEach((order, index) => {
                console.log(`    ${index + 1}. Order ${order.orderId} - ${order.driverId} (${order.reminderType}) - ${order.durationMinutes} menit`);
            });
        }

        // Test Case 3: Test updateReminderStatus
        console.log('\n📊 [TEST CASE 3] Test updateReminderStatus...');
        
        // Ambil sample order untuk test
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        if (orders.length > 0) {
            const sampleOrder = orders[0];
            const rowIndex = 2; // Baris pertama data (setelah header)
            
            console.log(`  Testing update reminder status untuk baris ${rowIndex}...`);
            
            try {
                // Test update status
                await sheetsManager.updateReminderStatus('Data Order Driver 1', rowIndex, '60min');
                console.log('  ✅ Update reminder status berhasil');
                
                // Verifikasi update
                const updatedOrders = await sheetsManager.getOrders('Data Order Driver 1');
                const updatedOrder = updatedOrders[0];
                const reminderStatus = updatedOrder[8]; // Kolom I (index 8)
                console.log(`  Status reminder setelah update: "${reminderStatus}"`);
                
                // Reset ke none
                await sheetsManager.updateReminderStatus('Data Order Driver 1', rowIndex, 'none');
                console.log('  ✅ Reset reminder status berhasil');
                
            } catch (error) {
                console.log(`  ❌ Error update reminder status: ${error.message}`);
            }
        } else {
            console.log('  ⚠️ Tidak ada order untuk test');
        }

        // Test Case 4: Test processOrderTimeouts dengan mock socket
        console.log('\n📊 [TEST CASE 4] Test processOrderTimeouts dengan mock socket...');
        
        const mockSocket = {
            sendMessage: async (jid, message) => {
                console.log(`  📱 [MOCK] Kirim pesan ke ${jid}: ${message.text ? message.text.substring(0, 50) + '...' : 'Media message'}`);
                return { status: 'sent' };
            }
        };

        try {
            const result = await orderProcessor.processOrderTimeouts(mockSocket);
            console.log(`  📊 Hasil proses: ${result.reminders} reminder, ${result.autoCompletes} auto complete, ${result.errors} error`);
            
            if (result.reminders > 0) {
                console.log('  ✅ Reminder berhasil dikirim dan status diupdate');
            } else {
                console.log('  ℹ️ Tidak ada reminder yang perlu dikirim');
            }
            
        } catch (error) {
            console.log(`  ❌ Error proses timeout: ${error.message}`);
        }

        // Test Case 5: Test duplicate prevention
        console.log('\n📊 [TEST CASE 5] Test duplicate prevention...');
        
        // Simulasi order yang sudah dikirim reminder
        const testOrder = {
            orderId: 'TEST123',
            driverId: '#001',
            reminderType: '60min',
            sourceSheet: 'Data Order Driver 1',
            rowIndex: 2
        };
        
        // Set status reminder ke '60min' terlebih dahulu
        await sheetsManager.updateReminderStatus('Data Order Driver 1', 2, '60min');
        
        // Test getReminderType dengan status yang sudah ada
        const reminderType = orderProcessor.getReminderType(65, '60min');
        console.log(`  Order dengan status '60min' → reminder type: ${reminderType}`);
        
        if (reminderType === null) {
            console.log('  ✅ Duplicate prevention berfungsi - tidak ada reminder berulang');
        } else {
            console.log('  ❌ Duplicate prevention tidak berfungsi - masih ada reminder berulang');
        }
        
        // Reset status
        await sheetsManager.updateReminderStatus('Data Order Driver 1', 2, 'none');

        // Test Case 6: Test status progression
        console.log('\n📊 [TEST CASE 6] Test status progression...');
        
        const progressionTests = [
            { duration: 65, currentStatus: 'none', expected: '60min', nextStatus: '60min' },
            { duration: 125, currentStatus: '60min', expected: '120min', nextStatus: '120min' },
            { duration: 125, currentStatus: '120min', expected: null, nextStatus: '120min' }
        ];
        
        for (const test of progressionTests) {
            const reminderType = orderProcessor.getReminderType(test.duration, test.currentStatus);
            const passed = reminderType === test.expected;
            console.log(`  ${test.duration}min, status: "${test.currentStatus}" → ${reminderType} ${passed ? '✅' : '❌ (expected: ' + test.expected + ')'}`);
        }

        console.log('\n🎉 [TEST] Test perbaikan reminder yang berulang selesai!');

    } catch (error) {
        console.error('❌ [TEST ERROR]:', error);
    }
}

// Jalankan test jika file dijalankan langsung
if (require.main === module) {
    testReminderDuplicateFix();
}

module.exports = { testReminderDuplicateFix }; 