// check-api.js
try {
  const lib = require('@neabyte/chart-to-image');
  console.log('✅ Exports:', Object.keys(lib));
} catch (e) {
  console.error('❌ Error:', e.message);
}