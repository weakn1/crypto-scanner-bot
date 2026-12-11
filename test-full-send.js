// test-full-send.js
const { sendAlert } = require('./notifier');

async function main() {
  console.log('⏳ Sending fake setup with chart...');

  await sendAlert('BTC/USDT', {
    type: 'SETUP',
    setupName: 'Test Setup — Chart Check',
    currentPrice: 75000,
    htfTrend: 'bearish',
    ltfTrend: 'bearish',
    zone: {
      side: 'DEMAND',
      state: 'AT',
      top: 74800,
      bottom: 74500,
    },
    choch: {
      type: 'BEARISH',
      breakPrice: 74600,
      closePrice: 74550,
      candleTime: Date.now(),
      age: 3,
    },
    fvg: {
      type: 'bearish',
      top: 74900,
      bottom: 74850,
    },
    reversal: false,
    aligned: true,
  });

  console.log('✅ Done');
}

main(); 
