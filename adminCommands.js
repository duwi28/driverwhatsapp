const { exec } = require('child_process');
const fs = require('fs');
const config = require('./config');
const OrderProcessor = require('./orderProcessor');
const SheetsManager = require('./sheetsManager');
const statisticsManager = require('./statisticsManager');
const { normalizeDriverId } = require('./utils');

// Variabel global untuk instance yang sudah diinisialisasi
let globalOrderProcessor = null;
let globalSheetsManager = null;

// Variabel untuk admin commands
const ADMIN_NUMBERS = ['6282272332855', '6282252662511', '6281234567890', '6289608911300'];
const ADMIN_COMMANDS = {
    '/restart': 'Restart bot via PM2',
    '/status': 'Cek status bot',
    '/logs': 'Cek log terbaru',
    '/health': 'Cek kesehatan sistem',
    '/help': 'Tampilkan daftar perintah admin',
    '/order': 'Tambah order baru (interaktif)',
    '/cancel': 'Batal command yang sedang berjalan',
    '/reset': 'Reset input yang sedang berjalan',
    '/deleteorder': 'Hapus order (format: /deleteorder <ID>)',
    '/topup': 'Top up saldo driver (format: /topup <ID_Driver> <Jumlah>)',
    '/ceksaldo': 'Cek saldo driver (format: /ceksaldo <ID_Driver>)',
    '/rekap': 'Jalankan rekap harian manual untuk order yang belum selesai',
    '/cekorder': 'Cek order yang masih diklaim tapi belum selesai',
    '/forcesend': 'Kirim ulang semua order yang masih menunggu ke grup',
    '/timeout': 'Jalankan pengecekan timeout order manual',
    '/timeoutstats': 'Cek statistik timeout system',
    '/resetbulanan': 'Reset statistik bulanan (Total Order, Komisi, Pendapatan)',
    '/resetorder': 'Reset manual order sheet',
    '/sendpending': 'Kirim notifikasi ke driver untuk order yang statusnya pending',
    '/stats harian [DD/MM/YYYY]': 'Statistik harian (opsional, default hari ini)',
    '/stats bulanan [MM/YYYY]': 'Statistik bulanan (opsional, default bulan ini)',
    '/stats peringkat': 'Peringkat driver berdasarkan pendapatan bulanan'
};

// Variabel untuk tracking admin input state
const adminInputStates = new Map(); // Menyimpan status input admin
const INPUT_TIMEOUT = 5 * 60 * 1000; // 5 menit timeout

// Fungsi untuk mendapatkan instance orderProcessor yang sudah diinisialisasi
function getOrderProcessor() {
    if (!globalOrderProcessor) {
        console.log('[ADMIN] ⚠️ OrderProcessor belum diinisialisasi, membuat instance baru');
        globalOrderProcessor = new OrderProcessor();
    }
    return globalOrderProcessor;
}

// Fungsi untuk mendapatkan instance sheetsManager yang sudah diinisialisasi
function getSheetsManager() {
    if (!globalSheetsManager) {
        console.log('[ADMIN] ⚠️ SheetsManager belum diinisialisasi, membuat instance baru');
        globalSheetsManager = new SheetsManager();
    }
    return globalSheetsManager;
}

// Fungsi untuk menginisialisasi instance dari luar
function initializeInstances(orderProcessorInstance, sheetsManagerInstance) {
    globalOrderProcessor = orderProcessorInstance;
    globalSheetsManager = sheetsManagerInstance;
    console.log('[ADMIN] ✅ Instance berhasil diinisialisasi');
}

// Fungsi untuk cek apakah pengirim adalah admin
function isAdmin(sender) {
    const phoneNumber = String(sender).replace(/@s.whatsapp.net$/, '').trim();
    return ADMIN_NUMBERS.includes(phoneNumber);
}

/**
 * Main handler for admin commands, routes to appropriate functions.
 * @param {object} sock The socket instance
 * @param {string} sender The sender's phone number
 * @param {string} command The command text
 * @param {object} globalState The global state object
 */
async function handleAdminCommand(sock, sender, command, globalState) {
    const commandText = command.trim();
    const parts = commandText.split(' ');
    const commandLower = parts[0].toLowerCase();
    const args = parts.slice(1);

    // Prioritas utama: jika admin sedang dalam proses order, alihkan semua input ke handleAdminInput
    if (adminInputStates.has(sender) && adminInputStates.get(sender).command !== '/cancel') {
        // Buat message object untuk handleAdminInput
        const message = {
            key: { remoteJid: sender },
            message: { conversation: commandText }
        };
        await handleAdminInput(message, sock);
        return;
    }

    // Routing perintah admin
    if (commandLower === '/restart') {
        await handleRestartCommand(sock, sender);
    } else if (commandLower === '/status') {
        await handleStatusCommand(sock, sender, globalState);
    } else if (commandLower === '/logs') {
        await handleLogsCommand(sock, sender, globalState);
    } else if (commandLower === '/health') {
        await handleHealthCommand(sock, sender, globalState);
    } else if (commandLower === '/help' || commandLower === '/menu') {
        await handleHelpCommand(sock, sender);
    } else if (commandLower === '/order') {
        // Buat message object untuk handleOrderCommand
        const message = {
            key: { remoteJid: sender },
            message: { conversation: commandText }
        };
        await handleOrderCommand(message, sock);
    } else if (commandLower === '/cancel') {
        await handleCancelCommand(sock, sender);
    } else if (commandLower === '/reset') {
        await handleResetCommand(sock, sender);
    } else if (commandLower === '/deleteorder') {
        await handleDeleteOrderCommand(sock, sender, commandText);
    } else if (commandLower === '/topup') {
        await handleTopupCommand(sock, sender, args);
    } else if (commandLower === '/ceksaldo') {
        await handleCekSaldoCommand(sock, sender, commandText);
    } else if (commandLower === '/rekap') {
        await handleRekapCommand(sock, sender);
    } else if (commandLower === '/cekorder') {
        await handleCekOrderCommand(sock, sender);
    } else if (commandLower === '/forcesend') {
        await handleForceSendCommand(sock, sender);
    } else if (commandLower === '/timeout') {
        await handleTimeoutCommand(sock, sender);
    } else if (commandLower === '/timeoutstats') {
        await handleTimeoutStatsCommand(sock, sender);
    } else if (commandLower === '/resetbulanan') {
        await handleMonthlyResetCommand(sock, sender);
    } else if (commandLower === '/resetorder') {
        await handleResetOrderCommand(sock, sender);
    } else if (commandLower === '/stats') {
        await handleStatsCommand(sock, sender, args);
    } else if (commandLower === '/sendpending') {
        await handleSendPendingCommand(sock, sender);
    } else {
        await sock.sendMessage(sender, { 
            text: `❌ Command tidak dikenal: ${commandText}\n\nKetik /help untuk melihat daftar perintah yang tersedia.` 
        });
    }
}

