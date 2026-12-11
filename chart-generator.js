// chart-generator.js
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');
const { getOHLCV } = require('./data-fetcher');

const Chart = require('chart.js/auto');
const annotationPlugin = require('chartjs-plugin-annotation');

Chart.register(annotationPlugin);

const width = 1400;
const height = 800;

const chartJSNodeCanvas = new ChartJSNodeCanvas({
  width,
  height,
  backgroundColour: '#0d1117',
});

async function generateChart(symbol, timeframe = '15m', zone = null) {
  try {
    const candles = await getOHLCV(symbol, timeframe);
    if (candles.length === 0) throw new Error('No candle data');

    // ─── نکته کلیدی: استفاده از تایم‌استمپ (عدد یکتا) به جای ساعت ───
    const labels = candles.map((c) => String(c.timestamp));

    const wickData = candles.map((c) => [c.low, c.high]);
    const bodyData = candles.map((c) => [
      Math.min(c.open, c.close),
      Math.max(c.open, c.close),
    ]);
    const bodyColors = candles.map((c) =>
      c.close >= c.open ? 'rgba(0, 200, 0, 0.9)' : 'rgba(220, 0, 0, 0.9)'
    );

    // محدوده Y
    let minPrice = Math.min(...candles.map((c) => c.low));
    let maxPrice = Math.max(...candles.map((c) => c.high));
    if (zone) {
      minPrice = Math.min(minPrice, zone.bottom);
      maxPrice = Math.max(maxPrice, zone.top);
    }
    const padding = (maxPrice - minPrice) * 0.05;
    const yMin = minPrice - padding;
    const yMax = maxPrice + padding;

    // ═══════════════════════════════════════════════════════════════
    // ساخت Annotation
    // ═══════════════════════════════════════════════════════════════
    const annotations = {};
    
    if (zone) {
      const isSupply = zone.side === 'SUPPLY';
      const zoneColor = isSupply ? 'rgba(255, 0, 0, 0.2)' : 'rgba(0, 255, 0, 0.2)';
      const borderColor = isSupply ? 'rgba(255, 0, 0, 0.9)' : 'rgba(0, 255, 0, 0.9)';

      // چون labels الان تایم‌استمپ یکتاست، دقیقاً کندل مبدأ رو پیدا می‌کنه
            // تعیین نقطه شروع دقیق بر اساس تایم‌استمپ (مطمئن‌ترین روش)
      let startLabel = labels[0];
      if (zone.timestamp) {
        startLabel = String(zone.timestamp);
      } else if (zone.index !== undefined && labels[zone.index]) {
        startLabel = labels[zone.index];
      }
      
      const endLabel = labels[labels.length - 1];

      // ۱. باکس ناحیه
      annotations.zoneBox = {
        type: 'box',
        xMin: startLabel,
        xMax: endLabel,
        yMin: zone.bottom,
        yMax: zone.top,
        backgroundColor: zoneColor,
        borderColor: borderColor,
        borderWidth: 1.5,
        label: {
          display: true,
          content: `${zone.side} ZONE`,
          color: 'white',
          backgroundColor: borderColor,
          position: 'center',
          font: { size: 11, weight: 'bold' },
        },
      };

      // ۲. خط عمودی مبدأ
      annotations.originLine = {
        type: 'line',
        xMin: startLabel,
        xMax: startLabel,
        yMin: zone.bottom,
        yMax: zone.top,
        borderColor: '#e6edf3',
        borderWidth: 2,
        borderDash: [5, 5],
        label: {
          display: true,
          content: 'Origin',
          color: '#e6edf3',
          backgroundColor: 'rgba(0,0,0,0.7)',
          position: 'start',
          font: { size: 9 }
        }
      };
    }

    // تنظیمات نمودار
    const configuration = {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Wick',
            data: wickData,
            backgroundColor: 'rgba(120, 120, 120, 0.85)',
            barPercentage: 0.08,
            categoryPercentage: 1.0,
            grouped: false,
            order: 1,
          },
          {
            label: 'Body',
            data: bodyData,
            backgroundColor: bodyColors,
            barPercentage: 0.75,
            categoryPercentage: 1.0,
            grouped: false,
            order: 2,
          },
        ],
      },
      options: {
        responsive: false,
        animation: false,
        plugins: {
          annotation: { annotations },
          legend: { display: false },
          title: {
            display: true,
            text: `${symbol} — ${timeframe}`,
            color: '#e6edf3',
            font: { size: 16, weight: 'bold' },
            padding: { top: 10, bottom: 15 },
          },
          tooltip: { enabled: false },
        },
        scales: {
          x: {
            ticks: {
              color: '#8b949e',
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 15,
              font: { size: 10 },
              // ─── این بخش، تایم‌استمپ رو به ساعت تبدیل می‌کنه تا روی نمودار نمایش داده بشه ───
              callback: function(val, index) {
                const ts = Number(this.getLabelForValue(val));
                const d = new Date(ts);
                return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
              }
            },
            grid: { display: false },
          },
          y: {
            min: yMin,
            max: yMax,
            ticks: { color: '#8b949e', font: { size: 11 } },
            grid: { color: 'rgba(139, 148, 158, 0.15)' },
          },
        },
      },
    };

    const imageBuffer = await chartJSNodeCanvas.renderToBuffer(configuration);
    return imageBuffer;
  } catch (e) {
    console.error(`⚠️ Chart failed for ${symbol}:`, e.message);
    return null;
  }
}

module.exports = { generateChart };