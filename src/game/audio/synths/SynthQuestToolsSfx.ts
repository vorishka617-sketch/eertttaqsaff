function playSynthNoiseBurst(
  ctx: AudioContext,
  sfxGain: AudioNode,
  durationSec: number,
  filterHz: number,
  q: number,
  vol: number,
): void {
  const now = ctx.currentTime;
  const len = Math.max(256, Math.floor(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterHz, now);
  filter.Q.setValueAtTime(q, now);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(sfxGain);
  src.start(now);
}

export function synthScrewdriverUnscrew(ctx: AudioContext, sfxGain: AudioNode): void {
  const now = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const t0 = now + i * 0.085;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920 + i * 140, t0);
    osc.frequency.exponentialRampToValueAtTime(520, t0 + 0.065);
    gain.gain.setValueAtTime(0.22, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.07);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(t0);
    osc.stop(t0 + 0.075);
  }
  playSynthNoiseBurst(ctx, sfxGain, 0.18, 2200, 3.0, 0.14);
}

export function synthElectricalPanelOpen(ctx: AudioContext, sfxGain: AudioNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.linearRampToValueAtTime(340, now + 0.16);
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  osc.connect(gain);
  gain.connect(sfxGain);
  osc.start(now);
  osc.stop(now + 0.21);
  playSynthNoiseBurst(ctx, sfxGain, 0.14, 1400, 1.8, 0.22);
}

export function synthWireCutSnip(ctx: AudioContext, sfxGain: AudioNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(1850, now);
  osc.frequency.exponentialRampToValueAtTime(280, now + 0.09);
  gain.gain.setValueAtTime(0.28, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  osc.connect(gain);
  gain.connect(sfxGain);
  osc.start(now);
  osc.stop(now + 0.12);
  playSynthNoiseBurst(ctx, sfxGain, 0.16, 3600, 2.5, 0.34);
}

export function synthBoltCutterSnap(ctx: AudioContext, sfxGain: AudioNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(640, now);
  osc.frequency.exponentialRampToValueAtTime(95, now + 0.18);
  gain.gain.setValueAtTime(0.38, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  osc.connect(gain);
  gain.connect(sfxGain);
  osc.start(now);
  osc.stop(now + 0.21);
  playSynthNoiseBurst(ctx, sfxGain, 0.24, 1700, 2.0, 0.42);
}

export function synthCrateBreak(ctx: AudioContext, sfxGain: AudioNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(175, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
  gain.gain.setValueAtTime(0.45, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  osc.connect(gain);
  gain.connect(sfxGain);
  osc.start(now);
  osc.stop(now + 0.25);
  playSynthNoiseBurst(ctx, sfxGain, 0.26, 780, 1.2, 0.48);
}

export function synthWakeUpGasp(ctx: AudioContext, sfxGain: AudioNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(115, now);
  osc.frequency.exponentialRampToValueAtTime(68, now + 1.2);
  gain.gain.setValueAtTime(0.01, now);
  gain.gain.linearRampToValueAtTime(0.22, now + 0.18);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
  osc.connect(gain);
  gain.connect(sfxGain);
  osc.start(now);
  osc.stop(now + 1.45);
  playSynthNoiseBurst(ctx, sfxGain, 0.65, 650, 1.5, 0.16);
}
