/**
 * MACD (Moving Average Convergence Divergence)
 */

import { ema } from './movingAverages.js';

/**
 * Calculate MACD
 * @param {number[]} closes - Close prices
 * @param {number} fastPeriod - Fast EMA period (default 12)
 * @param {number} slowPeriod - Slow EMA period (default 26)
 * @param {number} signalPeriod - Signal line period (default 9)
 */
export function macd(closes, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
  const fastEMA = ema(closes, fastPeriod);
  const slowEMA = ema(closes, slowPeriod);

  const macdLine = [];
  for (let i = 0; i < closes.length; i++) {
    if (fastEMA[i] === null || slowEMA[i] === null) {
      macdLine.push(null);
    } else {
      macdLine.push(fastEMA[i] - slowEMA[i]);
    }
  }

  // Signal line is EMA of MACD line
  const validMACD = macdLine.filter(v => v !== null);
  const signalEMA = ema(validMACD, signalPeriod);

  const signalLine = [];
  let validIdx = 0;
  for (let i = 0; i < macdLine.length; i++) {
    if (macdLine[i] === null) {
      signalLine.push(null);
    } else {
      signalLine.push(signalEMA[validIdx] ?? null);
      validIdx++;
    }
  }

  // Histogram
  const histogram = [];
  for (let i = 0; i < macdLine.length; i++) {
    if (macdLine[i] === null || signalLine[i] === null) {
      histogram.push(null);
    } else {
      histogram.push(macdLine[i] - signalLine[i]);
    }
  }

  return { macdLine, signalLine, histogram };
}

/**
 * Detect MACD crossover signals
 */
export function detectMACDSignal(macdData) {
  const { macdLine, signalLine, histogram } = macdData;
  const len = macdLine.length;

  if (len < 2) return { signal: 'none' };

  const curr = len - 1;
  const prev = len - 2;

  if (macdLine[curr] === null || signalLine[curr] === null ||
      macdLine[prev] === null || signalLine[prev] === null) {
    return { signal: 'none' };
  }

  const result = {
    signal: 'none',
    macdValue: Math.round(macdLine[curr] * 100) / 100,
    signalValue: Math.round(signalLine[curr] * 100) / 100,
    histogram: Math.round(histogram[curr] * 100) / 100,
    histogramTrend: 'flat'
  };

  // Bullish crossover: MACD crosses above signal
  if (macdLine[prev] <= signalLine[prev] && macdLine[curr] > signalLine[curr]) {
    result.signal = 'bullish_crossover';
  }

  // Bearish crossover: MACD crosses below signal
  if (macdLine[prev] >= signalLine[prev] && macdLine[curr] < signalLine[curr]) {
    result.signal = 'bearish_crossover';
  }

  // Zero line cross
  if (macdLine[prev] <= 0 && macdLine[curr] > 0) {
    result.signal = result.signal === 'none' ? 'bullish_zero_cross' : result.signal;
  }
  if (macdLine[prev] >= 0 && macdLine[curr] < 0) {
    result.signal = result.signal === 'none' ? 'bearish_zero_cross' : result.signal;
  }

  // Histogram trend
  if (len >= 3 && histogram[curr] !== null && histogram[prev] !== null) {
    const h3 = histogram[len - 3];
    if (h3 !== null) {
      if (histogram[curr] > histogram[prev] && histogram[prev] > h3) {
        result.histogramTrend = 'increasing';
      } else if (histogram[curr] < histogram[prev] && histogram[prev] < h3) {
        result.histogramTrend = 'decreasing';
      }
    }
  }

  return result;
}

/**
 * MACD Divergence Detection
 */
export function detectMACDDivergence(closes, macdLine, lookback = 30) {
  const validCloses = closes.slice(-lookback);
  const validMACD = macdLine.slice(-lookback).map(v => v ?? 0);

  if (validCloses.length < 10) return { type: 'none' };

  // Find swing lows
  const priceLows = findSwings(validCloses, 'low');
  const macdLows = findSwings(validMACD, 'low');

  // Find swing highs
  const priceHighs = findSwings(validCloses, 'high');
  const macdHighs = findSwings(validMACD, 'high');

  // Bullish divergence
  if (priceLows.length >= 2 && macdLows.length >= 2) {
    const [pl1, pl2] = priceLows.slice(-2);
    const [ml1, ml2] = macdLows.slice(-2);
    if (pl2.value < pl1.value && ml2.value > ml1.value) {
      return { type: 'bullish_divergence', confidence: 'high' };
    }
  }

  // Bearish divergence
  if (priceHighs.length >= 2 && macdHighs.length >= 2) {
    const [ph1, ph2] = priceHighs.slice(-2);
    const [mh1, mh2] = macdHighs.slice(-2);
    if (ph2.value > ph1.value && mh2.value < mh1.value) {
      return { type: 'bearish_divergence', confidence: 'high' };
    }
  }

  return { type: 'none' };
}

function findSwings(data, type, window = 3) {
  const swings = [];
  for (let i = window; i < data.length - 1; i++) {
    let isSwing = true;
    for (let j = 1; j <= window; j++) {
      if (i - j < 0) { isSwing = false; break; }
      if (type === 'low' && data[i] > data[i - j]) { isSwing = false; break; }
      if (type === 'high' && data[i] < data[i - j]) { isSwing = false; break; }
    }
    if (isSwing) swings.push({ index: i, value: data[i] });
  }
  return swings;
}
