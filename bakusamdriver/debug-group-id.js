// Script untuk debug Group ID - bisa ditambahkan ke bot utama
// Tambahkan kode ini di bagian message handler bot utama

function debugGroupId(msg, sock) {
    const sender = msg.key.participant || msg.key.remoteJid;
    const isGroupMessage = msg.key.remoteJid.endsWith('@g.us');
    const isPrivateMessage = msg.key.remoteJid.endsWith('@s.whatsapp.net');

    if (isGroupMessage) {
        const groupId = msg.key.remoteJid;
        const messageContent = msg.message?.conversation || 
                             msg.message?.extendedTextMessage?.text || 
                             msg.message?.imageMessage?.caption || '';

        // Debug info
        console.log('🔍 DEBUG GROUP ID:');
        console.log(`   Group ID: ${groupId}`);
        console.log(`   Sender: ${sender}`);
        console.log(`   Message: ${messageContent}`);
        console.log('   ──────────────────────────────────────');

        // Kirim balasan dengan Group ID
        const replyMessage = `🔍 **GROUP ID DEBUG** 🔍\n\n` +
                           `📦 **Group ID:** \`${groupId}\`\n` +
                           `👤 **Sender:** ${sender}\n` +
                           `💬 **Message:** ${messageContent}\n\n` +
                           `💡 **Copy Group ID di atas untuk digunakan di .env**`;

        sock.sendMessage(groupId, { text: replyMessage });
        return true; // Tandai bahwa pesan sudah dihandle
    }

    return false; // Pesan tidak dihandle
}

// Export untuk digunakan di bot utama
module.exports = { debugGroupId }; 