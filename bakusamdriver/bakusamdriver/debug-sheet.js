const { google } = require('googleapis');
const config = require('./config');
const fs = require('fs');
const path = require('path');

async function debugGoogleSheets() {
    try {
        console.log('🔍 Debug Google Sheets Structure...');
        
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
        
        // Get sheet info
        const sheetInfo = await sheets.spreadsheets.get({
            spreadsheetId: config.googleSheet.sheetId
        });
        
        console.log('📊 Sheet Info:');
        console.log('- Sheet ID:', config.googleSheet.sheetId);
        console.log('- Sheets:', sheetInfo.data.sheets.map(s => s.properties.title));
        
        // Get headers (row 1)
        const headersResponse = await sheets.spreadsheets.values.get({
            spreadsheetId: config.googleSheet.sheetId,
            range: 'Data Order Driver 1!A1:G1'
        });
        
        const headers = headersResponse.data.values?.[0] || [];
        console.log('\n📋 Headers (Row 1):');
        headers.forEach((header, index) => {
            console.log(`  ${index}: ${header}`);
        });
        
        // Get sample data (rows 2-5)
        const dataResponse = await sheets.spreadsheets.values.get({
            spreadsheetId: config.googleSheet.sheetId,
            range: 'Data Order Driver 1!A2:G5'
        });
        
        const sampleData = dataResponse.data.values || [];
        console.log('\n📋 Sample Data (Rows 2-5):');
        sampleData.forEach((row, rowIndex) => {
            console.log(`\nRow ${rowIndex + 2}:`);
            row.forEach((cell, colIndex) => {
                console.log(`  ${colIndex}: "${cell}" (${typeof cell})`);
            });
        });
        
        // Get all unclaimed orders
        const allOrdersResponse = await sheets.spreadsheets.values.get({
            spreadsheetId: config.googleSheet.sheetId,
            range: 'Data Order Driver 1!A2:G'
        });
        
        const allOrders = allOrdersResponse.data.values || [];
        console.log(`\n📊 Total Orders: ${allOrders.length}`);
        
        const unclaimedOrders = allOrders.filter(order => {
            const status = order[4]?.toLowerCase();
            return !status || status === 'menunggu';
        });
        
        console.log(`📋 Unclaimed Orders: ${unclaimedOrders.length}`);
        
        if (unclaimedOrders.length > 0) {
            console.log('\n🔍 Unclaimed Orders Detail:');
            unclaimedOrders.forEach((order, index) => {
                console.log(`\nOrder ${index + 1}:`);
                console.log(`  ID: "${order[0]}"`);
                console.log(`  Alamat Inisial: "${order[1]}"`);
                console.log(`  Alamat Lengkap: "${order[2]}"`);
                console.log(`  Ongkir: "${order[3]}"`);
                console.log(`  Status: "${order[4]}"`);
                console.log(`  Driver Name: "${order[5]}"`);
                console.log(`  Driver ID: "${order[6]}"`);
            });
        }
        
    } catch (error) {
        console.error('❌ Error debugging sheets:', error);
    }
}

// Run debug
debugGoogleSheets(); 