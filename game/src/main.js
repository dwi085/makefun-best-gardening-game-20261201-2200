// Boot, input and the main loop for Sunnypatch Allotment.
// Also builds the deterministic ?shot= scenes the screenshots are taken from:
//   ?shot=start&seed=1   Day 1, fresh allotment, title card
//   ?shot=play&seed=1    Day 24, beds at mixed growth stages, can in hand
//   ?shot=harvest&seed=1 Day 40, ripe crops and a full basket
//   ?shot=autumn&seed=1  Day 78, Autumn calendar, pumpkins ripening

import { CROPS, CROP_KEYS } from './data.js';
import { newGame, sow, water, harvest, squashPest, buySeed, endDay, isMature } from './state.js';
import { draw, plotAt, W, H } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 20261201) || 20261201;

let state = newGame(seed);
const ui = {
  ctx,
  time: 0,
  mouse: { x: -100, y: -100 },
  hoverPlot: -1,
  endDayButton: null,
  panelBottom: 0,
  started: false,
};

function announce(msg) {
  if (!msg) return;
  statusEl.textContent = msg;
  state.log.push(msg);
}

function clickPlot(idx) {
  const plot = state.plots[idx];
  if (plot.pest) { announce(squashPest(state, idx)); sfx.squash(); return; }
  if (plot.crop) {
    if (isMature(plot)) { announce(harvest(state, idx)); sfx.harvest(); return; }
    if (state.selected === 'can') {
      const m = water(state, idx);
      announce(m);
      if (m && m.startsWith('Watered')) sfx.water(); else sfx.error();
      return;
    }
    announce('Still growing — water it with the can (W).');
    return;
  }
  if (state.selected === 'can') { announce('Nothing planted here to water.'); sfx.error(); return; }
  const msg = sow(state, idx);
  announce(msg);
  if (msg && msg.startsWith('Sowed')) sfx.sow(); else if (msg) sfx.error();
}

function panelClick(x, y) {
  // Seed packet rows: first row top at TOP_H + CAL_H + 24 + 30 - 17, each 42 high.
  const top0 = 56 + 40 + 54 - 17;
  for (let i = 0; i < CROP_KEYS.length; i++) {
    const rowY = top0 + i * 42;
    if (x >= 14 && x <= 210 && y >= rowY && y <= rowY + 34) {
      state.selected = CROP_KEYS[i];
      announce(`${CROPS[CROP_KEYS[i]].name} seeds selected — click a plot to sow.`);
      return true;
    }
  }
  // Watering can row, just below the packets.
  const canY = top0 + CROP_KEYS.length * 42 + 8;
  if (x >= 14 && x <= 210 && y >= canY && y <= canY + 40) {
    state.selected = 'can';
    announce('Watering can in hand — click a plot to water it.');
    return true;
  }
  return false;
}

function toGameCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('mousemove', (e) => {
  const p = toGameCoords(e);
  ui.mouse = p;
  ui.hoverPlot = plotAt(p.x, p.y);
});

canvas.addEventListener('click', (e) => {
  const p = toGameCoords(e);
  ui.started = true;
  if (state.over) return;
  if (ui.endDayButton && p.x >= ui.endDayButton.x && p.x <= ui.endDayButton.x + ui.endDayButton.w
    && p.y >= ui.endDayButton.y && p.y <= ui.endDayButton.y + ui.endDayButton.h) {
    endDay(state);
    sfx.day();
    if (state.over && state.won) sfx.win();
    return;
  }
  if (p.x < 224 && panelClick(p.x, p.y)) return;
  const idx = plotAt(p.x, p.y);
  if (idx >= 0) clickPlot(idx);
});

window.addEventListener('keydown', (e) => {
  if (state.over) {
    if (e.key === 'r' || e.key === 'R') { state = newGame(seed); ui.started = false; }
    return;
  }
  const n = Number(e.key);
  if (n >= 1 && n <= 6) {
    state.selected = CROP_KEYS[n - 1];
    announce(`${CROPS[state.selected].name} seeds selected.`);
  } else if (e.key === 'w' || e.key === 'W') {
    state.selected = 'can';
    announce('Watering can in hand.');
  } else if (e.key === ' ') {
    e.preventDefault();
    endDay(state);
    sfx.day();
    if (state.over && state.won) sfx.win();
  } else if (e.key === 'b' || e.key === 'B') {
    const key = state.selected === 'can' ? 'tomato' : state.selected;
    announce(buySeed(state, key));
  } else if (e.key === 'r' || e.key === 'R') {
    state = newGame(seed);
    ui.started = false;
  }
});

// ---- deterministic screenshot scenes ---------------------------------------

