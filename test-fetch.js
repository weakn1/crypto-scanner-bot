// test-fetch.js
const { getTopSymbols, getOHLCV } = require('./data-fetcher');

async function main() {
  console.log('⏳ دریافت لیست ارزها از بایننس...');
  const symbols = await getTopSymbols();
  console.log(`✅ ${symbols.length} ارز دریافت شد.`);
  console.log('۵ ارز برتر:', symbols.slice(0, 5));

  console.log('\n⏳ دریافت کندل‌های BTC/USDT...');
  const candles = await getOHLCV('BTC/USDT');
  console.log(`✅ ${candles.length} کندل دریافت شد.`);
  console.log('آخرین کندل:', candles[candles.length - 1]);
}

main().catch((e) => {
  console.error('❌ خطا:', e.message);
  process.exit(1);
});