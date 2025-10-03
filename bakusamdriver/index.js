const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const { google } = require('googleapis');
const config = require('./config');
const OrderProcessor = require('./orderProcessor');
const orderProcessor = new OrderProcessor();
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const path = require('path');
const { handleStatisticsCommand } = require('./statisticsCommands');
const statisticsManager = require('./statisticsManager');
const schedule = require('node-schedule');

// Import modul-modul terpisah
const sessionManager = require('./sessionManager');
const orderManager = require('./orderManager');
const adminCommands = require('./adminCommands');
const driverCommands = require('./driverCommands');
// const { debugGroupId } = require('./debug-group-id'); // Nonaktifkan debug group

// Variabel global untuk socket dan sheets
let globalSocket = null;
let sheets = null;

// Variabel untuk daily recap scheduler
let dailyRecapInterval = null;
let timeoutCheckInterval = null; // Tambah variabel untuk timeout interval
let monthlyResetInterval = null;
let timeoutSchedulerInitialized = false; // Tambah guard untuk mencegah multiple initialization
let isProcessingTimeout = false; // Tambah lock untuk mencegah multiple process

// Inisialisasi Google Sheets
async function initializeGoogleSheets() {
    try {
        const credentialsPath = path.join(__dirname, 'credentials.json');
        const credentials = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
        
        const auth = new google.auth.JWT(
            credentials.client_email,
            null,
            credentials.private_key,
            ['https://www.googleapis.com/auth/spreadsheets']
        );

        await auth.authorize();
        sheets = google.sheets({ version: 'v4', auth });
        
        // Inisialisasi orderProcessor dengan sheets
        await orderProcessor.initialize(sheets);
        
        // Inisialisasi orderManager dengan sheetsManager instance dari orderProcessor
        orderManager.initialize(orderProcessor.sheetsManager);
        
        // Inisialisasi driverCommands dengan orderProcessor instance
        driverCommands.initialize(orderProcessor);
        
        // Inisialisasi statisticsManager dengan sheetsManager instance dari orderProcessor
        statisticsManager.initialize(orderProcessor.sheetsManager);
        
        // Inisialisasi adminCommands dengan instance yang benar
        adminCommands.initializeInstances(orderProcessor, orderProcessor.sheetsManager);
        
        console.log('✅ Google Sheets API berhasil diinisialisasi');
        return true;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        return false;
    }
}

