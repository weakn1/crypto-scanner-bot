// bot.js
require('dotenv').config();
const { TelegramBot } = require('node-telegram-bot-api');
const { getTopSymbols, getOHLCV } = require('./data-fetcher');
const { checkStrategy, analyzeZoneForStats } = require('./strategy');
const { sendAlert } = require('./notifier');

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const PROXY_URL = 'https://somethingtelegram.sixpatheyez.workers.dev'; // Your Cloudflare Worker URL

const bot = new TelegramBot(TOKEN, { polling: true, baseApiUrl: PROXY_URL });

// ═══════════════════════════════════════════════════════════════
// Default State
// ═══════════════════════════════════════════════════════════════
const state = {
  htf: '15m',
  ltf: '3m',
  intervalMin: 5,
  isRunning: false,
  timeoutId: null,
  alerted: {},
};

// ═══════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════
function getTfMinutes(tf) {
  if (tf.endsWith('m')) return parseInt(tf) || 15;
  if (tf.endsWith('h')) return (parseInt(tf) || 1) * 60;
  return 15;
}

function getMainReplyKeyboard() {
  return {
    reply_markup: {
      keyboard: [
        [{ text: state.isRunning ? '⏹ Stop Scanner' : '▶️ Start Scanner' }],
        [{ text: '⚙️ Set HTF (Higher)' }, { text: '⚙️ Set LTF (Lower)' }],
        [{ text: '⏱ Scan Interval' }, { text: '📊 Bot Status' }],
      ],
      resize_keyboard: true,
      persistent: true,
    },
  };
}

// ═══════════════════════════════════════════════════════════════
// Scanner Logic
// ═══════════════════════════════════════════════════════════════
async function runScan() {
  if (!state.isRunning) return;

  console.log(`\n🔍 [Auto Scan] Starting with HTF=${state.htf}, LTF=${state.ltf}...`);

  try {
    const symbols = await getTopSymbols();
    const stats = { total: symbols.length, nearDemand: 0, nearSupply: 0, setups: 0 };

    const ltfMin = getTfMinutes(state.ltf);
    const chochMaxAge = Math.max(2, Math.round(30 / ltfMin));
    const fvgMaxAge = Math.max(3, Math.round(45 / ltfMin));

    for (const symbol of symbols) {
      if (!state.isRunning) break;

      try {
        const htfCandles = await getOHLCV(symbol, state.htf);
        const ltfCandles = await getOHLCV(symbol, state.ltf);

        const zoneStats = analyzeZoneForStats(htfCandles);
        if (zoneStats.nearDemand) stats.nearDemand++;
        if (zoneStats.nearSupply) stats.nearSupply++;

        const signals = checkStrategy(htfCandles, ltfCandles, chochMaxAge, fvgMaxAge);

        if (signals && signals.length > 0) {
          for (const signal of signals) {
            signal.htfTimeframe = state.htf;
            signal.ltfTimeframe = state.ltf;

            const key = `${symbol}-${signal.zone.side}-${signal.choch.candleTime}`;
            if (state.alerted[key]) continue;
            state.alerted[key] = true;

            await sendAlert(bot, CHAT_ID, symbol, signal);
            stats.setups++;
          }
        }
      } catch (e) {
        // Ignore network errors for individual symbols
      }
    }

    const summary =
      `📊 *Scan Summary* (${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })})\n\n` +
      `🔍 Scanned: *${stats.total}* pairs\n` +
      `🟢 Near Demand (Support): *${stats.nearDemand}*\n` +
      `🔴 Near Supply (Resistance): *${stats.nearSupply}*\n` +
      `⚡ Valid Setups: *${stats.setups}*`;

    bot.sendMessage(CHAT_ID, summary, { parse_mode: 'Markdown' });
    console.log(`✅ [Auto Scan] Completed. ${stats.setups} setups.`);
  } catch (error) {
    console.error('❌ Scan error:', error.message);
    bot.sendMessage(CHAT_ID, `❌ Scan error: ${error.message}`);
  }

  if (state.isRunning) {
    state.timeoutId = setTimeout(runScan, state.intervalMin * 60 * 1000);
  }
}

// ═══════════════════════════════════════════════════════════════
// Text Commands (Reply Keyboard)
// ═══════════════════════════════════════════════════════════════
bot.onText(/\/start/, (msg) => {
  if (msg.chat.id.toString() !== CHAT_ID) {
    bot.sendMessage(msg.chat.id, '⛔️ Access denied.');
    return;
  }
  bot.sendMessage(msg.chat.id, '🤖 *Scanner Control Panel*\nUse the buttons below:', {
    parse_mode: 'Markdown',
    ...getMainReplyKeyboard(),
  });
});

