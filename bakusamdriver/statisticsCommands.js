const statisticsManager = require('./statisticsManager');
const adminCommands = require('./adminCommands');

/**
 * Main handler for statistics commands.
 * Checks if a message is a stats command and routes it.
 * @param {object} message The message object from Baileys
 * @param {object} sock The socket instance
 * @returns {boolean} True if the message was handled as a stats command, false otherwise.
 */
async function handleStatisticsCommand(message, sock) {
    const sender = message.key.remoteJid;
    const isAdmin = adminCommands.isAdmin(sender);

    if (!isAdmin) {
        return false;
    }

    // Inisialisasi statisticsManager jika belum
    if (!statisticsManager.sheetsManager) {
        const sheetsManager = require('./sheetsManager');
        statisticsManager.initialize(sheetsManager);
    }

    const messageContent = message.message?.conversation ||
                         message.message?.extendedTextMessage?.text || '';
    
    const commandText = messageContent.trim();
    const parts = commandText.split(' ');
    const commandLower = parts[0].toLowerCase();
    const args = parts.slice(1);

    if (commandLower !== '/stats') {
        return false; // Not a statistics command
    }

    if (args.length === 0) {
        await sock.sendMessage(sender, { 
            text: '📊 *PERINTAH STATISTIK*\n\n' +
                  '*/stats harian [DD/MM/YYYY]* - Statistik harian realtime\n' +
                  '*/stats bulanan [MM/YYYY]* - Statistik bulanan realtime\n' +
                  '*/stats peringkat* - Peringkat driver realtime\n\n' +
                  '💡 *Realtime:* Data dihitung langsung dari order terbaru'
        });
        return true; // Command was handled
    }

    const subCommand = args[0].toLowerCase();

    switch (subCommand) {
        case 'harian':
            await handleDailyStatsCommand(sock, sender, args[1]);
            break;
        case 'bulanan':
            await handleMonthlyStatsCommand(sock, sender, args[1]);
            break;
        case 'peringkat':
            await handleDriverRankingCommand(sock, sender);
            break;
        default:
            await sock.sendMessage(sender, { text: `Sub-perintah statistik "${subCommand}" tidak dikenal.` });
            break;
    }

    return true; // Command was handled
}

/**
 * Handles the /stats harian command.
 */
async function handleDailyStatsCommand(sock, sender, dateArg) {
    try {
        let dateString;
        if (dateArg) {
            const parts = dateArg.split('/');
            if (parts.length !== 3 || isNaN(parseInt(parts[0])) || isNaN(parseInt(parts[1])) || isNaN(parseInt(parts[2]))) {
                await sock.sendMessage(sender, { text: '❌ Format tanggal salah. Gunakan DD/MM/YYYY.' });
                return;
            }
            dateString = dateArg;
        } else {
            dateString = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Makassar"})).toLocaleDateString('id-ID');
        }
        
        await sock.sendMessage(sender, { text: `⏳ Menghitung statistik realtime untuk tanggal ${dateString}...` });
        
        // Gunakan fungsi realtime yang baru
        const report = await statisticsManager.getRealtimeDailyReport(dateString);
        await sock.sendMessage(sender, { text: report });

    } catch (error) {
        console.error('[STATS] Error handle daily stats command:', error);
        await sock.sendMessage(sender, { text: '❌ Terjadi kesalahan saat menghitung statistik harian realtime.' });
    }
}

/**
 * Handles the /stats bulanan command.
 */
async function handleMonthlyStatsCommand(sock, sender, monthYearArg) {
    try {
        let month, year;
        if (monthYearArg) {
            const parts = monthYearArg.split('/');
            if (parts.length !== 2 || isNaN(parseInt(parts[0])) || isNaN(parseInt(parts[1]))) {
                await sock.sendMessage(sender, { text: '❌ Format bulan/tahun salah. Gunakan MM/YYYY.' });
                return;
            }
            month = parseInt(parts[0]);
            year = parseInt(parts[1]);
        } else {
            const now = new Date();
            month = now.getMonth() + 1;
            year = now.getFullYear();
        }
        
        await sock.sendMessage(sender, { text: `⏳ Menghitung statistik bulanan realtime untuk ${month}/${year}...` });
        
        // Gunakan fungsi realtime yang baru
        const report = await statisticsManager.getRealtimeMonthlyReport(month, year);
        await sock.sendMessage(sender, { text: report });

    } catch (error) {
        console.error('[STATS] Error handle monthly stats command:', error);
        await sock.sendMessage(sender, { text: '❌ Terjadi kesalahan saat menghitung statistik bulanan realtime.' });
    }
}

/**
 * Handles the /stats peringkat command.
 */
async function handleDriverRankingCommand(sock, sender) {
    try {
        await sock.sendMessage(sender, { text: '⏳ Menghitung peringkat driver realtime...' });
        
        // Gunakan fungsi realtime yang baru
        const report = await statisticsManager.getRealtimeDriverRankings();
        await sock.sendMessage(sender, { text: report });

    } catch (error) {
        console.error('[STATS] Error handle driver ranking command:', error);
        await sock.sendMessage(sender, { text: '❌ Terjadi kesalahan saat menghitung peringkat driver realtime.' });
    }
}

module.exports = {
    handleStatisticsCommand
}; 