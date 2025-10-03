console.log('🕐 VERIFIKASI TIMEZONE SAMARINDA (WITA)\n');

// Waktu saat ini dalam berbagai format
const now = new Date();

console.log('📅 WAKTU SAAT INI:');
console.log('='.repeat(50));

// 1. Waktu lokal server
console.log('🌍 Waktu Lokal Server:');
console.log(`   UTC: ${now.toISOString()}`);
console.log(`   Local: ${now.toString()}`);
console.log(`   Locale: ${now.toLocaleString()}`);
console.log();

// 2. Waktu WITA (Samarinda)
console.log('🇮🇩 Waktu WITA (Samarinda):');
console.log(`   Asia/Makassar: ${now.toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })}`);
console.log(`   Date only: ${now.toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' })}`);
console.log(`   Time only: ${now.toLocaleTimeString('id-ID', { timeZone: 'Asia/Makassar' })}`);
console.log();

// 3. Waktu WIB (Jakarta) untuk perbandingan
console.log('🇮🇩 Waktu WIB (Jakarta):');
console.log(`   Asia/Jakarta: ${now.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}`);
console.log();

// 4. Waktu WIT (Jayapura) untuk perbandingan
console.log('🇮🇩 Waktu WIT (Jayapura):');
console.log(`   Asia/Jayapura: ${now.toLocaleString('id-ID', { timeZone: 'Asia/Jayapura' })}`);
console.log();

// 5. Format yang digunakan dalam bot
console.log('🤖 FORMAT YANG DIGUNAKAN DALAM BOT:');
console.log('='.repeat(50));

// Format seperti di statisticsManager.js
const botFormat1 = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });
console.log(`1. toLocaleString('id-ID', { timeZone: 'Asia/Makassar' }):`);
console.log(`   ${botFormat1}`);

// Format seperti di index.js
const botFormat2 = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Makassar"})).toLocaleDateString('id-ID');
console.log(`2. new Date().toLocaleString("en-US", {timeZone: "Asia/Makassar"}).toLocaleDateString('id-ID'):`);
console.log(`   ${botFormat2}`);

// Format untuk timestamp
const botFormat3 = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });
console.log(`3. Timestamp format: ${botFormat3}`);
console.log();

// 6. Verifikasi offset
console.log('🔍 VERIFIKASI OFFSET:');
console.log('='.repeat(50));

const utcTime = now.getTime();
const witaTime = new Date(now.toLocaleString("en-US", {timeZone: "Asia/Makassar"})).getTime();
const offset = (witaTime - utcTime) / (1000 * 60 * 60);

console.log(`UTC Time: ${new Date(utcTime).toISOString()}`);
console.log(`WITA Time: ${new Date(witaTime).toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })}`);
console.log(`Offset: ${offset} jam`);
console.log(`Expected: 8 jam (WITA = UTC+8)`);
console.log(`Status: ${Math.abs(offset - 8) < 0.1 ? '✅ BENAR' : '❌ SALAH'}`);
console.log();

// 7. Test berbagai format tanggal
console.log('🧪 TEST BERBAGAI FORMAT TANGGAL:');
console.log('='.repeat(50));

const testDate = new Date('2025-06-27T10:30:00Z');
console.log(`Test Date (UTC): ${testDate.toISOString()}`);
console.log(`Test Date (WITA): ${testDate.toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })}`);
console.log(`Test Date (Date only): ${testDate.toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' })}`);

// 8. Kesimpulan
console.log('\n📋 KESIMPULAN:');
console.log('='.repeat(50));

if (Math.abs(offset - 8) < 0.1) {
    console.log('✅ Timezone sudah BENAR untuk Samarinda (WITA)');
    console.log('✅ Offset: UTC+8 (sesuai WITA)');
    console.log('✅ Format waktu sudah konsisten di seluruh sistem');
} else {
    console.log('❌ Timezone TIDAK SESUAI untuk Samarinda');
    console.log('❌ Perlu penyesuaian offset');
}

console.log('\n💡 Catatan:');
console.log('- WITA = UTC+8 (Samarinda, Balikpapan, Makassar)');
console.log('- WIB = UTC+7 (Jakarta, Bandung, Surabaya)');
console.log('- WIT = UTC+9 (Jayapura, Manokwari)'); 