// Fungsi untuk handle restart command
async function handleRestartCommand(sock, sender) {
    console.log('[ADMIN] 🔄 Restart command diterima');
    
    const adminNumber = String(sender).replace(/@s.whatsapp.net$/, '').trim();
    const adminName = ADMIN_NUMBERS.includes(adminNumber) ? `Admin ${adminNumber.slice(-4)}` : 'Admin';
    
    // Notifikasi ke admin
    await sock.sendMessage(sender, { 
        text: '🔄 Memulai restart bot via PM2...\n⏳ Bot akan restart dalam 5 detik.' 
    });
    
    // Notifikasi ke grup
    try {
        const groupNotification = `🔄 **RESTART BOT DIPERINTAHKAN**

👤 **Admin**: ${adminName}
⏰ **Waktu**: ${new Date().toLocaleString('id-ID')}
🔄 **Status**: Memulai restart dalam 5 detik

💡 **Note**: Bot akan offline sementara selama proses restart.`;
        
        await sock.sendMessage(config.whatsapp.groupId, { text: groupNotification });
        console.log('[ADMIN] ✅ Notifikasi restart terkirim ke grup');
    } catch (error) {
        console.error('[ADMIN] Error kirim notifikasi ke grup:', error);
    }
    
    // Tunggu 5 detik untuk memastikan pesan terkirim
    setTimeout(async () => {
        try {
            console.log('[ADMIN] 🚀 Executing PM2 restart...');
            
            // Execute PM2 restart command
            exec('pm2 restart whatsapp-bot', (error, stdout, stderr) => {
                if (error) {
                    console.error('[ADMIN] Error PM2 restart:', error);
                    // Log error untuk admin (akan terkirim setelah restart)
                    fs.appendFileSync('admin-error.log', `${new Date().toISOString()} - PM2 Restart Error: ${error.message}\n`);
                } else {
                    console.log('[ADMIN] PM2 restart success:', stdout);
                    // Log success untuk admin
                    fs.appendFileSync('admin-success.log', `${new Date().toISOString()} - PM2 Restart Success\n`);
                }
            });
            
        } catch (error) {
            console.error('[ADMIN] Error saat restart:', error);
        }
    }, 5000);
}

// Fungsi untuk handle status command
async function handleStatusCommand(sock, sender, globalState) {
    console.log('[ADMIN] 📊 Status command diterima');
    
    const adminNumber = String(sender).replace(/@s.whatsapp.net$/, '').trim();
    const adminName = ADMIN_NUMBERS.includes(adminNumber) ? `Admin ${adminNumber.slice(-4)}` : 'Admin';
    
    const status = {
        connected: globalState.isConnected,
        conflictDetected: globalState.conflictDetected,
        restartCount: globalState.conflictRetryCount,
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        orderSendingActive: !!globalState.orderSendingInterval
    };
    
    const statusMessage = `📊 **STATUS BOT**

🟢 **Koneksi**: ${status.connected ? 'Terhubung' : 'Terputus'}
⚠️ **Conflict**: ${status.conflictDetected ? 'Terdeteksi' : 'Tidak Ada'}
🔄 **Restart Count**: ${status.restartCount}
⏰ **Uptime**: ${Math.round(status.uptime / 60)} menit
💾 **Memory**: ${Math.round(status.memory.heapUsed / 1024 / 1024)} MB
🔄 **Order Sending**: ${status.orderSendingActive ? 'Aktif' : 'Tidak Aktif'}

⏰ **Update**: ${new Date().toLocaleString('id-ID')}`;
    
    await sock.sendMessage(sender, { text: statusMessage });
    
    // Notifikasi ke grup (opsional - hanya jika ada masalah)
    if (!status.connected || status.conflictDetected) {
        try {
            const groupStatusNotification = `⚠️ **STATUS BOT CHECK**

👤 **Admin**: ${adminName}
⏰ **Waktu**: ${new Date().toLocaleString('id-ID')}

📊 **Status**:
${!status.connected ? '❌ **Koneksi**: Terputus' : '🟢 **Koneksi**: Terhubung'}
${status.conflictDetected ? '⚠️ **Conflict**: Terdeteksi' : '✅ **Conflict**: Normal'}

💡 **Note**: Admin sedang melakukan pengecekan status bot.`;
            
            await sock.sendMessage(config.whatsapp.groupId, { text: groupStatusNotification });
            console.log('[ADMIN] ✅ Notifikasi status terkirim ke grup');
        } catch (error) {
            console.error('[ADMIN] Error kirim notifikasi status ke grup:', error);
        }
    }
}

