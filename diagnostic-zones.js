// diagnostic-zones.js
const ccxt = require('ccxt');
const config = require('./config');
const { getOHLCV } = require('./data-fetcher');
const {
  detectMajorSwings,
  detectTrend,
  buildZones,
  isZoneMitigated,
} = require('./market-structure');

const ZONE_MAX_AGE = 60;

async function main() {
  const symbol = 'BTC/USDT';
  console.log(`═══ Diagnostic for ${symbol} ═══\n`);

  // ============================================================
  // ۱. کندل‌های ما (۲۰۰ کندل، 50 ساعت)
  // ============================================================
  const ourCandles = await getOHLCV(symbol, config.HTF_TIMEFRAME);
  const ourPrices = ourCandles.map((c) => c.close);
  const ourMin = Math.min(...ourPrices);
  const ourMax = Math.max(...ourPrices);

  console.log('📊 OUR CANDLES (getOHLCV)');
  console.log(`   Count: ${ourCandles.length}`);
  console.log(`   Price range: ${ourMin.toFixed(2)} - ${ourMax.toFixed(2)}`);
  console.log(`   First candle time: ${new Date(ourCandles[0].timestamp).toISOString()}`);
  console.log(`   Last candle time:  ${new Date(ourCandles[ourCandles.length - 1].timestamp).toISOString()}`);

  // ============================================================
  // ۲. کندل‌هایی که کتابخانه احتمالاً استفاده می‌کند
  // ============================================================
  console.log('\n📊 LIBRARY CANDLES (default limit)');

  const exchange = new ccxt.kucoin({ enableRateLimit: true });

  // چند مقدار limit مختلف را تست می‌کنیم
  for (const limit of [50, 100, 200]) {
    try {
      const libCandles = await exchange.fetchOHLCV(symbol, config.HTF_TIMEFRAME, undefined, limit);
      const libPrices = libCandles.map((c) => c[4]); // close
      const libMin = Math.min(...libPrices);
      const libMax = Math.max(...libPrices);

      console.log(`   limit=${limit}: count=${libCandles.length}, range ${libMin.toFixed(2)} - ${libMax.toFixed(2)}`);
    } catch (e) {
      console.log(`   limit=${limit}: error - ${e.message}`);
    }
  }

  // ============================================================
  // ۳. نواحی فعلی ما (major + unmitigated)
  // ============================================================
  const { swingHighs, swingLows } = detectMajorSwings(ourCandles, config.HTF_MAJOR_LOOKBACK);
  const trend = detectTrend(swingHighs, swingLows);
  const { supplyZones, demandZones } = buildZones(swingHighs, swingLows, config.HTF_MAJOR_LOOKBACK);

  const htfLastIdx = ourCandles.length - 1;
  const freshSupply = supplyZones.filter(
    (z) => htfLastIdx - z.index <= ZONE_MAX_AGE && !isZoneMitigated(z, ourCandles, 'SUPPLY')
  );
  const freshDemand = demandZones.filter(
    (z) => htfLastIdx - z.index <= ZONE_MAX_AGE && !isZoneMitigated(z, ourCandles, 'DEMAND')
  );

  console.log(`\n📦 OUR ZONES (HTF trend: ${trend})`);
  console.log(`   Fresh SUPPLY (${freshSupply.length}):`);
  freshSupply.forEach((z, i) => {
    const candleAge = htfLastIdx - z.index;
    const candleTime = new Date(ourCandles[z.index].timestamp).toISOString();
    console.log(`     #${i + 1}: ${z.bottom.toFixed(2)} - ${z.top.toFixed(2)} (candle #${z.index}, age=${candleAge}, time=${candleTime})`);
  });
  console.log(`   Fresh DEMAND (${freshDemand.length}):`);
  freshDemand.forEach((z, i) => {
    const candleAge = htfLastIdx - z.index;
    const candleTime = new Date(ourCandles[z.index].timestamp).toISOString();
    console.log(`     #${i + 1}: ${z.bottom.toFixed(2)} - ${z.top.toFixed(2)} (candle #${z.index}, age=${candleAge}, time=${candleTime})`);
  });

  // ============================================================
  // ۴. مقایسه: آیا نواحی در محدودهٔ کندل‌های کتابخانه هستند؟
  // ============================================================
  console.log('\n🔍 COMPARISON: Are our zones inside library candle range?');

  const allZones = [
    ...freshSupply.map((z) => ({ ...z, side: 'SUPPLY' })),
    ...freshDemand.map((z) => ({ ...z, side: 'DEMAND' })),
  ];

  if (allZones.length === 0) {
    console.log('   ⚠️ No zones to compare');
    return;
  }

  for (const limit of [50, 100, 200]) {
    try {
      const libCandles = await exchange.fetchOHLCV(symbol, config.HTF_TIMEFRAME, undefined, limit);
      const libPrices = libCandles.map((c) => c[4]);
      const libMin = Math.min(...libPrices);
      const libMax = Math.max(...libPrices);

      console.log(`\n   With limit=${limit} (range ${libMin.toFixed(2)}-${libMax.toFixed(2)}):`);
      for (const z of allZones) {
        const inRange = z.top >= libMin && z.bottom <= libMax;
        const overlap = !(z.bottom > libMax || z.top < libMin);
        const status = inRange ? '✅ INSIDE' : overlap ? '⚠️ PARTIAL' : '❌ OUTSIDE';
        console.log(`     ${z.side} ${z.bottom.toFixed(2)}-${z.top.toFixed(2)}: ${status}`);
      }
    } catch (e) {
      console.log(`   limit=${limit}: error - ${e.message}`);
    }
  }
}

main().catch((e) => {
  console.error('❌', e.message);
  process.exit(1);
});