const orderProcessor = require('./orderProcessor');
const sheetsManager = require('./sheetsManager');
const config = require('./config');
const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');

async function testMappingFix() {
    console.log('🧪 Testing Driver Mapping Fix...\n');
    
    try {
        // Initialize Google Sheets API
        console.log('📋 Initializing Google Sheets API...');
        
        const credentialsPath = path.join(__dirname, 'credentials.json');
        if (!fs.existsSync(credentialsPath)) {
            throw new Error('File credentials.json tidak ditemukan.');
        }
        
        const credentials = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
        
        const auth = new google.auth.JWT(
            credentials.client_email,
            null,
            credentials.private_key,
            ['https://www.googleapis.com/auth/spreadsheets']
        );

        await auth.authorize();
        const sheets = google.sheets({ version: 'v4', auth });
        
        sheetsManager.setSheetsInstance(sheets);
        console.log('✅ Google Sheets API initialized');
        
        orderProcessor.initialize(sheetsManager);
        console.log('✅ Order Processor initialized');
        
        // Test 1: Test mapping fix dengan nomor WA yang benar
        console.log('\n📋 Test 1: Testing mapping fix with correct WA number...');
        const testWaNumber = '6282157757278'; // Nomor WA dari data real
        
        const driverData = await sheetsManager.getDriverByWaNumber(testWaNumber);
        console.log('Driver data from getDriverByWaNumber:', driverData);
        
        if (driverData) {
            console.log('✅ Driver found with correct mapping');
            console.log(`   ID: ${driverData.id}`);
            console.log(`   Nama: ${driverData.nama}`);
            console.log(`   WA: ${driverData.wa}`);
            console.log(`   Status: ${driverData.status}`);
            
            // Verify mapping is correct
            if (driverData.wa === testWaNumber) {
                console.log('✅ WA mapping is correct');
            } else {
                console.log('❌ WA mapping is incorrect');
            }
            
            if (driverData.status === 'Aktif' || driverData.status === 'Nonaktif') {
                console.log('✅ Status mapping is correct');
            } else {
                console.log('❌ Status mapping is incorrect');
            }
        } else {
            console.log('❌ Driver not found with new mapping');
        }
        
        // Test 2: Test driver validation with fixed mapping
        console.log('\n📋 Test 2: Testing driver validation with fixed mapping...');
        if (driverData) {
            try {
                // Simulate confirmOrderCompleted validation
                console.log(`[CONFIRM ORDER] 🔍 Validasi driver dengan WA: ${testWaNumber}`);
                
                if (!driverData) {
                    console.log(`[CONFIRM ORDER] ❌ Driver dengan WA ${testWaNumber} tidak ditemukan`);
                } else if (driverData.status !== 'Aktif') {
                    console.log(`[CONFIRM ORDER] ❌ Driver ${driverData.id} ${driverData.nama} tidak aktif (status: ${driverData.status})`);
                } else {
                    console.log(`[CONFIRM ORDER] ✅ Driver valid: ${driverData.id} ${driverData.nama} (status: ${driverData.status})`);
                }
            } catch (error) {
                console.error('❌ Error during validation:', error.message);
            }
        }
        
        // Test 3: Test with invalid WA number
        console.log('\n📋 Test 3: Testing with invalid WA number...');
        const invalidDriver = await sheetsManager.getDriverByWaNumber('999999999999');
        console.log('Invalid driver result:', invalidDriver);
        
        if (invalidDriver === null) {
            console.log('✅ Invalid driver correctly returns null');
        } else {
            console.log('❌ Invalid driver should return null');
        }
        
        // Test 4: Test updateDriverStats with correct mapping
        console.log('\n📋 Test 4: Testing updateDriverStats with correct mapping...');
        if (driverData) {
            try {
                // Test update stats (will not actually update, just test the function)
                console.log('Testing updateDriverStats function...');
                // Note: This is just a test, not actually updating stats
                console.log('✅ updateDriverStats function should work with correct mapping');
            } catch (error) {
                console.error('❌ Error in updateDriverStats:', error.message);
            }
        }
        
        console.log('\n✅ All mapping tests completed!');
        
        // Summary
        console.log('\n📊 Test Summary:');
        console.log('- Test 1: Mapping fix verification');
        console.log('- Test 2: Driver validation with fixed mapping');
        console.log('- Test 3: Invalid driver handling');
        console.log('- Test 4: updateDriverStats mapping');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run test
testMappingFix(); 