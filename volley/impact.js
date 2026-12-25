// Short filtered noise bursts over a falling resonant thump.
const impacts = {
  pass: [185, 860, 0.13, 0.18],
  set: [330, 2600, 0.085, 0.1],
  spike: [132, 3800, 0.21, 0.31],
  block: [240, 1550, 0.105, 0.35],
  slide: [145, 640, 0.16, 0.18],
  serve: [175, 2000, 0.14, 0.22],
  jumpServe: [150, 3100, 0.19, 0.29]
};
let context, noise;

export function enableAudio() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.25), context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  if (context.state === 'suspended') context.resume();
}

export function impactSound(action, quality) {
  if (context?.state !== 'running') return;
  const [pitch, cutoff, duration, volume] = impacts[action];
  const now = context.currentTime;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume * (0.75 + quality * 0.25), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  gain.connect(context.destination);
  const tone = context.createOscillator();
  tone.frequency.setValueAtTime(pitch * 1.6, now);
  tone.frequency.exponentialRampToValueAtTime(pitch * 0.42, now + duration * 0.7);
  tone.connect(gain);
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = cutoff;
  source.connect(filter).connect(gain);
  for (const node of [tone, source]) {
    node.start(now);
    node.stop(now + duration);
  }
}
