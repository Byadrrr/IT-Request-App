/**
 * Trend Analysis Module
 * Determines market structure: Bullish, Bearish, or Ranging
 * Uses Higher Highs/Higher Lows and Lower Highs/Lower Lows
 */

import { ema, sma, detectCrossover } from '../indicators/movingAverages.js';
import { adx } from '../indicators/volatility.js';

/**
 * Identify swing points (Higher Highs, Higher Lows, Lower Highs, Lower Lows)
 */
export function identifySwingPoints(highs, lows, lookback = 5) {
  const swingHighs = [];
  const swingLows = [];

  for (let i = lookback; i < highs.length - lookback; i++) {
    // Check swing high
    let isSwingHigh = true;
    for (let j = 1; j <= lookback; j++) {
      if (highs[i] < highs[i - j] || highs[i] < highs[i + j]) {
        isSwingHigh = false;
        break;
      }
    }
    if (isSwingHigh) {
      swingHighs.push({ index: i, price: highs[i] });
    }

    // Check swing low
    let isSwingLow = true;
    for (let j = 1; j <= lookback; j++) {
      if (lows[i] > lows[i - j] || lows[i] > lows[i + j]) {
        isSwingLow = false;
        break;
      }
    }
    if (isSwingLow) {
      swingLows.push({ index: i, price: lows[i] });
    }
  }

  return { swingHighs, swingLows };
}

/**
 * Analyze market structure using swing points
 */
export function analyzeMarketStructure(highs, lows, closes) {
  const { swingHighs, swingLows } = identifySwingPoints(highs, lows);

  let hhCount = 0, hlCount = 0; // Bullish signals
  let lhCount = 0, llCount = 0; // Bearish signals

  // Analyze swing highs
  for (let i = 1; i < swingHighs.length; i++) {
    if (swingHighs[i].price > swingHighs[i - 1].price) hhCount++;
    else lhCount++;
  }

  // Analyze swing lows
  for (let i = 1; i < swingLows.length; i++) {
    if (swingLows[i].price > swingLows[i - 1].price) hlCount++;
    else llCount++;
  }

  const bullishScore = hhCount + hlCount;
  const bearishScore = lhCount + llCount;
  const total = bullishScore + bearishScore;

  if (total === 0) return { trend: 'RANGING', confidence: 0, details: {} };

  const bullishPct = (bullishScore / total) * 100;
  const bearishPct = (bearishScore / total) * 100;

  let trend, confidence;

  if (bullishPct > 65) {
    trend = 'BULLISH';
    confidence = Math.min(bullishPct, 95);
  } else if (bearishPct > 65) {
    trend = 'BEARISH';
    confidence = Math.min(bearishPct, 95);
  } else {
    trend = 'RANGING';
    confidence = 100 - Math.abs(bullishPct - bearishPct);
  }

  return {
    trend,
    confidence: Math.round(confidence),
    details: {
      higherHighs: hhCount,
      higherLows: hlCount,
      lowerHighs: lhCount,
      lowerLows: llCount,
      swingHighs: swingHighs.slice(-5),
      swingLows: swingLows.slice(-5)
    }
  };
}

/**
 * Multi-timeframe trend analysis using EMAs
 */
export function emaTrendAnalysis(closes) {
  const ema8 = ema(closes, 8);
  const ema21 = ema(closes, 21);
  const ema50 = ema(closes, 50);
  const ema200 = ema(closes, 200);

  const last = closes.length - 1;
  const price = closes[last];

  const signals = [];
  let bullishCount = 0;
  let bearishCount = 0;

  // Price vs EMAs
  const emaValues = [
    { name: 'EMA8', value: ema8[last] },
    { name: 'EMA21', value: ema21[last] },
    { name: 'EMA50', value: ema50[last] },
    { name: 'EMA200', value: ema200[last] }
  ];

  for (const e of emaValues) {
    if (e.value === null) continue;
    if (price > e.value) {
      bullishCount++;
      signals.push(`Price above ${e.name} (${e.value.toFixed(2)})`);
    } else {
      bearishCount++;
      signals.push(`Price below ${e.name} (${e.value.toFixed(2)})`);
    }
  }

  // EMA alignment (perfect order)
  let perfectBullish = false;
  let perfectBearish = false;

  if (ema8[last] && ema21[last] && ema50[last] && ema200[last]) {
    if (ema8[last] > ema21[last] && ema21[last] > ema50[last] && ema50[last] > ema200[last]) {
      perfectBullish = true;
      signals.push('EMAs in perfect bullish alignment');
    }
    if (ema8[last] < ema21[last] && ema21[last] < ema50[last] && ema50[last] < ema200[last]) {
      perfectBearish = true;
      signals.push('EMAs in perfect bearish alignment');
    }
  }

  // Crossovers
  const goldenCross = detectCrossover(ema50, ema200);
  const shortCross = detectCrossover(ema8, ema21);

  if (goldenCross.type === 'golden_cross') signals.push('Golden Cross (EMA50 x EMA200)');
  if (goldenCross.type === 'death_cross') signals.push('Death Cross (EMA50 x EMA200)');
  if (shortCross.type === 'golden_cross') signals.push('Bullish Cross (EMA8 x EMA21)');
  if (shortCross.type === 'death_cross') signals.push('Bearish Cross (EMA8 x EMA21)');

  let trend;
  if (perfectBullish || bullishCount >= 3) trend = 'BULLISH';
  else if (perfectBearish || bearishCount >= 3) trend = 'BEARISH';
  else trend = 'MIXED';

  return {
    trend,
    emaValues,
    perfectBullish,
    perfectBearish,
    crossovers: { goldenCross, shortCross },
    signals,
    bullishCount,
    bearishCount
  };
}

/**
 * Comprehensive trend determination combining all methods
 */
export function determineTrend(highs, lows, closes) {
  const structure = analyzeMarketStructure(highs, lows, closes);
  const emaTrend = emaTrendAnalysis(closes);
  const adxResult = adx(highs, lows, closes);

  // Weighted scoring
  let score = 0; // Positive = bullish, Negative = bearish

  // Market structure weight: 40%
  if (structure.trend === 'BULLISH') score += 40 * (structure.confidence / 100);
  else if (structure.trend === 'BEARISH') score -= 40 * (structure.confidence / 100);

  // EMA trend weight: 35%
  if (emaTrend.trend === 'BULLISH') score += 35;
  else if (emaTrend.trend === 'BEARISH') score -= 35;
  else score += (emaTrend.bullishCount - emaTrend.bearishCount) * 8;

  // ADX confirms trend strength: 25%
  const adxStrength = adxResult.interpretation;
  const trendStrengthMultiplier =
    adxStrength.strength === 'very_strong_trend' ? 1.0 :
    adxStrength.strength === 'strong_trend' ? 0.8 :
    adxStrength.strength === 'emerging_trend' ? 0.5 :
    0.2;

  score *= (0.75 + 0.25 * trendStrengthMultiplier);

  let finalTrend, confidence;

  if (score > 25) {
    finalTrend = 'BULLISH';
    confidence = Math.min(Math.round(Math.abs(score)), 95);
  } else if (score < -25) {
    finalTrend = 'BEARISH';
    confidence = Math.min(Math.round(Math.abs(score)), 95);
  } else {
    finalTrend = 'RANGING';
    confidence = Math.round(100 - Math.abs(score) * 2);
  }

  return {
    trend: finalTrend,
    confidence,
    score: Math.round(score),
    components: {
      marketStructure: structure,
      emaTrend,
      adx: adxResult.interpretation
    }
  };
}
