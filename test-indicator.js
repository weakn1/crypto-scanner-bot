const { RSI, EMA } = require('trading-signals');

const rsi = new RSI(14);
const ema = new EMA(20);

const prices = [100, 102, 101, 105, 108, 107, 110, 112, 111, 115, 118, 117, 120, 122, 121, 125, 128, 127, 130, 132];

for (const p of prices) {
  rsi.update(p);
  ema.update(p);
}

console.log('RSI:', rsi.getResult());
console.log('EMA20:', ema.getResult());