// scanner.js
const config = require('./config');
const { getTopSymbols, getOHLCV, getLivePrice } = require('./data-fetcher');
const { checkStrategy, analyzeZoneForStats } = require('./strategy');
const { sendAlert, sendSummary } = require('./notifier');

const alerted = {};

async function scanOnce(symbols) {
  console.log(`\n🔍 Scanning ${symbols.length} pairs (HTF=${config.HTF_TIMEFRAME}, LTF=${config.LTF_TIMEFRAME})...`);

  const stats = {
    total: symbols.length,
    nearDemand: 0,
    nearSupply: 0,
    setups: 0,
  };

  const setupsToSend = [];

  for (const symbol of symbols) {
    try {
      const htfCandles = await getOHLCV(symbol, config.HTF_TIMEFRAME);
      const ltfCandles = await getOHLCV(symbol, config.LTF_TIMEFRAME);

      // آمار (همه ارزها)
      const zoneStats = analyzeZoneForStats(htfCandles);
      if (zoneStats.nearDemand) stats.nearDemand++;
      if (zoneStats.nearSupply) stats.nearSupply++;

      // ستاپ
      const signals = checkStrategy(htfCandles, ltfCandles);
      if (signals && signals.length > 0) {
        for (const signal of signals) {
          const key = `${symbol}-${signal.zone.side}-${signal.choch.candleTime}`;
          if (alerted[key]) continue;
          alerted[key] = true;

          const livePrice = await getLivePrice(symbol);
          if (livePrice) signal.currentPrice = livePrice;

          setupsToSend.push({ symbol, signal });
          stats.setups++;
        }
      }
    } catch (e) {
      console.error(`⚠️ ${symbol}:`, e.message);
    }
  }

  // ارسال ستاپ‌ها
  for (const { symbol, signal } of setupsToSend) {
    await sendAlert(symbol, signal);
  }

  // ارسال جمع‌بندی
  await sendSummary(stats);

  console.log(`✅ Done. ${stats.setups} setups | Near Demand: ${stats.nearDemand} | Near Supply: ${stats.nearSupply}`);
}

async function main() {
  console.log('🚀 Crypto Scanner (HTF=15m / LTF=3m) started.');
  console.log(`📊 Exchange: ${config.EXCHANGE} | Pairs: ${config.TOP_N}`);

  console.log('⏳ Loading symbols...');
  const symbols = await getTopSymbols();
  console.log(`✅ ${symbols.length} pairs ready.\n`);

  while (true) {
    await scanOnce(symbols);
    console.log(`⏳ Next scan in ${config.SCAN_INTERVAL}s...`);
    await new Promise((r) => setTimeout(r, config.SCAN_INTERVAL * 1000));
  }
}

main().catch((e) => {
  console.error('❌ Fatal:', e.message);
  process.exit(1);
});