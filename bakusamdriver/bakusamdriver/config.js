// Konfigurasi untuk Bot WhatsApp dan Google Sheets
require('dotenv').config();

const config = {
  // Konfigurasi Google Sheets
  googleSheet: {
    sheetId: process.env.GOOGLE_SHEET_ID,                    // Spreadsheet lama (backup)
    newSheetId: process.env.NEW_GOOGLE_SHEET_ID,             // Spreadsheet baru (aktif)
    useNewSheet: process.env.USE_NEW_SHEET === 'true'        // Flag untuk switch ke spreadsheet baru
  },
  
  // Konfigurasi WhatsApp
  whatsapp: {
    groupId: process.env.WHATSAPP_GROUP_ID,
    sessionPath: './whatsapp-session'
  },

  // Konfigurasi timeout untuk sistem reminder order (TAHAP 1 OPTIMIZATION)
  TIMEOUT_CONFIG: {
    // REMINDER_30_MIN: 30 * 60 * 1000,  // 30 menit dalam milidetik - DINONAKTIFKAN
    REMINDER_60_MIN: 60 * 60 * 1000,  // 60 menit dalam milidetik
    REMINDER_120_MIN: 120 * 60 * 1000, // 120 menit dalam milidetik
    AUTO_COMPLETE: 120 * 60 * 1000,    // Auto selesai setelah 120 menit
    CHECK_INTERVAL: 5 * 60 * 1000,     // Tetap 5 menit (TAHAP 2)
    PROCESS_DELAY: 500,                // TAHAP 1: Kurangi dari 1000ms ke 500ms
    MESSAGE_TIMEOUT: 15000,            // TAHAP 1: Kurangi dari 30000ms ke 15000ms
    SEND_DELAY: 1000                   // TAHAP 1: Kurangi dari 2000ms ke 1000ms
  },

  // Template pesan reminder
  REMINDER_MESSAGES: {
    // 30: "⚠️ *REMINDER ORDER* ⚠️\n\nOrder #{orderId} sudah 30 menit sejak diklaim.\nAlamat: {alamat}\n\nSegera selesaikan order ini!", // DINONAKTIFKAN
    60: "🚨 *PERINGATAN KEDUA* 🚨\n\nOrder #{orderId} sudah 1 jam sejak diklaim.\nAlamat: {alamat}\n\nIni adalah peringatan kedua!",
    120: "⏰ *FINAL WARNING* ⚠️\n\nOrder #{orderId} sudah 2 jam sejak diklaim.\nAlamat: {alamat}\n\nOrder akan diselesaikan otomatis dalam 5 menit!"
  }
};

module.exports = config; 