bot.on('message', (msg) => {
  if (msg.chat.id.toString() !== CHAT_ID) return;
  const text = msg.text;

  if (text === '▶️ Start Scanner' || text === '⏹ Stop Scanner') {
    state.isRunning = !state.isRunning;
    if (state.isRunning) {
      bot.sendMessage(msg.chat.id, '▶️ Scanner started!', getMainReplyKeyboard());
      runScan();
    } else {
      clearTimeout(state.timeoutId);
      bot.sendMessage(msg.chat.id, '⏹ Scanner stopped.', getMainReplyKeyboard());
    }
  } else if (text === '⚙️ Set HTF (Higher)') {
    bot.sendMessage(msg.chat.id, `Current HTF: *${state.htf}*\nChoose an option:`, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: '15m', callback_data: 'set_htf_15m' }, { text: '1h', callback_data: 'set_htf_1h' }, { text: '4h', callback_data: 'set_htf_4h' }],
        ],
      },
    });
  } else if (text === '⚙️ Set LTF (Lower)') {
    bot.sendMessage(msg.chat.id, `Current LTF: *${state.ltf}*\nChoose an option:`, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: '1m', callback_data: 'set_ltf_1m' }, { text: '3m', callback_data: 'set_ltf_3m' }, { text: '5m', callback_data: 'set_ltf_5m' }, { text: '15m', callback_data: 'set_ltf_15m' }],
        ],
      },
    });
  } else if (text === '⏱ Scan Interval') {
    bot.sendMessage(msg.chat.id, `Current interval: *${state.intervalMin} min*\nChoose an option:`, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: '1m', callback_data: 'set_int_1' }, { text: '5m', callback_data: 'set_int_5' }, { text: '15m', callback_data: 'set_int_15' }, { text: '30m', callback_data: 'set_int_30' }],
        ],
      },
    });
  } else if (text === '📊 Bot Status') {
    const statusText =
      `📊 *Bot Status*\n\n` +
      `Status: ${state.isRunning ? '🟢 Running' : '🔴 Stopped'}\n` +
      `HTF: \`${state.htf}\` | LTF: \`${state.ltf}\`\n` +
      `Scan Interval: \`${state.intervalMin} min\``;
    bot.sendMessage(msg.chat.id, statusText, { parse_mode: 'Markdown' });
  }
});

// ═══════════════════════════════════════════════════════════════
// Inline Buttons (Value Selection)
// ═══════════════════════════════════════════════════════════════
bot.on('callback_query', async (query) => {
  const chatId = query.message.chat.id;
  const msgId = query.message.message_id;
  const data = query.data;

  if (chatId.toString() !== CHAT_ID) return;

  if (data.startsWith('set_htf_')) {
    state.htf = data.replace('set_htf_', '');
    state.alerted = {};
    bot.editMessageText(`✅ HTF changed to *${state.htf}*.`, { chat_id: chatId, message_id: msgId, parse_mode: 'Markdown' });
    bot.sendMessage(chatId, 'Ready.', getMainReplyKeyboard());
    if (state.isRunning) { clearTimeout(state.timeoutId); runScan(); }
  } else if (data.startsWith('set_ltf_')) {
    state.ltf = data.replace('set_ltf_', '');
    state.alerted = {};
    bot.editMessageText(`✅ LTF changed to *${state.ltf}*.`, { chat_id: chatId, message_id: msgId, parse_mode: 'Markdown' });
    bot.sendMessage(chatId, 'Ready.', getMainReplyKeyboard());
    if (state.isRunning) { clearTimeout(state.timeoutId); runScan(); }
  } else if (data.startsWith('set_int_')) {
    state.intervalMin = parseInt(data.replace('set_int_', ''));
    state.alerted = {};
    bot.editMessageText(`✅ Scan interval changed to *${state.intervalMin} min*.`, { chat_id: chatId, message_id: msgId, parse_mode: 'Markdown' });
    bot.sendMessage(chatId, 'Ready.', getMainReplyKeyboard());
    if (state.isRunning) {
      clearTimeout(state.timeoutId);
      state.timeoutId = setTimeout(runScan, state.intervalMin * 60 * 1000);
    }
  }

  bot.answerCallbackQuery(query.id);
});

console.log('🤖 Bot controller started. Send /start in Telegram.');