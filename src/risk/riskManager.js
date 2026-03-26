/**
 * Risk Management Module
 * Position sizing, R:R calculation, stop-loss/take-profit placement
 */

/**
 * Calculate Risk/Reward Ratio
 * @param {number} entry - Entry price
 * @param {number} stopLoss - Stop loss price
 * @param {number} takeProfit - Take profit price
 * @returns {object} Risk/Reward analysis
 */
export function calculateRiskReward(entry, stopLoss, takeProfit) {
  const risk = Math.abs(entry - stopLoss);
  const reward = Math.abs(takeProfit - entry);

  if (risk === 0) return { ratio: 0, riskPct: 0, rewardPct: 0, acceptable: false };

  const ratio = reward / risk;
  const riskPct = (risk / entry) * 100;
  const rewardPct = (reward / entry) * 100;

  return {
    ratio: Math.round(ratio * 100) / 100,
    risk: Math.round(risk * 100) / 100,
    reward: Math.round(reward * 100) / 100,
    riskPct: Math.round(riskPct * 100) / 100,
    rewardPct: Math.round(rewardPct * 100) / 100,
    acceptable: ratio >= 2.0, // Minimum 1:2 R:R
    grade: ratio >= 3 ? 'EXCELLENT' : ratio >= 2.5 ? 'GOOD' : ratio >= 2 ? 'ACCEPTABLE' : 'POOR'
  };
}

/**
 * Calculate optimal position size based on risk parameters
 * @param {number} accountBalance - Total account balance
 * @param {number} riskPercentage - Risk per trade (% of account)
 * @param {number} entry - Entry price
 * @param {number} stopLoss - Stop loss price
 * @param {number} leverage - Leverage multiplier (default 1)
 */
export function calculatePositionSize(accountBalance, riskPercentage, entry, stopLoss, leverage = 1) {
  const riskAmount = accountBalance * (riskPercentage / 100);
  const priceDiff = Math.abs(entry - stopLoss);

  if (priceDiff === 0) return { size: 0, contracts: 0, margin: 0 };

  const riskPerUnit = priceDiff / entry; // Risk as fraction of entry
  const positionValue = riskAmount / riskPerUnit;
  const positionSize = positionValue / entry;
  const marginRequired = positionValue / leverage;

  return {
    size: Math.round(positionSize * 10000) / 10000,
    positionValue: Math.round(positionValue * 100) / 100,
    riskAmount: Math.round(riskAmount * 100) / 100,
    marginRequired: Math.round(marginRequired * 100) / 100,
    leverage,
    maxLoss: Math.round(riskAmount * 100) / 100,
    riskPercentage
  };
}

/**
 * Calculate stop-loss placement using ATR
 * @param {number} entry - Entry price
 * @param {string} direction - 'long' or 'short'
 * @param {number} atrValue - Current ATR value
 * @param {number} multiplier - ATR multiplier (default 1.5)
 */
export function calculateATRStop(entry, direction, atrValue, multiplier = 1.5) {
  const stopDistance = atrValue * multiplier;

  if (direction === 'long') {
    return {
      stopLoss: Math.round((entry - stopDistance) * 100) / 100,
      distance: Math.round(stopDistance * 100) / 100,
      distancePct: Math.round((stopDistance / entry) * 10000) / 100
    };
  } else {
    return {
      stopLoss: Math.round((entry + stopDistance) * 100) / 100,
      distance: Math.round(stopDistance * 100) / 100,
      distancePct: Math.round((stopDistance / entry) * 10000) / 100
    };
  }
}

/**
 * Calculate multiple take-profit targets
 * @param {number} entry - Entry price
 * @param {number} stopLoss - Stop loss price
 * @param {string} direction - 'long' or 'short'
 */
export function calculateTakeProfitTargets(entry, stopLoss, direction) {
  const risk = Math.abs(entry - stopLoss);

  const targets = [
    { label: 'TP1 (1:1.5)', ratio: 1.5 },
    { label: 'TP2 (1:2)', ratio: 2.0 },
    { label: 'TP3 (1:3)', ratio: 3.0 },
    { label: 'TP4 (1:4)', ratio: 4.0 }
  ];

  return targets.map(t => {
    const reward = risk * t.ratio;
    const price = direction === 'long' ? entry + reward : entry - reward;
    return {
      ...t,
      price: Math.round(price * 100) / 100,
      reward: Math.round(reward * 100) / 100,
      rewardPct: Math.round((reward / entry) * 10000) / 100
    };
  });
}

