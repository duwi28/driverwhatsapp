const { StatisticsManager } = require('./statisticsManager');
const sheetsManager = require('./sheetsManager');
const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');

// Buat instance StatisticsManager
const statisticsManager = new StatisticsManager();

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
        
        // Set sheets instance ke sheetsManager
        sheetsManager.setSheetsInstance(sheets);
        
        console.log('✅ Google Sheets API berhasil diinisialisasi');
        return true;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        return false;
    }
}

async function testRealtimeStats() {
    try {
        console.log('🧪 Testing Realtime Statistics...\n');
        
        // Inisialisasi Google Sheets terlebih dahulu
        console.log('🔧 Inisialisasi Google Sheets API...');
        const sheetsInitialized = await initializeGoogleSheets();
        if (!sheetsInitialized) {
            console.error('❌ Gagal inisialisasi Google Sheets, test tidak dapat dilanjutkan');
            return;
        }
        
        // Inisialisasi statisticsManager
        statisticsManager.initialize(sheetsManager);
        console.log('✅ StatisticsManager berhasil diinisialisasi\n');
        
        // Test 1: Statistik harian realtime
        console.log('📊 Test 1: Statistik Harian Realtime');
        const today = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
        console.log(`Tanggal: ${today}`);
        
        const dailyReport = await statisticsManager.getRealtimeDailyReport(today);
        console.log('Hasil:');
        console.log(dailyReport);
        console.log('\n' + '='.repeat(50) + '\n');
        
        // Test 2: Statistik bulanan realtime
        console.log('📊 Test 2: Statistik Bulanan Realtime');
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();
        console.log(`Bulan/Tahun: ${currentMonth}/${currentYear}`);
        
        const monthlyReport = await statisticsManager.getRealtimeMonthlyReport(currentMonth, currentYear);
        console.log('Hasil:');
        console.log(monthlyReport);
        console.log('\n' + '='.repeat(50) + '\n');
        
        // Test 3: Peringkat driver realtime
        console.log('🏆 Test 3: Peringkat Driver Realtime');
        
        const rankingReport = await statisticsManager.getRealtimeDriverRankings();
        console.log('Hasil:');
        console.log(rankingReport);
        console.log('\n' + '='.repeat(50) + '\n');
        
        // Test 4: Statistik tanggal tertentu (kemarin)
        console.log('📊 Test 4: Statistik Tanggal Tertentu');
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayString = yesterday.toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
        console.log(`Tanggal: ${yesterdayString}`);
        
        const yesterdayReport = await statisticsManager.getRealtimeDailyReport(yesterdayString);
        console.log('Hasil:');
        console.log(yesterdayReport);
        console.log('\n' + '='.repeat(50) + '\n');
        
        console.log('✅ Semua test realtime statistics berhasil!');
        
    } catch (error) {
        console.error('❌ Error dalam test realtime statistics:', error);
    }
}

// Jalankan test
testRealtimeStats(); 