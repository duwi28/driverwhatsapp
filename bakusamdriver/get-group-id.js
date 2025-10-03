const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const path = require('path');

// Variabel untuk tracking group ID
let groupIds = new Set();

async function getGroupId() {
    console.log('🔍 WHATSAPP GROUP ID DETECTOR');
    console.log('==============================\n');
    
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: false,
        browser: ['Group ID Detector', 'Chrome', '1.0.0'],
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 60000,
        emitOwnEvents: false,
        markOnlineOnConnect: false,
        retryRequestDelayMs: 250
    });

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log('\n=== SCAN QR CODE DIBAWAH INI ===');
            qrcode.generate(qr, { small: true });
            console.log('================================\n');
        }
        
        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect?.error instanceof Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Koneksi terputus karena ', lastDisconnect?.error);
            
            if (shouldReconnect) {
                console.log('Mencoba reconnect...');
                setTimeout(() => getGroupId(), 5000);
            } else {
                console.log('Bot telah logout. Silakan scan QR code untuk login ulang.');
            }
        } else if (connection === 'open') {
            console.log('✅ Bot berhasil terhubung!');
            console.log('📱 Sekarang kirim pesan di grup yang ingin Anda dapatkan ID-nya');
            console.log('🔍 Bot akan menampilkan Group ID untuk setiap pesan yang masuk\n');
        }
    });

    sock.ev.on('creds.update', saveCreds);

    // Handle incoming messages
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg?.message) return;

        const sender = msg.key.participant || msg.key.remoteJid;
        const isGroupMessage = msg.key.remoteJid.endsWith('@g.us');
        const isPrivateMessage = msg.key.remoteJid.endsWith('@s.whatsapp.net');

        if (isGroupMessage) {
            const groupId = msg.key.remoteJid;
            const messageContent = msg.message?.conversation || 
                                 msg.message?.extendedTextMessage?.text || 
                                 msg.message?.imageMessage?.caption || '';

            // Tampilkan info grup
            console.log('📦 PESAN GRUP DITERIMA:');
            console.log(`   Group ID: ${groupId}`);
            console.log(`   Sender: ${sender}`);
            console.log(`   Message: ${messageContent.substring(0, 50)}${messageContent.length > 50 ? '...' : ''}`);
            
            // Simpan group ID jika belum ada
            if (!groupIds.has(groupId)) {
                groupIds.add(groupId);
                console.log(`   🆕 Group ID BARU!`);
                
                // Coba dapatkan info grup
                try {
                    const groupInfo = await sock.groupMetadata(groupId);
                    console.log(`   📛 Nama Grup: ${groupInfo.subject}`);
                    console.log(`   👥 Jumlah Member: ${groupInfo.participants.length}`);
                    console.log(`   📅 Dibuat: ${new Date(groupInfo.creation * 1000).toLocaleString('id-ID')}`);
                } catch (error) {
                    console.log(`   ⚠️ Tidak bisa mendapatkan info grup: ${error.message}`);
                }
            }
            
            console.log('   ──────────────────────────────────────\n');
            
            // Kirim balasan dengan Group ID
            const replyMessage = `🔍 **GROUP ID DETECTOR** 🔍\n\n` +
                               `📦 **Group ID:** \`${groupId}\`\n` +
                               `👤 **Sender:** ${sender}\n` +
                               `💬 **Message:** ${messageContent.substring(0, 100)}${messageContent.length > 100 ? '...' : ''}\n\n` +
                               `💡 **Cara menggunakan:**\n` +
                               `1. Copy Group ID di atas\n` +
                               `2. Paste ke file .env sebagai WHATSAPP_GROUP_ID\n` +
                               `3. Restart bot`;
            
            await sock.sendMessage(groupId, { text: replyMessage });
            
        } else if (isPrivateMessage) {
            const messageContent = msg.message?.conversation || 
                                 msg.message?.extendedTextMessage?.text || 
                                 msg.message?.imageMessage?.caption || '';

            console.log('💬 PESAN PRIVATE DITERIMA:');
            console.log(`   Sender: ${sender}`);
            console.log(`   Message: ${messageContent.substring(0, 50)}${messageContent.length > 50 ? '...' : ''}`);
            console.log('   ──────────────────────────────────────\n');
            
            // Kirim instruksi untuk private message
            const instructionMessage = `🔍 **GROUP ID DETECTOR** 🔍\n\n` +
                                     `Untuk mendapatkan Group ID:\n\n` +
                                     `1️⃣ **Tambahkan bot ini ke grup** yang ingin Anda dapatkan ID-nya\n` +
                                     `2️⃣ **Kirim pesan di grup** (bisa dari siapa saja)\n` +
                                     `3️⃣ **Bot akan otomatis reply** dengan Group ID\n\n` +
                                     `📋 **Group ID yang sudah terdeteksi:**\n` +
                                     `${Array.from(groupIds).map(id => `• ${id}`).join('\n') || 'Belum ada grup terdeteksi'}`;
            
            await sock.sendMessage(sender, { text: instructionMessage });
        }
    });

    // Handle group updates
    sock.ev.on('groups.update', async (updates) => {
        for (const update of updates) {
            if (update.id) {
                console.log('🔄 UPDATE GRUP DITERIMA:');
                console.log(`   Group ID: ${update.id}`);
                console.log(`   Update Type: ${update.announce ? 'Announcement' : 'Regular'}`);
                console.log(`   Subject: ${update.subject || 'Tidak berubah'}`);
                console.log('   ──────────────────────────────────────\n');
            }
        }
    });
}

// Handle process termination
process.on('SIGINT', () => {
    console.log('\n\n📊 SUMMARY GROUP ID YANG DITEMUKAN:');
    console.log('=====================================');
    if (groupIds.size > 0) {
        Array.from(groupIds).forEach((groupId, index) => {
            console.log(`${index + 1}. ${groupId}`);
        });
        console.log('\n💡 Copy Group ID di atas untuk digunakan di file .env');
    } else {
        console.log('Belum ada Group ID yang terdeteksi');
    }
    console.log('\n👋 Bot dihentikan. Terima kasih!');
    process.exit(0);
});

// Start the bot
getGroupId(); 