export type CounterSound = "attempt" | "capture" | "reset" | "undo";

const masterVolume = 0.36;

let audioContext: AudioContext | null = null;

function getAudioContext() {
  audioContext ??= new AudioContext();
  return audioContext;
}

export function playCounterSound(sound: CounterSound) {
  const context = getAudioContext();
  void context.resume();

  if (sound === "attempt") {
    playTinyToot(context);
  }

  if (sound === "capture") {
    playFlushVictory(context);
  }

  if (sound === "undo") {
    playPlungerPop(context);
  }

  if (sound === "reset") {
    playTankGurgle(context);
  }
}

function playTone(
  context: AudioContext,
  {
    duration,
    frequency,
    gain = 0.14,
    start = 0,
    type = "sine",
  }: {
    duration: number;
    frequency: number;
    gain?: number;
    start?: number;
    type?: OscillatorType;
  },
) {
  const now = context.currentTime + start;
  const oscillator = context.createOscillator();
  const volume = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(gain * masterVolume, now + 0.015);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(volume);
  volume.connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.03);
}

function playSweep(
  context: AudioContext,
  {
    duration,
    from,
    gain = 0.12,
    start = 0,
    to,
    type = "sine",
  }: {
    duration: number;
    from: number;
    gain?: number;
    start?: number;
    to: number;
    type?: OscillatorType;
  },
) {
  const now = context.currentTime + start;
  const oscillator = context.createOscillator();
  const volume = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(gain * masterVolume, now + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(volume);
  volume.connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.03);
}

function playNoiseBurst(
  context: AudioContext,
  duration: number,
  start = 0,
  gain = 0.08,
  frequency = 950,
  q = 0.8,
) {
  const sampleRate = context.sampleRate;
  const buffer = context.createBuffer(1, sampleRate * duration, sampleRate);
  const data = buffer.getChannelData(0);

  for (let index = 0; index < data.length; index += 1) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / data.length);
  }

  const now = context.currentTime + start;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const volume = context.createGain();

  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(frequency, now);
  filter.Q.setValueAtTime(q, now);
  volume.gain.setValueAtTime(gain * masterVolume, now);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(filter);
  filter.connect(volume);
  volume.connect(context.destination);
  source.start(now);
}

function playTinyToot(context: AudioContext) {
  playSweep(context, { from: 150, to: 82, duration: 0.16, type: "sawtooth", gain: 0.16 });
  playSweep(context, { from: 118, to: 72, duration: 0.1, start: 0.12, type: "triangle", gain: 0.1 });
  playNoiseBurst(context, 0.05, 0.02, 0.035, 220, 1.4);
}

function playFlushVictory(context: AudioContext) {
  playNoiseBurst(context, 0.34, 0, 0.1, 520, 0.9);
  playSweep(context, { from: 620, to: 145, duration: 0.32, type: "sine", gain: 0.16 });
  playTone(context, { frequency: 784, duration: 0.1, start: 0.3, type: "sine", gain: 0.14 });
  playTone(context, { frequency: 1046, duration: 0.13, start: 0.41, type: "sine", gain: 0.11 });
}

function playPlungerPop(context: AudioContext) {
  playSweep(context, { from: 95, to: 360, duration: 0.11, type: "triangle", gain: 0.13 });
  playTone(context, { frequency: 460, duration: 0.08, start: 0.1, type: "sine", gain: 0.09 });
  playNoiseBurst(context, 0.04, 0.08, 0.045, 680, 1.2);
}

function playTankGurgle(context: AudioContext) {
  playTone(context, { frequency: 155, duration: 0.09, type: "sine", gain: 0.09 });
  playTone(context, { frequency: 115, duration: 0.1, start: 0.09, type: "sine", gain: 0.08 });
  playTone(context, { frequency: 135, duration: 0.12, start: 0.19, type: "triangle", gain: 0.07 });
  playNoiseBurst(context, 0.16, 0.04, 0.035, 360, 1);
}
