// data-fetcher.js
const ccxt = require('ccxt');
const config = require('./config');

// ═══════════════════════════════════════════════════════════════
// تنظیمات صرافی (بهبودیافته برای جلوگیری از Timeout)
// ═══════════════════════════════════════════════════════════════
const exchange = new ccxt[config.EXCHANGE]({
  enableRateLimit: true,
  timeout: 30000, // 👈 افزایش زمان انتظار به ۳۰ ثانیه (قبلاً ۱۰ ثانیه بود)
  options: {
    defaultType: 'spot', // 👈 اجبار به استفاده از بازار اسپات (جلوگیری از خطای Futures)
  },
  
  // 👇 اگر از VPN یا پروکسی (مثل Clash، V2ray و...) استفاده می‌کنی، 
  // کامنت (//) را از دو خط زیر بردار و پورت پروکسی خودت را جایگزین 7890 کن:
  
  // httpProxy: 'http://127.0.0.1:7890',
  // httpsProxy: 'http://127.0.0.1:7890',
});

// ═══════════════════════════════════════════════════════════════
// دریافت لیست ارزهای برتر (فیلتر استیبل‌کوین‌ها)
// ═══════════════════════════════════════════════════════════════
async function getTopSymbols() {
  await exchange.loadMarkets();
  const tickers = await exchange.fetchTickers();

  const STABLES = ['USDC', 'USDT', 'DAI', 'BUSD', 'TUSD', 'FDUSD', 'USDD', 'USDE', 'PYUSD', 'FRAX', 'LUSD'];

  const pairs = Object.entries(tickers)
    .filter(([symbol, t]) => {
      if (!symbol.endsWith('/' + config.QUOTE)) return false;
      if (!t.quoteVolume) return false;
      const base = symbol.split('/')[0];
      if (STABLES.includes(base)) return false;
      return true;
    })
    .map(([symbol, t]) => ({ symbol, volume: t.quoteVolume }))
    .sort((a, b) => b.volume - a.volume)
    .slice(0, config.TOP_N);

  return pairs.map((p) => p.symbol);
}

// ═══════════════════════════════════════════════════════════════
// دریافت کندل‌ها با سیستم "تلاش مجدد" (Retry)
// ═══════════════════════════════════════════════════════════════
async function getOHLCV(symbol, timeframe) {
  const tf = timeframe || config.LTF_TIMEFRAME;
  const maxRetries = 3; // حداکثر ۳ بار تلاش مجدد
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const raw = await exchange.fetchOHLCV(symbol, tf, undefined, config.CANDLE_LIMIT);
      return raw.map(([ts, open, high, low, close, volume]) => ({
        timestamp: ts, open, high, low, close, volume,
      }));
    } catch (e) {
      lastError = e;
      
      // فقط برای خطاهای شبکه‌ای یا Timeout دوباره تلاش کن
      if (e instanceof ccxt.NetworkError || e instanceof ccxt.RequestTimeout) {
        console.warn(`[تلاش ${attempt}/${maxRetries}] ${symbol} (${tf}) شکست خورد: ${e.message}. تلاش دوباره...`);
        // قبل از تلاش بعدی کمی صبر کن (۲ ثانیه، ۴ ثانیه، ۶ ثانیه)
        await new Promise((r) => setTimeout(r, 2000 * attempt)); 
      } else {
        // برای خطاهای دیگر (مثل نامعتبر بودن نماد)، مستقیم خطا بده
        throw e; 
      }
    }
  }
  
  // اگر بعد از ۳ بار باز هم موفق نشد
  throw lastError;
}

// ═══════════════════════════════════════════════════════════════
// دریافت قیمت لحظه‌ای
// ═══════════════════════════════════════════════════════════════
async function getLivePrice(symbol) {
  try {
    const ticker = await exchange.fetchTicker(symbol);
    return ticker.last;
  } catch (e) {
    return null; // اگر قیمت لحظه‌ای نیامد، null برگردان تا برنامه کرش نکند
  }
}

module.exports = { getTopSymbols, getOHLCV, getLivePrice };