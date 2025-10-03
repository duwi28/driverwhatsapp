#!/bin/bash

# Script untuk setup Bot WhatsApp dengan Google Sheets di VPS Ubuntu
# Pastikan untuk memberikan izin eksekusi: chmod +x setup-vps.sh

echo "=== Memulai instalasi Bot WhatsApp Google Sheets ==="

# Update sistem
echo "Memperbarui daftar paket..."
sudo apt-get update

# Install NVM (Node Version Manager)
echo "Menginstal NVM..."
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.3/install.sh | bash

# Load NVM tanpa perlu restart terminal
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"  
[ -s "$NVM_DIR/bash_completion" ] && \. "$NVM_DIR/bash_completion"  

# Install Node.js v16
echo "Menginstal Node.js v16..."
nvm install 16
nvm use 16

# Verifikasi instalasi Node.js
echo "Versi Node.js:"
node -v
echo "Versi NPM:"
npm -v

# Install PM2 secara global
echo "Menginstal PM2..."
npm install -g pm2

# Install dependensi proyek
echo "Menginstal dependensi proyek..."
npm install

# Membuat file .env jika belum ada
if [ ! -f .env ]; then
    echo "Membuat file .env dari template..."
    cp .env.example .env
    echo "Silakan edit file .env dengan kredensial Anda:"
    echo "nano .env"
fi

echo "=== Instalasi selesai ==="
echo ""
echo "Untuk menjalankan bot, gunakan perintah:"
echo "node index.js"
echo ""
echo "Untuk menjalankan bot di background dengan PM2, gunakan perintah:"
echo "pm2 start index.js --name whatsapp-bot"
echo ""
echo "Untuk memastikan bot berjalan saat server restart:"
echo "pm2 startup"
echo "pm2 save"
echo ""
echo "Untuk melihat log aplikasi:"
echo "pm2 logs whatsapp-bot"
echo "" 