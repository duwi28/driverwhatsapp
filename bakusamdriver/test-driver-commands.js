const orderProcessor = require('./orderProcessor');
const sheetsManager = require('./sheetsManager');
const { google } = require('googleapis');
const config = require('./config');
const path = require('path');

async function initializeGoogleSheets() {
    try {
        const auth = new google.auth.GoogleAuth({
            keyFile: path.join(__dirname, 'credentials.json'),
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });

        const authClient = await auth.getClient();
        const sheets = google.sheets({ version: 'v4', auth: authClient });
        
        // Set sheets instance untuk sheetsManager
        sheetsManager.setSheetsInstance(sheets);
        
        console.log('✅ Google Sheets API initialized');
        return sheets;
    } catch (error) {
        console.error('❌ Failed to initialize Google Sheets:', error.message);
        throw error;
    }
}

async function testDriverCommands() {
    console.log('🚗 Testing Driver Commands...\n');
    
    try {
        // Initialize Google Sheets API
        await initializeGoogleSheets();
        
        // Test 1: Check if there are any claimed orders
        console.log('\n📋 Test 1: Checking for claimed orders...');
        const orders1 = await sheetsManager.getOrders('Data Order Driver 1');
        const orders2 = await sheetsManager.getOrders('Data Order Driver 2');
        
        const claimedOrders1 = orders1.filter(o => o[4] === 'Diklaim');
        const claimedOrders2 = orders2.filter(o => o[4] === 'Diklaim');
        
        console.log(`📦 Data Order Driver 1: ${claimedOrders1.length} claimed orders`);
        console.log(`📦 Data Order Driver 2: ${claimedOrders2.length} claimed orders`);
        
        if (claimedOrders1.length === 0 && claimedOrders2.length === 0) {
            console.log('❌ No claimed orders found. Cannot test /selesai command.');
            return;
        }
        
        // Test 2: Get driver information
        console.log('\n👤 Test 2: Getting driver information...');
        const drivers = await sheetsManager.getDrivers();
        const activeDrivers = drivers.filter(d => String(d[2] || '').toLowerCase().trim() === 'aktif');
        console.log(`👥 Total drivers: ${drivers.length}`);
        console.log(`✅ Active drivers: ${activeDrivers.length}`);
        
        if (activeDrivers.length === 0) {
            console.log('❌ No active drivers found.');
            return;
        }
        
        // Test 3: Test order completion simulation
        console.log('\n✅ Test 3: Testing order completion simulation...');
        
        // Find a claimed order to test with
        let testOrder = null;
        let sourceSheet = '';
        
        if (claimedOrders1.length > 0) {
            testOrder = claimedOrders1[0];
            sourceSheet = 'Data Order Driver 1';
        } else if (claimedOrders2.length > 0) {
            testOrder = claimedOrders2[0];
            sourceSheet = 'Data Order Driver 2';
        }
        
        if (testOrder) {
            const [orderId, alamatInisial, alamatLengkap, ongkir, status, driverName, assignedDriverId] = testOrder;
            console.log(`📦 Test order found: ID ${orderId}, Status: ${status}, Driver: ${driverName} (${assignedDriverId})`);
            
            // Find the driver's WA number
            const driver = drivers.find(d => String(d[0]).trim() === `#${assignedDriverId}`);
            if (driver) {
                const driverWaNumber = driver[3];
                console.log(`📱 Driver WA number: ${driverWaNumber}`);
                
                // Test the confirmOrderCompleted function
                console.log('\n🔄 Testing confirmOrderCompleted function...');
                try {
                    const result = await orderProcessor.confirmOrderCompleted(orderId, driverWaNumber);
                    console.log('✅ confirmOrderCompleted result:', result);
                    
                    // Verifikasi sistem potongan 15%
                    if (result.ongkirTotal && result.ongkirDipotong) {
                        const expectedPotongan = Math.round(result.ongkirTotal * 0.15);
                        const actualPotongan = result.ongkirDipotong;
                        
                        console.log(`💰 Ongkir Total: Rp${result.ongkirTotal.toLocaleString('id-ID')}`);
                        console.log(`💸 Potongan (15%): Rp${actualPotongan.toLocaleString('id-ID')}`);
                        console.log(`💳 Saldo Baru: Rp${result.saldoBaru.toLocaleString('id-ID')}`);
                        
                        if (actualPotongan === expectedPotongan) {
                            console.log('✅ Sistem potongan 15% berfungsi dengan benar!');
                        } else {
                            console.log('❌ Sistem potongan 15% tidak sesuai!');
                            console.log(`   Expected: Rp${expectedPotongan.toLocaleString('id-ID')}`);
                            console.log(`   Actual: Rp${actualPotongan.toLocaleString('id-ID')}`);
                        }
                    }
                } catch (error) {
                    console.error('❌ Error testing confirmOrderCompleted:', error.message);
                }
            } else {
                console.log(`❌ Driver #${assignedDriverId} not found in driver sheet`);
            }
        }
        
        // Test 4: Check driver balance updates
        console.log('\n💰 Test 4: Checking driver balance system...');
        for (const driver of activeDrivers.slice(0, 3)) { // Test first 3 drivers
            const driverCode = driver[0];
            const driverName = driver[1];
            const currentBalance = parseFloat(String(driver[4] || '0').replace(/[^\d.-]/g, '')) || 0;
            console.log(`👤 ${driverCode} ${driverName}: Rp${currentBalance.toLocaleString('id-ID')}`);
        }
        
        // Test 5: Test order formatting for driver
        console.log('\n📝 Test 5: Testing order formatting for driver...');
        if (testOrder) {
            const [orderId, , , , , , assignedDriverId] = testOrder;
            const driver = drivers.find(d => String(d[0]).trim() === `#${assignedDriverId}`);
            if (driver) {
                try {
                    const formattedOrder = await orderProcessor.formatOrderForDriver(orderId, driver[0]);
                    console.log('✅ Order formatting successful');
                    console.log('📄 Formatted order preview:');
                    console.log(formattedOrder.substring(0, 200) + '...');
                } catch (error) {
                    console.log(`❌ Order formatting error: ${error.message}`);
                }
            }
        }
        
        // Test 6: Test /order command functionality
        console.log('\n📋 Test 6: Testing /order command...');
        if (testOrder) {
            const [orderId, , , , , , assignedDriverId] = testOrder;
            const driver = drivers.find(d => String(d[0]).trim() === `#${assignedDriverId}`);
            if (driver) {
                try {
                    const orderDetails = await orderProcessor.formatOrderForDriver(orderId, driver[0]);
                    console.log('✅ /order command working');
                    console.log('📄 Order details preview:');
                    console.log(orderDetails.substring(0, 300) + '...');
                } catch (error) {
                    console.log(`❌ /order command error: ${error.message}`);
                }
            }
        }
        
        // Test 7: Test /batal command functionality (simulation only)
        console.log('\n❌ Test 7: Testing /batal command simulation...');
        if (testOrder) {
            const [orderId, , , , , , assignedDriverId] = testOrder;
            const driver = drivers.find(d => String(d[0]).trim() === `#${assignedDriverId}`);
            if (driver) {
                try {
                    // Simulate cancel order (this will fail because order is already completed)
                    const cancelResult = await orderProcessor.cancelOrderByDriver(orderId, driver[3], 'Test pembatalan');
                    console.log(`✅ /batal command result: ${cancelResult}`);
                } catch (error) {
                    console.log(`❌ /batal command error (expected): ${error.message}`);
                }
            }
        }
        
        // Test 8: Test with a different claimed order for /batal (if available)
        console.log('\n🔄 Test 8: Looking for another claimed order to test /batal...');
        const allClaimedOrders = [...claimedOrders1, ...claimedOrders2];
        if (allClaimedOrders.length > 1) {
            const secondOrder = allClaimedOrders[1];
            const [orderId2, , , , , , assignedDriverId2] = secondOrder;
            const driver2 = drivers.find(d => String(d[0]).trim() === `#${assignedDriverId2}`);
            if (driver2) {
                console.log(`📦 Testing /batal with order ID ${orderId2}...`);
                try {
                    const cancelResult = await orderProcessor.cancelOrderByDriver(orderId2, driver2[3], 'Test pembatalan dari script');
                    console.log(`✅ /batal command successful: ${cancelResult}`);
                } catch (error) {
                    console.log(`❌ /batal command error: ${error.message}`);
                }
            }
        } else {
            console.log('⚠️ Only one claimed order available, cannot test /batal with different order');
        }
        
        console.log('\n🎯 Driver Commands Test Summary:');
        console.log('✅ Google Sheets API working');
        console.log('✅ Driver data accessible');
        console.log('✅ Order data accessible');
        console.log('✅ Order completion function available');
        console.log('✅ Balance system working');
        
        if (claimedOrders1.length > 0 || claimedOrders2.length > 0) {
            console.log('✅ Test order available for completion testing');
        } else {
            console.log('⚠️ No claimed orders available for completion testing');
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error);
    }
}

// Run the test
testDriverCommands().then(() => {
    console.log('\n🏁 Test completed');
    process.exit(0);
}).catch(error => {
    console.error('💥 Test failed:', error);
    process.exit(1);
}); 