/**
 * Comprehensive trade plan with risk management
 */
export function generateTradePlan(params) {
  const {
    entry,
    direction,
    atrValue,
    nearestSupport,
    nearestResistance,
    accountBalance = 10000,
    riskPct = 1,
    leverage = 1
  } = params;

  // Determine stop-loss
  const atrStop = calculateATRStop(entry, direction, atrValue);
  let stopLoss;

  if (direction === 'long') {
    // Use the tighter of ATR stop or below nearest support
    const supportStop = nearestSupport ? nearestSupport * 0.998 : atrStop.stopLoss;
    stopLoss = Math.max(atrStop.stopLoss, supportStop);
  } else {
    // Use the tighter of ATR stop or above nearest resistance
    const resistanceStop = nearestResistance ? nearestResistance * 1.002 : atrStop.stopLoss;
    stopLoss = Math.min(atrStop.stopLoss, resistanceStop);
  }

  stopLoss = Math.round(stopLoss * 100) / 100;

  // Calculate take-profit targets
  const targets = calculateTakeProfitTargets(entry, stopLoss, direction);

  // Use TP2 (1:2) as primary target
  const primaryTP = targets[1].price;

  // Risk/Reward
  const rr = calculateRiskReward(entry, stopLoss, primaryTP);

  // Position sizing
  const position = calculatePositionSize(accountBalance, riskPct, entry, stopLoss, leverage);

  // Suggested exit strategy
  const exitStrategy = {
    partial1: { target: targets[0].price, size: '25%', label: 'Scale out 25% at 1:1.5' },
    partial2: { target: targets[1].price, size: '50%', label: 'Scale out 50% at 1:2' },
    runner: { target: targets[2].price, size: '25%', label: 'Let 25% run to 1:3' },
    trailingStop: {
      activate: targets[1].price,
      trail: Math.round(atrValue * 100) / 100,
      label: `Trail by ${Math.round(atrValue * 100) / 100} after TP2`
    }
  };

  return {
    direction: direction.toUpperCase(),
    entry,
    stopLoss,
    targets,
    primaryTarget: primaryTP,
    riskReward: rr,
    position,
    exitStrategy,
    atrStop,
    warnings: generateWarnings(rr, position, leverage)
  };
}

/**
 * Generate risk warnings
 */
function generateWarnings(rr, position, leverage) {
  const warnings = [];

  if (!rr.acceptable) {
    warnings.push('⚠️  R:R ratio below 1:2 minimum — consider adjusting entry or targets');
  }
  if (rr.riskPct > 3) {
    warnings.push('⚠️  Stop distance exceeds 3% — high risk per trade');
  }
  if (leverage > 10) {
    warnings.push('🔴 High leverage detected — liquidation risk elevated');
  }
  if (leverage > 5) {
    warnings.push('⚠️  Moderate leverage — manage position size carefully');
  }

  return warnings;
}

/**
 * Calculate maximum drawdown estimate
 */
export function estimateMaxDrawdown(accountBalance, riskPct, consecutiveLosses = 10) {
  let balance = accountBalance;
  const drawdowns = [];

  for (let i = 0; i < consecutiveLosses; i++) {
    const loss = balance * (riskPct / 100);
    balance -= loss;
    const drawdownPct = ((accountBalance - balance) / accountBalance) * 100;
    drawdowns.push({
      loss: i + 1,
      balance: Math.round(balance * 100) / 100,
      drawdownPct: Math.round(drawdownPct * 100) / 100
    });
  }

  return {
    scenario: `${consecutiveLosses} consecutive losses at ${riskPct}% risk`,
    finalBalance: Math.round(balance * 100) / 100,
    totalDrawdownPct: Math.round(((accountBalance - balance) / accountBalance) * 10000) / 100,
    drawdowns
  };
}