// Fungsi untuk connect ke WhatsApp
async function connectToWhatsApp() {
    // Inisialisasi Google Sheets terlebih dahulu
    const sheetsInitialized = await initializeGoogleSheets();
    if (!sheetsInitialized) {
        console.error('❌ Gagal inisialisasi Google Sheets, bot tidak dapat berjalan');
        process.exit(1);
    }
    
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: false,
        browser: ['WhatsApp Bot Admin', 'Chrome', '1.0.0'],
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 60000,
        emitOwnEvents: false,
        markOnlineOnConnect: false,
        retryRequestDelayMs: 250,
        userAgent: {
            platform: 'WEB',
            appVersion: {
                primary: 2,
                secondary: 2323,
                tertiary: 4
            },
            mcc: '000',
            mnc: '000',
            osVersion: '0.1',
            device: 'Desktop',
            osBuildNumber: '0.1',
            releaseChannel: 'RELEASE',
            localeLanguageIso6391: 'en',
            localeCountryIso31661Alpha2: 'US'
        }
    });

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log('\n=== SCAN QR CODE DIBAWAH INI ===');
            qrcode.generate(qr, { small: true });
            console.log('================================\n');
        }
        
        if (connection === 'close') {
            sessionManager.setConnectionStatus(false);
            
            // Hentikan interval pengiriman saat koneksi terputus
            orderManager.clearOrderSendingInterval();
            
            const shouldReconnect = (lastDisconnect?.error instanceof Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Koneksi terputus karena ', lastDisconnect?.error);
            
            // Cek apakah ini adalah conflict error
            const isConflictError = lastDisconnect?.error?.output?.statusCode === 440 || 
                                  lastDisconnect?.error?.message?.includes('conflict');
            
            if (isConflictError) {
                console.log('[CONFLICT] 🔍 Deteksi conflict error, mencoba resolve...');
                const canRetry = await sessionManager.handleSessionConflict();
                
                if (canRetry) {
                    console.log('[CONFLICT] 🔄 Mencoba reconnect setelah resolve conflict...');
                    await new Promise(resolve => setTimeout(resolve, 5000));
                    connectToWhatsApp();
                } else {
                    console.log('[CONFLICT] ❌ Tidak bisa resolve conflict, hentikan bot');
                    process.exit(1);
                }
                return;
            }
            
            if (shouldReconnect) {
                const reconnectAttempts = sessionManager.incrementReconnectAttempts();
                if (reconnectAttempts < sessionManager.MAX_RECONNECT_ATTEMPTS) {
                    const delay = sessionManager.INITIAL_RECONNECT_DELAY * Math.pow(2, reconnectAttempts - 1);
                    console.log(`Mencoba reconnect dalam ${delay/1000} detik... (Percobaan ${reconnectAttempts}/${sessionManager.MAX_RECONNECT_ATTEMPTS})`);
                    
                    await new Promise(resolve => setTimeout(resolve, delay));
                    connectToWhatsApp();
                } else {
                    console.log('Mencapai batas maksimum percobaan reconnect. Silakan restart bot secara manual.');
                }
            } else {
                console.log('Bot telah logout. Silakan scan QR code untuk login ulang.');
                await sessionManager.clearState();
            }
        } else if (connection === 'open') {
            sessionManager.setConnectionStatus(true);
            console.log('Bot berhasil terhubung!');
            console.log('Sesi WhatsApp tersimpan di: auth_info_baileys');
            
            // Reset semua tracking variables saat bot terhubung
            orderManager.resetOrderTracking();
            
            // Setup daily recap scheduler
            setupDailyRecapScheduler();
            
            // Setup timeout scheduler
            setupTimeoutScheduler();

            // Setup monthly reset scheduler
            setupMonthlyResetScheduler();
            
            // Kirim notifikasi restart selesai ke grup (jika ini adalah restart dari admin)
            if (globalSocket && globalSocket !== sock) {
                setTimeout(async () => {
                    await adminCommands.sendRestartCompletionNotification(sock);
                }, 3000); // Tunggu 3 detik setelah koneksi stabil
            }
            
            await orderManager.sendOrdersToGroup(sock, true);
            orderManager.setupOrderSendingInterval(sock, false);
        }
    });

    sock.ev.on('creds.update', saveCreds);

    // Handle incoming messages
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const connectionStatus = sessionManager.getConnectionStatus();
        if (!connectionStatus.isConnected) return;

        const msg = messages[0];
        if (!msg?.message) return;

        // Filter pesan protokol dan pesan non-teks yang tidak perlu diproses
        if (msg.message.protocolMessage || 
            msg.message.senderKeyDistributionMessage ||
            msg.message.historySyncNotification ||
            msg.message.appStateSyncKeyShare ||
            msg.message.appStateFatalException ||
            msg.message.revokeRequestMessage ||
            msg.message.ephemeralMessage) {
            console.log('[DEBUG] Mengabaikan pesan protokol:', Object.keys(msg.message)[0]);
            return;
        }

        // Tambahkan log tipe pesan (hanya untuk debugging, bisa dinonaktifkan)
        // console.log('[DEBUG] msg.message:', JSON.stringify(msg.message));
        const messageContent = msg.message?.conversation ||
                               msg.message?.extendedTextMessage?.text ||
                               msg.message?.imageMessage?.caption ||
                               msg.message?.documentMessage?.caption ||
                               msg.message?.videoMessage?.caption ||
                               msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation ||
                               '';

        const sender = msg.key.participant || msg.key.remoteJid;
        const isGroupMessage = msg.key.remoteJid.endsWith('@g.us');
        const isPrivateMessage = msg.key.remoteJid.endsWith('@s.whatsapp.net');

        // Handler khusus statistik (hanya admin, sebelum handler admin lain)
        if (adminCommands.isAdmin(sender) && messageContent.trim().startsWith('/stats')) {
            const handled = await handleStatisticsCommand(msg, sock);
            if (handled) return;
        }

        // Handle admin commands (dari grup atau private message)
        if (adminCommands.isAdmin(sender) && messageContent.startsWith('!')) {
            const command = messageContent.trim();
            await adminCommands.handleAdminCommand(sock, sender, command, {
                isConnected: connectionStatus.isConnected,
                conflictDetected: connectionStatus.conflictDetected,
                conflictRetryCount: connectionStatus.conflictRetryCount,
                orderSendingInterval: orderManager.orderSendingInterval,
                authFolder: connectionStatus.authFolder
            });
            return;
        }

        // Handle admin commands dengan / (dari private message)
        if (isPrivateMessage && adminCommands.isAdmin(sender) && messageContent.startsWith('/')) {
            const command = messageContent.trim();
            await adminCommands.handleAdminCommand(sock, sender, command, {
                isConnected: connectionStatus.isConnected,
                conflictDetected: connectionStatus.conflictDetected,
                conflictRetryCount: connectionStatus.conflictRetryCount,
                orderSendingInterval: orderManager.orderSendingInterval,
                authFolder: connectionStatus.authFolder
            });
            return;
        }

        // Handle admin input (untuk command yang sedang berjalan) - HANYA untuk input non-command
        if (isPrivateMessage && adminCommands.isAdmin(sender) && !messageContent.startsWith('!') && !messageContent.startsWith('/')) {
            const inputHandled = await adminCommands.handleAdminInput(msg, sock);
            if (inputHandled) {
                return; // Input sudah diproses, tidak perlu lanjut
            }
        }

        // Handle driver commands (dari private message)
        if (isPrivateMessage && messageContent.startsWith('/')) {
            await driverCommands.handleDriverCommand(msg, sock);
            return;
        }

        // Handle group messages (order claiming)
        if (isGroupMessage) {
            const groupId = msg.key.remoteJid;
            
            if (groupId === config.whatsapp.groupId) {
                const orderId = messageContent.trim();
                if (/^\d+$/.test(orderId)) {
                    let driverId = String(sender).replace(/@s.whatsapp.net$/, '').trim();
                    
                    // PERBAIKAN: Debouncing yang lebih ketat untuk mencegah spam
                    const debounceKey = `claim_${orderId}_${driverId}`;
                    if (global.claimDebounce && global.claimDebounce[debounceKey]) {
                        const timeSinceLastClaim = Date.now() - global.claimDebounce[debounceKey];
                        if (timeSinceLastClaim < 5000) { // 5 detik debounce (dari 3 detik)
                            console.log(`[DEBOUNCE] Ignore duplicate claim for order ${orderId} by ${driverId} (${timeSinceLastClaim}ms ago)`);
                            return;
                        }
                    }
                    
                    // Set debounce timestamp
                    if (!global.claimDebounce) global.claimDebounce = {};
                    global.claimDebounce[debounceKey] = Date.now();
                    
                    // PERBAIKAN: Tambah lock untuk mencegah race condition yang lebih ketat
                    const processingKey = `processing_${orderId}`;
                    if (global.processingOrders && global.processingOrders.has(processingKey)) {
                        console.log(`[PROCESSING] Order ${orderId} sedang diproses, ignore request dari ${driverId}`);
                        return;
                    }
                    
                    // Set processing lock
                    if (!global.processingOrders) global.processingOrders = new Set();
                    global.processingOrders.add(processingKey);
                    
                    // OPTIMASI: Kirim response cepat untuk feedback user
                    const processingMsg = await sock.sendMessage(groupId, { 
                        text: `⏳ Memproses klaim order ${orderId}...` 
                    });
                    
                    try {
                        // OPTIMASI: Validasi dan klaim dalam 1 operasi
                        const successMessage = await orderProcessor.updateOrderStatus(orderId, sender, 'Diklaim');
                        
                        // Update pesan processing menjadi sukses
                        await sock.sendMessage(groupId, { 
                            text: successMessage,
                            edit: processingMsg.key
                        });

                        // OPTIMASI: Kirim detail alamat dengan delay kecil
                        setTimeout(async () => {
                            try {
                                const addressMessage = await orderProcessor.formatFullAddressMessage(orderId);
                                const sentMsg = await sock.sendMessage(sender, { text: addressMessage });
                                
                                // TRACK PESAN ALAMAT UNTUK DIHAPUS NANTI
                                orderProcessor.trackAddressMessage(orderId, sender, sentMsg.key);
                                
                            } catch (addrError) {
                                console.error('Error sending address message:', addrError);
                            }
                        }, 500); // Delay 500ms untuk mengurangi beban
                        
                    } catch (error) {
                        console.error('Error saat menangani klaim order:', error);
                        
                        // Update pesan processing menjadi error
                        await sock.sendMessage(groupId, { 
                            text: error.message,
                            edit: processingMsg.key
                        });
                    } finally {
                        // Hapus processing lock
                        global.processingOrders.delete(processingKey);
                    }
                }
            }
        }

        // Nonaktifkan debug group untuk menghilangkan pesan debug yang terus muncul
        // if (debugGroupId(msg, sock)) {
        //     return; // Skip processing lain jika Group ID debug aktif
        // }
    });

    globalSocket = sock;
    
    // PERBAIKAN: Cleanup debounce dan processing locks setiap 10 menit
    setInterval(() => {
        if (global.claimDebounce) {
            const now = Date.now();
            const keysToDelete = [];
            
            Object.entries(global.claimDebounce).forEach(([key, timestamp]) => {
                if (now - timestamp > 300000) { // 5 menit
                    keysToDelete.push(key);
                }
            });
            
            keysToDelete.forEach(key => {
                delete global.claimDebounce[key];
            });
            
            if (keysToDelete.length > 0) {
                console.log(`[CLEANUP] Hapus ${keysToDelete.length} debounce entries yang expired`);
            }
        }
        
        if (global.processingOrders && global.processingOrders.size > 0) {
            console.log(`[CLEANUP] Processing orders aktif: ${global.processingOrders.size}`);
        }
    }, 600000); // 10 menit
    
    return sock;
}

