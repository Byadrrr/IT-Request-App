# Futures Trading Analysis System v1.0

Professional-grade technical analysis and risk management system for Futures markets.

## Features

### Technical Indicators
| Category | Indicators |
|----------|-----------|
| **Trend** | EMA (8/21/50/200), SMA, WMA, ADX, Market Structure (HH/HL/LH/LL) |
| **Momentum** | RSI (14), MACD (12/26/9), Stochastic (14/3), CCI, Williams %R |
| **Volatility** | Bollinger Bands (20/2), ATR (14), Keltner Channels, Squeeze Detection |
| **Volume** | OBV, VWAP, CMF (20), Volume Profile (POC/VAH/VAL), Volume Anomaly |
| **Patterns** | RSI Divergence, MACD Divergence, Supply/Demand Zones, Fair Value Gaps |

### Analysis Modules
- **Trend Analysis** — Multi-method trend determination (Market Structure + EMA Alignment + ADX)
- **Support/Resistance** — Swing levels, Volume Profile, Pivot Points, Round Numbers, Clustering
- **Supply/Demand Zones** — Institutional order blocks, zone strength scoring, freshness tracking
- **Fair Value Gaps** — Bullish/Bearish imbalance detection

### Risk Management
- Minimum R:R ratio enforcement (1:2)
- ATR-based stop-loss placement
- Multi-target exit strategy (TP1-TP4 with scaling)
- Position sizing based on account risk %
- Trailing stop activation
- Max drawdown estimation

### Confluence Scoring
Weighted signal aggregation from all indicators:
- Score range: -10 (strong sell) to +10 (strong buy)
- Direction: LONG / SHORT / NEUTRAL
- Strength: STRONG / MODERATE / WEAK

## Usage

```bash
# Default BTC Futures analysis
node index.js

# Custom parameters
node index.js --balance 50000 --risk 2 --leverage 5

# Test scenarios
node index.js --scenario bullishTrend
node index.js --scenario bearishTrend
node index.js --scenario ranging
node index.js --scenario esFutures
node index.js --scenario nqFutures
node index.js --scenario highVolatility

# Run all scenarios
node index.js --all

# JSON output
node index.js --json

# Help
node index.js --help
```

## Options

| Flag | Description | Default |
|------|-------------|---------|
| `--symbol, -s` | Trading symbol | BTCUSDT |
| `--scenario` | Test scenario name | — |
| `--balance, -b` | Account balance (USD) | 10000 |
| `--risk, -r` | Risk per trade (%) | 1 |
| `--leverage, -l` | Leverage multiplier | 1 |
| `--all` | Run all scenarios | false |
| `--json` | Raw JSON output | false |

## Architecture

```
src/
├── indicators/          # Technical indicator calculations
│   ├── movingAverages.js   # SMA, EMA, WMA, VWMA, Crossovers
│   ├── oscillators.js      # RSI, Stochastic, CCI, Williams %R
│   ├── volatility.js       # ATR, Bollinger, Keltner, ADX, Squeeze
│   ├── volume.js           # OBV, VWAP, CMF, Volume Profile
│   ├── macd.js             # MACD, Signal, Histogram, Divergence
│   └── index.js            # Unified exports
├── analysis/            # Market structure analysis
│   ├── trendAnalysis.js    # Trend determination (multi-method)
│   ├── supportResistance.js # S/R levels, pivots, clustering
│   ├── supplyDemand.js     # Supply/Demand zones, FVG
│   └── index.js
├── risk/                # Risk management
│   └── riskManager.js      # R:R, position sizing, trade plans
├── signals/             # Signal generation
│   └── signalGenerator.js  # Confluence scoring, recommendations
├── data/                # Data handling
│   └── sampleData.js       # OHLCV generator, test scenarios
└── utils/               # Utilities
    └── formatter.js        # Color-coded CLI output
```

## Disclaimer

This tool is for educational and analytical purposes only. It does not constitute financial advice. Always do your own research and manage risk appropriately when trading futures.
