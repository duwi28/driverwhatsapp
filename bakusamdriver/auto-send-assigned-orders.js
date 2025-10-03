const sheetsManager = require('./sheetsManager');
const config = require('./config');
const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');

// Inisialisasi Google Sheets API
async function initializeGoogleSheets() {
    try {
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

        sheetsManager.setSheetsInstance(sheets);
        console.log('✅ Google Sheets API berhasil diinisialisasi');
        return true;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        return false;
    }
}

// Fungsi untuk menandai order yang perlu dikirim ke driver
async function markOrdersForNotification() {
    try {
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        
        // Hanya order yang statusnya Diklaim, Driver ID terisi, dan Status Reminder belum 'sent'
        const toSend = orders.filter(o =>
            (o[4] || '').toLowerCase() === 'diklaim' &&
            o[6] && o[5] &&
            (o[8] || '').toLowerCase() !== 'sent'
        );
        
        if (toSend.length === 0) {
            console.log('Tidak ada order baru yang perlu dikirim ke driver.');
            return { count: 0, orders: [] };
        }
        
        console.log(`📦 Ditemukan ${toSend.length} order yang perlu dikirim ke driver`);
        
        // Update semua order yang perlu dikirim dengan status 'none' (bukan 'pending')
        for (const order of toSend) {
            const rowIndex = orders.findIndex(o => o[0] === order[0]);
            if (rowIndex !== -1) {
                await sheetsManager.sheets.spreadsheets.values.update({
                    spreadsheetId: sheetsManager.getActiveSpreadsheetId(),
                    range: `Data Order Driver 1!I${rowIndex + 2}`,
                    valueInputOption: 'RAW',
                    resource: { values: [['none']] }
                });
                console.log(`✅ Order ${order[0]} ditandai sebagai 'none' untuk notifikasi`);
            }
        }
        
        return { count: toSend.length, orders: toSend };
        
    } catch (error) {
        console.error('❌ Error mark orders for notification:', error);
        return { count: 0, orders: [] };
    }
}

// Fungsi untuk mengirim notifikasi ke grup admin
async function sendNotificationToGroup() {
    try {
        const result = await markOrdersForNotification();
        
        if (result.count > 0) {
            const message = `📦 *AUTO ASSIGN NOTIFICATION*\n\n` +
                `Ditemukan ${result.count} order yang sudah di-assign ke driver dan perlu dikirim notifikasi.\n\n` +
                `Order ID: ${result.orders.map(o => o[0]).join(', ')}\n\n` +
                `Status: Ditandai sebagai 'none' di sheet\n` +
                `Action: Admin dapat mengirim notifikasi manual atau menggunakan fitur auto-send`;
            
            console.log('📱 Notifikasi untuk admin:');
            console.log(message);
            console.log('');
            console.log('💡 Admin dapat:');
            console.log('1. Mengirim notifikasi manual ke driver');
            console.log('2. Menggunakan command /sendpending untuk kirim semua order pending');
            console.log('3. Membiarkan sistem auto-send yang sudah ada');
        }
        
        return result;
        
    } catch (error) {
        console.error('❌ Error send notification to group:', error);
        return { count: 0, orders: [] };
    }
}

async function autoSendAssignedOrders() {
    try {
        console.log('🔄 Memulai auto send assigned orders...');
        
        const result = await sendNotificationToGroup();
        
        if (result.count > 0) {
            console.log(`✅ Berhasil menandai ${result.count} order untuk notifikasi`);
            console.log('📋 Order yang ditandai:');
            result.orders.forEach(order => {
                console.log(`   - ID: ${order[0]}, Driver: ${order[5]} (${order[6]})`);
            });
        } else {
            console.log('✅ Tidak ada order baru yang perlu diproses');
        }
        
        console.log('✅ Auto send assigned orders selesai');
        
    } catch (error) {
        console.error('❌ Error auto send assigned orders:', error);
    }
}

// Inisialisasi Google Sheets lalu jalankan autoSendAssignedOrders
(async () => {
    const sheetsInitialized = await initializeGoogleSheets();
    if (sheetsInitialized) {
        await autoSendAssignedOrders();
    }
})();