/**
 * Setup scheduler untuk daily recap otomatis setiap jam 22.00 WITA
 */
function setupDailyRecapScheduler() {
    // Clear interval yang sudah ada
    if (dailyRecapInterval) {
        clearInterval(dailyRecapInterval);
    }

    // Hitung waktu sampai jam 22.00 WITA berikutnya
    const now = new Date();
    const targetTime = new Date();
    targetTime.setHours(22, 0, 0, 0); // Jam 22:00 WITA
    
    // Jika sudah lewat jam 22.00 hari ini, jadwalkan untuk besok
    if (now.getHours() >= 22) {
        targetTime.setDate(targetTime.getDate() + 1);
    }
    
    const timeUntilTarget = targetTime.getTime() - now.getTime();
    
    console.log(`[DAILY RECAP SCHEDULER] ⏰ Daily recap dijadwalkan untuk: ${targetTime.toLocaleString('id-ID')}`);
    console.log(`[DAILY RECAP SCHEDULER] ⏰ Waktu tunggu: ${Math.floor(timeUntilTarget / (1000 * 60 * 60))} jam ${Math.floor((timeUntilTarget % (1000 * 60 * 60)) / (1000 * 60))} menit`);
    
    // Jalankan daily recap pada waktu yang ditentukan
    setTimeout(async () => {
        await runDailyRecap();
        
        // Setup interval untuk setiap 24 jam berikutnya
        dailyRecapInterval = setInterval(async () => {
            await runDailyRecap();
        }, 24 * 60 * 60 * 1000); // 24 jam dalam milidetik
        
    }, timeUntilTarget);
}