// Fungsi untuk handle logs command
async function handleLogsCommand(sock, sender, globalState) {
    console.log('[ADMIN] 📋 Logs command diterima');
    
    try {
        // Ambil log terbaru (last 10 lines dari console)
        const logMessage = `📋 **LOG TERBARU**

⚠️ **Conflict Status**: ${globalState.conflictDetected ? 'Terjadi' : 'Normal'}

📊 **Status Terakhir**:
- Connected: ${globalState.isConnected}
- Conflict Detected: ${globalState.conflictDetected}
- Restart Count: ${globalState.conflictRetryCount}

⏰ **Update**: ${new Date().toLocaleString('id-ID')}

💡 **Note**: Log detail tersimpan di file log server.`;
        
        await sock.sendMessage(sender, { text: logMessage });
    } catch (error) {
        console.error('[ADMIN] Error handle logs command:', error);
        await sock.sendMessage(sender, { 
            text: '❌ Terjadi kesalahan saat mengambil log. Silakan coba lagi.' 
        });
    }
}

// Fungsi untuk handle health command
async function handleHealthCommand(sock, sender, globalState) {
    console.log('[ADMIN] 💚 Health command diterima');
    
    try {
        const healthMessage = `💚 **HEALTH CHECK**

🟢 **Koneksi**: ${globalState.isConnected ? 'Baik' : 'Terputus'}
⚠️ **Conflict**: ${globalState.conflictDetected ? 'Terdeteksi' : 'Normal'}
🔄 **Restart Count**: ${globalState.conflictRetryCount}
📦 **Order Sending**: ${globalState.orderSendingInterval ? 'Aktif' : 'Tidak Aktif'}

💾 **Memory Usage**:
- Heap Used: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)} MB
- Heap Total: ${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)} MB
- External: ${Math.round(process.memoryUsage().external / 1024 / 1024)} MB

⏰ **Uptime**: ${Math.round(process.uptime() / 60)} menit
🕐 **Last Check**: ${new Date().toLocaleString('id-ID')}`;
        
        await sock.sendMessage(sender, { text: healthMessage });
    } catch (error) {
        console.error('[ADMIN] Error handle health command:', error);
        await sock.sendMessage(sender, { 
            text: '❌ Terjadi kesalahan saat melakukan health check. Silakan coba lagi.' 
        });
    }
}

// Fungsi untuk handle help command
async function handleHelpCommand(sock, sender) {
    console.log('[ADMIN] ℹ️ Help command diterima');
    
    let helpMessage = '📖 *DAFTAR PERINTAH ADMIN*\n\n';
    for (const [command, description] of Object.entries(ADMIN_COMMANDS)) {
        helpMessage += `*${command}*: ${description}\n`;
    }
    helpMessage += '\nUntuk membatalkan perintah yang sedang berjalan, ketik /cancel kapan saja.';
    
    await sock.sendMessage(sender, { text: helpMessage });
}

// Fungsi untuk handle order command (memulai proses)
async function handleOrderCommand(message, sock) {
    console.log('[ADMIN] 🎯 Memulai proses /order untuk:', message.key.remoteJid);

    // Cek jika admin sudah dalam proses lain
    if (adminInputStates.has(message.key.remoteJid)) {
        await sock.sendMessage(message.key.remoteJid, { 
            text: '⚠️ Anda sudah dalam proses perintah lain. Selesaikan atau batalkan (/cancel) dulu.' 
        });
        return;
    }

    await startOrderProcess(message, sock);
}

// Tahapan untuk command /order
async function startOrderProcess(message, sock) {
    console.log('[DEBUG] startOrderProcess dipanggil');
    console.log('[DEBUG] message.key.remoteJid:', message.key.remoteJid);
    
    const state = {
        command: 'order',
        step: 'alamatRingkas',
        data: {},
        timeout: setTimeout(() => {
            if (adminInputStates.get(message.key.remoteJid)?.command === 'order') {
                adminInputStates.delete(message.key.remoteJid);
                sock.sendMessage(message.key.remoteJid, { text: 'Input timed out. Silakan mulai lagi.' });
            }
        }, INPUT_TIMEOUT)
    };
    adminInputStates.set(message.key.remoteJid, state);
    
    // Log state tanpa timeout untuk menghindari circular reference
    const stateForLog = {
        command: state.command,
        step: state.step,
        data: state.data
    };
    console.log('[DEBUG] State order dibuat:', JSON.stringify(stateForLog));
    console.log('[DEBUG] adminInputStates.has setelah set:', adminInputStates.has(message.key.remoteJid));

    await sock.sendMessage(message.key.remoteJid, { 
        text: `*Langkah 1*: Masukkan alamat order
Contoh: "Pirus - loabakung Souvenir Talangan -"

/cancel untuk batal

INI AKAN MENGISI KOLOM B SHEET DATA ORDER DRIVER 1` 
    });
}

async function handleAlamatRingkas(sock, sender, state, messageContent) {
    console.log('[DEBUG] handleAlamatRingkas dipanggil');
    console.log('[DEBUG] sender:', sender);
    console.log('[DEBUG] messageContent:', JSON.stringify(messageContent));
    
    if (!adminInputStates.has(sender)) {
        console.log('[DEBUG] ❌ State tidak ditemukan untuk sender:', sender);
        return;
    }

    const trimmed = messageContent.replace(/\s+/g, ' ').trim();
    console.log('[DEBUG] Isi alamat ringkas:', JSON.stringify(messageContent), 'Panjang:', messageContent.length);
    console.log('[DEBUG] Setelah trim:', JSON.stringify(trimmed), 'Panjang:', trimmed.length);
    
    if (trimmed.length < 5) {
        console.log('[DEBUG] ❌ Alamat terlalu pendek, menolak input');
        await sock.sendMessage(sender, { text: '❌ Alamat ringkas terlalu pendek. Mohon masukkan lagi (minimal 5 karakter).' });
        return;
    }
    
    console.log('[DEBUG] ✅ Alamat diterima, lanjut ke step berikutnya');
    state.data.alamatRingkas = messageContent;
    state.step = 'detailLengkap';
    adminInputStates.set(sender, state);
    
    await sock.sendMessage(sender, { 
        text: `✅ *Langkah 1 Selesai*\n\n*Langkah 2*: Masukkan detail lengkap` 
    });
}

