// All canvas drawing for Sunnypatch Allotment. No images, no network:
// every bed, plant, tool and calendar cell is drawn from shapes.

import { CROPS, CROP_KEYS, SEASONS, TOTAL_DAYS, GOAL_COINS, seasonOf } from './data.js';
import { stageOf, isMature, basketTotal, seedsTotal } from './state.js';

export const W = 1280;
export const H = 720;

// Layout
const TOP_H = 56;
const CAL_H = 40;
const PANEL_W = 224;
const GARDEN = { x: PANEL_W + 16, y: TOP_H + CAL_H + 16, w: W - PANEL_W - 32, h: H - TOP_H - CAL_H - 96 };
const BED_H = 158;
const BED_GAP = 22;
const PLOT_W = 236;
const PLOT_H = 138;

export function plotRect(bed, col) {
  const x = GARDEN.x + 14 + col * (PLOT_W + 14);
  const y = GARDEN.y + bed * (BED_H + BED_GAP) + 10;
  return { x, y, w: PLOT_W, h: PLOT_H };
}

export function plotAt(px, py) {
  for (let bed = 0; bed < 3; bed++) {
    for (let col = 0; col < 4; col++) {
      const r = plotRect(bed, col);
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return bed * 4 + col;
    }
  }
  return -1;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Trebuchet MS, Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

/** Draw one plant at stage 0-3 inside a plot rect. */
function drawPlant(ctx, cropKey, stage, cx, groundY, t, wilted, pest) {
  const crop = CROPS[cropKey];
  const sway = Math.sin(t / 600 + cx) * (stage >= 2 ? 2 : 0.5);
  const leaf = wilted ? '#8a7a3a' : crop.leaf;
  ctx.save();
  ctx.translate(cx + sway, groundY);
  if (stage === 0) {
    // seeds: three dots in the soil
    ctx.fillStyle = '#f5deb3';
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath(); ctx.arc(dx, -4, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (stage === 1) {
    // sprout: two small leaves
    ctx.strokeStyle = leaf; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -16); ctx.stroke();
    ctx.fillStyle = leaf;
    ctx.beginPath(); ctx.ellipse(-8, -16, 9, 4, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(8, -16, 9, 4, 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (stage === 2) {
    // growing bush
    ctx.strokeStyle = leaf; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -30); ctx.stroke();
    ctx.fillStyle = leaf;
    for (const [dx, dy, r] of [[-14, -24, 11], [14, -24, 11], [0, -34, 12]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // mature: full plant + fruit by shape
    ctx.strokeStyle = leaf; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -38); ctx.stroke();
    ctx.fillStyle = leaf;
    for (const [dx, dy, r] of [[-18, -30, 13], [18, -30, 13], [0, -42, 14], [-10, -14, 10], [10, -14, 10]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = crop.fruit;
    if (crop.shape === 'flower') {
      // sunflower: big yellow head
      ctx.beginPath(); ctx.arc(0, -52, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath(); ctx.arc(0, -52, 8, 0, Math.PI * 2); ctx.fill();
    } else if (crop.shape === 'root') {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(8, -6); ctx.lineTo(0, 12); ctx.closePath(); ctx.fill();
          } else if (crop.shape === 'leaf') {
      ctx.beginPath(); ctx.ellipse(0, -30, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
    } else if (crop.shape === 'berry') {
      for (const [dx, dy] of [[-12, -26], [12, -30], [0, -44], [-4, -16], [10, -14]]) {
        ctx.beginPath(); ctx.arc(dx, dy, 5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // round fruit: tomato / pumpkin (pumpkin bigger)
      const r = cropKey === 'pumpkin' ? 15 : 8;
      for (const [dx, dy] of [[-14, -28], [12, -32], [0, -46], [-4, -14], [14, -16]]) {
        ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
  if (pest) {
    // aphids: dark dots + warning
    ctx.fillStyle = '#222';
    for (const [dx, dy] of [[-16, -34], [-6, -44], [10, -36]]) {
      ctx.beginPath(); ctx.arc(cx + dx, groundY + dy, 3, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, '!', cx + 26, groundY - 52, 22, '#e03131', 'center');
  }
  if (wilted) text(ctx, 'WATER!', cx + 26, groundY - 52, 13, '#1971c2', 'center');
}

function drawWateringCan(ctx, x, y, scale, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#4dabf7';
  rr(ctx, -16, -12, 30, 24, 6); ctx.fill(); // body
  ctx.fillStyle = '#1971c2';
  rr(ctx, -24, -6, 10, 8, 3); ctx.fill(); // spout base
  ctx.beginPath(); ctx.moveTo(-24, -6); ctx.lineTo(-38, -14); ctx.lineTo(-36, -6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#74c0fc';
  ctx.beginPath(); ctx.arc(-40, -15, 6, 0, Math.PI * 2); ctx.fill(); // rose head
  ctx.strokeStyle = '#1971c2'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(14, -12, 10, -Math.PI / 2, Math.PI / 2); ctx.stroke(); // handle
  ctx.restore();
}

function drawDroplets(ctx, x, y, t) {
  ctx.fillStyle = '#74c0fc';
  for (let i = 0; i < 5; i++) {
    const dy = ((t / 14 + i * 14) % 56);
    const dx = (i - 2) * 9 + Math.sin((t + i * 90) / 200) * 3;
    ctx.beginPath(); ctx.arc(x + dx, y - 8 + dy, 3, 0, Math.PI * 2); ctx.fill();
  }
}

export function draw(state, ui) {
  const { ctx } = ui;
  const t = ui.time;
  const season = SEASONS[seasonOf(state.day)];
  // Sky / grass background
  ctx.fillStyle = season.sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#69a84f';
  ctx.fillRect(0, TOP_H + CAL_H, W, H - TOP_H - CAL_H);
  // soft sun
  ctx.fillStyle = 'rgba(255, 236, 139, 0.9)';
  ctx.beginPath(); ctx.arc(W - 90, 130, 34, 0, Math.PI * 2); ctx.fill();

  drawTopBar(ctx, state, season);
  drawCalendar(ctx, state);
  drawPanel(ctx, state, ui);
  drawGarden(ctx, state, ui);
  drawBottomBar(ctx, state, ui);

  // Welcome title card on a fresh game
  const fresh = state.day === 1 && state.plots.every((p) => !p.crop) && !state.over;
  if (fresh) {
    ctx.fillStyle = 'rgba(20, 40, 20, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff8e1';
    rr(ctx, W / 2 - 330, 150, 660, 300, 18); ctx.fill();
    ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 4;
    rr(ctx, W / 2 - 330, 150, 660, 300, 18); ctx.stroke();
    text(ctx, 'SUNNYPATCH ALLOTMENT', W / 2, 205, 34, '#2b8a3e', 'center');
    text(ctx, 'Grow a garden from Spring to Autumn', W / 2, 252, 20, '#495057', 'center');
    text(ctx, '1–6  pick a seed packet      Click a plot to sow', W / 2, 300, 18, '#343a40', 'center');
    text(ctx, 'W  watering can      Click a ripe crop to harvest', W / 2, 330, 18, '#343a40', 'center');
    text(ctx, 'SPACE  end the day      Earn 500 coins by Day 90!', W / 2, 360, 18, '#343a40', 'center');
    text(ctx, 'Click anywhere to start', W / 2, 415, 18, '#e8590c', 'center');
  }

  if (state.over) {
    ctx.fillStyle = 'rgba(20, 40, 20, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff8e1';
    rr(ctx, W / 2 - 300, 200, 600, 240, 18); ctx.fill();
    ctx.strokeStyle = state.won ? '#2f9e44' : '#e03131'; ctx.lineWidth = 4;
    rr(ctx, W / 2 - 300, 200, 600, 240, 18); ctx.stroke();
    text(ctx, state.won ? 'HARVEST FESTIVAL!' : 'AUTUMN ENDS', W / 2, 250, 32, state.won ? '#2b8a3e' : '#862e9c', 'center');
    text(ctx, `You earned ${state.earned} coins  ·  goal ${GOAL_COINS}`, W / 2, 300, 20, '#343a40', 'center');
    text(ctx, `Basket: ${basketTotal(state)} crops harvested`, W / 2, 332, 18, '#495057', 'center');
    text(ctx, state.won ? 'The village feasts on your harvest!' : 'The frost came — try a better plan next year!', W / 2, 364, 18, '#495057', 'center');
    text(ctx, 'Press R to plant again', W / 2, 410, 18, '#e8590c', 'center');
  }

  // Watering can follows the mouse when selected
  if (state.selected === 'can' && !state.over && !fresh && ui.mouse.x > PANEL_W) {
    drawWateringCan(ctx, ui.mouse.x, ui.mouse.y - 10, 1.15, -0.35);
  }
}

function drawTopBar(ctx, state, season) {
  ctx.fillStyle = '#2b4a2b';
  ctx.fillRect(0, 0, W, TOP_H);
  text(ctx, 'Sunnypatch Allotment', 16, TOP_H / 2 + 1, 24, '#fff8e1');
  text(ctx, `${season.name}  ·  Day ${Math.min(state.day, TOTAL_DAYS)} / ${TOTAL_DAYS}`, W / 2, TOP_H / 2 + 1, 22, season.color, 'center');
  const weatherIcon = state.weather === 'rain' ? 'Rain' : state.weather === 'heatwave' ? 'Heatwave' : 'Sunny';
  text(ctx, weatherIcon, W / 2 + 210, TOP_H / 2 + 1, 18, '#ffe8cc', 'center');
  text(ctx, `Coins ${state.coins}   ·   goal ${GOAL_COINS}   ·   earned ${state.earned}`, W - 16, TOP_H / 2 + 1, 18, '#ffd43b', 'right');
}

function drawCalendar(ctx, state) {
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(0, TOP_H, W, CAL_H);
  const x0 = 16;
  const cw = (W - 32) / TOTAL_DAYS;
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const s = SEASONS[seasonOf(d)];
    const x = x0 + (d - 1) * cw;
    ctx.fillStyle = d === state.day ? '#e8590c' : s.color;
    ctx.fillRect(x + 0.5, TOP_H + 6, cw - 1, CAL_H - 12);
    if (d === state.day) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 0.5, TOP_H + 6, cw - 1, CAL_H - 12);
    }
  }
  text(ctx, 'SPRING', x0 + 15 * cw, TOP_H + CAL_H / 2, 13, '#2b8a3e', 'center');
  text(ctx, 'SUMMER', x0 + 45 * cw, TOP_H + CAL_H / 2, 13, '#8a6d00', 'center');
  text(ctx, 'AUTUMN', x0 + 75 * cw, TOP_H + CAL_H / 2, 13, '#8a4b00', 'center');
}

function drawPanel(ctx, state, ui) {
  ctx.fillStyle = '#fff3d6';
  ctx.fillRect(0, TOP_H + CAL_H, PANEL_W, H - TOP_H - CAL_H);
  ctx.fillStyle = '#e9c893';
  ctx.fillRect(PANEL_W - 4, TOP_H + CAL_H, 4, H - TOP_H - CAL_H);
  let y = TOP_H + CAL_H + 24;
  text(ctx, 'SEED PACKETS', 16, y, 16, '#5c3d1a');
  y += 30;
  CROP_KEYS.forEach((key, i) => {
    const crop = CROPS[key];
    const sel = state.selected === key;
    const box = { x: 14, y: y - 17, w: PANEL_W - 28, h: 34 };
    ctx.fillStyle = sel ? '#b2f2bb' : '#ffffff';
    rr(ctx, box.x, box.y, box.w, box.h, 8); ctx.fill();
    ctx.strokeStyle = sel ? '#2b8a3e' : '#ced4da'; ctx.lineWidth = sel ? 3 : 1.5;
    rr(ctx, box.x, box.y, box.w, box.h, 8); ctx.stroke();
    // mini plant icon
    ctx.fillStyle = crop.leaf;
    ctx.beginPath(); ctx.arc(box.x + 20, box.y + 17, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath(); ctx.arc(box.x + 20, box.y + 17, 4, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}  ${crop.name}`, box.x + 36, box.y + 13, 14, '#343a40');
    text(ctx, `${crop.seedCost}c`, box.x + box.w - 36, box.y + 13, 13, '#868e96', 'right');
    text(ctx, `x${state.seeds[key]}`, box.x + box.w - 10, box.y + 13, 15, state.seeds[key] > 0 ? '#2b8a3e' : '#e03131', 'right');
    // season dots
    crop.seasons.forEach((s, j) => {
      ctx.fillStyle = SEASONS[s].color;
      ctx.beginPath(); ctx.arc(box.x + 36 + j * 10, box.y + 27, 3, 0, Math.PI * 2); ctx.fill();
    });
    y += 42;
  });
  // Watering can tool
  const canSel = state.selected === 'can';
  ctx.fillStyle = canSel ? '#a5d8ff' : '#ffffff';
  rr(ctx, 14, y, PANEL_W - 28, 40, 8); ctx.fill();
  ctx.strokeStyle = canSel ? '#1971c2' : '#ced4da'; ctx.lineWidth = canSel ? 3 : 1.5;
  rr(ctx, 14, y, PANEL_W - 28, 40, 8); ctx.stroke();
  drawWateringCan(ctx, 40, y + 20, 0.9, -0.3);
  text(ctx, 'W  Watering can', 62, y + 20, 15, '#343a40');
  y += 54;
  // Basket / harvest inventory
  text(ctx, 'HARVEST BASKET', 16, y, 16, '#5c3d1a');
  y += 26;
  let any = false;
  CROP_KEYS.forEach((key) => {
    if (state.basket[key] > 0) {
      any = true;
      ctx.fillStyle = CROPS[key].fruit;
      ctx.beginPath(); ctx.arc(24, y, 6, 0, Math.PI * 2); ctx.fill();
      text(ctx, `${CROPS[key].name}  x${state.basket[key]}`, 38, y, 14, '#343a40');
      y += 20;
    }
  });
  if (!any) text(ctx, 'Nothing harvested yet.', 16, y, 13, '#868e96');
  y += 30;
  text(ctx, `Seeds left: ${seedsTotal(state)}`, 16, y, 13, '#495057');
  text(ctx, `Harvested: ${basketTotal(state)}`, 16, y + 20, 13, '#495057');
  text(ctx, 'B  buy a seed at market', 16, y + 44, 12, '#868e96');
  text(ctx, 'Click aphids to squash them', 16, y + 62, 12, '#868e96');
  ui.panelBottom = y + 62;
}

function drawGarden(ctx, state, ui) {
  const t = ui.time;
  for (let bed = 0; bed < 3; bed++) {
    const bedY = GARDEN.y + bed * (BED_H + BED_GAP);
    ctx.fillStyle = '#5d3a1a';
    rr(ctx, GARDEN.x, bedY, GARDEN.w, BED_H, 12); ctx.fill();
    text(ctx, `BED ${bed + 1}`, GARDEN.x + 12, bedY - 2, 12, '#d3f9d8');
    for (let col = 0; col < 4; col++) {
      const idx = bed * 4 + col;
      const r = plotRect(bed, col);
      const plot = state.plots[idx];
      const hover = ui.hoverPlot === idx;
      ctx.fillStyle = plot.watered ? '#5a3a22' : '#7a5230';
      rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
      if (hover) {
        ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
        rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke();
      }
      // soil furrows
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
      for (const fy of [r.y + 46, r.y + 92]) {
        ctx.beginPath(); ctx.moveTo(r.x + 10, fy); ctx.lineTo(r.x + r.w - 10, fy); ctx.stroke();
      }
      if (plot.crop) {
        const stage = stageOf(plot);
        drawPlant(ctx, plot.crop, stage, r.x + r.w / 2, r.y + r.h - 22, t, plot.wilted, plot.pest);
        if (plot.watered) drawDroplets(ctx, r.x + r.w / 2, r.y + 18, t);
        if (isMature(plot)) {
          ctx.fillStyle = 'rgba(255, 212, 59, 0.95)';
          rr(ctx, r.x + r.w - 74, r.y + 8, 66, 22, 10); ctx.fill();
          text(ctx, 'RIPE!', r.x + r.w - 41, r.y + 19, 13, '#7a4a00', 'center');
        }
        text(ctx, `${CROPS[plot.crop].name} · ${['seed', 'sprout', 'growing', 'ripe'][stage]}`, r.x + 10, r.y + 14, 12, '#ffe8cc');
      } else {
        text(ctx, 'empty plot', r.x + r.w / 2, r.y + r.h / 2, 14, 'rgba(255,232,204,0.55)', 'center');
      }
    }
  }
}

function drawBottomBar(ctx, state, ui) {
  const y = H - 56;
  ctx.fillStyle = '#2b4a2b';
  ctx.fillRect(0, y, W, 56);
  const msg = state.log[state.log.length - 1] ?? '';
  text(ctx, msg, 16, y + 28, 16, '#fff8e1');
  // End Day button
  const bx = W - 220;
  const hover = ui.mouse.x >= bx && ui.mouse.x <= bx + 200 && ui.mouse.y >= y + 8 && ui.mouse.y <= y + 48;
  ctx.fillStyle = state.over ? '#868e96' : hover ? '#ffd43b' : '#fab005';
  rr(ctx, bx, y + 8, 200, 40, 10); ctx.fill();
  text(ctx, state.over ? 'SEASON OVER' : 'END DAY  (Space)', bx + 100, y + 28, 16, '#3a2b00', 'center');
  ui.endDayButton = { x: bx, y: y + 8, w: 200, h: 40 };
}