/**
 * Jalankan daily recap
 */
async function runDailyRecap() {
    try {
        console.log('[DAILY RECAP] 🕐 Memulai daily recap otomatis...');
        
        if (!globalSocket) {
            console.log('[DAILY RECAP] ⚠️ Socket tidak tersedia, skip daily recap');
            return;
        }
        
        // Jalankan rekap
        const recapResult = await orderProcessor.dailyOrderRecap();
        
        if (recapResult.processed > 0 || recapResult.errors > 0) {
            const recapMessage = await orderProcessor.sendDailyRecapNotification(recapResult);
            if (config.whatsapp.groupId) {
                console.log('[RECAP] Mengirim notifikasi rekap harian ke grup admin...');
                await globalSocket.sendMessage(config.whatsapp.groupId, { text: recapMessage });
            }
        } else {
            console.log('[RECAP] Tidak ada order untuk direkap, notifikasi tidak dikirim.');
        }
        
    } catch (error) {
        console.error('[DAILY RECAP] ❌ Error dalam daily recap otomatis:', error);
        
        // Kirim notifikasi error ke grup admin
        if (globalSocket && config.whatsapp.groupId) {
            const errorMessage = `❌ *ERROR DAILY RECAP*\n\nTerjadi kesalahan saat menjalankan rekap harian otomatis:\n\n_${error.message}_\n\nSilakan jalankan /rekap secara manual.`;
            await globalSocket.sendMessage(config.whatsapp.groupId, { text: errorMessage });
        }
    }

    console.log('⏰ Penjadwal rekap harian telah diatur untuk jam 22:00 WITA.');
}

