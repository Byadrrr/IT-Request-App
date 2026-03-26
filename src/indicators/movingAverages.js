/**
 * Moving Average Calculations
 * SMA, EMA, WMA, VWMA
 */

export function sma(data, period) {
  const result = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push(null);
      continue;
    }
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += data[j];
    }
    result.push(sum / period);
  }
  return result;
}

export function ema(data, period) {
  const result = [];
  const multiplier = 2 / (period + 1);

  // First EMA value is SMA
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += data[i];
    result.push(null);
  }
  result[period - 1] = sum / period;

  for (let i = period; i < data.length; i++) {
    const val = (data[i] - result[i - 1]) * multiplier + result[i - 1];
    result.push(val);
  }
  return result;
}

export function wma(data, period) {
  const result = [];
  const weightSum = (period * (period + 1)) / 2;

  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push(null);
      continue;
    }
    let weighted = 0;
    for (let j = 0; j < period; j++) {
      weighted += data[i - period + 1 + j] * (j + 1);
    }
    result.push(weighted / weightSum);
  }
  return result;
}

export function vwma(closes, volumes, period) {
  const result = [];
  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) {
      result.push(null);
      continue;
    }
    let pvSum = 0;
    let vSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      pvSum += closes[j] * volumes[j];
      vSum += volumes[j];
    }
    result.push(pvSum / vSum);
  }
  return result;
}

/**
 * Detects MA crossovers
 * Returns: { type: 'golden_cross' | 'death_cross' | 'none', index }
 */
export function detectCrossover(fastMA, slowMA) {
  const len = Math.min(fastMA.length, slowMA.length);
  if (len < 2) return { type: 'none', index: -1 };

  const curr = len - 1;
  const prev = len - 2;

  if (fastMA[curr] === null || slowMA[curr] === null ||
      fastMA[prev] === null || slowMA[prev] === null) {
    return { type: 'none', index: -1 };
  }

  // Golden Cross: fast crosses above slow
  if (fastMA[prev] <= slowMA[prev] && fastMA[curr] > slowMA[curr]) {
    return { type: 'golden_cross', index: curr };
  }

  // Death Cross: fast crosses below slow
  if (fastMA[prev] >= slowMA[prev] && fastMA[curr] < slowMA[curr]) {
    return { type: 'death_cross', index: curr };
  }

  return { type: 'none', index: -1 };
}
