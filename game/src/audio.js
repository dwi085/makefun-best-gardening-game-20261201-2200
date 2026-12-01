// Tiny WebAudio sounds for Sunnypatch Allotment. No audio files, no network:
// every blip is an oscillator, created only after the first user gesture.

let ctx = null;

function audio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  sow() { tone(420, 0.12, 'triangle'); tone(560, 0.1, 'triangle', 0.06, 0.07); },
  water() { tone(900, 0.08, 'sine', 0.05); tone(700, 0.08, 'sine', 0.05, 0.06); tone(500, 0.1, 'sine', 0.05, 0.12); },
  harvest() { tone(523, 0.12, 'triangle'); tone(659, 0.12, 'triangle', 0.07, 0.08); tone(784, 0.18, 'triangle', 0.07, 0.16); },
  error() { tone(180, 0.15, 'square', 0.04); },
  squash() { tone(300, 0.07, 'square', 0.06); tone(180, 0.09, 'square', 0.05, 0.05); },
  day() { tone(392, 0.14, 'triangle', 0.06); tone(523, 0.2, 'triangle', 0.06, 0.12); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, i * 0.12)); },
};