/**
 * Setup scheduler untuk timeout check setiap 5 menit
 */
function setupTimeoutScheduler() {
    // Guard untuk mencegah multiple initialization
    if (timeoutSchedulerInitialized) {
        console.log('[TIMEOUT SCHEDULER] ⚠️ Scheduler sudah diinisialisasi, skip');
        return;
    }
    
    // Clear interval yang sudah ada
    if (timeoutCheckInterval) {
        clearInterval(timeoutCheckInterval);
    }

    const { TIMEOUT_CONFIG } = require('./config');
    const checkInterval = TIMEOUT_CONFIG.CHECK_INTERVAL; // 5 menit
    
    console.log(`[TIMEOUT SCHEDULER] ⏰ Timeout check dijadwalkan setiap ${checkInterval / (1000 * 60)} menit`);
    
    // Jalankan timeout check pertama kali setelah 1 menit
    setTimeout(async () => {
        await runTimeoutCheck();
        
        // Setup interval untuk setiap 5 menit berikutnya
        timeoutCheckInterval = setInterval(async () => {
            await runTimeoutCheck();
        }, checkInterval);
        
    }, 60 * 1000); // Delay 1 menit untuk pertama kali
    
    timeoutSchedulerInitialized = true;
    console.log('[TIMEOUT SCHEDULER] ✅ Scheduler berhasil diinisialisasi');
}

/**
 * Jalankan timeout check
 */
async function runTimeoutCheck() {
    // Lock untuk mencegah multiple process
    if (isProcessingTimeout) {
        console.log('[TIMEOUT CHECK] ⚠️ Proses timeout sedang berjalan, skip');
        return;
    }
    
    isProcessingTimeout = true;
    
    try {
        const startTime = Date.now();
        console.log('[TIMEOUT CHECK] 🔍 Memulai pengecekan timeout otomatis...');
        
        if (!globalSocket) {
            console.log('[TIMEOUT CHECK] ⚠️ Socket tidak tersedia, skip timeout check');
            return;
        }
        
        // Jalankan proses timeout
        const timeoutResult = await orderProcessor.processOrderTimeouts(globalSocket);
        
        const endTime = Date.now();
        const duration = endTime - startTime;
        
        // Log hasil
        if (timeoutResult.reminders > 0 || timeoutResult.autoCompletes > 0) {
            console.log(`[TIMEOUT CHECK] 📊 Hasil: ${timeoutResult.reminders} reminder, ${timeoutResult.autoCompletes} auto complete`);
            console.log(`[TIMEOUT CHECK] ⏱️ Total durasi: ${duration}ms (${Math.round(duration/1000)}s)`);
            
            // HILANGKAN NOTIFIKASI KE GRUP ADMIN
            // Notifikasi timeout check otomatis tidak dikirim ke grup
            // Hanya log di console untuk monitoring
        } else {
            console.log('[TIMEOUT CHECK] ✅ Tidak ada order yang perlu tindakan timeout');
            console.log(`[TIMEOUT CHECK] ⏱️ Durasi check: ${duration}ms (${Math.round(duration/1000)}s)`);
        }
        
    } catch (error) {
        console.error('[TIMEOUT CHECK] ❌ Error dalam timeout check otomatis:', error);
        
        // Kirim notifikasi error ke grup admin
        if (globalSocket && config.whatsapp.groupId) {
            const errorMessage = `❌ *ERROR TIMEOUT CHECK*\n\nTerjadi kesalahan saat menjalankan pengecekan timeout otomatis:\n\n_${error.message}_\n\nSilakan jalankan /timeout secara manual.`;
            await globalSocket.sendMessage(config.whatsapp.groupId, { text: errorMessage });
        }
    } finally {
        isProcessingTimeout = false;
    }
}

