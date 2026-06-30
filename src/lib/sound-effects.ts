let audioContext: AudioContext | null = null;
let soundEffectsEnabled = false;

function getAudioContext() {
  if (typeof window === "undefined") {
    return null;
  }

  const AudioContextConstructor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioContextConstructor) {
    return null;
  }

  if (!audioContext) {
    audioContext = new AudioContextConstructor();
  }

  return audioContext;
}

export async function setSoundEffectsEnabled(enabled: boolean) {
  soundEffectsEnabled = enabled;

  if (!enabled) {
    return;
  }

  const context = getAudioContext();
  if (context?.state === "suspended") {
    await context.resume();
  }
}

export function areSoundEffectsEnabled() {
  return soundEffectsEnabled;
}

function playTone({
  frequency,
  duration,
  type = "sine",
  volume = 0.08,
}: {
  frequency: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
}) {
  if (!soundEffectsEnabled) {
    return;
  }

  const context = getAudioContext();
  if (!context || context.state !== "running") {
    return;
  }

  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime;

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}

export function playSoftTick() {
  playTone({ frequency: 520, duration: 0.08, type: "triangle", volume: 0.04 });
}

export function playPulseSound() {
  playTone({ frequency: 360, duration: 0.16, type: "sine", volume: 0.07 });
  window.setTimeout(() => {
    playTone({ frequency: 520, duration: 0.14, type: "sine", volume: 0.05 });
  }, 90);
}

export function playSurgeSound() {
  playTone({ frequency: 430, duration: 0.18, type: "sawtooth", volume: 0.08 });
  window.setTimeout(() => {
    playTone({ frequency: 720, duration: 0.2, type: "triangle", volume: 0.08 });
  }, 110);
}
