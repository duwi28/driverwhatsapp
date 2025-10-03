/**
 * Script Migrasi untuk Menambahkan Kolom Timeout (Rate Limit Fixed)
 * 
 * Script ini akan menambahkan kolom baru ke Google Sheets dengan delay
 * untuk menghindari rate limit Google Sheets API.
 */

const { google } = require('googleapis');
const config = require('./config');
const path = require('path');

async function initializeGoogleSheets() {
    try {
        const auth = new google.auth.GoogleAuth({
            keyFile: path.join(__dirname, 'credentials.json'),
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });

        const sheets = google.sheets({ version: 'v4', auth });
        return sheets;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        throw error;
    }
}

// Delay function untuk menghindari rate limit
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function migrateTimeoutColumns() {
    try {
        console.log('🚀 Memulai migrasi kolom timeout (Rate Limit Fixed)...');
        
        const sheets = await initializeGoogleSheets();
        const sheetNames = ['Data Order Driver 1', 'Data Order Driver 2'];
        
        for (const sheetName of sheetNames) {
            console.log(`\n📋 Migrasi sheet: ${sheetName}`);
            
            // 1. Tambah kolom baru (H, I, J) - hanya jika belum ada
            await addNewColumnsIfNeeded(sheets, sheetName);
            await delay(2000); // Delay 2 detik
            
            // 2. Update header
            await updateHeaders(sheets, sheetName);
            await delay(2000); // Delay 2 detik
            
            // 3. Migrasi data existing dengan batch dan delay
            await migrateExistingDataWithDelay(sheets, sheetName);
            
            console.log(`✅ Migrasi ${sheetName} selesai`);
        }
        
        console.log('\n🎉 Migrasi semua sheet selesai!');
        console.log('\n📊 Struktur baru:');
        console.log('A: Order ID');
        console.log('B: Alamat Inisial');
        console.log('C: Alamat Lengkap');
        console.log('D: Ongkir');
        console.log('E: Status');
        console.log('F: Nama Driver');
        console.log('G: ID Driver');
        console.log('H: Waktu Klaim (BARU)');
        console.log('I: Status Reminder (BARU)');
        console.log('J: Note (dipindah dari H)');
        
    } catch (error) {
        console.error('❌ Error dalam migrasi:', error);
        throw error;
    }
}

async function addNewColumnsIfNeeded(sheets, sheetName) {
    try {
        console.log(`  ➕ Menambah kolom baru ke ${sheetName}...`);
        
        // Cek apakah kolom sudah ada dengan membaca header
        const headerResponse = await sheets.spreadsheets.values.get({
            spreadsheetId: config.googleSheet.sheetId,
            range: `${sheetName}!A1:J1`,
        });
        
        const headers = headerResponse.data.values[0] || [];
        
        // Jika sudah ada 10 kolom, skip
        if (headers.length >= 10) {
            console.log(`  ⚠️ Kolom sudah ada, skip penambahan kolom`);
            return;
        }
        
        // Dapatkan sheet ID
        const spreadsheet = await sheets.spreadsheets.get({
            spreadsheetId: config.googleSheet.sheetId
        });
        
        const sheet = spreadsheet.data.sheets.find(s => s.properties.title === sheetName);
        if (!sheet) {
            throw new Error(`Sheet "${sheetName}" tidak ditemukan`);
        }
        
        const sheetId = sheet.properties.sheetId;
        
        // Tambah kolom yang kurang
        const columnsToAdd = 10 - headers.length;
        if (columnsToAdd > 0) {
            await sheets.spreadsheets.batchUpdate({
                spreadsheetId: config.googleSheet.sheetId,
                resource: {
                    requests: [
                        {
                            insertDimension: {
                                range: {
                                    sheetId: sheetId,
                                    dimension: 'COLUMNS',
                                    startIndex: headers.length,
                                    endIndex: headers.length + columnsToAdd
                                }
                            }
                        }
                    ]
                }
            });
            console.log(`  ✅ ${columnsToAdd} kolom baru berhasil ditambahkan`);
        }
        
    } catch (error) {
        console.error(`  ❌ Error menambah kolom:`, error);
        throw error;
    }
}

