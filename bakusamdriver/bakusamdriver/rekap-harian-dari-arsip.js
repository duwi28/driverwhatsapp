// Script: rekap-harian-dari-arsip.js
// Mengisi ulang statistik harian yang kosong dari sheet Arsip_Order ke Statistik Harian Bulanan

const SheetsManager = require('./sheetsManager');
const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');

const sheetsManager = new SheetsManager();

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

function isValidDate(str) {
    // Cek format DD/MM/YYYY
    return /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str);
}

function parseOngkir(str) {
    // Ubah string seperti 'Rp12.000' menjadi angka 12000
    if (!str) return 0;
    return parseInt(String(str).replace(/[^\d]/g, '')) || 0;
}

(async () => {
    await initializeGoogleSheets();

    // Ambil semua data dari Arsip_Order
    const arsipOrders = await sheetsManager.getOrders('Arsip_Order');
    if (!arsipOrders || arsipOrders.length === 0) {
        console.log('❌ Tidak ada data di Arsip_Order.');
        return;
    }

    // Ambil data statistik harian yang sudah ada
    const existingStats = await sheetsManager.getDailyStats();
    const existingDates = new Set(existingStats.map(row => row[0]));

    // Kelompokkan order berdasarkan tanggal selesai (kolom H, index 7)
    const ordersByDate = {};
    arsipOrders.forEach(order => {
        const status = order[4]?.toLowerCase();
        const waktuStatus = order[7]; // Kolom H (index 7)
        const tanggal = waktuStatus && waktuStatus.split(' ')[0];
        if (!tanggal || !isValidDate(tanggal)) return;
        if (!ordersByDate[tanggal]) ordersByDate[tanggal] = [];
        ordersByDate[tanggal].push(order);
    });

    // Proses setiap tanggal (1 baris per tanggal)
    for (const tanggal in ordersByDate) {
        if (existingDates.has(tanggal)) {
            console.log(`✅ Statistik harian untuk ${tanggal} sudah ada, skip.`);
            continue;
        }
        const orders = ordersByDate[tanggal];
        const totalOrder = orders.length;
        // Status selesai: 'selesai' atau 'selesai (auto)'
        const orderSelesai = orders.filter(o => {
            const status = o[4]?.toLowerCase();
            return status === 'selesai' || status === 'selesai (auto)';
        });
        const orderDibatalkan = orders.filter(o => o[4]?.toLowerCase() === 'dibatalkan').length;
        const totalPendapatan = orderSelesai.reduce((sum, o) => sum + parseOngkir(o[3]), 0);
        const totalKomisi = Math.round(totalPendapatan * 0.15);
        const driverAktif = new Set(orderSelesai.map(o => o[6])).size;
        const rataRataNilaiOrder = orderSelesai.length > 0 ? Math.round(totalPendapatan / orderSelesai.length) : 0;
        const catatan = 'Rekap dari Arsip_Order';

        // Format sesuai sheet: [Tanggal, Total Order, Order Selesai, Order Dibatalkan, Total Pendapatan, Total Komisi, Driver Aktif, Rata Rata Nilai Order, Catatan]
        const row = [
            tanggal,
            totalOrder,
            orderSelesai.length,
            orderDibatalkan,
            totalPendapatan,
            totalKomisi,
            driverAktif,
            rataRataNilaiOrder,
            catatan
        ];

        // Tambahkan baris ke Statistik Harian Bulanan
        await sheetsManager.appendToSheet('Statistik Harian Bulanan', [row]);
        console.log(`📝 Statistik harian untuk ${tanggal} berhasil direkap (1 baris, total ongkir: ${totalPendapatan}).`);
    }

    console.log('✅ Proses rekap harian dari Arsip_Order selesai.');
})(); 