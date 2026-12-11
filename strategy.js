// strategy.js
const {
  detectMajorSwings,
  detectSwings,
  detectTrend,
  buildZones,
  isZoneMitigated,
  detectDirectionChangeCHoCH,
} = require('./market-structure');
const { detectFVG } = require('./fvg');
const config = require('./config');

const ZONE_MAX_AGE = 60;
const ZONE_RECENT_CANDLES = 10;
const CHoCH_MAX_AGE = 6;
const FVG_MAX_AGE = 8;
const PROXIMITY_THRESHOLD = 0.003;

function isInsideZone(price, zone) {
  return price <= zone.top && price >= zone.bottom;
}

function isNearZone(price, zone, threshold) {
  const range = zone.top - zone.bottom;
  const buffer = Math.max(range * threshold, price * threshold);
  if (price < zone.bottom && price >= zone.bottom - buffer) return true;
  if (price > zone.top && price <= zone.top + buffer) return true;
  return false;
}

function distanceToZone(price, zone) {
  if (isInsideZone(price, zone)) return 0;
  if (price > zone.top) return price - zone.top;
  return zone.bottom - price;
}

function fvgOverlapsZone(fvg, zone) {
  return fvg.top >= zone.bottom && fvg.bottom <= zone.top;
}

function buildSetupName(htfTrend, zoneSide, chochType) {
  const isSupply = zoneSide === 'SUPPLY';
  const isDemand = zoneSide === 'DEMAND';

  if (htfTrend === 'bearish' && isDemand && chochType === 'BULLISH') return 'Reversal from Demand (Bullish CHoCH)';
  if (htfTrend === 'bullish' && isSupply && chochType === 'BEARISH') return 'Reversal from Supply (Bearish CHoCH)';
  if (htfTrend === 'bearish' && isSupply && chochType === 'BULLISH') return 'Supply Breakout (Bullish)';
  if (htfTrend === 'bullish' && isDemand && chochType === 'BEARISH') return 'Demand Breakdown (Bearish)';
  if (htfTrend === 'bullish' && isDemand && chochType === 'BULLISH') return 'Bullish Continuation from Demand';
  if (htfTrend === 'bearish' && isSupply && chochType === 'BEARISH') return 'Bearish Continuation from Supply';
  if (htfTrend === 'bearish' && isDemand && chochType === 'BEARISH') return 'Demand Break — Bearish Continuation';
  if (htfTrend === 'bullish' && isSupply && chochType === 'BULLISH') return 'Supply Break — Bullish Continuation';
  return 'CHoCH Setup in Zone';
}
function pickBestZone(freshSupply, freshDemand, recentPrices, currentPrice, chochType) {
  const candidates = [];

  for (const z of freshSupply) {
    const touchedRecently = recentPrices.some((p) => isInsideZone(p, z) || isNearZone(p, z, PROXIMITY_THRESHOLD));
    const touchingNow = isInsideZone(currentPrice, z) || isNearZone(currentPrice, z, PROXIMITY_THRESHOLD);
    if (touchedRecently || touchingNow) {
      candidates.push({
        ...z,
        side: 'SUPPLY',
        state: isInsideZone(currentPrice, z) ? 'AT' : 'NEAR',
        distance: distanceToZone(currentPrice, z),
      });
    }
  }

  for (const z of freshDemand) {
    const touchedRecently = recentPrices.some((p) => isInsideZone(p, z) || isNearZone(p, z, PROXIMITY_THRESHOLD));
    const touchingNow = isInsideZone(currentPrice, z) || isNearZone(currentPrice, z, PROXIMITY_THRESHOLD);
    if (touchedRecently || touchingNow) {
      candidates.push({
        ...z,
        side: 'DEMAND',
        state: isInsideZone(currentPrice, z) ? 'AT' : 'NEAR',
        distance: distanceToZone(currentPrice, z),
      });
    }
  }

  if (candidates.length === 0) return null;

  const preferredSide = chochType === 'BULLISH' ? 'DEMAND' : 'SUPPLY';

  candidates.sort((a, b) => {
    if (a.state !== b.state) return a.state === 'AT' ? -1 : 1;
    const diff = a.distance - b.distance;
    if (Math.abs(diff) > 0.0001) return diff;
    if (a.side === preferredSide && b.side !== preferredSide) return -1;
    if (b.side === preferredSide && a.side !== preferredSide) return 1;
    return 0;
  });

  return candidates[0];
}

/**
 * تحلیل ناحیه برای آمار (بدون ستاپ)
 */
