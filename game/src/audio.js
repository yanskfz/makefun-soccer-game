// Tiny synthesized sound from the WebAudio API — no audio files, nothing to
// load: a referee's whistle, the thump of a kick and a swell of crowd noise
// when the ball crosses the line. Everything is guarded: a browser that
// refuses audio simply stays silent.

let context = null;

function audioContext() {
  if (context) return context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

export function unlockAudio() {
  const ctx = audioContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(freqFrom, freqTo, seconds, type, gainPeak, when = 0) {
  const ctx = audioContext();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
  gain.gain.setValueAtTime(gainPeak, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noise(seconds, gainPeak, filterFreq, when = 0) {
  const ctx = audioContext();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + seconds * 0.3);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

export function playWhistle(long = false) {
  tone(2350, 2100, long ? 0.55 : 0.16, 'square', 0.045);
  if (long) tone(2350, 1900, 0.5, 'square', 0.04, 0.09);
}

export function playKick(power = 0.5) {
  tone(150, 55, 0.09 + power * 0.05, 'sine', 0.16 + power * 0.12);
}

export function playGoalCheer() {
  noise(1.5, 0.20, 900);
  noise(1.1, 0.12, 1400, 0.12);
  tone(523, 523, 0.14, 'triangle', 0.06, 0);
  tone(659, 659, 0.14, 'triangle', 0.06, 0.12);
  tone(784, 784, 0.3, 'triangle', 0.07, 0.24);
}