function setPlot(s, idx, crop, progress, watered = false, pest = false) {
  const plot = s.plots[idx];
  plot.crop = crop;
  plot.progress = progress;
  plot.watered = watered;
  plot.pest = pest;
  plot.dryDays = 0;
  plot.wilted = false;
}

function buildShot(name) {
  const s = newGame(seed);
  if (name === 'start') {
    s.day = 1;
    s.log = ['Welcome to Sunnypatch! Sow seeds, water them, harvest before Autumn ends.'];
    return s;
  }
  if (name === 'play') {
    // Day 24, late Spring: beds at every growth stage, can in hand, one pest.
    s.day = 24;
    s.coins = 86;
    s.earned = 46;
    s.selected = 'can';
    setPlot(s, 0, 'tomato', 5, true);            // ripe
    setPlot(s, 1, 'tomato', 3.4, true);          // growing
    setPlot(s, 2, 'carrot', 2.2, false);         // growing
    setPlot(s, 3, 'lettuce', 0, false);          // seed
    setPlot(s, 4, 'carrot', 4, false);           // ripe
    setPlot(s, 5, 'lettuce', 3, true);           // ripe
    setPlot(s, 6, 'sunflower', 2.5, true, true); // growing + aphids
    setPlot(s, 7, 'tomato', 1.1, false);         // sprout
    setPlot(s, 8, 'strawberry', 4.2, true);      // growing
    setPlot(s, 9, 'carrot', 1.0, true);          // sprout
    setPlot(s, 10, 'lettuce', 1.6, false);       // sprout
    setPlot(s, 11, 'sunflower', 0, false);       // seed
    s.basket = { tomato: 3, carrot: 5, lettuce: 2, sunflower: 0, strawberry: 1, pumpkin: 0 };
    s.log = ['Day 24 — the beds are coming alive. Water the thirsty ones!'];
    return s;
  }
  if (name === 'harvest') {
    // Day 40, Summer: a full basket and ripe rows to pick.
    s.day = 40;
    s.coins = 214;
    s.earned = 174;
    s.selected = 'strawberry';
    setPlot(s, 0, 'tomato', 5, true);
    setPlot(s, 1, 'tomato', 5, true);
    setPlot(s, 2, 'strawberry', 5, false);
    setPlot(s, 3, 'strawberry', 5, false);
    setPlot(s, 4, 'sunflower', 6, true);
    setPlot(s, 5, 'sunflower', 4.4, true);
    setPlot(s, 6, 'carrot', 4, false);
    setPlot(s, 7, 'carrot', 4, false);
    setPlot(s, 8, 'tomato', 3.4, true);
    setPlot(s, 9, 'lettuce', 0, false);
    setPlot(s, 10, 'strawberry', 2.6, true);
    setPlot(s, 11, 'sunflower', 1.2, false);
    s.basket = { tomato: 9, carrot: 12, lettuce: 6, sunflower: 3, strawberry: 5, pumpkin: 0 };
    s.log = ['Day 40 — ripe everywhere! Click a RIPE crop to harvest it.'];
    return s;
  }
  if (name === 'autumn') {
    // Day 78, Autumn: pumpkins ripening, calendar deep in orange, goal in sight.
    s.day = 78;
    s.coins = 431;
    s.earned = 391;
    s.selected = 'pumpkin';
    setPlot(s, 0, 'pumpkin', 7, true);
    setPlot(s, 1, 'pumpkin', 5.6, true);
    setPlot(s, 2, 'pumpkin', 3.1, false);
    setPlot(s, 3, 'carrot', 4, false);
    setPlot(s, 4, 'strawberry', 5, true);
    setPlot(s, 5, 'strawberry', 2.4, true);
    setPlot(s, 6, 'carrot', 2.0, false);
    setPlot(s, 7, 'pumpkin', 7, false);
    setPlot(s, 8, 'tomato', 5, true);
    setPlot(s, 9, 'carrot', 1.2, true);
    setPlot(s, 10, 'lettuce', 0, false);
    setPlot(s, 11, 'pumpkin', 4.9, true);
    s.basket = { tomato: 14, carrot: 18, lettuce: 9, sunflower: 6, strawberry: 8, pumpkin: 2 };
    s.log = ['Day 78 — Autumn! Pumpkins are ripening, 12 days left to reach 500.'];
    return s;
  }
  return s;
}

if (shot) {
  state = buildShot(shot);
  ui.started = true;
  // Freeze the clock so screenshots are identical every run.
  ui.time = 1200;
}

// Debug handle for automated play-tests (read-only state snapshot).
window.__sunnypatch = {
  get state() { return state; },
  get ui() { return ui; },
};

function frame(now) {
  if (!shot) ui.time = now;
  draw(state, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
