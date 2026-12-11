# Crypto Scanner Bot (SMC Structure)

A professional Telegram bot that scans top crypto pairs for Supply & Demand zones, CHoCH, and FVG setups based on Market Structure. It sends both text signals and generated Candlestick charts.
![Crypto Scanner Bot](https://raw.githubusercontent.com/weakn1/crypto-scanner-bot/f5d4a75d8aa7821ca199f098e8cf9fa480de8dad/c-scanner1.jpg)
## ⚠️ System Requirements & Native Dependencies

This project uses `chartjs-node-canvas` to generate chart images, which relies on the native `canvas` library. You **must** have the following installed on your system before running `npm install`:

*   **Node.js v18 or higher** (v20+ recommended). Download from [nodejs.org](https://nodejs.org).
*   **Python** (v3.x). Download from [python.org](https://www.python.org/downloads/). *(Ensure "Add Python to PATH" is checked during installation)*.
*   **C++ Build Tools (Windows Only):** 
    *   Download and install **Visual Studio Build Tools** from [visualstudio.microsoft.com](https://visualstudio.microsoft.com/visual-cpp-build-tools/).
    *   During installation, select the **"Desktop development with C++"** workload.
    *   *(If you are on Mac/Linux, you just need `build-essential` or Xcode Command Line Tools).*

## ⚙️ Installation

1.  **Clone the repository:**
    git clone https://github.com/YOUR_USERNAME/crypto-scanner-bot.git
    cd crypto-scanner-bot

2.  **Install NPM dependencies:**
    npm install
    *(This will install `ccxt`, `node-telegram-bot-api`, `chartjs-node-canvas`, `chart.js`, `chartjs-plugin-annotation`, and `dotenv`)*.

## 🔑 Configuration

### Step 1: Get Your Telegram Bot Token
1. Open Telegram and search for **@BotFather**.
2. Send /newbot and follow the steps.
3. Copy the **Access Token** generated.

### Step 2: Get Your Chat ID
1. Search for **@userinfobot** on Telegram.
2. Send /start. Copy the numeric **ID** it replies with.

### Step 3: Create the `.env` file
Create a file named `.env` in the root folder and paste your credentials:

TELEGRAM_BOT_TOKEN=YOUR_TOKEN_HERE
TELEGRAM_CHAT_ID=YOUR_CHAT_ID_HERE

### Step 4: Network Settings (CRITICAL for Iran users)
By default, Telegram API is blocked in some regions (like Iran). We handle this using a **Cloudflare Worker** proxy. 

1.  Open `bot.js`.
2.  Find this line:
    const PROXY_URL = 'https://somethingtelegram.sixpatheyez.workers.dev';

3.  **If you have a VPN running on your PC:**
    *   Delete this line entirely, and remove `baseApiUrl: PROXY_URL` from the `new TelegramBot(...)` configuration.
4.  **If you do NOT have a VPN (or want to host it on a server):**
    *   You must create your own free Cloudflare Worker.
    *   Go to Cloudflare -> Workers & Pages -> Create Worker.
    *   Paste this code and deploy:

        export default {
          async fetch(request) {
            const url = new URL(request.url);
            const telegramUrl = `https://api.telegram.org${url.pathname}${url.search}`;
            return fetch(telegramUrl, {
              method: request.method,
              headers: request.headers,
              body: request.method !== "GET" ? request.body : undefined,
            });
          },
        };

    *   Replace `PROXY_URL` in `bot.js` with your new Worker URL.

## 🚀 Running the Bot

### Option A: Quick Test
node bot.js

### Option B: Production Mode with PM2 (Recommended)
PM2 keeps the bot alive 24/7 and restarts it if it crashes.

1.  Install PM2:
    npm install -g pm2

2.  Start the bot:
    pm2 start bot.js --name "crypto-scanner"

3.  Save the process list:
    pm2 save

**Useful PM2 Commands:**
*   pm2 status (Check if running)
*   pm2 logs crypto-scanner (View real-time logs)
*   pm2 restart crypto-scanner (Restart after code changes)
*   pm2 stop crypto-scanner (Stop the bot)

## 🛠 Troubleshooting

### 1. "Fetch Failed" or "Request Timeout"
The bot relies on the exchange API (KuCoin/Binance). If your network blocks them:
*   Open `data-fetcher.js`.
*   Uncomment the proxy lines and set your local VPN/Proxy port:

    httpProxy: 'http://127.0.0.1:YOUR_PORT',
    httpsProxy: 'http://127.0.0.1:YOUR_PORT',

### 2. Chart Image Generation Fails
If you see errors like `canvas.node is not defined`, you did not install the **C++ Build Tools** mentioned in the System Requirements. You must install Visual Studio C++ Build Tools and Python, then delete `node_modules` and run `npm install` again.

## 🧠 Customizing Strategies

The core logic is in `strategy.js`. You can modify the `buildSetupName` function or the conditions inside `checkStrategy` to create your own rules.

*   **Zone Age:** Change `ZONE_MAX_AGE` in `strategy.js` to filter how old a zone can be.
*   **CHoCH/FVG Sensitivity:** Look for `chochMaxAge` and `fvgMaxAge` inside the `checkStrategy` function.
*   **Add New Indicators:** You can import `RSI` or `MACD` from the `trading-signals` library (already installed) and add them to the `checkStrategy` function.




---

## 📬 Contact & Support

If you have any questions, need help setting up the bot, or want to report a bug, feel free to reach out:

*   **Telegram:** [@thetwlv](https://t.me/thetwlv)

## ☕ Support the Project

If you find this project useful and want to support its development, you can send **SOL (Solana)** to the address below. Your support is greatly appreciated!

**Solana Wallet Address:**
CJtVghs1LVJre96gPGEUuTinVTCytc6FpvwBwHZ5ee7S
