/**
 * Script untuk Fix Session Conflict
 * 
 * Script ini membantu mengatasi masalah session conflict
 * yang sering terjadi dengan WhatsApp Web API
 */

const fs = require('fs');
const path = require('path');

console.log('🔧 WhatsApp Session Conflict Fixer');
console.log('==================================');

const authFolder = path.join(__dirname, 'auth_info_baileys');

async function fixConflict() {
    try {
        console.log('📁 Checking auth folder...');
        
        if (fs.existsSync(authFolder)) {
            console.log('✅ Auth folder ditemukan');
            
            const files = fs.readdirSync(authFolder);
            console.log(`📄 Found ${files.length} session files:`);
            
            files.forEach(file => {
                console.log(`   - ${file}`);
            });
            
            console.log('\n🗑️ Menghapus session files...');
            
            // Hapus semua file session
            for (const file of files) {
                const filePath = path.join(authFolder, file);
                fs.unlinkSync(filePath);
                console.log(`   ✅ Deleted: ${file}`);
            }
            
            // Hapus folder jika kosong
            if (fs.readdirSync(authFolder).length === 0) {
                fs.rmdirSync(authFolder);
                console.log('   ✅ Deleted: auth_info_baileys folder');
            }
            
            console.log('\n✅ Session conflict berhasil dibersihkan!');
            console.log('\n📋 Langkah selanjutnya:');
            console.log('1. Pastikan tidak ada WhatsApp Web yang aktif di browser');
            console.log('2. Restart bot dengan: npm start');
            console.log('3. Scan QR code untuk login ulang');
            
        } else {
            console.log('ℹ️ Auth folder tidak ditemukan (sudah bersih)');
            console.log('\n📋 Langkah selanjutnya:');
            console.log('1. Restart bot dengan: npm start');
            console.log('2. Scan QR code untuk login ulang');
        }
        
    } catch (error) {
        console.error('❌ Error saat fix conflict:', error);
        console.log('\n💡 Solusi manual:');
        console.log('1. Hapus folder auth_info_baileys secara manual');
        console.log('2. Restart bot');
        console.log('3. Scan QR code ulang');
    }
}

// Check if running as script
if (require.main === module) {
    fixConflict();
}

module.exports = { fixConflict }; 