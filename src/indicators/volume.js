/**
 * Volume-Based Indicators
 * OBV, VWAP, Volume Profile, CMF
 */

import { sma } from './movingAverages.js';

/**
 * On-Balance Volume (OBV)
 */
export function obv(closes, volumes) {
  const result = [0];
  for (let i = 1; i < closes.length; i++) {
    if (closes[i] > closes[i - 1]) {
      result.push(result[i - 1] + volumes[i]);
    } else if (closes[i] < closes[i - 1]) {
      result.push(result[i - 1] - volumes[i]);
    } else {
      result.push(result[i - 1]);
    }
  }
  return result;
}

/**
 * Volume Weighted Average Price (VWAP)
 * Resets each session (assumes data is intraday)
 */
export function vwap(highs, lows, closes, volumes) {
  const result = [];
  let cumulativePV = 0;
  let cumulativeVol = 0;

  for (let i = 0; i < closes.length; i++) {
    const typicalPrice = (highs[i] + lows[i] + closes[i]) / 3;
    cumulativePV += typicalPrice * volumes[i];
    cumulativeVol += volumes[i];
    result.push(cumulativeVol > 0 ? cumulativePV / cumulativeVol : typicalPrice);
  }

  return result;
}

/**
 * Chaikin Money Flow (CMF)
 */
export function cmf(highs, lows, closes, volumes, period = 20) {
  const result = [];
  const mfv = []; // Money Flow Volume

  for (let i = 0; i < closes.length; i++) {
    const range = highs[i] - lows[i];
    const clv = range === 0 ? 0 : ((closes[i] - lows[i]) - (highs[i] - closes[i])) / range;
    mfv.push(clv * volumes[i]);
  }

  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) {
      result.push(null);
      continue;
    }
    const mfvSum = mfv.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
    const volSum = volumes.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
    result.push(volSum === 0 ? 0 : mfvSum / volSum);
  }

  return result;
}

/**
 * Volume Profile — Price levels with highest volume concentration
 */
export function volumeProfile(highs, lows, closes, volumes, bins = 24) {
  const allPrices = [...highs, ...lows];
  const minPrice = Math.min(...allPrices);
  const maxPrice = Math.max(...allPrices);
  const range = maxPrice - minPrice;
  const binSize = range / bins;

  const profile = [];
  for (let b = 0; b < bins; b++) {
    profile.push({
      priceFrom: minPrice + b * binSize,
      priceTo: minPrice + (b + 1) * binSize,
      priceMid: minPrice + (b + 0.5) * binSize,
      volume: 0,
      buyVolume: 0,
      sellVolume: 0
    });
  }

  for (let i = 0; i < closes.length; i++) {
    const binIndex = Math.min(Math.floor((closes[i] - minPrice) / binSize), bins - 1);
    if (binIndex >= 0 && binIndex < bins) {
      profile[binIndex].volume += volumes[i];
      // Estimate buy/sell based on close position in candle
      const candleRange = highs[i] - lows[i];
      if (candleRange > 0) {
        const buyRatio = (closes[i] - lows[i]) / candleRange;
        profile[binIndex].buyVolume += volumes[i] * buyRatio;
        profile[binIndex].sellVolume += volumes[i] * (1 - buyRatio);
      }
    }
  }

  // Find POC (Point of Control) — highest volume level
  const poc = profile.reduce((max, p) => p.volume > max.volume ? p : max, profile[0]);

  // Find Value Area (70% of volume)
  const totalVolume = profile.reduce((sum, p) => sum + p.volume, 0);
  const targetVolume = totalVolume * 0.7;
  const sorted = [...profile].sort((a, b) => b.volume - a.volume);

  let vaVolume = 0;
  const vaLevels = [];
  for (const level of sorted) {
    vaVolume += level.volume;
    vaLevels.push(level);
    if (vaVolume >= targetVolume) break;
  }

  const vaPrices = vaLevels.map(l => l.priceMid);
  const vah = Math.max(...vaPrices);
  const val = Math.min(...vaPrices);

  return {
    profile,
    poc: poc.priceMid,
    valueAreaHigh: vah,
    valueAreaLow: val,
    totalVolume
  };
}

/**
 * Volume Anomaly Detection
 * Detects unusual volume spikes
 */
export function detectVolumeAnomaly(volumes, period = 20, threshold = 2.0) {
  const avgVol = sma(volumes, period);
  const current = volumes[volumes.length - 1];
  const avg = avgVol[avgVol.length - 1];

  if (!avg || avg === 0) return { anomaly: false, ratio: 0 };

  const ratio = current / avg;
  return {
    anomaly: ratio > threshold,
    ratio: Math.round(ratio * 100) / 100,
    currentVolume: current,
    averageVolume: Math.round(avg),
    interpretation: ratio > 3 ? 'extreme_volume' :
                    ratio > 2 ? 'high_volume' :
                    ratio > 1.5 ? 'above_average' :
                    ratio > 0.5 ? 'normal' : 'low_volume'
  };
}