function analyzeZoneForStats(htfCandles) {
  if (htfCandles.length < 30) return { nearDemand: false, nearSupply: false };

  const { swingHighs, swingLows } = detectMajorSwings(htfCandles, config.HTF_MAJOR_LOOKBACK);
  const { supplyZones, demandZones } = buildZones(swingHighs, swingLows, config.HTF_MAJOR_LOOKBACK);
  const htfLastIdx = htfCandles.length - 1;
  const currentPrice = htfCandles[htfLastIdx].close;

  const freshSupply = supplyZones.filter(
    (z) => htfLastIdx - z.index <= ZONE_MAX_AGE && !isZoneMitigated(z, htfCandles, 'SUPPLY')
  );
  const freshDemand = demandZones.filter(
    (z) => htfLastIdx - z.index <= ZONE_MAX_AGE && !isZoneMitigated(z, htfCandles, 'DEMAND')
  );

  const nearDemand = freshDemand.some(
    (z) => isInsideZone(currentPrice, z) || isNearZone(currentPrice, z, PROXIMITY_THRESHOLD)
  );
  const nearSupply = freshSupply.some(
    (z) => isInsideZone(currentPrice, z) || isNearZone(currentPrice, z, PROXIMITY_THRESHOLD)
  );

  return { nearDemand, nearSupply };
}

// (بالای فایل، ثابت‌های ZONE رو دست نزن)
// const ZONE_MAX_AGE = 60;
// const ZONE_RECENT_CANDLES = 10;
// const PROXIMITY_THRESHOLD = 0.003;

// 👇 تابع رو با این جایگزین کن (پارامترهای جدید chochMaxAge و fvgMaxAge اضافه شدن)
function checkStrategy(htfCandles, ltfCandles, chochMaxAge = 6, fvgMaxAge = 8) {
  if (htfCandles.length < 30 || ltfCandles.length < 20) return null;

  // === HTF ===
  const { swingHighs: hh, swingLows: hl } = detectMajorSwings(htfCandles, config.HTF_MAJOR_LOOKBACK);
  const htfTrend = detectTrend(hh, hl);
  const { supplyZones, demandZones } = buildZones(hh, hl, config.HTF_MAJOR_LOOKBACK);

  const htfLastIdx = htfCandles.length - 1;
  const freshSupply = supplyZones.filter(
    (z) => htfLastIdx - z.index <= ZONE_MAX_AGE && !isZoneMitigated(z, htfCandles, 'SUPPLY')
  );
  const freshDemand = demandZones.filter(
    (z) => htfLastIdx - z.index <= ZONE_MAX_AGE && !isZoneMitigated(z, htfCandles, 'DEMAND')
  );

  if (freshSupply.length === 0 && freshDemand.length === 0) return null;

  // === LTF (با مقادیر پویا) ===
  const { swingHighs: lh, swingLows: ll } = detectSwings(ltfCandles, config.LTF_SWING_LOOKBACK);
  const ltfTrend = detectTrend(lh, ll);
  // 👇 اینجا از chochMaxAge استفاده می‌کنیم
  const choch = detectDirectionChangeCHoCH(ltfCandles, lh, ll, chochMaxAge);

  if (!choch || !choch.directionChanged) return null;

  const recentHTF = htfCandles.slice(-ZONE_RECENT_CANDLES - 1, -1);
  const recentPrices = recentHTF.map((c) => c.close);
  const currentPrice = htfCandles[htfLastIdx].close;

  const activeZone = pickBestZone(freshSupply, freshDemand, recentPrices, currentPrice, choch.type);
  if (!activeZone) return null;

  const fvgs = detectFVG(ltfCandles);
  const ltfLastIdx = ltfCandles.length - 1;
  // 👇 اینجا از fvgMaxAge استفاده می‌کنیم
  const freshFVGs = fvgs.filter((f) => ltfLastIdx - f.index <= fvgMaxAge);

  const expectedFVGType = choch.type === 'BULLISH' ? 'bullish' : 'bearish';
  const alignedFVG = [...freshFVGs].reverse().find((f) => f.type === expectedFVGType);

  if (!alignedFVG) return null;

  const reversal =
    (choch.type === 'BULLISH' && htfTrend === 'bearish') ||
    (choch.type === 'BEARISH' && htfTrend === 'bullish');

  const aligned =
    (choch.type === 'BULLISH' && htfTrend === 'bullish') ||
    (choch.type === 'BEARISH' && htfTrend === 'bearish');

  const setupName = buildSetupName(htfTrend, activeZone.side, choch.type);

  return [
    {
      type: 'SETUP',
      setupName,
      currentPrice,
      htfTrend,
      ltfTrend,
      zone: {
        side: activeZone.side,
        state: activeZone.state,
        top: activeZone.top,
        bottom: activeZone.bottom,
        hasFVG: fvgOverlapsZone(alignedFVG, activeZone),
        index: activeZone.index,
        timestamp: htfCandles[activeZone.index] ? htfCandles[activeZone.index].timestamp : null,
      },
      choch,
      fvg: alignedFVG,
      reversal,
      aligned,
    },
  ];
}

module.exports = { checkStrategy, analyzeZoneForStats };