/**
 * Supply & Demand Zone Identification
 * Identifies institutional order blocks and imbalance zones
 */

/**
 * Identify Supply Zones (areas where selling pressure originated)
 * Characteristics: Strong bearish candle after consolidation/rally
 */
export function identifySupplyZones(opens, highs, lows, closes, volumes) {
  const zones = [];
  const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;

  for (let i = 2; i < closes.length - 1; i++) {
    const bodySize = Math.abs(closes[i] - opens[i]);
    const candleRange = highs[i] - lows[i];
    const isBearish = closes[i] < opens[i];

    // Strong bearish candle with above-average volume
    if (isBearish && bodySize > candleRange * 0.6 && volumes[i] > avgVolume * 1.3) {
      // Check if price dropped significantly after this candle
      let dropConfirmed = false;
      const dropThreshold = bodySize * 0.5;

      for (let j = i + 1; j < Math.min(i + 5, closes.length); j++) {
        if (closes[j] < closes[i] - dropThreshold) {
          dropConfirmed = true;
          break;
        }
      }

      if (dropConfirmed) {
        // Zone is the body of the supply candle
        const zoneHigh = Math.max(opens[i], closes[i]);
        const zoneLow = Math.min(opens[i], closes[i]);

        // Check if zone has been tested (price returned to it)
        let tests = 0;
        let broken = false;
        for (let j = i + 1; j < closes.length; j++) {
          if (highs[j] >= zoneLow && highs[j] <= zoneHigh) tests++;
          if (closes[j] > zoneHigh) { broken = true; break; }
        }

        if (!broken) {
          zones.push({
            type: 'supply',
            high: Math.round(zoneHigh * 100) / 100,
            low: Math.round(zoneLow * 100) / 100,
            midpoint: Math.round(((zoneHigh + zoneLow) / 2) * 100) / 100,
            strength: calculateZoneStrength(bodySize, candleRange, volumes[i], avgVolume, tests),
            tests,
            fresh: tests === 0,
            index: i,
            volumeRatio: Math.round((volumes[i] / avgVolume) * 100) / 100
          });
        }
      }
    }
  }

  // Return strongest zones, sorted by proximity to current price
  return zones
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 5);
}

/**
 * Identify Demand Zones (areas where buying pressure originated)
 * Characteristics: Strong bullish candle after consolidation/decline
 */
export function identifyDemandZones(opens, highs, lows, closes, volumes) {
  const zones = [];
  const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;

  for (let i = 2; i < closes.length - 1; i++) {
    const bodySize = Math.abs(closes[i] - opens[i]);
    const candleRange = highs[i] - lows[i];
    const isBullish = closes[i] > opens[i];

    // Strong bullish candle with above-average volume
    if (isBullish && bodySize > candleRange * 0.6 && volumes[i] > avgVolume * 1.3) {
      // Check if price rallied significantly after this candle
      let rallyConfirmed = false;
      const rallyThreshold = bodySize * 0.5;

      for (let j = i + 1; j < Math.min(i + 5, closes.length); j++) {
        if (closes[j] > closes[i] + rallyThreshold) {
          rallyConfirmed = true;
          break;
        }
      }

      if (rallyConfirmed) {
        const zoneHigh = Math.max(opens[i], closes[i]);
        const zoneLow = Math.min(opens[i], closes[i]);

        let tests = 0;
        let broken = false;
        for (let j = i + 1; j < closes.length; j++) {
          if (lows[j] <= zoneHigh && lows[j] >= zoneLow) tests++;
          if (closes[j] < zoneLow) { broken = true; break; }
        }

        if (!broken) {
          zones.push({
            type: 'demand',
            high: Math.round(zoneHigh * 100) / 100,
            low: Math.round(zoneLow * 100) / 100,
            midpoint: Math.round(((zoneHigh + zoneLow) / 2) * 100) / 100,
            strength: calculateZoneStrength(bodySize, candleRange, volumes[i], avgVolume, tests),
            tests,
            fresh: tests === 0,
            index: i,
            volumeRatio: Math.round((volumes[i] / avgVolume) * 100) / 100
          });
        }
      }
    }
  }

  return zones
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 5);
}

