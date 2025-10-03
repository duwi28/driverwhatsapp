#!/bin/bash

echo "🧹 Membersihkan log PM2..."

# Hentikan logging real-time jika sedang berjalan
echo "⏹️ Menghentikan log real-time..."

# Bersihkan log files
echo "🗑️ Membersihkan file log..."
pm2 flush

# Restart PM2 untuk memulai log baru
echo "🔄 Restart PM2 untuk memulai log baru..."
pm2 restart whatsapp-bot

echo "✅ Log berhasil dibersihkan!"
echo "📋 Untuk melihat log baru: pm2 logs whatsapp-bot" 