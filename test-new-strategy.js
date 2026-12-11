// test-new-strategy.js
const { getTopSymbols, getOHLCV } = require('./data-fetcher');
const { checkStrategy } = require('./strategy');

async function main() {
  const all = await getTopSymbols();
  const test = all.slice(0, 3);
  console.log('تست روی:', test);

  for (const symbol of test) {
    const candles = await getOHLCV(symbol);
    const signals = checkStrategy(candles);

    if (signals) {
      console.log(`🚨 ${symbol}:`);
      signals.forEach((s) => console.log('   ', s.type, s.zone || s.fvgType, s.direction || ''));
    } else {
      console.log(`✅ ${symbol}: بدون سیگنال (آخرین قیمت: ${candles[candles.length - 1].close})`);
    }
  }
}

main().catch((e) => {
  console.error('❌', e.message);
  process.exit(1);
});