async function handleDetailLengkap(sock, sender, state, messageContent) {
    console.log('[DEBUG] handleDetailLengkap dipanggil');
    console.log('[DEBUG] sender:', sender);
    console.log('[DEBUG] messageContent:', JSON.stringify(messageContent));
    console.log('[DEBUG] messageContent.length:', messageContent.length);
    
    if (!adminInputStates.has(sender)) {
        console.log('[DEBUG] ❌ State tidak ditemukan untuk sender:', sender);
        return;
    }

    if (messageContent.length < 20) {
        console.log('[DEBUG] ❌ Detail terlalu pendek, menolak input');
        await sock.sendMessage(sender, { 
            text: '❌ Detail terlalu pendek. Minimal 20 karakter.' 
        });
        return;
    }
    
    console.log('[DEBUG] ✅ Detail diterima, lanjut ke step ongkir');
    state.data.detailLengkap = messageContent;
    state.step = 'ongkir';
    adminInputStates.set(sender, state);
    
    await sock.sendMessage(sender, { 
        text: `✅ *Langkah 2 Selesai*\n\n*Langkah 3*: Masukkan ongkir (ANGKA SAJA)\nContoh: 15000\n\n/cancel untuk batal, /reset untuk ulang\n\nINI AKAN MENGISI KOLOM D` 
    });
}

async function handleOngkir(sock, sender, state, messageContent) {
    if (!adminInputStates.has(sender)) return;

    // Tangani perintah khusus
    if (messageContent.trim() === '/cancel') {
        await handleCancelCommand(sock, sender);
        return;
    }
    if (messageContent.trim() === '/reset') {
        await handleResetCommand(sock, sender);
        return;
    }

    // Validasi angka ongkir (ambil hanya digit)
    const ongkir = parseInt(messageContent.replace(/[^0-9]/g, ''));
    if (isNaN(ongkir) || ongkir <= 0) {
        await sock.sendMessage(sender, {
            text: '❌ Ongkir tidak valid. Masukkan angka positif.'
        });
        return;
    }
    
    state.data.ongkir = ongkir;
    
    try {
        await sock.sendMessage(sender, { text: '⏳ Menyimpan order...' });
        
        const orderId = await getOrderProcessor().addOrder(
            state.data.alamatRingkas,
            state.data.detailLengkap,
            state.data.ongkir
        );
        
        await sock.sendMessage(sender, {
            text: `✅ *ORDER BERHASIL DITAMBAHKAN*\n\n*ID Order*: ${orderId}\n*Alamat*: ${state.data.alamatRingkas}\n*Ongkir*: Rp${new Intl.NumberFormat('id-ID').format(ongkir)}\n\nOrder akan segera dikirim ke grup.`
        });
        
    } catch (error) {
        console.error('Gagal menyimpan order:', error);
        await sock.sendMessage(sender, { text: `❌ Gagal menyimpan order. Silakan coba lagi.\nError: ${error.message}` });
        clearTimeout(state.timeout);
        adminInputStates.delete(sender);
    }
    setTimeout(() => {
        clearTimeout(state.timeout);
        adminInputStates.delete(sender);
    }, 300);
}

// Fungsi untuk handle cancel command
async function handleCancelCommand(sock, sender) {
    console.log('[ADMIN] 🚫 Cancel command diterima');
    
    const state = adminInputStates.get(sender);
    if (state) {
        clearTimeout(state.timeout);
        adminInputStates.delete(sender);
        await sock.sendMessage(sender, { text: '✅ Proses dibatalkan.' });
    } else {
        await sock.sendMessage(sender, { text: 'ℹ️ Tidak ada proses yang sedang berjalan.' });
    }
}

// Fungsi untuk handle reset command
async function handleResetCommand(sock, sender) {
    console.log('[ADMIN] 🔄 Reset command diterima');
    
    const state = adminInputStates.get(sender);
    if (state) {
        // Hapus state lama
        clearTimeout(state.timeout);
        adminInputStates.delete(sender);
        
        // Periksa command apa yang di-reset dan mulai ulang jika perlu
        if (state.command === 'order') {
            await sock.sendMessage(sender, { text: '🔄 Input direset. Memulai ulang proses order...' });
            // Buat message object yang sesuai untuk startOrderProcess
            const message = { key: { remoteJid: sender } };
            await startOrderProcess(message, sock); // Panggil fungsi awal untuk order
        } else if (state.command === 'deleteorder') {
             await sock.sendMessage(sender, { text: '🔄 Input direset. Proses hapus order dibatalkan.' });
             // Tidak memulai ulang, hanya batalkan.
        }
        else {
             await sock.sendMessage(sender, { text: '🔄 Input direset.' });
        }
    } else {
        await sock.sendMessage(sender, { text: 'ℹ️ Tidak ada proses yang perlu direset.' });
    }
}

