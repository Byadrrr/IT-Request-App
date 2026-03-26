/**
 * Signal Generator — Confluence-Based Trading Signals
 * Combines multiple indicators for high-probability setups
 */

import * as indicators from '../indicators/index.js';
import { determineTrend } from '../analysis/trendAnalysis.js';
import { identifyKeyLevels } from '../analysis/supportResistance.js';
import { analyzeSupplyDemand } from '../analysis/supplyDemand.js';
import { generateTradePlan } from '../risk/riskManager.js';

/**
 * Generate comprehensive trading signal
 */
export function generateSignal(ohlcv, config = {}) {
  const {
    accountBalance = 10000,
    riskPct = 1,
    leverage = 1
  } = config;

  const { opens, highs, lows, closes, volumes } = ohlcv;
  const len = closes.length;
  const currentPrice = closes[len - 1];

  // ═══════════════════════════════════════════
  // 1. TREND ANALYSIS
  // ═══════════════════════════════════════════
  const trend = determineTrend(highs, lows, closes);

  // ═══════════════════════════════════════════
  // 2. INDICATOR CALCULATIONS
  // ═══════════════════════════════════════════
  const rsiValues = indicators.rsi(closes, 14);
  const currentRSI = rsiValues[len - 1];

  const macdData = indicators.macd(closes);
  const macdSignal = indicators.detectMACDSignal(macdData);
  const macdDivergence = indicators.detectMACDDivergence(closes, macdData.macdLine);

  const stochData = indicators.stochastic(highs, lows, closes);
  const currentStochK = stochData.k[len - 1];
  const currentStochD = stochData.d[len - 1];

  const bbands = indicators.bollingerBands(closes);
  const squeeze = indicators.detectSqueeze(bbands.bandwidth);

  const atrValues = indicators.atr(highs, lows, closes);
  const currentATR = atrValues[len - 1];

  const adxResult = indicators.adx(highs, lows, closes);

  const volumeAnomaly = indicators.detectVolumeAnomaly(volumes);
  const cmfValues = indicators.cmf(highs, lows, closes, volumes);
  const currentCMF = cmfValues[len - 1];

  const rsiDivergence = indicators.detectRSIDivergence(closes, rsiValues);

  // ═══════════════════════════════════════════
  // 3. KEY LEVELS
  // ═══════════════════════════════════════════
  const keyLevels = identifyKeyLevels(highs, lows, closes, volumes);
  const supplyDemand = analyzeSupplyDemand(opens, highs, lows, closes, volumes);

  // ═══════════════════════════════════════════
  // 4. CONFLUENCE SCORING
  // ═══════════════════════════════════════════
  const confluence = calculateConfluence({
    trend,
    currentRSI,
    macdSignal,
    macdDivergence,
    rsiDivergence,
    currentStochK,
    currentStochD,
    bbands,
    squeeze,
    currentATR,
    adxResult,
    volumeAnomaly,
    currentCMF,
    currentPrice,
    keyLevels,
    supplyDemand,
    len
  });

  // ═══════════════════════════════════════════
  // 5. GENERATE TRADE PLAN
  // ═══════════════════════════════════════════
  let tradePlan = null;

  if (confluence.direction !== 'NEUTRAL' && confluence.score >= 4) {
    const nearestSup = keyLevels.support[0]?.price || null;
    const nearestRes = keyLevels.resistance[0]?.price || null;

    tradePlan = generateTradePlan({
      entry: currentPrice,
      direction: confluence.direction.toLowerCase(),
      atrValue: currentATR || currentPrice * 0.02,
      nearestSupport: nearestSup,
      nearestResistance: nearestRes,
      accountBalance,
      riskPct,
      leverage
    });
  }

  // ═══════════════════════════════════════════
  // 6. COMPILE RESULT
  // ═══════════════════════════════════════════
  return {
    timestamp: new Date().toISOString(),
    currentPrice,
    trend,
    indicators: {
      rsi: { value: currentRSI ? Math.round(currentRSI * 100) / 100 : null, zone: getRSIZone(currentRSI) },
      macd: macdSignal,
      macdDivergence,
      stochastic: {
        k: currentStochK ? Math.round(currentStochK * 100) / 100 : null,
        d: currentStochD ? Math.round(currentStochD * 100) / 100 : null,
        zone: getStochZone(currentStochK)
      },
      bollingerBands: {
        upper: bbands.upper[len - 1] ? Math.round(bbands.upper[len - 1] * 100) / 100 : null,
        middle: bbands.middle[len - 1] ? Math.round(bbands.middle[len - 1] * 100) / 100 : null,
        lower: bbands.lower[len - 1] ? Math.round(bbands.lower[len - 1] * 100) / 100 : null,
        percentB: bbands.percentB[len - 1] ? Math.round(bbands.percentB[len - 1] * 1000) / 1000 : null,
        squeeze
      },
      atr: currentATR ? Math.round(currentATR * 100) / 100 : null,
      adx: adxResult.interpretation,
      volume: volumeAnomaly,
      cmf: currentCMF ? Math.round(currentCMF * 1000) / 1000 : null,
      rsiDivergence
    },
    keyLevels: {
      nearestSupport: keyLevels.support.slice(0, 3),
      nearestResistance: keyLevels.resistance.slice(0, 3)
    },
    supplyDemand: {
      nearestSupply: supplyDemand.nearestSupply,
      nearestDemand: supplyDemand.nearestDemand,
      supplyZoneCount: supplyDemand.supplyZones.length,
      demandZoneCount: supplyDemand.demandZones.length,
      fvg: supplyDemand.fvg
    },
    confluence,
    tradePlan,
    summary: generateSummary(confluence, trend, tradePlan)
  };
}

