// market-structure.js

function detectSwings(candles, lookback = 5) {
  const swingHighs = [];
  const swingLows = [];

  for (let i = lookback; i < candles.length - lookback; i++) {
    let isSwingHigh = true;
    let isSwingLow = true;

    for (let j = 1; j <= lookback; j++) {
      if (candles[i].high <= candles[i - j].high || candles[i].high <= candles[i + j].high) isSwingHigh = false;
      if (candles[i].low >= candles[i - j].low || candles[i].low >= candles[i + j].low) isSwingLow = false;
    }

    if (isSwingHigh) swingHighs.push({ index: i, price: candles[i].high, candle: candles[i] });
    if (isSwingLow) swingLows.push({ index: i, price: candles[i].low, candle: candles[i] });
  }

  return { swingHighs, swingLows };
}

// سوئینگ‌های major برای HTF (lookback بزرگ‌تر = نواحی مهم‌تر)
function detectMajorSwings(candles, lookback = 8) {
  return detectSwings(candles, lookback);
}

function detectTrend(swingHighs, swingLows) {
  if (swingHighs.length < 2 || swingLows.length < 2) return 'neutral';
  const h = swingHighs.slice(-2);
  const l = swingLows.slice(-2);
  const hh = h[1].price > h[0].price;
  const hl = l[1].price > l[0].price;
  const lh = h[1].price < h[0].price;
  const ll = l[1].price < l[0].price;
  if (hh && hl) return 'bullish';
  if (lh && ll) return 'bearish';
  return 'neutral';
}

function buildZones(swingHighs, swingLows, lookback = 5) {
  const supplyZones = [];
  const demandZones = [];

  for (const high of swingHighs) {
    // ناحیه عرضه از سایه بالایی تا سایه پایینی کندل سوئینگ
    const zoneTop = high.candle.high;
    const zoneBottom = high.candle.low;
    if (zoneTop > zoneBottom) {
      supplyZones.push({ top: zoneTop, bottom: zoneBottom, index: high.index, lookback });
    }
  }

  for (const low of swingLows) {
    // ناحیه تقاضا از سایه بالایی تا سایه پایینی کندل سوئینگ
    const zoneTop = low.candle.high;
    const zoneBottom = low.candle.low;
    if (zoneTop > zoneBottom) {
      demandZones.push({ top: zoneTop, bottom: zoneBottom, index: low.index, lookback });
    }
  }

  return { supplyZones, demandZones };
}
/**
 * آیا ناحیه «مصرف شده» (mitigated) است؟
 * - شروع چک از بعد از دورهٔ تأیید سوئینگ (lookback)
 * - فقط اگر بدنه یا بستهٔ کندل داخل/فراتر از ناحیه رفته باشد
 */
function isZoneMitigated(zone, candles, side) {
  const lookback = zone.lookback || 5;
  const startIdx = zone.index + lookback + 2;
  if (startIdx >= candles.length) return false;

  const buffer = (zone.top - zone.bottom) * 0.15;

  for (let i = startIdx; i < candles.length; i++) {
    const c = candles[i];
    const bodyLow = Math.min(c.open, c.close);
    const bodyHigh = Math.max(c.open, c.close);

    if (side === 'SUPPLY') {
      // شکست کامل: بستهٔ کندل بالای سقف ناحیه
      if (c.close > zone.top) return true;
      // بدنهٔ کندل به‌طور معنادار داخل ناحیه رفته
      if (bodyHigh > zone.bottom + buffer && bodyLow < zone.top) return true;
    } else {
      // شکست کامل: بستهٔ کندل پایین کف ناحیه
      if (c.close < zone.bottom) return true;
      if (bodyLow < zone.top - buffer && bodyHigh > zone.bottom) return true;
    }
  }
  return false;
}

/**
 * CHoCH با تغییر جهت واقعی
 * BULLISH: ساختار قبلی lower-highs بود (نزولی) و حالا شکست صعودی
 * BEARISH: ساختار قبلی higher-lows بود (صعودی) و حالا شکست نزولی
 */
function detectDirectionChangeCHoCH(candles, swingHighs, swingLows, maxAge = 6) {
  const lastIdx = candles.length - 1;
  let best = null;

  // === BULLISH (تغییر جهت از نزولی به صعودی) ===
  for (let k = 0; k < swingHighs.length; k++) {
    const sh = swingHighs[k];
    if (sh.index >= lastIdx - 1) continue;

    for (let j = sh.index + 1; j <= lastIdx; j++) {
      if (candles[j].close > sh.price) {
        const age = lastIdx - j;
        if (age > maxAge) break;

        // سوئینگ‌های قبلی باید HIGHER باشد (lower-high = ساختار نزولی)
        let prevSH = null;
        for (let m = k - 1; m >= 0; m--) {
          if (swingHighs[m].index < sh.index) { prevSH = swingHighs[m]; break; }
        }

        if (prevSH && prevSH.price > sh.price) {
          if (!best || age < best.age) {
            best = {
              type: 'BULLISH',
              breakPrice: sh.price,
              closePrice: candles[j].close,
              candleIndex: j,
              candleTime: candles[j].timestamp,
              age,
              directionChanged: true,
            };
          }
        }
        break;
      }
    }
  }

  // === BEARISH (تغییر جهت از صعودی به نزولی) ===
  for (let k = 0; k < swingLows.length; k++) {
    const sl = swingLows[k];
    if (sl.index >= lastIdx - 1) continue;

    for (let j = sl.index + 1; j <= lastIdx; j++) {
      if (candles[j].close < sl.price) {
        const age = lastIdx - j;
        if (age > maxAge) break;

        // سوئینگ‌های قبلی باید LOWER باشد (higher-low = ساختار صعودی)
        let prevSL = null;
        for (let m = k - 1; m >= 0; m--) {
          if (swingLows[m].index < sl.index) { prevSL = swingLows[m]; break; }
        }

        if (prevSL && prevSL.price < sl.price) {
          if (!best || age < best.age) {
            best = {
              type: 'BEARISH',
              breakPrice: sl.price,
              closePrice: candles[j].close,
              candleIndex: j,
              candleTime: candles[j].timestamp,
              age,
              directionChanged: true,
            };
          }
        }
        break;
      }
    }
  }

  return best;
}

module.exports = {
  detectSwings,
  detectMajorSwings,
  detectTrend,
  buildZones,
  isZoneMitigated,
  detectDirectionChangeCHoCH,
};