// Fungsi untuk handle delete order command
async function handleDeleteOrderCommand(sock, sender, command) {
    try {
        console.log('[ADMIN] 🗑️ Delete order command diterima');
        
        const parts = command.split(' ');
        if (parts.length < 2) {
            await sock.sendMessage(sender, { 
                text: '❌ Format salah!\n\nGunakan: /deleteorder <ID>\nContoh: /deleteorder 56' 
            });
            return;
        }
        
        const orderId = parts[1];
        if (!/^\d+$/.test(orderId)) {
            await sock.sendMessage(sender, { 
                text: '❌ ID order harus berupa angka!\n\nContoh: /deleteorder 56' 
            });
            return;
        }
        
        // Cari order di Google Sheets
        const waitingOrders = await getOrderProcessor().getWaitingOrders();
        const orderToDelete = waitingOrders.find(order => order[0] === orderId);
        
        if (!orderToDelete) {
            await sock.sendMessage(sender, { 
                text: `❌ Order ID ${orderId} tidak ditemukan atau sudah dihapus` 
            });
            return;
        }
        
        // Set state untuk konfirmasi
        adminInputStates.set(sender, {
            state: 'CONFIRM_DELETE',
            data: { orderId, orderData: orderToDelete },
            timestamp: Date.now()
        });
        
        // Set timeout
        setTimeout(() => {
            const state = adminInputStates.get(sender);
            if (state && state.state === 'CONFIRM_DELETE') {
                adminInputStates.delete(sender);
                sock.sendMessage(sender, { 
                    text: '⏰ Timeout! Konfirmasi dibatalkan.' 
                }).catch(console.error);
            }
        }, INPUT_TIMEOUT);
        
        const message = `🗑️ Konfirmasi hapus Order ID ${orderId}?

📍 Alamat: ${orderToDelete[1]}
💰 Ongkir: Rp ${parseInt(orderToDelete[3]).toLocaleString()}

Ketik "Hapus" untuk konfirmasi, /cancel untuk batal`;
        
        await sock.sendMessage(sender, { text: message });
        
    } catch (error) {
        console.error('[ADMIN] Error handle delete order command:', error);
        await sock.sendMessage(sender, { 
            text: '❌ Terjadi kesalahan saat memproses hapus order.' 
        });
    }
}

