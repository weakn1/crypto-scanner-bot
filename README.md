# crypto-scanner-bot
just a crypto scanner based on ICT

A professional Telegram bot that scans top crypto pairs for Supply & Demand zones, CHoCH, and FVG setups based on Market Structure.

⚙️ Prerequisites & Installation
1. Install Node.js
You need Node.js installed on your system. Download the LTS version from nodejs.org .

2. Clone & Install
Open your terminal (or CMD) and run:

bash
git clone https://github.com/YOUR_USERNAME/crypto-scanner-bot.git
cd crypto-scanner-bot
npm install
🔑 Configuration
Step 1: Get Your Telegram Bot Token
Open Telegram and search for @BotFather .

Send /newbot and follow the steps to choose a name and username .

BotFather will give you an Access Token (looks like 123456:ABC-DEF...). Copy it .

Step 2: Get Your Chat ID
Search for @userinfobot on Telegram .

Send /start. It will reply with your numeric ID (e.g., 123456789). Copy it.

Step 3: Create the .env file
Create a file named .env in the project root folder and paste your credentials:

env
TELEGRAM_BOT_TOKEN=YOUR_TOKEN_HERE
TELEGRAM_CHAT_ID=YOUR_CHAT_ID_HERE
Note: Do not put quotes around the values.

🚀 Running the Bot
Option A: Quick Test (Temporary)
Run the bot directly to see if it works. It will stop if you close the terminal.

bash
node bot.js
Option B: Production Mode with PM2 (Recommended)
PM2 keeps the bot running in the background and restarts it if it crashes .

Install PM2 globally:

bash
npm install -g pm2
Start the bot:

bash
pm2 start bot.js --name "crypto-scanner"
Save the process list (so it restarts after a reboot):

bash
pm2 save
(Optional for Windows) To make it start on boot, use pm2-installer .

Useful PM2 Commands:

Check status: pm2 status

View logs: pm2 logs crypto-scanner

Restart: pm2 restart crypto-scanner

Stop: pm2 stop crypto-scanner

🛠 Troubleshooting
1. "Fetch Failed" or "Request Timeout" Errors
If the bot cannot connect to the exchange (KuCoin/Binance), it is likely due to network restrictions or missing proxies.

Solution A: Use a Proxy (Most Effective)
If you are using a VPN/Proxy (like Clash or V2ray), open data-fetcher.js and uncomment the proxy lines inside the new ccxt[...] block. Replace the port with your proxy port:

javascript
// httpProxy: 'http://127.0.0.1:7890',
// httpsProxy: 'http://127.0.0.1:7890',
(If you use V2rayN, the port is usually 10809).

Solution B: Increase Timeout & Retries
The bot is already configured to retry 3 times and wait 30 seconds. If errors persist, your network is completely blocked and a proxy is mandatory.

Solution C: Node.js Proxy Flag (Node 22+)
If you are on Node.js 22.21+, you can try starting the bot with the environment variable NODE_USE_ENV_PROXY=1. This forces Node's built-in fetch to respect proxy environment variables .

🧠 Customizing Strategies
The core logic is in strategy.js. You can modify the buildSetupName function or the conditions inside checkStrategy to create your own rules.

Zone Age: Change ZONE_MAX_AGE in strategy.js to filter how old a zone can be.

CHoCH/FVG Sensitivity: The bot automatically calculates this based on the timeframe you select in the Telegram UI. If you want to hardcode it, look for chochMaxAge and fvgMaxAge inside the checkStrategy function.

📄 License
This project is open-source. Use it at your own risk. Not financial advice.
