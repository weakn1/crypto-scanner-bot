// test-programmatic.js
const { generateChartImage } = require('@neabyte/chart-to-image');
const fs = require('fs');

async function main() {
  try {
    console.log('⏳ Trying generateChartImage...');
    const result = await generateChartImage({
      symbol: 'BTC/USDT',
      timeframe: '15m',
      exchange: 'kucoin',
    });

    console.log('Result type:', typeof result);
    console.log('Is Buffer?', Buffer.isBuffer(result));

    if (Buffer.isBuffer(result)) {
      fs.writeFileSync('test-programmatic.png', result);
      console.log('✅ Buffer saved, size:', result.length, 'bytes');
    } else if (typeof result === 'string') {
      console.log('String preview:', result.slice(0, 80));
    } else {
      console.log('Full result:', result);
    }
  } catch (e) {
    console.error('❌ Error:', e.message);
  }
}

main();