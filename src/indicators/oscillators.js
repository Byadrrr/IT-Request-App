/**
 * Oscillator Indicators
 * RSI, Stochastic, CCI, Williams %R, MFI
 */

import { sma, ema } from './movingAverages.js';

/**
 * Relative Strength Index (RSI)
 */
export function rsi(closes, period = 14) {
  const result = [];
  const gains = [];
  const losses = [];

  for (let i = 0; i < closes.length; i++) {
    if (i === 0) {
      gains.push(0);
      losses.push(0);
      result.push(null);
      continue;
    }

    const change = closes[i] - closes[i - 1];
    gains.push(change > 0 ? change : 0);
    losses.push(change < 0 ? Math.abs(change) : 0);

    if (i < period) {
      result.push(null);
      continue;
    }

    let avgGain, avgLoss;

    if (i === period) {
      avgGain = gains.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
      avgLoss = losses.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
    } else {
      const prevRSI = result[i - 1];
      // Wilder's smoothing
      const prevAvgGain = gains.slice(1, i).reduce((sum, g, idx) => {
        if (idx < period) return sum + g;
        return sum;
      }, 0);
      avgGain = (getAvgGain(gains, i, period) * (period - 1) + gains[i]) / period;
      avgLoss = (getAvgLoss(losses, i, period) * (period - 1) + losses[i]) / period;
    }

    if (avgLoss === 0) {
      result.push(100);
    } else {
      const rs = avgGain / avgLoss;
      result.push(100 - (100 / (1 + rs)));
    }
  }

  return result;
}

function getAvgGain(gains, currentIndex, period) {
  if (currentIndex <= period) {
    return gains.slice(1, currentIndex + 1).reduce((a, b) => a + b, 0) / period;
  }
  let avg = gains.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  for (let i = period + 1; i <= currentIndex - 1; i++) {
    avg = (avg * (period - 1) + gains[i]) / period;
  }
  return avg;
}

function getAvgLoss(losses, currentIndex, period) {
  if (currentIndex <= period) {
    return losses.slice(1, currentIndex + 1).reduce((a, b) => a + b, 0) / period;
  }
  let avg = losses.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  for (let i = period + 1; i <= currentIndex - 1; i++) {
    avg = (avg * (period - 1) + losses[i]) / period;
  }
  return avg;
}

/**
 * Stochastic Oscillator (%K and %D)
 */
export function stochastic(highs, lows, closes, kPeriod = 14, dPeriod = 3) {
  const kValues = [];

  for (let i = 0; i < closes.length; i++) {
    if (i < kPeriod - 1) {
      kValues.push(null);
      continue;
    }

    let highestHigh = -Infinity;
    let lowestLow = Infinity;

    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (highs[j] > highestHigh) highestHigh = highs[j];
      if (lows[j] < lowestLow) lowestLow = lows[j];
    }

    const range = highestHigh - lowestLow;
    if (range === 0) {
      kValues.push(50);
    } else {
      kValues.push(((closes[i] - lowestLow) / range) * 100);
    }
  }

  // %D is SMA of %K
  const dValues = sma(kValues.map(v => v ?? 0), dPeriod);

  return { k: kValues, d: dValues };
}

/**
 * Commodity Channel Index (CCI)
 */
export function cci(highs, lows, closes, period = 20) {
  const result = [];
  const typicalPrices = [];

  for (let i = 0; i < closes.length; i++) {
    typicalPrices.push((highs[i] + lows[i] + closes[i]) / 3);
  }

  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) {
      result.push(null);
      continue;
    }

    const slice = typicalPrices.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const meanDev = slice.reduce((sum, val) => sum + Math.abs(val - mean), 0) / period;

    if (meanDev === 0) {
      result.push(0);
    } else {
      result.push((typicalPrices[i] - mean) / (0.015 * meanDev));
    }
  }

  return result;
}

/**
 * Williams %R
 */
export function williamsR(highs, lows, closes, period = 14) {
  const result = [];

  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) {
      result.push(null);
      continue;
    }

    let highestHigh = -Infinity;
    let lowestLow = Infinity;

    for (let j = i - period + 1; j <= i; j++) {
      if (highs[j] > highestHigh) highestHigh = highs[j];
      if (lows[j] < lowestLow) lowestLow = lows[j];
    }

    const range = highestHigh - lowestLow;
    if (range === 0) {
      result.push(-50);
    } else {
      result.push(((highestHigh - closes[i]) / range) * -100);
    }
  }

  return result;
}

/**
 * Detect RSI Divergence
 */
export function detectRSIDivergence(closes, rsiValues, lookback = 20) {
  const len = closes.length;
  if (len < lookback + 2) return { type: 'none' };

  const recentCloses = closes.slice(-lookback);
  const recentRSI = rsiValues.slice(-lookback).filter(v => v !== null);

  if (recentRSI.length < 5) return { type: 'none' };

  // Find local lows in price and RSI
  const priceLows = findLocalExtremes(recentCloses, 'low');
  const rsiLows = findLocalExtremes(recentRSI, 'low');

  // Find local highs
  const priceHighs = findLocalExtremes(recentCloses, 'high');
  const rsiHighs = findLocalExtremes(recentRSI, 'high');

  // Bullish divergence: price makes lower low, RSI makes higher low
  if (priceLows.length >= 2 && rsiLows.length >= 2) {
    const [prevPL, currPL] = priceLows.slice(-2);
    const [prevRL, currRL] = rsiLows.slice(-2);
    if (currPL.value < prevPL.value && currRL.value > prevRL.value) {
      return { type: 'bullish_divergence', strength: 'strong' };
    }
  }

  // Bearish divergence: price makes higher high, RSI makes lower high
  if (priceHighs.length >= 2 && rsiHighs.length >= 2) {
    const [prevPH, currPH] = priceHighs.slice(-2);
    const [prevRH, currRH] = rsiHighs.slice(-2);
    if (currPH.value > prevPH.value && currRH.value < prevRH.value) {
      return { type: 'bearish_divergence', strength: 'strong' };
    }
  }

  return { type: 'none' };
}

function findLocalExtremes(data, type, window = 3) {
  const extremes = [];
  for (let i = window; i < data.length - window; i++) {
    let isExtreme = true;
    for (let j = 1; j <= window; j++) {
      if (type === 'low') {
        if (data[i] > data[i - j] || data[i] > data[i + j]) {
          isExtreme = false;
          break;
        }
      } else {
        if (data[i] < data[i - j] || data[i] < data[i + j]) {
          isExtreme = false;
          break;
        }
      }
    }
    if (isExtreme) {
      extremes.push({ index: i, value: data[i] });
    }
  }
  return extremes;
}
