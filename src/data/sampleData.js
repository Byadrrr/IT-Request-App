/**
 * Sample OHLCV Data Generator
 * Generates realistic futures market data for testing
 */

/**
 * Generate realistic OHLCV data with configurable trend
 */
export function generateOHLCV(config = {}) {
  const {
    symbol = 'BTCUSDT',
    periods = 300,
    startPrice = 87500,
    volatility = 0.015,
    trendBias = 0.0003, // Slight bullish bias
    timeframe = '4h'
  } = config;

  const opens = [];
  const highs = [];
  const lows = [];
  const closes = [];
  const volumes = [];
  const timestamps = [];

  let price = startPrice;
  const baseVolume = symbol === 'BTCUSDT' ? 5000 : symbol === 'ES' ? 150000 : 80000;
  const now = Date.now();
  const tfMs = parseTimeframe(timeframe);

  for (let i = 0; i < periods; i++) {
    const open = price;

    // Generate realistic price movement
    const trend = trendBias * (1 + Math.sin(i / 30) * 0.5); // Cyclical trend
    const noise = (Math.random() - 0.5) * 2 * volatility;
    const momentum = i > 0 ? (closes[i - 1] - opens[i - 1]) / opens[i - 1] * 0.3 : 0;

    const change = trend + noise + momentum;
    const close = open * (1 + change);

    // High and low with realistic wicks
    const bodySize = Math.abs(close - open);
    const wickMultiplier = 0.3 + Math.random() * 1.2;
    const upperWick = bodySize * wickMultiplier * Math.random();
    const lowerWick = bodySize * wickMultiplier * Math.random();

    const high = Math.max(open, close) + upperWick;
    const low = Math.min(open, close) - lowerWick;

    // Volume with realistic patterns
    const volNoise = 0.5 + Math.random() * 1.5;
    const volSpike = Math.random() > 0.92 ? 2 + Math.random() * 3 : 1;
    const volume = Math.round(baseVolume * volNoise * volSpike);

    opens.push(Math.round(open * 100) / 100);
    highs.push(Math.round(high * 100) / 100);
    lows.push(Math.round(low * 100) / 100);
    closes.push(Math.round(close * 100) / 100);
    volumes.push(volume);
    timestamps.push(new Date(now - (periods - i) * tfMs).toISOString());

    price = close;
  }

  return {
    symbol,
    timeframe,
    periods,
    opens,
    highs,
    lows,
    closes,
    volumes,
    timestamps
  };
}

function parseTimeframe(tf) {
  const map = {
    '1m': 60000,
    '5m': 300000,
    '15m': 900000,
    '1h': 3600000,
    '4h': 14400000,
    '1d': 86400000
  };
  return map[tf] || 14400000;
}

/**
 * Preset market scenarios for testing
 */
export const SCENARIOS = {
  bullishTrend: {
    symbol: 'BTCUSDT',
    periods: 300,
    startPrice: 82000,
    volatility: 0.012,
    trendBias: 0.0008,
    timeframe: '4h'
  },
  bearishTrend: {
    symbol: 'BTCUSDT',
    periods: 300,
    startPrice: 95000,
    volatility: 0.014,
    trendBias: -0.0007,
    timeframe: '4h'
  },
  ranging: {
    symbol: 'BTCUSDT',
    periods: 300,
    startPrice: 87500,
    volatility: 0.008,
    trendBias: 0.00005,
    timeframe: '4h'
  },
  esFutures: {
    symbol: 'ES',
    periods: 300,
    startPrice: 5850,
    volatility: 0.006,
    trendBias: 0.0002,
    timeframe: '1h'
  },
  nqFutures: {
    symbol: 'NQ',
    periods: 300,
    startPrice: 20500,
    volatility: 0.008,
    trendBias: 0.0003,
    timeframe: '1h'
  },
  highVolatility: {
    symbol: 'BTCUSDT',
    periods: 300,
    startPrice: 87500,
    volatility: 0.025,
    trendBias: 0.0001,
    timeframe: '4h'
  }
};
