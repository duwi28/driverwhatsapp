const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const fs = require('fs');

// Direktori untuk menyimpan sesi
const SESSION_DIR = './whatsapp-session';

/**
 * Fungsi untuk menginisialisasi koneksi WhatsApp
 */
async function initWhatsApp() {
  // Membuat direktori sesi jika belum ada
  if (!fs.existsSync(SESSION_DIR)) {
    fs.mkdirSync(SESSION_DIR, { recursive: true });
  }

  // Mengambil state autentikasi
  const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);

  // Membuat koneksi ke WhatsApp
  const waClient = makeWASocket({
    auth: state
  });

  // Menangani QR code dan koneksi
  waClient.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    
    if (qr) {
      console.log('\n=== SCAN QR CODE DIBAWAH INI ===');
      qrcode.generate(qr, { small: true });
      console.log('================================\n');
    }
    
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      
      console.log('Koneksi ke WhatsApp terputus karena ', lastDisconnect.error);
      
      if (shouldReconnect) {
        initWhatsApp();
      }
    } else if (connection === 'open') {
      console.log('Koneksi ke WhatsApp berhasil!');
      console.log('\n=== INSTRUKSI ===');
      console.log('1. Masukkan nomor grup WhatsApp yang ingin Anda dapatkan ID-nya');
      console.log('2. Pastikan bot sudah menjadi anggota grup tersebut');
      console.log('3. Ketik "!getid" di grup untuk mendapatkan ID grup');
      console.log('4. ID grup akan muncul di sini (terminal)');
      console.log('=================\n');
    }
  });

  // Menyimpan kredensial ketika diperbarui
  waClient.ev.on('creds.update', saveCreds);

  // Menangani pesan masuk
  waClient.ev.on('messages.upsert', async ({ messages }) => {
    for (const message of messages) {
      // Tampilkan semua pesan yang masuk
      console.log('\n=== PESAN MASUK ===');
      console.log('Dari:', message.key.remoteJid);
      console.log('Pesan:', message.message?.conversation || 'Pesan lain');
      console.log('===================\n');

      if (!message.key.fromMe && message.message?.conversation === '!getid') {
        const chatId = message.key.remoteJid;
        console.log('\n=== ID GRUP ===');
        console.log(`ID Grup: ${chatId}`);
        console.log('===============\n');
        
        // Kirim balasan ke grup
        await waClient.sendMessage(chatId, { 
          text: `ID Grup ini adalah: ${chatId}`
        });
      }
    }
  });

  return waClient;
}

// Menjalankan fungsi utama
console.log('Memulai debug mode untuk mendapatkan ID grup WhatsApp...');
initWhatsApp(); 