/**
 * Setup scheduler untuk reset bulanan otomatis.
 */
function setupMonthlyResetScheduler() {
    if (monthlyResetInterval) {
        clearInterval(monthlyResetInterval);
    }

    console.log('[SCHEDULER] 📅 Penjadwal reset bulanan sedang diatur...');

    monthlyResetInterval = setInterval(async () => {
        const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Makassar" }));
        const isFirstDay = now.getDate() === 1;
        const isMidnight = now.getHours() === 0 && now.getMinutes() >= 0 && now.getMinutes() < 15; // Jendela 15 menit dari 00:00

        if (isFirstDay && isMidnight) {
            console.log(`[SCHEDULER]  detect tanggal 1, ${now.toLocaleTimeString()}`);
            const lastResetKey = `lastReset-${now.getFullYear()}-${now.getMonth()}`;
            
            fs.readFile('reset_log.json', 'utf8', async (err, data) => {
                const log = err ? {} : JSON.parse(data);

                if (!log[lastResetKey]) {
                    console.log('[SCHEDULER] 🚀 Memulai reset statistik bulanan otomatis...');
                    const result = await orderProcessor.performMonthlyReset();
                    
                    if (result.success) {
                        log[lastResetKey] = new Date().toISOString();
                        fs.writeFile('reset_log.json', JSON.stringify(log, null, 2), () => {});
                        await globalSocket.sendMessage(config.whatsapp.groupId, { text: `✅ *RESET BULANAN OTOMATIS BERHASIL*\n\nStatistik bulanan (order, komisi, pendapatan) untuk semua driver telah berhasil direset.` });
                    } else {
                        await globalSocket.sendMessage(config.whatsapp.groupId, { text: `❌ *GAGAL RESET BULANAN OTOMATIS*\n\nTerjadi kesalahan: ${result.message}` });
                    }
                } else {
                    console.log('[SCHEDULER] ✅ Reset bulanan untuk bulan ini sudah pernah dilakukan.');
                }
            });
        }
    }, 15 * 60 * 1000); // Cek setiap 15 menit
}

function setupDailyStatsScheduler() {
    console.log('[SCHEDULER] 📊 Penjadwal statistik harian diatur untuk 22:30 WITA.');
    
    // Hitung waktu sampai jam 22:30 WITA berikutnya
    const now = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Makassar"}));
    const targetTime = new Date();
    targetTime.setHours(22, 30, 0, 0); // Jam 22:30 WITA
    
    // Jika sudah lewat jam 22:30 hari ini, jadwalkan untuk besok
    if (now.getHours() >= 22 && now.getMinutes() >= 30) {
        targetTime.setDate(targetTime.getDate() + 1);
    }
    
    const timeUntilTarget = targetTime.getTime() - now.getTime();
    
    console.log(`[DAILY STATS SCHEDULER] ⏰ Statistik harian dijadwalkan untuk: ${targetTime.toLocaleString('id-ID')}`);
    console.log(`[DAILY STATS SCHEDULER] ⏰ Waktu tunggu: ${Math.floor(timeUntilTarget / (1000 * 60 * 60))} jam ${Math.floor((timeUntilTarget % (1000 * 60 * 60)) / (1000 * 60))} menit`);
    
    // Jalankan statistik harian pada waktu yang ditentukan
    setTimeout(async () => {
        await runDailyStats();
        
        // Setup interval untuk setiap 24 jam berikutnya
        setInterval(async () => {
            await runDailyStats();
        }, 24 * 60 * 60 * 1000); // 24 jam dalam milidetik
        
    }, timeUntilTarget);
}

/**
 * Jalankan pengumpulan statistik harian
 */
async function runDailyStats() {
    try {
        console.log('[DAILY STATS] 🕐 Memulai pengumpulan statistik harian...');
        
        if (!globalSocket) {
            console.log('[DAILY STATS] ⚠️ Socket tidak tersedia, skip pengumpulan statistik');
            return;
        }
        
        const today = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Makassar"}));
        await statisticsManager.collectAndLogDailyStats(today);
        console.log('[DAILY STATS] ✅ Pengumpulan statistik harian selesai.');
        
    } catch (error) {
        console.error('[DAILY STATS] ❌ Error dalam pengumpulan statistik harian:', error);
    }
}

