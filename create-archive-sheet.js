const sheetsManager = require('./sheetsManager');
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

async function createArchiveSheet() {
    try {
        console.log('🔧 Membuat sheet Arsip_Order...\n');
        
        // Inisialisasi Google Sheets
        const sheetsInitialized = await initializeGoogleSheets();
        if (!sheetsInitialized) {
            console.error('❌ Gagal inisialisasi Google Sheets');
            return;
        }
        
        // Buat sheet Arsip_Order
        await sheetsManager.createSheet('Arsip_Order');
        
        // Tambah header ke sheet arsip
        const header = [
            'ID Order', 'Alamat Inisial', 'Alamat Lengkap', 'Ongkir', 'Status', 
            'Nama Driver', 'ID Driver', 'Waktu Klaim', 'Status Reminder', 
            'Note', 'Waktu Pembuatan', 'ID Pelanggan', 'Nama Customer', 'Whatsapp Customer', 'Tanggal Arsip'
        ];
        
        await sheetsManager.writeToSheet('Arsip_Order', [header]);
        
        console.log('✅ Sheet Arsip_Order berhasil dibuat dengan header!');
        console.log('📋 Header yang ditambahkan:');
        header.forEach((col, index) => {
            console.log(`   ${index + 1}. ${col}`);
        });
        
    } catch (error) {
        console.error('❌ Error membuat sheet arsip:', error);
    }
}

// Jalankan script
createArchiveSheet(); 