/**
 * Calculate confluence score from all indicators
 * Score: -10 (strong sell) to +10 (strong buy)
 */
function calculateConfluence(data) {
  const signals = [];
  let bullishPoints = 0;
  let bearishPoints = 0;

  // 1. Trend (weight: 2)
  if (data.trend.trend === 'BULLISH') {
    bullishPoints += 2;
    signals.push({ indicator: 'Trend', signal: 'BULLISH', weight: 2 });
  } else if (data.trend.trend === 'BEARISH') {
    bearishPoints += 2;
    signals.push({ indicator: 'Trend', signal: 'BEARISH', weight: 2 });
  } else {
    signals.push({ indicator: 'Trend', signal: 'RANGING', weight: 0 });
  }

  // 2. RSI (weight: 1.5)
  if (data.currentRSI !== null) {
    if (data.currentRSI < 30) {
      bullishPoints += 1.5;
      signals.push({ indicator: 'RSI', signal: 'OVERSOLD', weight: 1.5 });
    } else if (data.currentRSI > 70) {
      bearishPoints += 1.5;
      signals.push({ indicator: 'RSI', signal: 'OVERBOUGHT', weight: 1.5 });
    } else if (data.currentRSI > 50) {
      bullishPoints += 0.5;
      signals.push({ indicator: 'RSI', signal: 'BULLISH_ZONE', weight: 0.5 });
    } else {
      bearishPoints += 0.5;
      signals.push({ indicator: 'RSI', signal: 'BEARISH_ZONE', weight: 0.5 });
    }
  }

  // 3. MACD (weight: 1.5)
  if (data.macdSignal.signal.includes('bullish')) {
    bullishPoints += 1.5;
    signals.push({ indicator: 'MACD', signal: data.macdSignal.signal.toUpperCase(), weight: 1.5 });
  } else if (data.macdSignal.signal.includes('bearish')) {
    bearishPoints += 1.5;
    signals.push({ indicator: 'MACD', signal: data.macdSignal.signal.toUpperCase(), weight: 1.5 });
  }

  // 4. MACD Histogram trend (weight: 0.5)
  if (data.macdSignal.histogramTrend === 'increasing') {
    bullishPoints += 0.5;
    signals.push({ indicator: 'MACD Histogram', signal: 'INCREASING', weight: 0.5 });
  } else if (data.macdSignal.histogramTrend === 'decreasing') {
    bearishPoints += 0.5;
    signals.push({ indicator: 'MACD Histogram', signal: 'DECREASING', weight: 0.5 });
  }

  // 5. Divergences (weight: 2)
  if (data.rsiDivergence.type === 'bullish_divergence') {
    bullishPoints += 2;
    signals.push({ indicator: 'RSI Divergence', signal: 'BULLISH', weight: 2 });
  } else if (data.rsiDivergence.type === 'bearish_divergence') {
    bearishPoints += 2;
    signals.push({ indicator: 'RSI Divergence', signal: 'BEARISH', weight: 2 });
  }

  if (data.macdDivergence.type === 'bullish_divergence') {
    bullishPoints += 2;
    signals.push({ indicator: 'MACD Divergence', signal: 'BULLISH', weight: 2 });
  } else if (data.macdDivergence.type === 'bearish_divergence') {
    bearishPoints += 2;
    signals.push({ indicator: 'MACD Divergence', signal: 'BEARISH', weight: 2 });
  }

  // 6. Stochastic (weight: 1)
  if (data.currentStochK !== null) {
    if (data.currentStochK < 20) {
      bullishPoints += 1;
      signals.push({ indicator: 'Stochastic', signal: 'OVERSOLD', weight: 1 });
    } else if (data.currentStochK > 80) {
      bearishPoints += 1;
      signals.push({ indicator: 'Stochastic', signal: 'OVERBOUGHT', weight: 1 });
    }
  }

  // 7. Bollinger Bands (weight: 1)
  const percentB = data.bbands.percentB[data.len - 1];
  if (percentB !== null) {
    if (percentB < 0.05) {
      bullishPoints += 1;
      signals.push({ indicator: 'Bollinger %B', signal: 'BELOW_LOWER', weight: 1 });
    } else if (percentB > 0.95) {
      bearishPoints += 1;
      signals.push({ indicator: 'Bollinger %B', signal: 'ABOVE_UPPER', weight: 1 });
    }
  }

  // 8. Volume confirmation (weight: 1)
  if (data.volumeAnomaly.anomaly) {
    signals.push({ indicator: 'Volume', signal: 'ANOMALY_DETECTED', weight: 1 });
    // Volume confirms the dominant direction
    if (bullishPoints > bearishPoints) bullishPoints += 1;
    else bearishPoints += 1;
  }

  // 9. CMF (weight: 0.5)
  if (data.currentCMF !== null) {
    if (data.currentCMF > 0.05) {
      bullishPoints += 0.5;
      signals.push({ indicator: 'CMF', signal: 'BUYING_PRESSURE', weight: 0.5 });
    } else if (data.currentCMF < -0.05) {
      bearishPoints += 0.5;
      signals.push({ indicator: 'CMF', signal: 'SELLING_PRESSURE', weight: 0.5 });
    }
  }

  // 10. Supply/Demand proximity (weight: 1)
  if (data.supplyDemand.nearestDemand) {
    const distToDemand = (data.currentPrice - data.supplyDemand.nearestDemand.high) / data.currentPrice;
    if (distToDemand < 0.01) {
      bullishPoints += 1;
      signals.push({ indicator: 'Demand Zone', signal: 'NEAR_DEMAND', weight: 1 });
    }
  }
  if (data.supplyDemand.nearestSupply) {
    const distToSupply = (data.supplyDemand.nearestSupply.low - data.currentPrice) / data.currentPrice;
    if (distToSupply < 0.01) {
      bearishPoints += 1;
      signals.push({ indicator: 'Supply Zone', signal: 'NEAR_SUPPLY', weight: 1 });
    }
  }

  const score = Math.round((bullishPoints - bearishPoints) * 10) / 10;
  const totalPoints = bullishPoints + bearishPoints;

  let direction, strength;

  if (score >= 4) { direction = 'LONG'; strength = 'STRONG'; }
  else if (score >= 2) { direction = 'LONG'; strength = 'MODERATE'; }
  else if (score > 0) { direction = 'LONG'; strength = 'WEAK'; }
  else if (score <= -4) { direction = 'SHORT'; strength = 'STRONG'; }
  else if (score <= -2) { direction = 'SHORT'; strength = 'MODERATE'; }
  else if (score < 0) { direction = 'SHORT'; strength = 'WEAK'; }
  else { direction = 'NEUTRAL'; strength = 'NONE'; }

  return {
    direction,
    strength,
    score,
    bullishPoints: Math.round(bullishPoints * 10) / 10,
    bearishPoints: Math.round(bearishPoints * 10) / 10,
    totalSignals: signals.length,
    signals,
    recommendation: getRecommendation(direction, strength, score)
  };
}