async function updateHeaders(sheets, sheetName) {
    try {
        console.log(`  📝 Update header ${sheetName}...`);
        
        // Baca header yang ada
        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: config.googleSheet.sheetId,
            range: `${sheetName}!A1:J1`,
        });
        
        const existingHeaders = response.data.values[0] || [];
        
        // Jika header sudah lengkap, skip
        if (existingHeaders.length >= 10 && 
            existingHeaders[7] === 'Waktu Klaim' && 
            existingHeaders[8] === 'Status Reminder' && 
            existingHeaders[9] === 'Note') {
            console.log(`  ⚠️ Header sudah lengkap, skip update`);
            return;
        }
        
        // Tambah header baru
        const newHeaders = [
            ...existingHeaders.slice(0, 7), // A-G
            'Waktu Klaim',
            'Status Reminder',
            'Note'
        ];
        
        // Pastikan ada 10 kolom
        while (newHeaders.length < 10) {
            newHeaders.push('');
        }
        
        // Update header
        await sheets.spreadsheets.values.update({
            spreadsheetId: config.googleSheet.sheetId,
            range: `${sheetName}!A1:J1`,
            valueInputOption: 'RAW',
            resource: {
                values: [newHeaders],
            },
        });
        
        console.log(`  ✅ Header berhasil diupdate`);
        
    } catch (error) {
        console.error(`  ❌ Error update header:`, error);
        throw error;
    }
}

async function migrateExistingDataWithDelay(sheets, sheetName) {
    try {
        console.log(`  🔄 Migrasi data existing ${sheetName}...`);
        
        // Baca semua data
        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: config.googleSheet.sheetId,
            range: `${sheetName}!A2:J`,
        });
        
        const rows = response.data.values || [];
        console.log(`  📊 Ditemukan ${rows.length} baris data untuk dimigrasi`);
        
        if (rows.length === 0) {
            console.log(`  ⚠️ Tidak ada data untuk dimigrasi`);
            return;
        }
        
        // Migrasi dalam batch kecil dengan delay
        const batchSize = 5; // Migrasi 5 baris sekaligus
        let processedCount = 0;
        
        for (let i = 0; i < rows.length; i += batchSize) {
            const batch = rows.slice(i, i + batchSize);
            
            // Proses batch
            for (let j = 0; j < batch.length; j++) {
                const row = batch[j];
                const rowNumber = i + j + 2; // Baris 2 dan seterusnya
                
                // Extend row dengan kolom kosong
                const extendedRow = [...row];
                while (extendedRow.length < 10) {
                    extendedRow.push('');
                }
                
                // Update baris
                await sheets.spreadsheets.values.update({
                    spreadsheetId: config.googleSheet.sheetId,
                    range: `${sheetName}!A${rowNumber}:J${rowNumber}`,
                    valueInputOption: 'RAW',
                    resource: {
                        values: [extendedRow],
                    },
                });
                
                processedCount++;
                console.log(`  📝 Baris ${rowNumber} berhasil dimigrasi (${processedCount}/${rows.length})`);
                
                // Delay antar baris untuk menghindari rate limit
                await delay(1000); // Delay 1 detik antar baris
            }
            
            // Delay antar batch
            if (i + batchSize < rows.length) {
                console.log(`  ⏳ Delay 3 detik sebelum batch berikutnya...`);
                await delay(3000); // Delay 3 detik antar batch
            }
        }
        
        console.log(`  ✅ ${processedCount} baris berhasil dimigrasi`);
        
    } catch (error) {
        console.error(`  ❌ Error migrasi data:`, error);
        throw error;
    }
}

// Jalankan migrasi jika script dijalankan langsung
if (require.main === module) {
    migrateTimeoutColumns()
        .then(() => {
            console.log('\n🎉 Migrasi berhasil selesai!');
            process.exit(0);
        })
        .catch((error) => {
            console.error('\n❌ Migrasi gagal:', error);
            process.exit(1);
        });
}

module.exports = { migrateTimeoutColumns }; 