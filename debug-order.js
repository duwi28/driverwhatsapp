const { google } = require('googleapis');
const config = require('./config');
const fs = require('fs');
const path = require('path');

/**
 * Debug function untuk memeriksa data order
 */
async function debugOrders() {
    try {
        // Initialize Google Sheets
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

        console.log('📊 Mengambil data order dari Google Sheets...');
        
        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: config.googleSheet.sheetId,
            range: 'Data Order Driver 1!A2:G'
        });

        const orders = response.data.values || [];
        console.log(`📋 Total orders dari sheets: ${orders.length}`);
        
        let claimedCount = 0;
        let invalidCount = 0;
        let validCount = 0;
        
        console.log('\n🔍 Analyzing orders...\n');
        
        orders.forEach((order, index) => {
            const [id, alamatInisial, alamatLengkap, ongkir, status, driverName, driverId] = order;
            const rowNumber = index + 2; // +2 karena mulai dari baris 2
            
            console.log(`\n--- Row ${rowNumber} (ID: ${id}) ---`);
            console.log(`Alamat: "${alamatInisial}"`);
            console.log(`Ongkir: "${ongkir}"`);
            console.log(`Status: "${status}"`);
            console.log(`Driver: "${driverName}" (${driverId})`);
            
            // Check validity
            let isValid = true;
            let issues = [];
            
            if (!id || id.toString().trim() === '') {
                isValid = false;
                issues.push('Empty ID');
            }
            
            if (!alamatInisial || alamatInisial.toString().trim() === '' || 
                alamatInisial.toString().toLowerCase() === 'undefined') {
                isValid = false;
                issues.push('Empty/undefined alamat');
            }
            
            if (!ongkir || ongkir.toString().trim() === '' || 
                ongkir.toString().toLowerCase() === 'undefined') {
                isValid = false;
                issues.push('Empty/undefined ongkir');
            }
            
            const statusLower = status?.toString().toLowerCase();
            const isUnclaimed = !statusLower || statusLower === 'menunggu';
            
            if (!isUnclaimed) {
                claimedCount++;
                console.log(`⏭️ CLAIMED (${status})`);
            } else if (!isValid) {
                invalidCount++;
                console.log(`❌ INVALID: ${issues.join(', ')}`);
            } else {
                validCount++;
                console.log(`✅ VALID - Ready to send`);
            }
        });
        
        console.log('\n📊 SUMMARY:');
        console.log(`Total orders: ${orders.length}`);
        console.log(`✅ Valid unclaimed: ${validCount}`);
        console.log(`⏭️ Claimed: ${claimedCount}`);
        console.log(`❌ Invalid: ${invalidCount}`);
        
        if (validCount === 0) {
            console.log('\n⚠️ WARNING: No valid unclaimed orders found!');
            console.log('This means the bot will not send any orders to the group.');
        }
        
    } catch (error) {
        console.error('❌ Error debugging orders:', error);
    }
}

// Run the debug function
debugOrders(); 