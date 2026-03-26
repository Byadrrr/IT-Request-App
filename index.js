#!/usr/bin/env node

/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║       FUTURES TRADING ANALYSIS SYSTEM v1.0                  ║
 * ║       Professional Technical Analysis & Risk Management     ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * Usage:
 *   node index.js                          # Default BTC analysis
 *   node index.js --symbol BTCUSDT         # Specific symbol
 *   node index.js --scenario bullishTrend  # Test scenario
 *   node index.js --scenario bearishTrend
 *   node index.js --scenario ranging
 *   node index.js --scenario esFutures
 *   node index.js --scenario nqFutures
 *   node index.js --balance 50000 --risk 2 --leverage 5
 *   node index.js --all                    # Run all scenarios
 */

import { generateOHLCV, SCENARIOS } from './src/data/sampleData.js';
import { generateSignal } from './src/signals/signalGenerator.js';
import { formatAnalysis } from './src/utils/formatter.js';
import { estimateMaxDrawdown } from './src/risk/riskManager.js';

// ── Parse CLI Arguments ──
function parseArgs() {
  const args = process.argv.slice(2);
  const config = {
    symbol: 'BTCUSDT',
    scenario: null,
    balance: 10000,
    risk: 1,
    leverage: 1,
    all: false,
    json: false,
    help: false
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--symbol':
      case '-s':
        config.symbol = args[++i];
        break;
      case '--scenario':
        config.scenario = args[++i];
        break;
      case '--balance':
      case '-b':
        config.balance = parseFloat(args[++i]);
        break;
      case '--risk':
      case '-r':
        config.risk = parseFloat(args[++i]);
        break;
      case '--leverage':
      case '-l':
        config.leverage = parseInt(args[++i]);
        break;
      case '--all':
        config.all = true;
        break;
      case '--json':
        config.json = true;
        break;
      case '--help':
      case '-h':
        config.help = true;
        break;
    }
  }

  return config;
}

function printHelp() {
  const C = {
    reset: '\x1b[0m', bold: '\x1b[1m', cyan: '\x1b[36m',
    green: '\x1b[32m', yellow: '\x1b[33m', dim: '\x1b[2m'
  };

  console.log(`
${C.bold}${C.cyan}╔══════════════════════════════════════════════════════════════╗
║       FUTURES TRADING ANALYSIS SYSTEM v1.0                  ║
║       Professional Technical Analysis & Risk Management     ║
╚══════════════════════════════════════════════════════════════╝${C.reset}

${C.bold}USAGE:${C.reset}
  node index.js [options]

${C.bold}OPTIONS:${C.reset}
  ${C.green}--symbol, -s${C.reset}     Symbol to analyze (default: BTCUSDT)
  ${C.green}--scenario${C.reset}       Test scenario: bullishTrend, bearishTrend, ranging,
                   esFutures, nqFutures, highVolatility
  ${C.green}--balance, -b${C.reset}    Account balance in USD (default: 10000)
  ${C.green}--risk, -r${C.reset}       Risk per trade in % (default: 1)
  ${C.green}--leverage, -l${C.reset}   Leverage multiplier (default: 1)
  ${C.green}--all${C.reset}            Run analysis on all scenarios
  ${C.green}--json${C.reset}           Output raw JSON data
  ${C.green}--help, -h${C.reset}       Show this help message

${C.bold}EXAMPLES:${C.reset}
  ${C.dim}# Analyze BTC Futures with default settings${C.reset}
  node index.js

  ${C.dim}# Analyze with custom risk parameters${C.reset}
  node index.js --balance 50000 --risk 2 --leverage 3

  ${C.dim}# Test bearish scenario${C.reset}
  node index.js --scenario bearishTrend

  ${C.dim}# Run all scenarios for comparison${C.reset}
  node index.js --all

${C.bold}INDICATORS USED:${C.reset}
  ${C.yellow}Trend:${C.reset}       EMA (8/21/50/200), ADX, Market Structure (HH/HL/LH/LL)
  ${C.yellow}Momentum:${C.reset}    RSI, MACD, Stochastic, CCI
  ${C.yellow}Volatility:${C.reset}  Bollinger Bands, ATR, Keltner Channels
  ${C.yellow}Volume:${C.reset}      OBV, VWAP, CMF, Volume Profile
  ${C.yellow}Patterns:${C.reset}    Divergences, Supply/Demand Zones, FVG, Squeeze

${C.bold}RISK MANAGEMENT:${C.reset}
  • Minimum R:R ratio: 1:2
  • ATR-based stop-loss placement
  • Multi-target exit strategy with trailing stops
  • Position sizing based on account risk %
`);
}

