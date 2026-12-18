// Tiny WebAudio synth: no audio files, everything is oscillators.
let ctx = null;
function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur = 0.12, type = 'sine', gain = 0.08, when = 0) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
export const sfx = {
  play() { tone(520, 0.1, 'triangle'); tone(780, 0.14, 'triangle', 0.06, 0.05); },
  attack() { tone(180, 0.16, 'sawtooth', 0.07); tone(90, 0.2, 'square', 0.05, 0.03); },
  spell() { tone(880, 0.2, 'sine', 0.07); tone(1320, 0.24, 'sine', 0.05, 0.08); },
  hurt() { tone(140, 0.22, 'sawtooth', 0.09); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.09, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, i * 0.15)); },
  click() { tone(660, 0.05, 'sine', 0.04); },
};