function getRecommendation(direction, strength, score) {
  if (direction === 'NEUTRAL') {
    return 'WAIT — No clear edge. Stay flat or reduce exposure.';
  }
  if (strength === 'WEAK') {
    return `CAUTION — Weak ${direction} signal. Wait for more confluence before entry.`;
  }
  if (strength === 'MODERATE') {
    return `CONSIDER ${direction} — Moderate confluence detected. Use tight risk management.`;
  }
  return `${direction} SIGNAL — Strong confluence (${Math.abs(score)} pts). Execute with defined risk plan.`;
}

function getRSIZone(rsi) {
  if (rsi === null) return 'N/A';
  if (rsi > 80) return 'EXTREME_OVERBOUGHT';
  if (rsi > 70) return 'OVERBOUGHT';
  if (rsi > 60) return 'BULLISH';
  if (rsi > 40) return 'NEUTRAL';
  if (rsi > 30) return 'BEARISH';
  if (rsi > 20) return 'OVERSOLD';
  return 'EXTREME_OVERSOLD';
}

function getStochZone(k) {
  if (k === null) return 'N/A';
  if (k > 80) return 'OVERBOUGHT';
  if (k < 20) return 'OVERSOLD';
  return 'NEUTRAL';
}

function generateSummary(confluence, trend, tradePlan) {
  const lines = [];

  lines.push(`Market Bias: ${trend.trend} (${trend.confidence}% confidence)`);
  lines.push(`Signal: ${confluence.direction} — ${confluence.strength} (Score: ${confluence.score})`);
  lines.push(`Confluence: ${confluence.bullishPoints} bullish vs ${confluence.bearishPoints} bearish signals`);
  lines.push(`Recommendation: ${confluence.recommendation}`);

  if (tradePlan) {
    lines.push(`Entry: ${tradePlan.entry} | SL: ${tradePlan.stopLoss} | TP: ${tradePlan.primaryTarget}`);
    lines.push(`R:R = 1:${tradePlan.riskReward.ratio} (${tradePlan.riskReward.grade})`);
  }

  return lines;
}
