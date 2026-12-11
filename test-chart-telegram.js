// test-chart-telegram.js
require('dotenv').config();
const { TelegramBot } = require('node-telegram-bot-api');
const fs = require('fs');

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const PROXY_URL = 'https://somethingtelegram.sixpatheyez.workers.dev';

const bot = new TelegramBot(TOKEN, { polling: false, baseApiUrl: PROXY_URL });

async function main() {
  const photoPath = './btc-chart.png';

  if (!fs.existsSync(photoPath)) {
    console.error('❌ فایل نمودار پیدا نشد. ابتدا با CLI بسازید.');
    process.exit(1);
  }

  const photoBuffer = fs.readFileSync(photoPath);

  try {
    await bot.sendPhoto(CHAT_ID, photoBuffer, {
      caption: '📊 نمودار تست BTC/USDT (15m) — KuCoin',
    });
    console.log('✅ عکس با موفقیت ارسال شد.');
  } catch (e) {
    console.error('❌ خطا در ارسال عکس:', e.message);
  }
}

main();