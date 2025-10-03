const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('whatsapp-session');
    
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: true
    });

    // Menangani pesan masuk
    sock.ev.on('messages.upsert', async (m) => {
        console.log('Pesan masuk:', JSON.stringify(m, null, 2));
        
        if (m.messages[0]?.message?.conversation === '!getid') {
            const chatId = m.messages[0].key.remoteJid;
            console.log('ID Grup:', chatId);
            await sock.sendMessage(chatId, { text: `ID Grup: ${chatId}` });
        }
    });

    // Menyimpan kredensial
    sock.ev.on('creds.update', saveCreds);
}

startBot(); 