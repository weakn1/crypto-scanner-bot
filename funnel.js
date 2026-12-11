// funnel.js
const config = require('./config');
const { getTopSymbols, getOHLCV } = require('./data-fetcher');
const {
  detectMajorSwings,
  detectSwings,
  detectTrend,
  buildZones,
  isZoneMitigated,
  detectDirectionChangeCHoCH,
} = require('./market-structure');
const { detectFVG } = require('./fvg');

const ZONE_MAX_AGE = 60;
const ZONE_RECENT_CANDLES = 10;
const CHoCH_MAX_AGE = 6;
const FVG_MAX_AGE = 8;
const PROXIMITY_THRESHOLD = 0.003;

function isInsideZone(price, zone) { return price <= zone.top && price >= zone.bottom; }
function isNearZone(price, zone, t) {
  const range = zone.top - zone.bottom;
  const buf = Math.max(range * t, price * t);
  if (price < zone.bottom && price >= zone.bottom - buf) return true;
  if (price > zone.top && price <= zone.top + buf) return true;
  return false;
}

async function funnel(symbol) {
  const htf = await getOHLCV(symbol, config.HTF_TIMEFRAME);
  const ltf = await getOHLCV(symbol, config.LTF_TIMEFRAME);

  // === فیلتر ۱: نواحی major دست‌نخورده ===
  const { swingHighs: hh, swingLows: hl } = detectMajorSwings(htf, config.HTF_MAJOR_LOOKBACK);
  const { supplyZones, demandZones } = buildZones(hh, hl);
  const htfLastIdx = htf.length - 1;
  const freshSupply = supplyZones.filter(z => htfLastIdx - z.index <= ZONE_MAX_AGE && !isZoneMitigated(z, htf, 'SUPPLY'));
  const freshDemand = demandZones.filter(z => htfLastIdx - z.index <= ZONE_MAX_AGE && !isZoneMitigated(z, htf, 'DEMAND'));

  const f1 = freshSupply.length + freshDemand.length > 0;
  console.log(`  ${f1 ? '✅' : '❌'} F1 Major+Unmitigated zones: ${freshSupply.length}S / ${freshDemand.length}D (total ${supplyZones.length}S/${demandZones.length}D)`);

  if (!f1) return;

  // === فیلتر ۲: قیمت روی/نزدیک ناحیه ===
  const recentHTF = htf.slice(-ZONE_RECENT_CANDLES - 1, -1);
  const recentPrices = recentHTF.map(c => c.close);
  const currentPrice = htf[htfLastIdx].close;

  const touchingSupply = freshSupply.filter(z =>
    isInsideZone(currentPrice, z) || isNearZone(currentPrice, z, PROXIMITY_THRESHOLD) ||
    recentPrices.some(p => isInsideZone(p, z) || isNearZone(p, z, PROXIMITY_THRESHOLD))
  );
  const touchingDemand = freshDemand.filter(z =>
    isInsideZone(currentPrice, z) || isNearZone(currentPrice, z, PROXIMITY_THRESHOLD) ||
    recentPrices.some(p => isInsideZone(p, z) || isNearZone(p, z, PROXIMITY_THRESHOLD))
  );

  const f2 = touchingSupply.length + touchingDemand.length > 0;
  console.log(`  ${f2 ? '✅' : '❌'} F2 Price at zone: ${touchingSupply.length}S / ${touchingDemand.length}D`);

  if (!f2) return;

  // === فیلتر ۳: CHoCH تغییر جهت ===
  const { swingHighs: lh, swingLows: ll } = detectSwings(ltf, config.LTF_SWING_LOOKBACK);
  const choch = detectDirectionChangeCHoCH(ltf, lh, ll, CHoCH_MAX_AGE);
  const f3 = !!choch;
  console.log(`  ${f3 ? '✅' : '❌'} F3 CHoCH direction change: ${choch ? `${choch.type} age=${choch.age}` : 'NONE'}`);

  if (!f3) return;

  // === فیلتر ۴: FVG هم‌جهت ===
  const fvgs = detectFVG(ltf);
  const ltfLastIdx = ltf.length - 1;
  const freshFVGs = fvgs.filter(f => ltfLastIdx - f.index <= FVG_MAX_AGE);
  const expectedType = choch.type === 'BULLISH' ? 'bullish' : 'bearish';
  const alignedFVG = freshFVGs.find(f => f.type === expectedType);

  const f4 = !!alignedFVG;
  console.log(`  ${f4 ? '✅' : '❌'} F4 Aligned FVG: ${alignedFVG ? alignedFVG.type : `none (${freshFVGs.length} recent, none aligned)`}`);

  if (f4) {
    console.log(`  🚨 ALL FILTERS PASSED — SETUP SHOULD FIRE`);
  }
}

async function main() {
  const all = await getTopSymbols();
  const test = all.slice(0, 10);
  for (const s of test) {
    console.log(`\n═══ ${s} ═══`);
    try { await funnel(s); } catch (e) { console.log(`  error: ${e.message}`); }
  }
}

main().catch(e => { console.error(e); process.exit(1); });