/**
 * Calculate zone strength score (1-10)
 */
function calculateZoneStrength(bodySize, candleRange, volume, avgVolume, tests) {
  let score = 0;

  // Body-to-range ratio (strong candle = higher score)
  const bodyRatio = bodySize / candleRange;
  score += bodyRatio * 3;

  // Volume significance
  const volRatio = volume / avgVolume;
  if (volRatio > 3) score += 3;
  else if (volRatio > 2) score += 2;
  else if (volRatio > 1.5) score += 1.5;
  else score += 1;

  // Freshness bonus (untested zones are stronger)
  if (tests === 0) score += 2;
  else if (tests === 1) score += 1;
  else score -= tests * 0.5;

  return Math.round(Math.min(Math.max(score, 1), 10) * 10) / 10;
}

/**
 * Identify Fair Value Gaps (FVG) / Imbalance Zones
 * Three-candle pattern where middle candle creates a gap
 */
export function identifyFVG(highs, lows, closes) {
  const bullishFVG = [];
  const bearishFVG = [];

  for (let i = 2; i < closes.length; i++) {
    // Bullish FVG: candle 3's low > candle 1's high
    if (lows[i] > highs[i - 2]) {
      const gapSize = lows[i] - highs[i - 2];
      const midPrice = (lows[i] + highs[i - 2]) / 2;

      // Check if FVG has been filled
      let filled = false;
      for (let j = i + 1; j < closes.length; j++) {
        if (lows[j] <= highs[i - 2]) { filled = true; break; }
      }

      if (!filled) {
        bullishFVG.push({
          type: 'bullish_fvg',
          high: Math.round(lows[i] * 100) / 100,
          low: Math.round(highs[i - 2] * 100) / 100,
          midpoint: Math.round(midPrice * 100) / 100,
          gapSize: Math.round(gapSize * 100) / 100,
          index: i,
          filled: false
        });
      }
    }

    // Bearish FVG: candle 3's high < candle 1's low
    if (highs[i] < lows[i - 2]) {
      const gapSize = lows[i - 2] - highs[i];
      const midPrice = (lows[i - 2] + highs[i]) / 2;

      let filled = false;
      for (let j = i + 1; j < closes.length; j++) {
        if (highs[j] >= lows[i - 2]) { filled = true; break; }
      }

      if (!filled) {
        bearishFVG.push({
          type: 'bearish_fvg',
          high: Math.round(lows[i - 2] * 100) / 100,
          low: Math.round(highs[i] * 100) / 100,
          midpoint: Math.round(midPrice * 100) / 100,
          gapSize: Math.round(gapSize * 100) / 100,
          index: i,
          filled: false
        });
      }
    }
  }

  return {
    bullishFVG: bullishFVG.slice(-5),
    bearishFVG: bearishFVG.slice(-5)
  };
}

/**
 * Combined Supply/Demand analysis
 */
export function analyzeSupplyDemand(opens, highs, lows, closes, volumes) {
  const supplyZones = identifySupplyZones(opens, highs, lows, closes, volumes);
  const demandZones = identifyDemandZones(opens, highs, lows, closes, volumes);
  const fvg = identifyFVG(highs, lows, closes);

  const currentPrice = closes[closes.length - 1];

  // Find nearest zones
  const nearestSupply = supplyZones
    .filter(z => z.low > currentPrice)
    .sort((a, b) => a.low - b.low)[0] || null;

  const nearestDemand = demandZones
    .filter(z => z.high < currentPrice)
    .sort((a, b) => b.high - a.high)[0] || null;

  return {
    supplyZones,
    demandZones,
    fvg,
    nearestSupply,
    nearestDemand,
    currentPrice
  };
}
