// test-mtf.js
const config = require('./config');
const { getTopSymbols, getOHLCV } = require('./data-fetcher');
const { checkStrategy } = require('./strategy');

async function main() {
  const all = await getTopSymbols();
  const test = all.slice(0, 5);
  console.log('تست روی:', test);
  console.log(`HTF=${config.HTF_TIMEFRAME}, LTF=${config.LTF_TIMEFRAME}\n`);

  for (const symbol of test) {
    const htf = await getOHLCV(symbol, config.HTF_TIMEFRAME);
    const ltf = await getOHLCV(symbol, config.LTF_TIMEFRAME);
    const signals = checkStrategy(htf, ltf);

    if (signals) {
      for (const s of signals) {
        console.log(`🚨 ${symbol} → ${s.setupName}`);
        console.log(`   ناحیه: ${s.zone.side} (${s.zone.state})`);
        console.log(`   CHoCH: ${s.choch.type} @ ${s.choch.breakPrice} (${s.choch.age} کندل قبل)`);
        console.log(`   روند HTF: ${s.htfTrend}`);
        console.log(`   FVG: ${s.fvg ? s.fvg.type : 'ندارد'}`);
      }
    } else {
      console.log(`✅ ${symbol}: بدون ستاپ`);
    }
  }
}

main().catch((e) => {
  console.error('❌', e.message);
  process.exit(1);
});