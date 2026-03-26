/**
 * Support & Resistance Identification
 * Uses pivot points, swing levels, and volume clusters
 */

import { volumeProfile } from '../indicators/volume.js';

/**
 * Identify key support and resistance levels
 * Uses multiple methods and clusters nearby levels
 */
export function identifyKeyLevels(highs, lows, closes, volumes) {
  const levels = [];

  // Method 1: Swing-based S/R
  const swingLevels = findSwingLevels(highs, lows, closes);
  levels.push(...swingLevels);

  // Method 2: Volume Profile levels
  const vp = volumeProfile(highs, lows, closes, volumes);
  levels.push(
    { price: vp.poc, type: 'poc', strength: 5, label: 'Volume POC' },
    { price: vp.valueAreaHigh, type: 'resistance', strength: 4, label: 'Value Area High' },
    { price: vp.valueAreaLow, type: 'support', strength: 4, label: 'Value Area Low' }
  );

  // Method 3: Round numbers (psychological levels)
  const roundLevels = findRoundNumbers(closes);
  levels.push(...roundLevels);

  // Method 4: Pivot Points
  const pivots = calculatePivotPoints(highs, lows, closes);
  levels.push(...pivots);

  // Cluster nearby levels
  const clustered = clusterLevels(levels, closes[closes.length - 1]);

  // Sort by proximity to current price
  const currentPrice = closes[closes.length - 1];
  clustered.sort((a, b) => Math.abs(a.price - currentPrice) - Math.abs(b.price - currentPrice));

  // Separate into support and resistance
  const support = clustered
    .filter(l => l.price < currentPrice)
    .sort((a, b) => b.price - a.price); // Nearest first

  const resistance = clustered
    .filter(l => l.price >= currentPrice)
    .sort((a, b) => a.price - b.price); // Nearest first

  return {
    support: support.slice(0, 5),
    resistance: resistance.slice(0, 5),
    allLevels: clustered,
    volumeProfile: vp,
    pivotPoints: pivots
  };
}

/**
 * Find swing-based support and resistance
 */
function findSwingLevels(highs, lows, closes, lookback = 5) {
  const levels = [];
  const touchThreshold = 0.002; // 0.2% tolerance

  // Find swing highs (resistance candidates)
  for (let i = lookback; i < highs.length - 1; i++) {
    let isSwingHigh = true;
    for (let j = 1; j <= lookback; j++) {
      if (i - j < 0 || highs[i] < highs[i - j]) {
        isSwingHigh = false;
        break;
      }
    }
    if (isSwingHigh) {
      // Count touches
      let touches = 0;
      for (let k = 0; k < highs.length; k++) {
        if (Math.abs(highs[k] - highs[i]) / highs[i] < touchThreshold) touches++;
      }
      levels.push({
        price: highs[i],
        type: 'resistance',
        strength: Math.min(touches, 5),
        label: `Swing High (${touches} touches)`
      });
    }
  }

  // Find swing lows (support candidates)
  for (let i = lookback; i < lows.length - 1; i++) {
    let isSwingLow = true;
    for (let j = 1; j <= lookback; j++) {
      if (i - j < 0 || lows[i] > lows[i - j]) {
        isSwingLow = false;
        break;
      }
    }
    if (isSwingLow) {
      let touches = 0;
      for (let k = 0; k < lows.length; k++) {
        if (Math.abs(lows[k] - lows[i]) / lows[i] < touchThreshold) touches++;
      }
      levels.push({
        price: lows[i],
        type: 'support',
        strength: Math.min(touches, 5),
        label: `Swing Low (${touches} touches)`
      });
    }
  }

  return levels;
}

/**
 * Find psychological round number levels
 */
function findRoundNumbers(closes) {
  const currentPrice = closes[closes.length - 1];
  const levels = [];

  // Determine round number interval based on price magnitude
  let interval;
  if (currentPrice > 50000) interval = 5000;
  else if (currentPrice > 10000) interval = 1000;
  else if (currentPrice > 1000) interval = 100;
  else if (currentPrice > 100) interval = 25;
  else if (currentPrice > 10) interval = 5;
  else interval = 1;

  const base = Math.floor(currentPrice / interval) * interval;

  for (let i = -3; i <= 3; i++) {
    const price = base + i * interval;
    if (price > 0) {
      levels.push({
        price,
        type: price < currentPrice ? 'support' : 'resistance',
        strength: 2,
        label: `Round Number ${price}`
      });
    }
  }

  return levels;
}

/**
 * Calculate Classic Pivot Points
 */
function calculatePivotPoints(highs, lows, closes) {
  // Use last complete period
  const h = highs[highs.length - 2] || highs[highs.length - 1];
  const l = lows[lows.length - 2] || lows[lows.length - 1];
  const c = closes[closes.length - 2] || closes[closes.length - 1];

  const pivot = (h + l + c) / 3;
  const r1 = 2 * pivot - l;
  const s1 = 2 * pivot - h;
  const r2 = pivot + (h - l);
  const s2 = pivot - (h - l);
  const r3 = h + 2 * (pivot - l);
  const s3 = l - 2 * (h - pivot);

  return [
    { price: pivot, type: 'poc', strength: 3, label: 'Pivot Point' },
    { price: r1, type: 'resistance', strength: 3, label: 'R1' },
    { price: r2, type: 'resistance', strength: 2, label: 'R2' },
    { price: r3, type: 'resistance', strength: 1, label: 'R3' },
    { price: s1, type: 'support', strength: 3, label: 'S1' },
    { price: s2, type: 'support', strength: 2, label: 'S2' },
    { price: s3, type: 'support', strength: 1, label: 'S3' }
  ];
}

/**
 * Cluster nearby levels to avoid redundancy
 */
function clusterLevels(levels, currentPrice, clusterPct = 0.005) {
  if (levels.length === 0) return [];

  const sorted = [...levels].sort((a, b) => a.price - b.price);
  const clusters = [];
  let currentCluster = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const prevPrice = currentCluster[currentCluster.length - 1].price;
    if (Math.abs(sorted[i].price - prevPrice) / prevPrice < clusterPct) {
      currentCluster.push(sorted[i]);
    } else {
      clusters.push(mergeCluster(currentCluster));
      currentCluster = [sorted[i]];
    }
  }
  clusters.push(mergeCluster(currentCluster));

  return clusters;
}

function mergeCluster(cluster) {
  const avgPrice = cluster.reduce((sum, l) => sum + l.price, 0) / cluster.length;
  const maxStrength = Math.min(cluster.reduce((sum, l) => sum + l.strength, 0), 10);
  const labels = [...new Set(cluster.map(l => l.label))].join(' + ');
  const type = cluster[0].type;

  return {
    price: Math.round(avgPrice * 100) / 100,
    strength: maxStrength,
    type,
    label: labels,
    confluenceCount: cluster.length
  };
}
