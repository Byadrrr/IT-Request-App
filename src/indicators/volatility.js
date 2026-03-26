/**
 * Volatility Indicators
 * ATR, Bollinger Bands, Keltner Channels, ADX
 */

import { sma, ema } from './movingAverages.js';

/**
 * True Range
 */
export function trueRange(highs, lows, closes) {
  const result = [];
  for (let i = 0; i < highs.length; i++) {
    if (i === 0) {
      result.push(highs[i] - lows[i]);
      continue;
    }
    const hl = highs[i] - lows[i];
    const hc = Math.abs(highs[i] - closes[i - 1]);
    const lc = Math.abs(lows[i] - closes[i - 1]);
    result.push(Math.max(hl, hc, lc));
  }
  return result;
}

/**
 * Average True Range (ATR)
 * Uses Wilder's smoothing method
 */
export function atr(highs, lows, closes, period = 14) {
  const tr = trueRange(highs, lows, closes);
  const result = [];

  for (let i = 0; i < tr.length; i++) {
    if (i < period - 1) {
      result.push(null);
      continue;
    }
    if (i === period - 1) {
      const avg = tr.slice(0, period).reduce((a, b) => a + b, 0) / period;
      result.push(avg);
      continue;
    }
    // Wilder's smoothing
    const prev = result[i - 1];
    result.push((prev * (period - 1) + tr[i]) / period);
  }

  return result;
}

/**
 * Bollinger Bands
 */
export function bollingerBands(closes, period = 20, stdDevMultiplier = 2) {
  const middle = sma(closes, period);
  const upper = [];
  const lower = [];
  const bandwidth = [];
  const percentB = [];

  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1 || middle[i] === null) {
      upper.push(null);
      lower.push(null);
      bandwidth.push(null);
      percentB.push(null);
      continue;
    }

    // Calculate standard deviation
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = middle[i];
    const variance = slice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period;
    const stdDev = Math.sqrt(variance);

    const u = mean + stdDevMultiplier * stdDev;
    const l = mean - stdDevMultiplier * stdDev;

    upper.push(u);
    lower.push(l);
    bandwidth.push(((u - l) / mean) * 100);
    percentB.push(u !== l ? (closes[i] - l) / (u - l) : 0.5);
  }

  return { upper, middle, lower, bandwidth, percentB };
}

/**
 * Keltner Channels
 */
export function keltnerChannels(highs, lows, closes, emaPeriod = 20, atrPeriod = 10, multiplier = 1.5) {
  const middle = ema(closes, emaPeriod);
  const atrValues = atr(highs, lows, closes, atrPeriod);
  const upper = [];
  const lower = [];

  for (let i = 0; i < closes.length; i++) {
    if (middle[i] === null || atrValues[i] === null) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    upper.push(middle[i] + multiplier * atrValues[i]);
    lower.push(middle[i] - multiplier * atrValues[i]);
  }

  return { upper, middle, lower };
}

/**
 * Average Directional Index (ADX)
 * Measures trend strength (not direction)
 */
export function adx(highs, lows, closes, period = 14) {
  const len = highs.length;
  const plusDM = [];
  const minusDM = [];
  const tr = trueRange(highs, lows, closes);

  // Calculate +DM and -DM
  for (let i = 0; i < len; i++) {
    if (i === 0) {
      plusDM.push(0);
      minusDM.push(0);
      continue;
    }
    const upMove = highs[i] - highs[i - 1];
    const downMove = lows[i - 1] - lows[i];

    plusDM.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDM.push(downMove > upMove && downMove > 0 ? downMove : 0);
  }

  // Smooth using Wilder's method
  const smoothedPlusDM = wilderSmooth(plusDM, period);
  const smoothedMinusDM = wilderSmooth(minusDM, period);
  const smoothedTR = wilderSmooth(tr, period);

  // Calculate +DI and -DI
  const plusDI = [];
  const minusDI = [];
  const dx = [];

  for (let i = 0; i < len; i++) {
    if (smoothedTR[i] === null || smoothedTR[i] === 0) {
      plusDI.push(null);
      minusDI.push(null);
      dx.push(null);
      continue;
    }
    const pdi = (smoothedPlusDM[i] / smoothedTR[i]) * 100;
    const mdi = (smoothedMinusDM[i] / smoothedTR[i]) * 100;
    plusDI.push(pdi);
    minusDI.push(mdi);

    const diSum = pdi + mdi;
    dx.push(diSum === 0 ? 0 : (Math.abs(pdi - mdi) / diSum) * 100);
  }

  // ADX is smoothed DX
  const adxValues = wilderSmooth(dx.map(v => v ?? 0), period);

  return {
    adx: adxValues,
    plusDI,
    minusDI,
    interpretation: interpretADX(adxValues)
  };
}

function wilderSmooth(data, period) {
  const result = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push(null);
      continue;
    }
    if (i === period - 1) {
      result.push(data.slice(0, period).reduce((a, b) => a + b, 0) / period);
      continue;
    }
    result.push((result[i - 1] * (period - 1) + data[i]) / period);
  }
  return result;
}

function interpretADX(adxValues) {
  const current = adxValues.filter(v => v !== null).slice(-1)[0];
  if (!current) return { strength: 'unknown', value: 0 };

  if (current < 20) return { strength: 'weak/no_trend', value: current };
  if (current < 25) return { strength: 'emerging_trend', value: current };
  if (current < 50) return { strength: 'strong_trend', value: current };
  if (current < 75) return { strength: 'very_strong_trend', value: current };
  return { strength: 'extremely_strong_trend', value: current };
}

/**
 * Bollinger Band Squeeze Detection
 * Squeeze = low volatility, potential breakout incoming
 */
export function detectSqueeze(bandwidth, lookback = 120) {
  const recent = bandwidth.filter(v => v !== null);
  if (recent.length < lookback) return { squeeze: false, percentile: 50 };

  const current = recent[recent.length - 1];
  const window = recent.slice(-lookback);
  const sorted = [...window].sort((a, b) => a - b);
  const rank = sorted.findIndex(v => v >= current);
  const percentile = (rank / sorted.length) * 100;

  return {
    squeeze: percentile < 10,
    percentile: Math.round(percentile),
    bandwidth: current
  };
}
