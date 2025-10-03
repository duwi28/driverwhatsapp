const fs = require('fs');
const path = require('path');

// Variabel untuk conflict handling
let conflictDetected = false;
let conflictRetryCount = 0;
const MAX_CONFLICT_RETRIES = 3;
const CONFLICT_RETRY_DELAY = 30 * 1000; // 30 detik

// Variabel untuk tracking status koneksi
let isConnected = false;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 5;
const INITIAL_RECONNECT_DELAY = 5000; // 5 detik

// Buat direktori untuk menyimpan kredensial jika belum ada
const authFolder = path.join(__dirname, 'auth_info_baileys');
if (!fs.existsSync(authFolder)) {
    fs.mkdirSync(authFolder);
}

// Fungsi untuk membersihkan state jika terjadi error
async function clearState() {
    try {
        const files = fs.readdirSync(authFolder);
        for (const file of files) {
            fs.unlinkSync(path.join(authFolder, file));
        }
        console.log('State berhasil dibersihkan');
    } catch (error) {
        console.error('Error saat membersihkan state:', error);
    }
}

// Fungsi untuk handle session conflict
async function handleSessionConflict() {
    console.log('[CONFLICT] 🚨 Deteksi session conflict!');
    console.log('[CONFLICT] 📱 Kemungkinan ada session WhatsApp lain yang aktif');
    console.log('[CONFLICT] 🔧 Mencoba resolve conflict...');
    
    conflictDetected = true;
    conflictRetryCount++;
    
    if (conflictRetryCount > MAX_CONFLICT_RETRIES) {
        console.log('[CONFLICT] ❌ Mencapai batas maksimum retry conflict');
        console.log('[CONFLICT] 💡 Solusi manual:');
        console.log('   1. Logout dari WhatsApp Web di browser');
        console.log('   2. Hapus folder auth_info_baileys');
        console.log('   3. Restart bot');
        return false;
    }
    
    try {
        // Clear state untuk menghapus session yang conflict
        await clearState();
        console.log('[CONFLICT] ✅ Session conflict berhasil dibersihkan');
        
        // Tunggu sebentar sebelum retry
        console.log(`[CONFLICT] ⏳ Menunggu ${CONFLICT_RETRY_DELAY/1000} detik sebelum retry...`);
        await new Promise(resolve => setTimeout(resolve, CONFLICT_RETRY_DELAY));
        
        return true;
    } catch (error) {
        console.error('[CONFLICT] Error saat handle conflict:', error);
        return false;
    }
}

// Fungsi untuk reset connection state
function resetConnectionState() {
    isConnected = false;
    reconnectAttempts = 0;
    conflictDetected = false;
    conflictRetryCount = 0;
}

// Fungsi untuk set connection status
function setConnectionStatus(status) {
    isConnected = status;
    if (status) {
        reconnectAttempts = 0;
        conflictDetected = false;
        conflictRetryCount = 0;
    }
}

// Fungsi untuk increment reconnect attempts
function incrementReconnectAttempts() {
    reconnectAttempts++;
    return reconnectAttempts;
}

// Fungsi untuk get connection status
function getConnectionStatus() {
    return {
        isConnected,
        reconnectAttempts,
        conflictDetected,
        conflictRetryCount,
        authFolder
    };
}

module.exports = {
    clearState,
    handleSessionConflict,
    resetConnectionState,
    setConnectionStatus,
    incrementReconnectAttempts,
    getConnectionStatus,
    MAX_RECONNECT_ATTEMPTS,
    INITIAL_RECONNECT_DELAY
}; 