// Fungsi untuk handle topup command
async function handleTopupCommand(sock, sender, args) {
    const adminNumber = String(sender).replace(/@s.whatsapp.net$/, '').trim();

    try {
        console.log('[ADMIN] 💸 Topup command diterima');
        
        if (args.length < 2) {
            await sock.sendMessage(sender, { 
                text: '❌ Format salah!\n\nGunakan: /topup <ID_Driver> <Jumlah>\nContoh: /topup 739 50000' 
            });
            return;
        }
        
        // Ambil ID driver tanpa # dan tanpa leading zero
        const driverId = args[0].replace(/^#+/, '').replace(/^0+/, '');
        const amount = parseInt(args[1].replace(/[.,]/g, ''));

        if (!/^[0-9]+$/.test(driverId)) {
            await sock.sendMessage(sender, { 
                text: '❌ Format ID Driver salah! Gunakan hanya angka, contoh: /topup 739 50000' 
            });
            return;
        }
        
        if (isNaN(amount) || amount <= 0) {
            await sock.sendMessage(sender, { 
                text: '❌ Jumlah saldo harus berupa angka positif!' 
            });
            return;
        }
        
        // Proses top up via orderProcessor
        const result = await getOrderProcessor().topupDriver(driverId, amount);
        
        // 1. Konfirmasi ke admin
        const adminConfirmMessage = `✅ Topup berhasil!\n\n🆔 *ID Driver:* ${driverId}\n💰 *Jumlah:* Rp${amount.toLocaleString('id-ID')}\nsaldo baru: Rp${result.newBalance.toLocaleString('id-ID')}`;
        await sock.sendMessage(sender, { text: adminConfirmMessage });

        // 2. Ambil info driver untuk notifikasi
        const driverInfo = await getDriverInfo(driverId);
        if (driverInfo && driverInfo.waNumber) {
            const driverWaNumber = `${driverInfo.waNumber}@s.whatsapp.net`;
            const driverNotificationMessage = `🎉 *Top Up Saldo Berhasil!* 🎉\n\nAdmin telah menambahkan saldo sebesar *Rp${amount.toLocaleString('id-ID')}* ke akun Anda.\n\nSaldo Anda saat ini adalah *Rp${result.newBalance.toLocaleString('id-ID')}*.`;
            
            await sock.sendMessage(driverWaNumber, { text: driverNotificationMessage });
            console.log(`[ADMIN] Notifikasi topup terkirim ke driver ${driverId} di nomor ${driverWaNumber}`);
        } else {
            console.error(`[ADMIN] Gagal mengirim notifikasi: Nomor WA untuk driver ${driverId} tidak ditemukan.`);
            // Beri tahu admin bahwa notifikasi ke driver gagal
            await sock.sendMessage(sender, { text: `⚠️ Gagal mengirim notifikasi ke driver ${driverId} karena nomor WA tidak ditemukan di database.` });
        }
        
    } catch (error) {
        console.error('[ADMIN] Error handle topup command:', error);
        await sock.sendMessage(sender, { 
            text: `❌ Terjadi kesalahan saat memproses topup:\n\n_${error.message}_`
        });
    }
}

/**
 * Helper function untuk mendapatkan info driver dari sheet
 * @param {string} driverId ID Driver (e.g., '#007')
 * @returns {object|null} { waNumber: '...', name: '...' } atau null
 */
async function getDriverInfo(driverId) {
    try {
        const drivers = await getSheetsManager().getDrivers();
        
        const driver = drivers.find(d => normalizeDriverId(d[0]) === normalizeDriverId(driverId));

        if (driver) {
            return {
                name: driver[1],
                waNumber: String(driver[3] || '').replace(/[^0-9]/g, '')
            };
        }
        return null;
    } catch (error) {
        console.error(`[ADMIN] Error fetching driver info for ${driverId}:`, error);
        return null;
    }
}

// Fungsi untuk handle cek saldo command
async function handleCekSaldoCommand(sock, sender, command) {
    try {
        console.log('[ADMIN] 💳 Cek saldo command diterima');
        
        const parts = command.split(' ');
        if (parts.length < 2) {
            await sock.sendMessage(sender, { 
                text: '❌ Format salah!\n\nGunakan: /ceksaldo <ID_Driver>\nContoh: /ceksaldo #007' 
            });
            return;
        }
        
        const driverId = parts[1]; // contoh: #007

        if (!driverId.startsWith('#')) {
            await sock.sendMessage(sender, { 
                text: '❌ Format ID Driver salah! Pastikan menggunakan tanda pagar (#).\n\nContoh: /ceksaldo #007' 
            });
            return;
        }
        
        // Ambil saldo driver dari Google Sheets
        const saldo = await getOrderProcessor().getDriverSaldo(driverId);
        
        if (saldo === null) {
            await sock.sendMessage(sender, { 
                text: `❌ ID driver ${driverId} tidak ditemukan` 
            });
            return;
        }
        
        // Konfirmasi ke admin
        const confirmMessage = `💳 *Saldo Driver ${driverId}**

💰 **Saldo**: Rp ${saldo.toLocaleString()}`;
        
        await sock.sendMessage(sender, { text: confirmMessage });
        
    } catch (error) {
        console.error('[ADMIN] Error handle cek saldo command:', error);
        await sock.sendMessage(sender, { 
            text: '❌ Terjadi kesalahan saat melakukan cek saldo.' 
        });
    }
}

// Fungsi untuk handle rekap command
async function handleRekapCommand(sock, sender) {
    try {
        console.log('[ADMIN] 📊 Rekap command diterima');
        
        await sock.sendMessage(sender, { 
            text: '🔄 Memulai rekap harian order yang belum selesai...\n\nMohon tunggu, proses ini mungkin memakan waktu beberapa menit.' 
        });

        // Jalankan rekap
        const recapResult = await getOrderProcessor().dailyOrderRecap();
        
        // Kirim notifikasi rekap
        const notificationMessage = await getOrderProcessor().sendDailyRecapNotification(recapResult);
        
        if (notificationMessage) {
            await sock.sendMessage(sender, { text: notificationMessage });
        } else {
            await sock.sendMessage(sender, { 
                text: '❌ Gagal mengirim notifikasi rekap. Silakan cek log untuk detail.' 
            });
        }

    } catch (error) {
        console.error('[ADMIN] Error handle rekap command:', error);
        await sock.sendMessage(sender, { 
            text: `❌ Terjadi kesalahan saat menjalankan rekap:\n\n_${error.message}_` 
        });
    }
}

// Fungsi untuk handle cek order command
async function handleCekOrderCommand(sock, sender) {
    try {
        console.log('[ADMIN] 🔍 Cek order command diterima');
        
        const staleOrders = await getOrderProcessor().getStaleOrders();
        
        if (staleOrders.length === 0) {
            await sock.sendMessage(sender, { 
                text: '👍 Semua order sudah selesai, tidak ada yang berstatus "Diklaim".' 
            });
            return;
        }

        let reply = '📝 *DAFTAR ORDER MASIH DIKLAIM* 📝\n\n';
        staleOrders.forEach(order => {
            const source = order.sourceSheet === 'Data Order Driver 1' ? 'Bot 1' : 'Bot 2';
            reply += `*Order ID:* ${order.orderId} (*${source}*)\n`;
            reply += `*Driver:* ${order.driverName} (${order.driverId})\n`;
            reply += `*Tujuan:* ${order.alamatInisial}\n`;
            reply += `*Ongkir:* Rp${parseInt(order.ongkir || 0).toLocaleString('id-ID')}\n\n`;
        });
        
        await sock.sendMessage(sender, { text: reply });

    } catch (error) {
        console.error('[ADMIN] Error handle cek order command:', error);
        await sock.sendMessage(sender, { 
            text: `❌ Terjadi kesalahan saat mengecek order:\n\n_${error.message}_` 
        });
    }
}

// Fungsi untuk handle force send command
async function handleForceSendCommand(sock, sender) {
    try {
        console.log('[ADMIN] 🚀 Force send command diterima');
        
        await sock.sendMessage(sender, { 
            text: '🔄 Memulai mengirim ulang semua order yang masih menunggu ke grup...\n\nMohon tunggu, proses ini mungkin memakan waktu beberapa menit.' 
        });

        // Jalankan proses force send
        const forceSendResult = await getOrderProcessor().forceSendOrders();
        
        // Kirim notifikasi hasil force send
        const notificationMessage = await getOrderProcessor().sendForceSendNotification(forceSendResult);
        
        if (notificationMessage) {
            await sock.sendMessage(sender, { text: notificationMessage });
        } else {
            await sock.sendMessage(sender, { 
                text: '❌ Gagal mengirim notifikasi force send. Silakan cek log untuk detail.' 
            });
        }

    } catch (error) {
        console.error('[ADMIN] Error handle force send command:', error);
        await sock.sendMessage(sender, { 
            text: `❌ Terjadi kesalahan saat menjalankan force send:\n\n_${error.message}_` 
        });
    }
}

// Fungsi untuk handle timeout command
async function handleTimeoutCommand(sock, sender) {
    try {
        console.log('[ADMIN] 🕒 Timeout command diterima');
        
        await sock.sendMessage(sender, { 
            text: '🕒 Memulai pengecekan timeout order manual...\n\nMohon tunggu, proses ini mungkin memakan waktu beberapa menit.' 
        });

        // Jalankan proses timeout
        const timeoutResult = await getOrderProcessor().processOrderTimeouts(sock);
        
        // Kirim notifikasi hasil ke admin
        const timestamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });
        let message = `🕒 *TIMEOUT CHECK MANUAL* 🕒\n\n⏰ *Waktu:* ${timestamp}\n⚠️ *Reminder Dikirim:* ${timeoutResult.reminders}\n🔄 *Auto Complete:* ${timeoutResult.autoCompletes}\n❌ *Error:* ${timeoutResult.errors}`;
        
        if (timeoutResult.reminders === 0 && timeoutResult.autoCompletes === 0) {
            message += `\n\n✅ Tidak ada order yang perlu tindakan timeout.`;
        }
        
        await sock.sendMessage(sender, { text: message });

    } catch (error) {
        console.error('[ADMIN] Error handle timeout command:', error);
        await sock.sendMessage(sender, { 
            text: `❌ Terjadi kesalahan saat menjalankan pengecekan timeout:\n\n_${error.message}_` 
        });
    }
}

