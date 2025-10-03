const { google } = require('googleapis');
const config = require('./config');
const sheetsManager = require('./sheetsManager');

async function debugActiveOrders() {
    try {
        console.log('🔍 Debug: Memeriksa order aktif driver...');
        
        // Inisialisasi Google Sheets
        const auth = new google.auth.GoogleAuth({
            keyFile: 'credentials.json',
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });
        const client = await auth.getClient();
        const sheets = google.sheets({ version: 'v4', auth: client });
        sheetsManager.setSheetsInstance(sheets);

        // Ambil semua order
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        console.log(`📋 Total orders: ${orders.length}`);
        
        // Ambil semua driver
        const drivers = await sheetsManager.getDrivers();
        console.log(`👥 Total drivers: ${drivers.length}`);
        
        // Debug struktur data
        if (orders.length > 0) {
            console.log('\n📊 Struktur data order (5 pertama):');
            orders.slice(0, 5).forEach((order, index) => {
                console.log(`Order ${index + 1}:`, {
                    'ID': order[0],
                    'Alamat Inisial': order[1],
                    'Alamat Lengkap': order[2],
                    'Ongkir': order[3],
                    'Status (E)': order[4],
                    'Driver Name (F)': order[5],
                    'Driver ID (G)': order[6],
                    'Waktu Klaim (H)': order[7],
                    'Status Reminder (I)': order[8]
                });
            });
        }
        
        // Debug driver aktif
        console.log('\n👥 Driver aktif:');
        drivers.filter(d => d[2]?.toLowerCase() === 'aktif').forEach(driver => {
            console.log(`- ${driver[0]} ${driver[1]} (WA: ${driver[3]})`);
        });
        
        // Test pembatasan untuk driver tertentu
        const testDriverId = '6285961195820'; // Ganti dengan ID driver yang ingin ditest
        console.log(`\n🧪 Test pembatasan untuk driver: ${testDriverId}`);
        
        const activeOrders = orders.filter(o => {
            const orderDriverId = (o[6] || '').trim();
            const orderStatus = (o[4] || '').toLowerCase();
            return orderDriverId === testDriverId && orderStatus !== 'selesai' && orderStatus !== 'dibatalkan';
        });
        
        console.log(`📦 Driver ${testDriverId} memiliki ${activeOrders.length} order aktif:`);
        activeOrders.forEach(order => {
            console.log(`  - Order ${order[0]}: ${order[1]} (Status: ${order[4]})`);
        });
        
        if (activeOrders.length >= 3) {
            console.log(`❌ Driver ${testDriverId} sudah memiliki ${activeOrders.length} order aktif - TIDAK BISA KLAIM LAGI`);
        } else {
            console.log(`✅ Driver ${testDriverId} masih bisa klaim order (${activeOrders.length}/3)`);
        }
        
    } catch (error) {
        console.error('❌ Error debug:', error);
    }
}

debugActiveOrders(); 