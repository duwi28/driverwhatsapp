# Conflict Resolution Guide

## Overview
Guide ini menjelaskan cara menangani conflict error yang terjadi pada WhatsApp Bot.

## Jenis Conflict

### 1. Session Conflict (Error 440)
- **Penyebab**: Multiple instance bot berjalan bersamaan
- **Gejala**: Error "conflict" atau status code 440
- **Solusi**: 
  - Hentikan semua instance bot
  - Hapus folder `auth_info_baileys`
  - Restart bot dan scan QR code ulang

### 2. Connection Conflict
- **Penyebab**: Koneksi terputus karena network issue
- **Gejala**: Bot tidak bisa terhubung
- **Solusi**:
  - Cek koneksi internet
  - Restart bot dengan `pm2 restart whatsapp-bot`
  - Jika masih bermasalah, hapus session dan scan QR ulang

## Langkah Troubleshooting

1. **Cek Status Bot**
   ```bash
   pm2 status
   pm2 logs whatsapp-bot
   ```

2. **Hentikan Semua Instance**
   ```bash
   pm2 stop all
   pm2 delete all
   ```

3. **Hapus Session**
   ```bash
   rm -rf auth_info_baileys
   ```

4. **Restart Bot**
   ```bash
   pm2 start ecosystem.config.js
   ```

5. **Scan QR Code**
   - Tunggu QR code muncul
   - Scan dengan WhatsApp

## Prevention

- Pastikan hanya ada 1 instance bot yang berjalan
- Gunakan PM2 untuk manajemen process
- Monitor log secara berkala
- Backup session folder secara berkala 