// Fungsi untuk handle timeout stats command
async function handleTimeoutStatsCommand(sock, sender) {
    console.log('[ADMIN] 📊 Timeout stats command diterima');
    try {
        const stats = await getOrderProcessor().getTimeoutStats();
        const statsMessage = `📊 **STATISTIK TIMEOUT SYSTEM**

- **Total Timeout Dideteksi**: ${stats.totalTimeouts}
- **Total Order Dibatalkan**: ${stats.totalCancelled}
- **Total Notifikasi Terkirim**: ${stats.totalNotifications}
- **Pengecekan Terakhir**: ${stats.lastRun ? new Date(stats.lastRun).toLocaleString('id-ID') : 'Belum pernah'}

⏰ **Update**: ${new Date().toLocaleString('id-ID')}`;
        
        await sock.sendMessage(sender, { text: statsMessage });
    } catch (error) {
        console.error('[ADMIN] Error get timeout stats:', error);
        await sock.sendMessage(sender, { 
            text: '❌ Gagal mengambil statistik timeout. Silakan coba lagi.' 
        });
    }
}

// Fungsi untuk handle admin input (setelah command awal)
async function handleAdminInput(message, sock) {
    console.log('[DEBUG] handleAdminInput dipanggil');
    console.log('[DEBUG] message.key.remoteJid:', message.key.remoteJid);
    console.log('[DEBUG] adminInputStates.has:', adminInputStates.has(message.key.remoteJid));
    
    if (!adminInputStates.has(message.key.remoteJid)) {
        console.log('[DEBUG] ❌ Tidak ada state aktif untuk admin input');
        return false; // Tidak ada state aktif, input tidak diproses
    }

    const state = adminInputStates.get(message.key.remoteJid);
    
    // Log state tanpa timeout untuk menghindari circular reference
    const stateForLog = {
        command: state.command,
        step: state.step,
        data: state.data
    };
    console.log('[DEBUG] State ditemukan:', JSON.stringify(stateForLog));
    
    // Reset timeout on new input
    clearTimeout(state.timeout);
    state.timeout = setTimeout(() => {
        const currentState = adminInputStates.get(message.key.remoteJid);
        if (currentState && currentState.command === state.command) {
            adminInputStates.delete(message.key.remoteJid);
            sock.sendMessage(message.key.remoteJid, { text: `Input timed out for ${state.command}. Silakan mulai lagi.` });
        }
    }, INPUT_TIMEOUT);
    adminInputStates.set(message.key.remoteJid, state);

    try {
        if (state.command === 'order') {
            const msgContent = message.message?.conversation ||
                message.message?.extendedTextMessage?.text ||
                message.message?.imageMessage?.caption ||
                message.message?.documentMessage?.caption ||
                message.message?.videoMessage?.caption ||
                message.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation ||
                '';
            
            console.log('[DEBUG] Message content untuk order:', JSON.stringify(msgContent));
            console.log('[DEBUG] Current step:', state.step);
            
            switch (state.step) {
                case 'alamatRingkas':
                    console.log('[DEBUG] Memanggil handleAlamatRingkas');
                    await handleAlamatRingkas(sock, message.key.remoteJid, state, msgContent);
                    break;
                case 'detailLengkap':
                    console.log('[DEBUG] Memanggil handleDetailLengkap');
                    await handleDetailLengkap(sock, message.key.remoteJid, state, msgContent);
                    break;
                case 'ongkir':
                    console.log('[DEBUG] Memanggil handleOngkir');
                    await handleOngkir(sock, message.key.remoteJid, state, msgContent);
                    break;
            }
        } else if (state.command === 'deleteorder' && state.step === 'confirmation') {
            await handleDeleteConfirmation(sock, message.key.remoteJid, message.message?.conversation || '');
        }
        
        return true; // Input berhasil diproses
    } catch (error) {
        console.error(`[ADMIN] Error handling input for command ${state.command}:`, error);
        await sock.sendMessage(message.key.remoteJid, { text: '❌ Terjadi kesalahan saat memproses input Anda.' });
        // Hapus state untuk mencegah loop error
        clearTimeout(state.timeout);
        adminInputStates.delete(message.key.remoteJid);
        return true; // Input diproses (meskipun error)
    }
}

// Fungsi untuk handle konfirmasi penghapusan order
async function handleDeleteConfirmation(sock, sender, messageContent) {
    const response = messageContent.toLowerCase().trim();
    const state = adminInputStates.get(sender);
    
    if (response === 'hapus') {
        try {
            // Hapus order dari Google Sheets
            await getOrderProcessor().deleteOrder(state.data.orderId);
            
            await sock.sendMessage(sender, { 
                text: `✅ Order ID ${state.data.orderId} berhasil dihapus` 
            });
            
        } catch (error) {
            console.error('[ADMIN] Error hapus order:', error);
            await sock.sendMessage(sender, { 
                text: '❌ Gagal menghapus order. Silakan coba lagi.' 
            });
        }
        
    } else {
        await sock.sendMessage(sender, { 
            text: '❌ Jawaban tidak valid!\n\nKetik "Hapus" untuk konfirmasi, /cancel untuk batal' 
        });
    }
    
    clearTimeout(state.timeout);
    adminInputStates.delete(sender);
}

// Fungsi untuk kirim notifikasi restart selesai ke grup
async function sendRestartCompletionNotification(sock) {
    try {
        const completionMessage = `✅ **BOT RESTART SELESAI**

🟢 **Status**: Bot berhasil restart dan terhubung kembali
⏰ **Waktu**: ${new Date().toLocaleString('id-ID')}
🔄 **Auto Restart**: Aktif
💚 **Session Health**: Baik

📦 **Order Processing**: Siap menerima order baru

💡 **Note**: Bot sudah siap digunakan kembali.`;
        
        await sock.sendMessage(config.whatsapp.groupId, { text: completionMessage });
        console.log('[ADMIN] ✅ Notifikasi restart selesai terkirim ke grup');
    } catch (error) {
        console.error('[ADMIN] Error kirim notifikasi restart selesai ke grup:', error);
    }
}

