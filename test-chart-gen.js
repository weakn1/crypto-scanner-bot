// test-chart-gen.js
const { generateChart } = require('./chart-generator');
const fs = require('fs');

async function main() {
  console.log('⏳ Generating chart...');
  const buf = await generateChart('BTC/USDT', '15m');

  if (buf) {
    fs.writeFileSync('test-gen.png', buf);
    console.log(`✅ Saved test-gen.png (${buf.length} bytes)`);
  } else {
    console.log('❌ Failed');
  }
}

main(); 