// Scheduler untuk reset harian jam 12 malam
schedule.scheduleJob('0 0 * * *', async () => {
    console.log('[DAILY RESET] 🔄 Memulai reset harian...');
    
    try {
        // 1. Reset order sheet
        const orderManager = require('./orderManager');
        const resetResult = await orderManager.resetOrderSheet();
        
        if (resetResult.success) {
            console.log(`[DAILY RESET] ✅ Reset order sheet: ${resetResult.message}`);
            console.log(`[DAILY RESET] 📦 Order diarsipkan: ${resetResult.archivedOrders}`);
            console.log(`[DAILY RESET] 📁 Sheet arsip: ${resetResult.archiveSheet}`);
        } else {
            console.error(`[DAILY RESET] ❌ Reset order sheet gagal: ${resetResult.message}`);
        }
        
        // 2. Pengumpulan statistik harian DINONAKTIFKAN
        // const today = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Makassar"}));
        // await statisticsManager.collectAndLogDailyStats(today);
        // console.log('[DAILY STATS] ✅ Pengumpulan statistik harian selesai.');
        
    } catch (error) {
        console.error('[DAILY RESET] ❌ Error dalam reset harian:', error);
    }
});

// Start the bot
console.log('🚀 Starting WhatsApp Bot...');
console.log('📋 Fitur yang aktif:');
console.log('   - Connection monitoring dan recovery');
console.log('   - Conflict detection dan resolution');
console.log('   - Admin commands via WhatsApp');
console.log('   - Timeout order scheduler (setiap 5 menit)');
console.log('   - Daily recap scheduler (jam 22:00 WITA)');
console.log('📱 Admin Numbers:', adminCommands.ADMIN_NUMBERS ? adminCommands.ADMIN_NUMBERS.join(', ') : 'Tidak ada');
console.log('Checking for saved session...');

connectToWhatsApp().catch(err => {
    console.error("Error tidak terduga: ", err);
    console.log('Jika Anda melihat error autentikasi, coba hapus folder auth_info_baileys dan restart bot.');
});

setupDailyRecapScheduler();
setupMonthlyResetScheduler();
setupDailyStatsScheduler();

// Handle process termination untuk cleanup yang proper
process.on('SIGINT', async () => {
    console.log('\n🛑 Menerima signal SIGINT, melakukan cleanup...');
    
    // Hentikan semua interval
    orderManager.clearOrderSendingInterval();
    
    // Clear daily recap interval
    if (dailyRecapInterval) {
        clearInterval(dailyRecapInterval);
        console.log('✅ Daily recap scheduler dihentikan');
    }
    
    // Clear timeout check interval
    if (timeoutCheckInterval) {
        clearInterval(timeoutCheckInterval);
        console.log('✅ Timeout check scheduler dihentikan');
    }
    
    // Clear monthly reset interval
    if (monthlyResetInterval) {
        clearInterval(monthlyResetInterval);
        console.log('✅ Monthly reset scheduler dihentikan');
    }
    
    console.log('✅ Cleanup selesai, aplikasi berhenti');
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n🛑 Menerima signal SIGTERM, melakukan cleanup...');
    
    // Hentikan semua interval
    orderManager.clearOrderSendingInterval();
    
    // Clear daily recap interval
    if (dailyRecapInterval) {
        clearInterval(dailyRecapInterval);
        console.log('✅ Daily recap scheduler dihentikan');
    }
    
    // Clear timeout check interval
    if (timeoutCheckInterval) {
        clearInterval(timeoutCheckInterval);
        console.log('✅ Timeout check scheduler dihentikan');
    }
    
    // Clear monthly reset interval
    if (monthlyResetInterval) {
        clearInterval(monthlyResetInterval);
        console.log('✅ Monthly reset scheduler dihentikan');
    }
    
    console.log('✅ Cleanup selesai, aplikasi berhenti');
    process.exit(0);
});

// Log startup time
console.log(`⏰ Bot started at: ${new Date().toLocaleString('id-ID')}`);