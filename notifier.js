// notifier.js
const { generateChart } = require('./chart-generator');

function fmt(p) {
  if (p == null) return 'N/A';
  const n = Number(p);
  if (n === 0) return '0';
  if (n >= 1000) return n.toFixed(2);
  if (n >= 1) return n.toFixed(4);
  if (n >= 0.01) return n.toFixed(6);
  return n.toExponential(4);
}

function trendName(t) {
  if (t === 'bullish') return 'BULLISH';
  if (t === 'bearish') return 'BEARISH';
  return 'NEUTRAL';
}

function zonePosition(price, zone) {
  if (price > zone.top) {
    const pct = ((price - zone.top) / zone.top) * 100;
    return `🔺 ${pct.toFixed(2)}% above zone top`;
  }
  if (price < zone.bottom) {
    const pct = ((zone.bottom - price) / zone.bottom) * 100;
    return `🔻 ${pct.toFixed(2)}% below zone bottom`;
  }
  const mid = (zone.top + zone.bottom) / 2;
  const pct = ((price - mid) / mid) * 100;
  return `📍 Inside zone (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}% from mid)`;
}

function buildSetupMessage(symbol, s) {
  const zoneName = s.zone.side === 'SUPPLY' ? 'SUPPLY' : 'DEMAND';
  const zoneEmoji = s.zone.side === 'SUPPLY' ? '🔴' : '🟢';
  const stateName = s.zone.state === 'AT' ? 'AT' : 'NEAR';

  const chochEmoji = s.choch.type === 'BULLISH' ? '⬆️' : '⬇️';
  const chochName = s.choch.type === 'BULLISH' ? 'BULLISH' : 'BEARISH';
  const chochRelation = s.reversal ? '⚡ Against HTF trend' : 'With HTF trend';

  const chochTimeStr = s.choch.candleTime
    ? new Date(s.choch.candleTime).toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
    : '—';

  const fvgName = s.fvg.type === 'bullish' ? 'BULLISH' : 'BEARISH';

  return (
    `🚨 *Setup: ${symbol}*\n\n` +
    `💰 *Live Price:* \`${fmt(s.currentPrice)}\`\n\n` +
    `📦 *Zone (HTF ${s.htfTimeframe || '15m'} — ${zoneName}):* ${zoneEmoji} ${stateName}\n` +
    `   Range: \`${fmt(s.zone.bottom)} - ${fmt(s.zone.top)}\`\n` +
    `   Position: ${zonePosition(s.currentPrice, s.zone)}\n\n` +
    `📈 *HTF Trend:* \`${trendName(s.htfTrend)}\`\n` +
    `📉 *LTF Trend:* \`${trendName(s.ltfTrend)}\`\n\n` +
    `${chochEmoji} *CHoCH (${s.ltfTimeframe || '3m'}):* \`${chochName}\` — ${chochRelation}\n` +
    `   💥 Break Price: \`${fmt(s.choch.breakPrice)}\`\n` +
    `   ⏰ Time: \`${chochTimeStr}\` (${s.choch.age} candles ago)\n\n` +
    `📐 *FVG (${s.ltfTimeframe || '3m'}):* \`${fvgName}\` — ✅ Aligned\n` +
    `   Range: \`${fmt(s.fvg.bottom)} - ${fmt(s.fvg.top)}\`\n\n` +
    `💡 *Setup:* ${s.setupName}`
  );
}

async function sendAlert(bot, chatId, symbol, signal) {
  if (signal.type !== 'SETUP') return;

  const message = buildSetupMessage(symbol, signal);

  try {
    await bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
    console.log(`📨 Setup sent: ${symbol} (${signal.setupName})`);
  } catch (e) {
    console.error(`❌ Send error (${symbol}):`, e.message);
    return;
  }

  try {
    const chartBuffer = await generateChart(symbol, signal.htfTimeframe || '15m', signal.zone);
    if (chartBuffer) {
      await bot.sendPhoto(chatId, chartBuffer, {
        caption: `📊 ${symbol} — ${signal.setupName}\n📈 Chart based on HTF: ${signal.htfTimeframe || '15m'}`,
      });
      console.log(`🖼 Chart sent: ${symbol}`);
    }
  } catch (e) {
    console.warn(`⚠️ Chart send failed for ${symbol}:`, e.message);
  }
}

module.exports = { sendAlert };