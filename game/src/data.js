// Crop and season data for Sunnypatch Allotment.
// Every crop is an original invention for this game: its own name, look,
// price, growth time and favourite seasons. No real-world variety names.

export const SEASONS = [
  { name: 'Spring', days: 30, color: '#7ec850', sky: '#bfe8a8', soil: '#7a5230' },
  { name: 'Summer', days: 30, color: '#f2b705', sky: '#ffe9a8', soil: '#8a5a33' },
  { name: 'Autumn', days: 30, color: '#e07b39', sky: '#f7c98f', soil: '#6e4a2c' },
];
export const TOTAL_DAYS = 90;
export const GOAL_COINS = 500;

/** A crop type: cost to sow one seed, days of watered growth to mature, sale value, seasons it likes. */
export const CROPS = {
  tomato:     { name: 'Tomato',    seedCost: 4, growDays: 5, value: 12, seasons: [0, 1], leaf: '#2f9e44', fruit: '#e03131', shape: 'round' },
  carrot:     { name: 'Carrot',    seedCost: 2, growDays: 4, value: 7,  seasons: [0, 2], leaf: '#51cf66', fruit: '#f76707', shape: 'root' },
  lettuce:    { name: 'Lettuce',   seedCost: 2, growDays: 3, value: 6,  seasons: [0],    leaf: '#94d82d', fruit: '#a9e34b', shape: 'leaf' },
  sunflower:  { name: 'Sunflower', seedCost: 3, growDays: 6, value: 11, seasons: [1],    leaf: '#2f9e44', fruit: '#ffd43b', shape: 'flower' },
  strawberry: { name: 'Strawberry', seedCost: 5, growDays: 5, value: 14, seasons: [1, 2], leaf: '#37b24d', fruit: '#f783ac', shape: 'berry' },
  pumpkin:    { name: 'Pumpkin',   seedCost: 6, growDays: 7, value: 18, seasons: [2],    leaf: '#2b8a3e', fruit: '#f76707', shape: 'round' },
};
export const CROP_KEYS = Object.keys(CROPS);

/** Season index (0 Spring, 1 Summer, 2 Autumn) for a 1-based day. */
export function seasonOf(day) {
  return Math.min(2, Math.floor((day - 1) / 30));
}

/** 0..1 multiplier: a crop grows full speed in a liked season, half speed otherwise. */
export function seasonFactor(cropKey, day) {
  return CROPS[cropKey].seasons.includes(seasonOf(day)) ? 1 : 0.5;
}

/** Deterministic RNG so screenshots and replays are reproducible. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
