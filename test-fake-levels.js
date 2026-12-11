// test-fake-levels.js
const { generateChartImage } = require('@neabyte/chart-to-image');
const ccxt = require('ccxt');
const fs = require('fs');

async function main() {
  // ۱. قیمت لحظه‌ای BTC را می‌گیریم تا اعداد فیک حتماً داخل محدودهٔ چارت باشند
  const exchange = new ccxt.kucoin({ enableRateLimit: true });
  const ticker = await exchange.fetchTicker('BTC/USDT');
  const price = ticker.last;
  console.log(`💰 قیمت لحظه‌ای BTC: ${price}`);

  // ۲. دو عدد فیک درست در محدودهٔ چارت (±۰.۵٪)
  const fakeTop = price * 1.005;
  const fakeBottom = price * 0.995;

  const horizontalLevels = [
    {
      value: fakeTop,
      color: '#00FF00',
      lineStyle: 'solid',
      label: 'FAKE TOP',
      type: 'custom',
    },
    {
      value: fakeBottom,
      color: '#00FF00',
      lineStyle: 'dotted',
      label: 'FAKE BOTTOM',
      type: 'custom',
    },
  ];

  console.log('📋 Levels:', JSON.stringify(horizontalLevels, null, 2));

  // ۳. تولید نمودار
  const result = await generateChartImage({
    symbol: 'BTC/USDT',
    timeframe: '15m',
    exchange: 'kucoin',
    horizontalLevels,
  });

  console.log('📊 success:', result.success);
  console.log('📊 error:', result.error || 'none');

  if (result.success && result.dataUrl) {
    const base64 = result.dataUrl.replace(/^data:image\/png;base64,/, '');
    fs.writeFileSync('fake-levels.png', Buffer.from(base64, 'base64'));
    console.log('✅ Saved fake-levels.png');
  }
}

main().catch((e) => {
  console.error('❌ Error:', e.message);
  process.exit(1);
});