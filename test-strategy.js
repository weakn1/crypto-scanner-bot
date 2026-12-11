// test-strategy.js
const { getOHLCV } = require('./data-fetcher');
const { checkStrategy } = require('./strategy');

async function main() {
  const symbols = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'XRP/USDT', 'ADA/USDT'];

  for (const symbol of symbols) {
    try {
      const candles = await getOHLCV(symbol);
      const signal = checkStrategy(candles);

      if (signal) {
        console.log(`🚨 ${symbol} → ${signal.signal} @ ${signal.price} (RSI: ${signal.rsi})`);
      } else {
        const last = candles[candles.length - 1];
        console.log(`✅ ${symbol}: بدون سیگنال (قیمت: ${last.close})`);
      }
    } catch (e) {
      console.error(`❌ خطا در ${symbol}:`, e.message);
    }
  }
}

main().catch((e) => {
  console.error('❌ خطا:', e.message);
  process.exit(1);
});