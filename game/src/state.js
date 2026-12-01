// Game state and the day-by-day simulation for Sunnypatch Allotment.

import { CROPS, CROP_KEYS, TOTAL_DAYS, GOAL_COINS, seasonOf, seasonFactor, mulberry32 } from './data.js';

export const PLOTS = 12; // 3 raised beds x 4 plots

export function newGame(seed = 20261201) {
  return {
    seed,
    rng: mulberry32(seed),
    day: 1,
    coins: 40,
    earned: 0,
    // seeds owned, by crop key
    seeds: { tomato: 3, carrot: 4, lettuce: 4, sunflower: 2, strawberry: 2, pumpkin: 1 },
    // harvested crops in the basket, by crop key
    basket: { tomato: 0, carrot: 0, lettuce: 0, sunflower: 0, strawberry: 0, pumpkin: 0 },
    plots: Array.from({ length: PLOTS }, () => emptyPlot()),
    weather: 'sunny', // sunny | rain | heatwave
    weatherNote: '',
    log: ['Welcome to Sunnypatch! Sow seeds, water them, harvest before Autumn ends.'],
    over: false,
    won: false,
    selected: 'tomato', // crop key, or 'can' for the watering can
    wateredToday: new Set(),
    harvestedToday: 0,
  };
}

export function emptyPlot() {
  return { crop: null, progress: 0, watered: false, dryDays: 0, pest: false, wilted: false };
}

/** Growth stage 0 seed, 1 sprout, 2 growing, 3 mature. */
export function stageOf(plot) {
  if (!plot.crop) return -1;
  const frac = Math.min(1, plot.progress / CROPS[plot.crop].growDays);
  if (frac >= 1) return 3;
  if (frac >= 0.66) return 2;
  if (frac >= 0.33) return 1;
  return 0;
}

export function isMature(plot) {
  return plot.crop !== null && stageOf(plot) === 3;
}

/** Sow a seed in an empty plot. Returns a message for the log, or null if it failed. */
export function sow(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (state.over) return null;
  if (plot.crop) return 'That plot is already planted.';
  const key = state.selected;
  if (key === 'can') return 'Pick a seed packet first (keys 1-6).';
  if (state.seeds[key] <= 0) return `No ${CROPS[key].name} seeds left — buy more at the market (B).`;
  if (state.coins < 0) return 'Out of coins!';
  state.seeds[key]--;
  plot.crop = key;
  plot.progress = 0;
  plot.watered = false;
  plot.dryDays = 0;
  plot.pest = false;
  plot.wilted = false;
  return `Sowed ${CROPS[key].name}.`;
}

/** Water a plot with the can. */
export function water(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (state.over) return null;
  if (!plot.crop) return 'Nothing planted here to water.';
  if (plot.watered) return 'Already watered today.';
  plot.watered = true;
  plot.wilted = false;
  plot.dryDays = 0;
  state.wateredToday.add(plotIndex);
  return `Watered the ${CROPS[plot.crop].name}.`;
}

/** Harvest a mature crop into the basket and sell it at once. */
export function harvest(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (state.over) return null;
  if (!plot.crop) return 'Nothing to harvest here.';
  if (!isMature(plot)) return `${CROPS[plot.crop].name} is not ripe yet — ${stageName(stageOf(plot))}.`;
  const crop = CROPS[plot.crop];
  state.basket[plot.crop]++;
  state.coins += crop.value;
  state.earned += crop.value;
  state.harvestedToday++;
  const name = crop.name;
  state.plots[plotIndex] = emptyPlot();
  return `Harvested ${name} (+${crop.value} coins).`;
}

/** Squash the aphids on a plot. */
export function squashPest(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot.pest) return null;
  plot.pest = false;
  return 'Squashed the aphids!';
}

/** Buy one seed of a crop at the market. */
export function buySeed(state, key) {
  if (state.over) return null;
  const crop = CROPS[key];
  if (state.coins < crop.seedCost) return `Need ${crop.seedCost} coins for ${crop.name} seeds.`;
  state.coins -= crop.seedCost;
  state.seeds[key]++;
  return `Bought a ${crop.name} seed.`;
}

export function stageName(stage) {
  return ['seed', 'sprout', 'growing', 'ripe'][stage] ?? '';
}

/** Roll tomorrow's weather from the seeded RNG. */
function rollWeather(state) {
  const r = state.rng();
  const season = seasonOf(state.day + 1);
  if (season === 1 && r < 0.16) return 'heatwave';
  if (r < 0.3) return 'rain';
  return 'sunny';
}

/** End the day: grow watered crops, spawn pests, roll weather, check the end. */
export function endDay(state) {
  if (state.over) return;
  const notes = [];
  let grew = 0;
  let wilted = 0;
  for (const plot of state.plots) {
    if (!plot.crop) continue;
    if (plot.pest) continue; // aphids stop growth
    if (plot.watered || state.weather === 'rain') {
      plot.progress += seasonFactor(plot.crop, state.day);
      grew++;
      plot.dryDays = 0;
    } else {
      plot.dryDays++;
      if (plot.dryDays >= 2) {
        plot.wilted = true;
        wilted++;
      }
    }
    plot.watered = false;
  }
  if (state.weather === 'rain') notes.push('Rain watered every bed.');
  if (state.weather === 'heatwave') notes.push('Heatwave! Unwatered crops wilted.');
  if (grew > 0) notes.push(`${grew} crop${grew > 1 ? 's' : ''} grew.`);
  if (wilted > 0) notes.push(`${wilted} crop${wilted > 1 ? 's' : ''} wilted — water them!`);
  if (state.harvestedToday > 0) notes.push(`${state.harvestedToday} harvested today.`);
  state.harvestedToday = 0;
  state.wateredToday = new Set();

  // Aphids: from day 4, each growing crop has a small chance to be infested.
  if (state.day >= 4) {
    for (let i = 0; i < state.plots.length; i++) {
      const plot = state.plots[i];
      if (plot.crop && !plot.pest && stageOf(plot) >= 1 && stageOf(plot) < 3 && state.rng() < 0.12) {
        plot.pest = true;
        notes.push(`Aphids on the ${CROPS[plot.crop].name}! Click them to squash.`);
      }
    }
  }

  state.day++;
  if (state.day > TOTAL_DAYS) {
    state.over = true;
    state.won = state.earned >= GOAL_COINS;
    notes.push(state.won
      ? `Autumn ends — ${state.earned} coins earned. Goal reached!`
      : `Autumn ends — ${state.earned} coins earned, goal was ${GOAL_COINS}.`);
  } else {
    state.weather = rollWeather(state);
    if (state.weather === 'rain') notes.push('Tomorrow: rain is coming.');
    if (state.weather === 'heatwave') notes.push('Tomorrow: heatwave — water everything!');
  }
  state.log = notes.length > 0 ? notes : ['A quiet day in the allotment.'];
  state.weatherNote = notes.join(' ');
}

/** How many of each thing the HUD needs. */
export function basketTotal(state) {
  return CROP_KEYS.reduce((n, k) => n + state.basket[k], 0);
}
export function seedsTotal(state) {
  return CROP_KEYS.reduce((n, k) => n + state.seeds[k], 0);
}
