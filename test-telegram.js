// test-telegram.js
const { sendAlert } = require('./notifier');

async function main() {
  const fakeSignal = {
    signal: 'BUY',
    price: 75000,
    rsi: 55.3,
    ema20: 74800,
    ema50: 74500,
    time: new Date().toISOString(),
  };

  console.log('⏳ ارسال پیام تست به تلگرام...');
  await sendAlert('BTC/USDT', fakeSignal);
  console.log('✅ تست تمام شد. تلگرام خود را چک کنید.');
}

main().catch((e) => {
  console.error('❌ خطا:', e.message);
  process.exit(1);
});