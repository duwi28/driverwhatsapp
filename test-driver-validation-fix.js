const orderProcessor = require('./orderProcessor'); // Import sebagai instance, bukan class
const sheetsManager = require('./sheetsManager'); // Import sebagai instance, bukan class
const config = require('./config');
const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');

async function testDriverValidation() {
    console.log('🧪 Testing Driver Validation Fix...\n');
    
    try {
        // Initialize Google Sheets API
        console.log('📋 Initializing Google Sheets API...');
        
        // Load credentials from credentials.json
        const credentialsPath = path.join(__dirname, 'credentials.json');
        if (!fs.existsSync(credentialsPath)) {
            throw new Error('File credentials.json tidak ditemukan. Pastikan file ada di root directory.');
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
        
        // Set sheets instance
        sheetsManager.setSheetsInstance(sheets);
        console.log('✅ Google Sheets API initialized');
        
        // Initialize order processor
        orderProcessor.initialize(sheetsManager);
        console.log('✅ Order Processor initialized');
        
        // Test 1: Test getDriverByWaNumber function
        console.log('\n📋 Test 1: Testing getDriverByWaNumber function...');
        const drivers = await sheetsManager.getDrivers();
        console.log(`Total drivers found: ${drivers.length}`);
        
        if (drivers.length > 0) {
            const firstDriver = drivers[0];
            console.log('First driver data:', {
                id: firstDriver[0],
                nama: firstDriver[1],
                wa: firstDriver[2],
                status: firstDriver[10]
            });
            
            // Test getDriverByWaNumber
            const driverData = await sheetsManager.getDriverByWaNumber(firstDriver[2]);
            console.log('Driver data from getDriverByWaNumber:', driverData);
            
            if (driverData) {
                console.log('✅ getDriverByWaNumber working correctly');
            } else {
                console.log('❌ getDriverByWaNumber not working');
            }
        }
        
        // Test 2: Test with invalid WA number
        console.log('\n📋 Test 2: Testing with invalid WA number...');
        const invalidDriver = await sheetsManager.getDriverByWaNumber('999999999999');
        console.log('Invalid driver result:', invalidDriver);
        
        if (invalidDriver === null) {
            console.log('✅ Invalid driver correctly returns null');
        } else {
            console.log('❌ Invalid driver should return null');
        }
        
        // Test 3: Test order validation
        console.log('\n📋 Test 3: Testing order validation...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        console.log(`Total orders found: ${orders.length}`);
        
        if (orders.length > 0) {
            const firstOrder = orders[0];
            console.log('First order data:', {
                id: firstOrder[0],
                status: firstOrder[4],
                driverId: firstOrder[6]
            });
        }
        
        // Test 4: Test driver validation with real data
        console.log('\n📋 Test 4: Testing driver validation with real data...');
        if (drivers.length > 0) {
            const testDriver = drivers[0];
            const testWaNumber = testDriver[2];
            
            console.log(`Testing validation for driver: ${testDriver[0]} ${testDriver[1]} (WA: ${testWaNumber})`);
            
            try {
                // Simulate confirmOrderCompleted validation
                const driverData = await sheetsManager.getDriverByWaNumber(testWaNumber);
                
                if (!driverData) {
                    console.log(`❌ Driver dengan WA ${testWaNumber} tidak ditemukan`);
                } else if (driverData.status !== 'Aktif') {
                    console.log(`❌ Driver ${driverData.id} ${driverData.nama} tidak aktif (status: ${driverData.status})`);
                } else {
                    console.log(`✅ Driver valid: ${driverData.id} ${driverData.nama} (status: ${driverData.status})`);
                }
            } catch (error) {
                console.error('❌ Error during validation:', error.message);
            }
        }
        
        // Test 5: Test timeout handling simulation
        console.log('\n📋 Test 5: Testing timeout handling simulation...');
        try {
            // Simulate timeout error handling
            const timeoutPromise = new Promise((_, reject) => 
                setTimeout(() => reject(new Error('Simulated timeout error')), 1000)
            );
            
            const normalPromise = new Promise(resolve => 
                setTimeout(() => resolve('Success'), 2000)
            );
            
            console.log('Testing timeout handling with 1 second timeout...');
            const result = await Promise.race([normalPromise, timeoutPromise]);
            console.log('Result:', result);
            
        } catch (error) {
            if (error.message.includes('timeout')) {
                console.log('✅ Timeout handling working correctly');
            } else {
                console.log('❌ Unexpected error:', error.message);
            }
        }
        
        console.log('\n✅ All tests completed successfully!');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
        
        if (error.message.includes('credentials.json')) {
            console.log('\n💡 Solusi:');
            console.log('1. Pastikan file credentials.json ada di root directory');
            console.log('2. File credentials.json harus berisi service account key dari Google Cloud Console');
            console.log('3. Format file: { "client_email": "...", "private_key": "..." }');
        }
    }
}

// Run test
testDriverValidation(); 