function runAnalysis(ohlcv, config) {
  const result = generateSignal(ohlcv, {
    accountBalance: config.balance,
    riskPct: config.risk,
    leverage: config.leverage
  });

  if (config.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(formatAnalysis(result));
  }

  return result;
}

// ── Main ──
function main() {
  const config = parseArgs();

  if (config.help) {
    printHelp();
    return;
  }

  const C = {
    reset: '\x1b[0m', bold: '\x1b[1m', cyan: '\x1b[36m',
    dim: '\x1b[2m', yellow: '\x1b[33m', green: '\x1b[32m'
  };

  if (config.all) {
    // Run all scenarios
    console.log(`\n${C.bold}${C.cyan}Running all market scenarios...${C.reset}\n`);

    for (const [name, scenario] of Object.entries(SCENARIOS)) {
      console.log(`${C.bold}${C.yellow}━━━ Scenario: ${name.toUpperCase()} ━━━${C.reset}`);
      const ohlcv = generateOHLCV(scenario);
      runAnalysis(ohlcv, config);
      console.log('\n');
    }

    // Drawdown analysis
    console.log(`${C.bold}${C.cyan}── DRAWDOWN ANALYSIS ──${C.reset}\n`);
    const dd = estimateMaxDrawdown(config.balance, config.risk, 10);
    console.log(`  ${C.bold}Scenario:${C.reset} ${dd.scenario}`);
    console.log(`  ${C.bold}Starting Balance:${C.reset} $${config.balance.toLocaleString()}`);
    console.log(`  ${C.bold}After 10 losses:${C.reset} $${dd.finalBalance.toLocaleString()} ${C.dim}(-${dd.totalDrawdownPct}%)${C.reset}`);
    console.log('');
    console.log(`  ${C.dim}Loss #  |  Balance      |  Drawdown${C.reset}`);
    console.log(`  ${C.dim}${'─'.repeat(45)}${C.reset}`);
    for (const d of dd.drawdowns) {
      const color = d.drawdownPct > 15 ? '\x1b[31m' : d.drawdownPct > 8 ? '\x1b[33m' : '\x1b[32m';
      console.log(`  ${C.dim}${String(d.loss).padStart(6)}${C.reset}  |  $${String(d.balance.toFixed(2)).padStart(10)}  |  ${color}-${d.drawdownPct}%${C.reset}`);
    }
    console.log('');

  } else {
    // Single analysis
    let ohlcv;

    if (config.scenario && SCENARIOS[config.scenario]) {
      console.log(`\n${C.dim}Loading scenario: ${config.scenario}${C.reset}`);
      ohlcv = generateOHLCV(SCENARIOS[config.scenario]);
    } else {
      const scenarioConfig = {
        symbol: config.symbol,
        periods: 300,
        startPrice: config.symbol === 'ES' ? 5850 :
                    config.symbol === 'NQ' ? 20500 :
                    config.symbol === 'BTCUSDT' ? 87500 : 1000,
        volatility: config.symbol === 'BTCUSDT' ? 0.015 : 0.008,
        trendBias: 0.0003,
        timeframe: config.symbol === 'BTCUSDT' ? '4h' : '1h'
      };
      ohlcv = generateOHLCV(scenarioConfig);
    }

    runAnalysis(ohlcv, config);
  }
}

main();
