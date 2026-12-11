// test-scanner.js
const { getTopSymbols, getOHLCV } = require('./data-fetcher');
const { checkStrategy } = require('./strategy');

async function main() {
  console.log('⏳ دریافت لیست ارزها...');
  const allSymbols = await getTopSymbols();
  const testSymbols = allSymbols.slice(0, 5); // فقط ۵ ارز برای تست سریع
  console.log(`✅ تست روی ${testSymbols.length} ارز:`, testSymbols);

  for (const symbol of testSymbols) {
    try {
      const candles = await getOHLCV(symbol);
      const signal = checkStrategy(candles);
      if (signal) {
        console.log(`🚨 ${symbol} → ${signal.signal} @ ${signal.price} (RSI: ${signal.rsi})`);
      } else {
        console.log(`✅ ${symbol}: بدون سیگنال`);
      }
    } catch (e) {
      console.error(`⚠️ ${symbol}:`, e.message);
    }
  }
}

main().catch((e) => {
  console.error('❌ خطا:', e.message);
  process.exit(1);
});