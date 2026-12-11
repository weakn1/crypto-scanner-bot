// fvg.js

/**
 * تشخیص FVG سه کندلی
 */
function detectFVG(candles) {
  const fvgs = [];

  for (let i = 2; i < candles.length; i++) {
    const c1 = candles[i - 2];
    const c3 = candles[i];

    // FVG صعودی
    if (c3.low > c1.high) {
      fvgs.push({
        type: 'bullish',
        top: c3.low,
        bottom: c1.high,
        index: i,
        mitigated: false,
      });
    }

    // FVG نزولی
    if (c3.high < c1.low) {
      fvgs.push({
        type: 'bearish',
        top: c1.low,
        bottom: c3.high,
        index: i,
        mitigated: false,
      });
    }
  }

  return fvgs;
}

module.exports = { detectFVG };