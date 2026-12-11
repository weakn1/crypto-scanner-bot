// diagnostic.js
const config = require('./config');
const { getTopSymbols, getOHLCV } = require('./data-fetcher');
const { detectSwings, detectTrend, buildZones, detectCHoCH } = require('./market-structure');
const { detectFVG } = require('./fvg');

function isInside(price, z) { return price <= z.top && price >= z.bottom; }
function isNear(price, z, t = 0.003) {
  const buf = Math.max((z.top - z.bottom) * t, price * t);
  return (price < z.bottom && price >= z.bottom - buf) || (price > z.top && price <= z.top + buf);
}

async function diagnose(symbol) {
  const htf = await getOHLCV(symbol, config.HTF_TIMEFRAME);
  const ltf = await getOHLCV(symbol, config.LTF_TIMEFRAME);

  const { swingHighs: hh, swingLows: hl } = detectSwings(htf, 5);
  const htfTrend = detectTrend(hh, hl);
  const { supplyZones, demandZones } = buildZones(hh, hl);
  const price = htf[htf.length - 1].close;

  // نزدیک‌ترین ناحیه
  let nearest = null;
  let minDist = Infinity;
  for (const z of supplyZones) {
    const d = price > z.top ? price - z.top : isInside(price, z) ? 0 : Infinity;
    if (d < minDist) { minDist = d; nearest = { side: 'SUPPLY', zone: z }; }
  }
  for (const z of demandZones) {
    const d = price < z.bottom ? z.bottom - price : isInside(price, z) ? 0 : Infinity;
    if (d < minDist) { minDist = d; nearest = { side: 'DEMAND', zone: z }; }
  }

  const { swingHighs: lh, swingLows: ll } = detectSwings(ltf, 3);
  const ltfTrend = detectTrend(lh, ll);
  const choch = detectCHoCH(ltf, lh, ll, ltfTrend, 15);

  const fvgs = detectFVG(ltf);
  const lastFVG = fvgs[fvgs.length - 1];

  console.log(`\n═══ ${symbol} ═══`);
  console.log(`  💰 قیمت: ${price}`);
  console.log(`  📈 HTF Trend: ${htfTrend}`);
  console.log(`  📦 نواحی: ${supplyZones.length} عرضه / ${demandZones.length} تقاضا`);
  if (nearest) {
    console.log(`  📍 نزدیک‌ترین: ${nearest.side} (${nearest.zone.bottom.toFixed(4)} - ${nearest.zone.top.toFixed(4)}) | فاصله: ${minDist.toFixed(4)}`);
  }
  console.log(`  📉 LTF Trend: ${ltfTrend}`);
  if (choch) {
    console.log(`  ⚡ CHoCH (اخیر): ${choch.type} @ ${choch.breakPrice} — ${choch.age} کندل قبل`);
  } else {
    console.log(`  ⚡ CHoCH: ندارد`);
  }
  if (lastFVG) {
    const age = ltf.length - 1 - lastFVG.index;
    console.log(`  📐 آخرین FVG: ${lastFVG.type} (${age} کندل قبل) @ ${lastFVG.bottom.toFixed(4)}-${lastFVG.top.toFixed(4)}`);
  } else {
    console.log(`  📐 FVG: ندارد`);
  }
}

async function main() {
  const all = await getTopSymbols();
  const test = all.slice(0, 8);
  for (const s of test) {
    try { await diagnose(s); } catch (e) { console.log(`${s}: خطا — ${e.message}`); }
  }
}

main().catch(e => { console.error(e); process.exit(1); });