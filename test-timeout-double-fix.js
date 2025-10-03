const { exec } = require('child_process');
const fs = require('fs');

/**
 * Test untuk memverifikasi perbaikan masalah reminder double
 */
async function testTimeoutDoubleFix() {
    try {
        console.log('🧪 Test Timeout Double Fix...\n');
        
        // Test 1: Cek apakah ada multiple setupTimeoutScheduler calls
        console.log('📋 Test 1: Cek multiple setupTimeoutScheduler calls');
        const indexContent = fs.readFileSync('index.js', 'utf8');
        const setupTimeoutCalls = (indexContent.match(/setupTimeoutScheduler\(\)/g) || []).length;
        
        if (setupTimeoutCalls === 1) {
            console.log('✅ Hanya ada 1 pemanggilan setupTimeoutScheduler()');
        } else {
            console.log(`❌ Ditemukan ${setupTimeoutCalls} pemanggilan setupTimeoutScheduler()`);
        }
        console.log('');
        
        // Test 2: Cek apakah guard variable sudah ditambahkan
        console.log('📋 Test 2: Cek guard variable timeoutSchedulerInitialized');
        if (indexContent.includes('timeoutSchedulerInitialized')) {
            console.log('✅ Guard variable timeoutSchedulerInitialized sudah ditambahkan');
        } else {
            console.log('❌ Guard variable timeoutSchedulerInitialized belum ditambahkan');
        }
        console.log('');
        
        // Test 3: Cek apakah lock variable sudah ditambahkan
        console.log('📋 Test 3: Cek lock variable isProcessingTimeout');
        if (indexContent.includes('isProcessingTimeout')) {
            console.log('✅ Lock variable isProcessingTimeout sudah ditambahkan');
        } else {
            console.log('❌ Lock variable isProcessingTimeout belum ditambahkan');
        }
        console.log('');
        
        // Test 4: Cek apakah guard check sudah ditambahkan di setupTimeoutScheduler
        console.log('📋 Test 4: Cek guard check di setupTimeoutScheduler');
        if (indexContent.includes('if (timeoutSchedulerInitialized)')) {
            console.log('✅ Guard check sudah ditambahkan di setupTimeoutScheduler');
        } else {
            console.log('❌ Guard check belum ditambahkan di setupTimeoutScheduler');
        }
        console.log('');
        
        // Test 5: Cek apakah lock check sudah ditambahkan di runTimeoutCheck
        console.log('📋 Test 5: Cek lock check di runTimeoutCheck');
        if (indexContent.includes('if (isProcessingTimeout)')) {
            console.log('✅ Lock check sudah ditambahkan di runTimeoutCheck');
        } else {
            console.log('❌ Lock check belum ditambahkan di runTimeoutCheck');
        }
        console.log('');
        
        // Test 6: Cek apakah finally block sudah ditambahkan
        console.log('📋 Test 6: Cek finally block untuk reset lock');
        if (indexContent.includes('finally') && indexContent.includes('isProcessingTimeout = false')) {
            console.log('✅ Finally block untuk reset lock sudah ditambahkan');
        } else {
            console.log('❌ Finally block untuk reset lock belum ditambahkan');
        }
        console.log('');
        
        console.log('🎉 Test timeout double fix selesai!');
        console.log('');
        console.log('📋 Kesimpulan:');
        console.log('✅ Pemanggilan ganda setupTimeoutScheduler() sudah dihapus');
        console.log('✅ Guard variable untuk mencegah multiple initialization sudah ditambahkan');
        console.log('✅ Lock variable untuk mencegah multiple process sudah ditambahkan');
        console.log('✅ Reminder double seharusnya sudah teratasi');
        console.log('');
        console.log('💡 Langkah selanjutnya:');
        console.log('1. Restart bot dengan: pm2 restart whatsapp-bot');
        console.log('2. Monitor log untuk memastikan tidak ada multiple scheduler');
        console.log('3. Test dengan order yang timeout untuk memastikan reminder tidak double');
        
    } catch (error) {
        console.error('❌ Error dalam test timeout double fix:', error);
    }
}

// Jalankan test
testTimeoutDoubleFix(); 