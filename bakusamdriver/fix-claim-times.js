const { google } = require('googleapis');
const config = require('./config');
const sheetsManager = require('./sheetsManager');

async function fixClaimTimes() {
    try {
        // Inisialisasi Google Sheets API
        const auth = new google.auth.GoogleAuth({
            keyFile: 'credentials.json',
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });
        const client = await auth.getClient();
        const sheets = google.sheets({ version: 'v4', auth: client });
        sheetsManager.setSheetsInstance(sheets);

        console.log('🚀 Memulai perbaikan format "Waktu Klaim"...');

        const sheetNames = ['Data Order Driver 1', 'Data Order Driver 2'];
        let totalFixed = 0;

        for (const sheetName of sheetNames) {
            console.log(`\n🔍 Memeriksa sheet: ${sheetName}`);
            const orders = await sheetsManager.getOrders(sheetName);
            
            if (!orders || orders.length === 0) {
                console.log('Tidak ada data order di sheet ini.');
                continue;
            }

            for (let i = 0; i < orders.length; i++) {
                const order = orders[i];
                const rowIndex = i + 2; // +2 karena header dan 1-based index
                
                // Kolom H adalah Waktu Klaim (index 7)
                const claimTimeString = order[7];

                if (claimTimeString && typeof claimTimeString === 'string' && claimTimeString.includes(',')) {
                    console.log(`[Baris ${rowIndex}] 🛠️ Waktu klaim lama ditemukan: "${claimTimeString}"`);
                    
                    // Konversi format: "22/6/2025, 10.58.52" -> "22/06/2025 10:58:52"
                    const newTimestamp = claimTimeString
                        .replace(',', '')       // Hapus koma
                        .replace(/\./g, ':');   // Ganti titik dengan titik dua
                    
                    // Pastikan format tanggal dan bulan memiliki 2 digit
                    const parts = newTimestamp.split(' ');
                    if (parts.length === 2) {
                        const datePart = parts[0].split('/');
                        const day = datePart[0].padStart(2, '0');
                        const month = datePart[1].padStart(2, '0');
                        const year = datePart[2];
                        const finalTimestamp = `${day}/${month}/${year} ${parts[1]}`;

                        // Update hanya kolom Waktu Klaim (H)
                        await sheetsManager.sheets.spreadsheets.values.update({
                            spreadsheetId: config.googleSheet.sheetId,
                            range: `${sheetName}!H${rowIndex}`,
                            valueInputOption: 'RAW',
                            resource: {
                                values: [[finalTimestamp]],
                            },
                        });

                        console.log(`[Baris ${rowIndex}] ✅ Berhasil diubah menjadi: "${finalTimestamp}"`);
                        totalFixed++;
                    } else {
                        console.log(`[Baris ${rowIndex}] ⚠️ Gagal memproses format: "${claimTimeString}"`);
                    }
                }
            }
        }

        console.log(`\n\n✨ Selesai! Total ${totalFixed} waktu klaim telah diperbaiki.`);

    } catch (error) {
        console.error('❌ Terjadi kesalahan saat menjalankan skrip perbaikan:', error);
    }
}

fixClaimTimes(); 