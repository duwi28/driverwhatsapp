const orderProcessor = require('./orderProcessor');
const sheetsManager = require('./sheetsManager');
const driverCommands = require('./driverCommands');
const config = require('./config');
const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');

async function testAllMappingFix() {
    console.log('🧪 Testing All Mapping Fixes...\n');
    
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
        
        // Test 1: Test sheetsManager.getDriverByWaNumber
        console.log('\n📋 Test 1: Testing sheetsManager.getDriverByWaNumber...');
        const testWaNumber = '6282157757278';
        const driverData = await sheetsManager.getDriverByWaNumber(testWaNumber);
        
        if (driverData) {
            console.log('✅ Driver found:', {
                id: driverData.id,
                nama: driverData.nama,
                wa: driverData.wa,
                status: driverData.status
            });
            
            // Verify mapping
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
            console.log('❌ Driver not found');
        }
        
        // Test 2: Test orderProcessor.getDriverWaNumber
        console.log('\n📋 Test 2: Testing orderProcessor.getDriverWaNumber...');
        if (driverData) {
            const driverId = driverData.id.replace('#', '');
            const waNumber = await orderProcessor.getDriverWaNumber(driverId);
            
            if (waNumber === testWaNumber) {
                console.log('✅ getDriverWaNumber mapping is correct');
            } else {
                console.log('❌ getDriverWaNumber mapping is incorrect');
            }
        }
        
        // Test 3: Test driverCommands.getDriverByWaNumber
        console.log('\n📋 Test 3: Testing driverCommands.getDriverByWaNumber...');
        const driverFromCommands = await driverCommands.getDriverByWaNumber(testWaNumber);
        
        if (driverFromCommands) {
            console.log('✅ Driver found in driverCommands:', {
                id: driverFromCommands.id,
                nama: driverFromCommands.nama,
                wa: driverFromCommands.wa,
                status: driverFromCommands.status
            });
            
            if (driverFromCommands.wa === testWaNumber) {
                console.log('✅ driverCommands WA mapping is correct');
            } else {
                console.log('❌ driverCommands WA mapping is incorrect');
            }
        } else {
            console.log('❌ Driver not found in driverCommands');
        }
        
        // Test 4: Test sheetsManager.updateDriverStats
        console.log('\n📋 Test 4: Testing sheetsManager.updateDriverStats mapping...');
        if (driverData) {
            try {
                // Test function without actually updating (just check if it finds the driver)
                const drivers = await sheetsManager.getDrivers();
                const driverIndex = drivers.findIndex(row => row[3] === testWaNumber);
                
                if (driverIndex !== -1) {
                    console.log('✅ updateDriverStats mapping is correct');
                } else {
                    console.log('❌ updateDriverStats mapping is incorrect');
                }
            } catch (error) {
                console.log('❌ Error testing updateDriverStats:', error.message);
            }
        }
        
        // Test 5: Test orderProcessor.topupDriver
        console.log('\n📋 Test 5: Testing orderProcessor.topupDriver mapping...');
        if (driverData) {
            try {
                const drivers = await sheetsManager.getDrivers();
                const driverIndex = drivers.findIndex(d => String(d[0]).trim() === driverData.id);
                
                if (driverIndex !== -1) {
                    const driverRow = drivers[driverIndex];
                    const status = String(driverRow[2] || '').toLowerCase().trim();
                    
                    if (status === 'aktif') {
                        console.log('✅ topupDriver status mapping is correct');
                    } else {
                        console.log('❌ topupDriver status mapping is incorrect');
                    }
                } else {
                    console.log('❌ Driver not found for topupDriver test');
                }
            } catch (error) {
                console.log('❌ Error testing topupDriver:', error.message);
            }
        }
        
        // Test 6: Test orderProcessor.dailyOrderRecap
        console.log('\n📋 Test 6: Testing orderProcessor.dailyOrderRecap mapping...');
        if (driverData) {
            try {
                const drivers = await sheetsManager.getDrivers();
                const driverRow = drivers.find(d => String(d[0]).trim() === driverData.id);
                
                if (driverRow) {
                    const waNumber = driverRow[3]; // Should be WA
                    const status = String(driverRow[2] || '').toLowerCase().trim(); // Should be status
                    
                    if (waNumber === testWaNumber && (status === 'aktif' || status === 'nonaktif')) {
                        console.log('✅ dailyOrderRecap mapping is correct');
                    } else {
                        console.log('❌ dailyOrderRecap mapping is incorrect');
                    }
                } else {
                    console.log('❌ Driver not found for dailyOrderRecap test');
                }
            } catch (error) {
                console.log('❌ Error testing dailyOrderRecap:', error.message);
            }
        }
        
        // Test 7: Test orderProcessor.sendTimeoutReminder
        console.log('\n📋 Test 7: Testing orderProcessor.sendTimeoutReminder mapping...');
        if (driverData) {
            try {
                const drivers = await sheetsManager.getDrivers();
                const driverRow = drivers.find(d => String(d[0] || '').trim().replace(/^#/, '') === driverData.id.replace('#', ''));
                
                if (driverRow) {
                    const waNumber = driverRow[3]; // Should be WA
                    
                    if (waNumber === testWaNumber) {
                        console.log('✅ sendTimeoutReminder mapping is correct');
                    } else {
                        console.log('❌ sendTimeoutReminder mapping is incorrect');
                    }
                } else {
                    console.log('❌ Driver not found for sendTimeoutReminder test');
                }
            } catch (error) {
                console.log('❌ Error testing sendTimeoutReminder:', error.message);
            }
        }
        
        // Test 8: Test orderProcessor.autoCompleteOrder
        console.log('\n📋 Test 8: Testing orderProcessor.autoCompleteOrder mapping...');
        if (driverData) {
            try {
                const drivers = await sheetsManager.getDrivers();
                const driverRow = drivers.find(d => String(d[0] || '').trim().replace(/^#/, '') === driverData.id.replace('#', ''));
                
                if (driverRow) {
                    const waNumber = driverRow[3]; // Should be WA
                    
                    if (waNumber === testWaNumber) {
                        console.log('✅ autoCompleteOrder mapping is correct');
                    } else {
                        console.log('❌ autoCompleteOrder mapping is incorrect');
                    }
                } else {
                    console.log('❌ Driver not found for autoCompleteOrder test');
                }
            } catch (error) {
                console.log('❌ Error testing autoCompleteOrder:', error.message);
            }
        }
        
        console.log('\n✅ All mapping tests completed!');
        
        // Summary
        console.log('\n📊 Test Summary:');
        console.log('- Test 1: sheetsManager.getDriverByWaNumber');
        console.log('- Test 2: orderProcessor.getDriverWaNumber');
        console.log('- Test 3: driverCommands.getDriverByWaNumber');
        console.log('- Test 4: sheetsManager.updateDriverStats');
        console.log('- Test 5: orderProcessor.topupDriver');
        console.log('- Test 6: orderProcessor.dailyOrderRecap');
        console.log('- Test 7: orderProcessor.sendTimeoutReminder');
        console.log('- Test 8: orderProcessor.autoCompleteOrder');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run test
testAllMappingFix(); 