/**
 * CLI Output Formatter
 * Color-coded terminal output for trading analysis
 */

// ANSI color codes
const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  underline: '\x1b[4m',

  // Foreground
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',

  // Background
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m',
  bgMagenta: '\x1b[45m',
  bgCyan: '\x1b[46m',
  bgWhite: '\x1b[47m',
};

export function formatAnalysis(result) {
  const lines = [];
  const w = 72; // Width

  lines.push('');
  lines.push(box('═', w));
  lines.push(centerText(`FUTURES TRADING ANALYSIS`, w, C.bold + C.cyan));
  lines.push(centerText(`${result.timestamp}`, w, C.dim));
  lines.push(box('═', w));

  // ── PRICE & TREND ──
  lines.push('');
  lines.push(sectionHeader('MARKET OVERVIEW', w));
  lines.push('');

  const trendColor = result.trend.trend === 'BULLISH' ? C.green :
                     result.trend.trend === 'BEARISH' ? C.red : C.yellow;
  const trendIcon = result.trend.trend === 'BULLISH' ? '▲' :
                    result.trend.trend === 'BEARISH' ? '▼' : '◆';

  lines.push(`  ${C.bold}Current Price:${C.reset}  ${C.bold}${C.white}${formatPrice(result.currentPrice)}${C.reset}`);
  lines.push(`  ${C.bold}Market Trend:${C.reset}   ${trendColor}${C.bold}${trendIcon} ${result.trend.trend}${C.reset} ${C.dim}(${result.trend.confidence}% confidence)${C.reset}`);

  if (result.trend.components?.adx) {
    const adx = result.trend.components.adx;
    lines.push(`  ${C.bold}Trend Strength:${C.reset} ${adx.strength.replace(/_/g, ' ').toUpperCase()} ${C.dim}(ADX: ${adx.value?.toFixed(1) || 'N/A'})${C.reset}`);
  }

  // ── INDICATORS ──
  lines.push('');
  lines.push(sectionHeader('TECHNICAL INDICATORS', w));
  lines.push('');

  // RSI
  const rsi = result.indicators.rsi;
  const rsiColor = rsi.zone.includes('OVERBOUGHT') ? C.red :
                   rsi.zone.includes('OVERSOLD') ? C.green : C.white;
  lines.push(`  ${C.bold}RSI (14):${C.reset}       ${rsiColor}${rsi.value?.toFixed(1) || 'N/A'}${C.reset} ${C.dim}[${rsi.zone}]${C.reset}`);

  // MACD
  const macd = result.indicators.macd;
  const macdColor = macd.signal.includes('bullish') ? C.green :
                    macd.signal.includes('bearish') ? C.red : C.gray;
  lines.push(`  ${C.bold}MACD:${C.reset}           ${macdColor}${macd.macdValue}${C.reset} | Signal: ${macd.signalValue} | Hist: ${colorValue(macd.histogram)}`);
  if (macd.signal !== 'none') {
    lines.push(`                  ${macdColor}${C.bold}→ ${macd.signal.replace(/_/g, ' ').toUpperCase()}${C.reset}`);
  }

  // Stochastic
  const stoch = result.indicators.stochastic;
  const stochColor = stoch.zone === 'OVERBOUGHT' ? C.red :
                     stoch.zone === 'OVERSOLD' ? C.green : C.white;
  lines.push(`  ${C.bold}Stochastic:${C.reset}     ${stochColor}%K: ${stoch.k?.toFixed(1) || 'N/A'} | %D: ${stoch.d?.toFixed(1) || 'N/A'}${C.reset} ${C.dim}[${stoch.zone}]${C.reset}`);

  // Bollinger Bands
  const bb = result.indicators.bollingerBands;
  lines.push(`  ${C.bold}Bollinger:${C.reset}      Upper: ${bb.upper} | Mid: ${bb.middle} | Lower: ${bb.lower}`);
  lines.push(`                  %B: ${bb.percentB} ${bb.squeeze.squeeze ? `${C.yellow}${C.bold}⚡ SQUEEZE DETECTED${C.reset}` : ''}`);

  // ATR
  lines.push(`  ${C.bold}ATR (14):${C.reset}       ${result.indicators.atr} ${C.dim}(${((result.indicators.atr / result.currentPrice) * 100).toFixed(2)}% of price)${C.reset}`);

  // Volume
  const vol = result.indicators.volume;
  const volColor = vol.anomaly ? C.yellow + C.bold : C.white;
  lines.push(`  ${C.bold}Volume:${C.reset}         ${volColor}${vol.interpretation.replace(/_/g, ' ').toUpperCase()}${C.reset} ${C.dim}(${vol.ratio}x avg)${C.reset}`);

  // CMF
  const cmfColor = result.indicators.cmf > 0 ? C.green : C.red;
  lines.push(`  ${C.bold}CMF:${C.reset}            ${cmfColor}${result.indicators.cmf}${C.reset} ${C.dim}[${result.indicators.cmf > 0 ? 'Buying Pressure' : 'Selling Pressure'}]${C.reset}`);

  // Divergences
  if (result.indicators.rsiDivergence.type !== 'none') {
    const divColor = result.indicators.rsiDivergence.type.includes('bullish') ? C.green : C.red;
    lines.push(`  ${divColor}${C.bold}⚠ RSI ${result.indicators.rsiDivergence.type.replace(/_/g, ' ').toUpperCase()}${C.reset}`);
  }
  if (result.indicators.macdDivergence.type !== 'none') {
    const divColor = result.indicators.macdDivergence.type.includes('bullish') ? C.green : C.red;
    lines.push(`  ${divColor}${C.bold}⚠ MACD ${result.indicators.macdDivergence.type.replace(/_/g, ' ').toUpperCase()}${C.reset}`);
  }

  // ── KEY LEVELS ──
  lines.push('');
  lines.push(sectionHeader('KEY LEVELS', w));
  lines.push('');

  lines.push(`  ${C.red}${C.bold}Resistance:${C.reset}`);
  for (const r of result.keyLevels.nearestResistance) {
    const dist = ((r.price - result.currentPrice) / result.currentPrice * 100).toFixed(2);
    const bar = '█'.repeat(Math.min(r.strength, 10));
    lines.push(`    ${C.red}${formatPrice(r.price)}${C.reset} ${C.dim}(+${dist}%)${C.reset} ${C.red}${bar}${C.reset} ${C.dim}${r.label}${C.reset}`);
  }

  lines.push(`  ${C.cyan}${C.bold}── Current: ${formatPrice(result.currentPrice)} ──${C.reset}`);

  lines.push(`  ${C.green}${C.bold}Support:${C.reset}`);
  for (const s of result.keyLevels.nearestSupport) {
    const dist = ((result.currentPrice - s.price) / result.currentPrice * 100).toFixed(2);
    const bar = '█'.repeat(Math.min(s.strength, 10));
    lines.push(`    ${C.green}${formatPrice(s.price)}${C.reset} ${C.dim}(-${dist}%)${C.reset} ${C.green}${bar}${C.reset} ${C.dim}${s.label}${C.reset}`);
  }

  // ── SUPPLY/DEMAND ──
  if (result.supplyDemand.nearestSupply || result.supplyDemand.nearestDemand) {
    lines.push('');
    lines.push(sectionHeader('SUPPLY & DEMAND ZONES', w));
    lines.push('');

    if (result.supplyDemand.nearestSupply) {
      const sz = result.supplyDemand.nearestSupply;
      lines.push(`  ${C.red}${C.bold}Supply Zone:${C.reset} ${formatPrice(sz.low)} — ${formatPrice(sz.high)} ${C.dim}(Strength: ${sz.strength}/10, ${sz.fresh ? 'FRESH' : `${sz.tests} tests`})${C.reset}`);
    }
    if (result.supplyDemand.nearestDemand) {
      const dz = result.supplyDemand.nearestDemand;
      lines.push(`  ${C.green}${C.bold}Demand Zone:${C.reset} ${formatPrice(dz.low)} — ${formatPrice(dz.high)} ${C.dim}(Strength: ${dz.strength}/10, ${dz.fresh ? 'FRESH' : `${dz.tests} tests`})${C.reset}`);
    }

    // FVG
    const fvg = result.supplyDemand.fvg;
    if (fvg.bullishFVG.length > 0) {
      const f = fvg.bullishFVG[fvg.bullishFVG.length - 1];
      lines.push(`  ${C.green}Bullish FVG:${C.reset} ${formatPrice(f.low)} — ${formatPrice(f.high)} ${C.dim}(Gap: ${f.gapSize})${C.reset}`);
    }
    if (fvg.bearishFVG.length > 0) {
      const f = fvg.bearishFVG[fvg.bearishFVG.length - 1];
      lines.push(`  ${C.red}Bearish FVG:${C.reset} ${formatPrice(f.low)} — ${formatPrice(f.high)} ${C.dim}(Gap: ${f.gapSize})${C.reset}`);
    }
  }

  // ── CONFLUENCE ──
  lines.push('');
  lines.push(sectionHeader('CONFLUENCE ANALYSIS', w));
  lines.push('');

  const conf = result.confluence;
  const confColor = conf.direction === 'LONG' ? C.green :
                    conf.direction === 'SHORT' ? C.red : C.yellow;

  lines.push(`  ${C.bold}Direction:${C.reset}  ${confColor}${C.bold}${conf.direction}${C.reset} — ${conf.strength}`);
  lines.push(`  ${C.bold}Score:${C.reset}      ${colorValue(conf.score)} ${C.dim}(${conf.bullishPoints} bullish / ${conf.bearishPoints} bearish)${C.reset}`);
  lines.push('');

  // Signal breakdown
  lines.push(`  ${C.dim}Signal Breakdown:${C.reset}`);
  for (const sig of conf.signals) {
    const sigColor = sig.signal.includes('BULLISH') || sig.signal.includes('OVERSOLD') ||
                     sig.signal.includes('BUYING') || sig.signal.includes('NEAR_DEMAND') ||
                     sig.signal.includes('BELOW_LOWER') || sig.signal.includes('INCREASING')
                     ? C.green : sig.signal.includes('BEARISH') || sig.signal.includes('OVERBOUGHT') ||
                       sig.signal.includes('SELLING') || sig.signal.includes('NEAR_SUPPLY') ||
                       sig.signal.includes('ABOVE_UPPER') || sig.signal.includes('DECREASING')
                     ? C.red : C.yellow;
    lines.push(`    ${sigColor}●${C.reset} ${sig.indicator}: ${sigColor}${sig.signal}${C.reset} ${C.dim}(weight: ${sig.weight})${C.reset}`);
  }

  lines.push('');
  lines.push(`  ${C.bold}${confColor}→ ${conf.recommendation}${C.reset}`);

  // ── TRADE PLAN ──
  if (result.tradePlan) {
    lines.push('');
    lines.push(sectionHeader('TRADE PLAN', w));
    lines.push('');

    const tp = result.tradePlan;
    const dirColor = tp.direction === 'LONG' ? C.green : C.red;
    const dirIcon = tp.direction === 'LONG' ? '▲' : '▼';

    lines.push(`  ${dirColor}${C.bold}${dirIcon} ${tp.direction} POSITION${C.reset}`);
    lines.push('');
    lines.push(`  ${C.bold}Entry:${C.reset}          ${C.white}${formatPrice(tp.entry)}${C.reset}`);
    lines.push(`  ${C.bold}Stop Loss:${C.reset}      ${C.red}${formatPrice(tp.stopLoss)}${C.reset} ${C.dim}(-${tp.riskReward.riskPct}%)${C.reset}`);
    lines.push(`  ${C.bold}Primary TP:${C.reset}     ${C.green}${formatPrice(tp.primaryTarget)}${C.reset} ${C.dim}(+${tp.riskReward.rewardPct}%)${C.reset}`);
    lines.push('');

    // R:R
    const rrColor = tp.riskReward.acceptable ? C.green : C.red;
    lines.push(`  ${C.bold}Risk/Reward:${C.reset}    ${rrColor}${C.bold}1:${tp.riskReward.ratio}${C.reset} ${rrColor}[${tp.riskReward.grade}]${C.reset}`);
    lines.push(`  ${C.bold}Risk:${C.reset}           ${C.red}${formatPrice(tp.riskReward.risk)}${C.reset} ${C.dim}(${tp.riskReward.riskPct}%)${C.reset}`);
    lines.push(`  ${C.bold}Reward:${C.reset}         ${C.green}${formatPrice(tp.riskReward.reward)}${C.reset} ${C.dim}(${tp.riskReward.rewardPct}%)${C.reset}`);
    lines.push('');

    // Position sizing
    lines.push(`  ${C.bold}Position Size:${C.reset}  ${tp.position.size} units`);
    lines.push(`  ${C.bold}Position Value:${C.reset} $${tp.position.positionValue.toLocaleString()}`);
    lines.push(`  ${C.bold}Max Loss:${C.reset}       ${C.red}$${tp.position.maxLoss}${C.reset} ${C.dim}(${tp.position.riskPercentage}% of account)${C.reset}`);
    if (tp.position.leverage > 1) {
      lines.push(`  ${C.bold}Leverage:${C.reset}       ${C.yellow}${tp.position.leverage}x${C.reset}`);
      lines.push(`  ${C.bold}Margin Req:${C.reset}     $${tp.position.marginRequired.toLocaleString()}`);
    }

    // Take-profit targets
    lines.push('');
    lines.push(`  ${C.bold}Take-Profit Targets:${C.reset}`);
    for (const t of tp.targets) {
      lines.push(`    ${C.green}${t.label}:${C.reset} ${formatPrice(t.price)} ${C.dim}(+${t.rewardPct}%)${C.reset}`);
    }

    // Exit strategy
    lines.push('');
    lines.push(`  ${C.bold}Exit Strategy:${C.reset}`);
    lines.push(`    ${C.dim}1.${C.reset} ${tp.exitStrategy.partial1.label} at ${formatPrice(tp.exitStrategy.partial1.target)}`);
    lines.push(`    ${C.dim}2.${C.reset} ${tp.exitStrategy.partial2.label} at ${formatPrice(tp.exitStrategy.partial2.target)}`);
    lines.push(`    ${C.dim}3.${C.reset} ${tp.exitStrategy.runner.label} at ${formatPrice(tp.exitStrategy.runner.target)}`);
    lines.push(`    ${C.dim}4.${C.reset} ${tp.exitStrategy.trailingStop.label}`);

    // Warnings
    if (tp.warnings.length > 0) {
      lines.push('');
      for (const w of tp.warnings) {
        lines.push(`  ${w}`);
      }
    }
  }

  // ── SUMMARY ──
  lines.push('');
  lines.push(box('═', w));
  lines.push(centerText('SUMMARY', w, C.bold + C.cyan));
  lines.push(box('─', w));
  for (const line of result.summary) {
    lines.push(`  ${line}`);
  }
  lines.push(box('═', w));
  lines.push('');

  return lines.join('\n');
}

// ── Helpers ──

function formatPrice(price) {
  if (price >= 10000) return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 100) return price.toFixed(2);
  return price.toFixed(4);
}

function colorValue(val) {
  if (val > 0) return `${C.green}+${val}${C.reset}`;
  if (val < 0) return `${C.red}${val}${C.reset}`;
  return `${C.yellow}${val}${C.reset}`;
}

function box(char, width) {
  return `  ${C.dim}${char.repeat(width)}${C.reset}`;
}

function centerText(text, width, color = '') {
  const pad = Math.max(0, Math.floor((width - text.length) / 2));
  return `  ${' '.repeat(pad)}${color}${text}${C.reset}`;
}

function sectionHeader(title, width) {
  const line = '─'.repeat(Math.max(0, width - title.length - 6));
  return `  ${C.bold}${C.cyan}── ${title} ${C.dim}${line}${C.reset}`;
}