/**
 * Menangani perintah reset statistik bulanan dari admin.
 * @param {object} sock 
 * @param {string} sender 
 */
async function handleMonthlyResetCommand(sock, sender) {
    try {
        console.log('[ADMIN] 🔄 Perintah reset bulanan diterima');
        await sock.sendMessage(sender, { text: '⏳ Sedang memproses reset statistik bulanan... Mohon tunggu.' });
        
        const result = await getOrderProcessor().performMonthlyReset();

        if (result.success) {
            await sock.sendMessage(sender, { text: `✅ Berhasil! ${result.message}` });
        } else {
            await sock.sendMessage(sender, { text: `❌ Gagal! ${result.message}` });
        }
    } catch (error) {
        console.error('[ADMIN] Error saat menangani perintah reset bulanan:', error);
        await sock.sendMessage(sender, { text: '❌ Terjadi kesalahan internal saat mencoba mereset statistik bulanan.' });
    }
}

/**
 * Menangani perintah reset order sheet manual dari admin.
 * @param {object} sock 
 * @param {string} sender 
 */
async function handleResetOrderCommand(sock, sender) {
    try {
        console.log('[ADMIN] 🔄 Perintah reset order sheet diterima');
        await sock.sendMessage(sender, { text: '⏳ Sedang memproses reset order sheet... Mohon tunggu.' });
        
        const orderManager = require('./orderManager');
        const result = await orderManager.resetOrderSheet();

        if (result.success) {
            await sock.sendMessage(sender, { 
                text: `✅ **RESET ORDER SHEET BERHASIL!**

📦 **Order Diarsipkan**: ${result.archivedOrders} order
📁 **Sheet Arsip**: ${result.archiveSheet}
🆔 **ID Counter**: Reset ke 1

💡 **Note**: Sheet siap untuk order baru dengan ID 1` 
            });
        } else {
            await sock.sendMessage(sender, { text: `❌ **RESET GAGAL!**\n\n${result.message}` });
        }
    } catch (error) {
        console.error('[ADMIN] Error saat menangani perintah reset order:', error);
        await sock.sendMessage(sender, { text: '❌ Terjadi kesalahan internal saat mencoba reset order sheet.' });
    }
}

/**
 * Handler utama untuk semua perintah /stats
 */
async function handleStatsCommand(sock, sender, args) {
    if (args.length === 0) {
        await sock.sendMessage(sender, { 
            text: '📊 *PERINTAH STATISTIK*\n\n' +
                  '*/stats harian [DD/MM/YYYY]* - Statistik harian realtime\n' +
                  '*/stats bulanan [MM/YYYY]* - Statistik bulanan realtime\n' +
                  '*/stats peringkat* - Peringkat driver realtime\n\n' +
                  '💡 *Realtime:* Data dihitung langsung dari order terbaru'
        });
        return;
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
}

/**
 * Menangani perintah /stats harian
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
            // Menggunakan Waktu Indonesia Tengah (WITA)
            dateString = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Makassar"})).toLocaleDateString('id-ID');
        }
        
        await sock.sendMessage(sender, { text: `⏳ Menghitung statistik realtime untuk tanggal ${dateString}...` });
        
        // Gunakan fungsi realtime yang baru
        const report = await statisticsManager.getRealtimeDailyReport(dateString);
        await sock.sendMessage(sender, { text: report });

    } catch (error) {
        console.error('[ADMIN] Error handle daily stats command:', error);
        await sock.sendMessage(sender, { text: '❌ Terjadi kesalahan saat menghitung statistik harian realtime.' });
    }
}

/**
 * Menangani perintah /stats bulanan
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
        console.error('[ADMIN] Error handle monthly stats command:', error);
        await sock.sendMessage(sender, { text: '❌ Terjadi kesalahan saat menghitung statistik bulanan realtime.' });
    }
}

/**
 * Menangani perintah /stats peringkat
 */
async function handleDriverRankingCommand(sock, sender) {
    try {
        await sock.sendMessage(sender, { text: '⏳ Menghitung peringkat driver realtime...' });
        
        // Gunakan fungsi realtime yang baru
        const report = await statisticsManager.getRealtimeDriverRankings();
        await sock.sendMessage(sender, { text: report });
    } catch (error) {
        console.error('[ADMIN] Error handle driver ranking command:', error);
        await sock.sendMessage(sender, { text: '❌ Terjadi kesalahan saat menghitung peringkat driver realtime.' });
    }
}

// Fungsi untuk handle send pending command
async function handleSendPendingCommand(sock, sender) {
    try {
        console.log('[ADMIN] 📦 Send pending command diterima');
        
        await sock.sendMessage(sender, { 
            text: '⏳ Memproses pengiriman order yang menunggu... Mohon tunggu, proses ini mungkin memakan waktu beberapa menit.' 
        });

        // Jalankan proses send pending
        const pendingResult = await getOrderProcessor().sendPendingOrders();
        
        // Kirim notifikasi hasil send pending
        const notificationMessage = await getOrderProcessor().sendPendingNotification(pendingResult);
        
        if (notificationMessage) {
            await sock.sendMessage(sender, { text: notificationMessage });
        } else {
            await sock.sendMessage(sender, { 
                text: '❌ Gagal mengirim notifikasi send pending. Silakan cek log untuk detail.' 
            });
        }

    } catch (error) {
        console.error('[ADMIN] Error handle send pending command:', error);
        await sock.sendMessage(sender, { 
            text: `❌ Terjadi kesalahan saat menjalankan send pending:\n\n_${error.message}_` 
        });
    }
}

module.exports = {
    handleAdminCommand,
    isAdmin,
    initializeInstances,
    handleTopupCommand,
    handleAdminInput,
    sendRestartCompletionNotification,
    ADMIN_NUMBERS,
    ADMIN_COMMANDS,
    adminInputStates
};