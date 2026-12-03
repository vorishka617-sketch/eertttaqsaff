/**
 * Core audio-chain tracking and multi-layered horror/psychotropic procedural synthesizers.
 */

export type PickupSoundKind = 'heavy' | 'key' | 'tech' | 'paper' | 'eye';

export interface TrackedAudioChain {
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
}

export function autoDisconnect(
  src: AudioScheduledSourceNode,
  nodes: AudioNode[],
  tracker?: Set<TrackedAudioChain>,
  extraSources?: AudioScheduledSourceNode[],
): void {
  let chain: TrackedAudioChain | undefined;
  if (tracker) {
    chain = {
      sources: extraSources ? [src, ...extraSources] : [src],
      nodes,
    };
    tracker.add(chain);
  }
  src.onended = () => {
    src.onended = null;
    if (tracker && chain) {
      tracker.delete(chain);
    }
    for (let i = 0; i < nodes.length; i++) {
      try {
        nodes[i].disconnect();
      } catch {
        // ignore
      }
    }
  };
}

export function playMultiLayerJumpscare(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  isNightmare: boolean,
  tracker?: Set<TrackedAudioChain>,
): void {
  const now = ctx.currentTime;
  const dur = isNightmare ? 1.85 : 1.55;

  const sub = ctx.createOscillator();
  const subGain = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(92, now);
  sub.frequency.exponentialRampToValueAtTime(24, now + dur * 0.85);
  subGain.gain.setValueAtTime(0.01, now);
  subGain.gain.linearRampToValueAtTime(isNightmare ? 0.92 : 0.78, now + 0.025);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  sub.connect(subGain);
  subGain.connect(sfxGain);
  sub.start(now);
  sub.stop(now + dur);
  autoDisconnect(sub, [sub, subGain], tracker);

  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  const bodyFilter = ctx.createBiquadFilter();
  const bodyGain = ctx.createGain();
  oscA.type = 'sawtooth';
  oscB.type = 'sawtooth';
  oscA.frequency.setValueAtTime(145, now);
  oscA.frequency.exponentialRampToValueAtTime(isNightmare ? 480 : 390, now + 0.32);
  oscA.frequency.exponentialRampToValueAtTime(118, now + dur);
  oscB.frequency.setValueAtTime(218, now);
  oscB.frequency.exponentialRampToValueAtTime(isNightmare ? 690 : 560, now + 0.35);
  oscB.frequency.exponentialRampToValueAtTime(168, now + dur);

  bodyFilter.type = 'bandpass';
  bodyFilter.frequency.setValueAtTime(420, now);
  bodyFilter.frequency.exponentialRampToValueAtTime(2400, now + 0.25);
  bodyFilter.frequency.exponentialRampToValueAtTime(320, now + dur);
  bodyFilter.Q.value = 3.2;

  bodyGain.gain.setValueAtTime(0.01, now);
  bodyGain.gain.linearRampToValueAtTime(isNightmare ? 0.62 : 0.5, now + 0.03);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  oscA.connect(bodyFilter);
  oscB.connect(bodyFilter);
  bodyFilter.connect(bodyGain);
  bodyGain.connect(sfxGain);
  oscA.start(now);
  oscB.start(now);
  oscA.stop(now + dur);
  oscB.stop(now + dur);
  autoDisconnect(oscA, [oscA, oscB, bodyFilter, bodyGain], tracker, [oscB]);

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const nFilter = ctx.createBiquadFilter();
  nFilter.type = 'highpass';
  nFilter.frequency.setValueAtTime(900, now);
  nFilter.frequency.exponentialRampToValueAtTime(3200, now + 0.28);
  nFilter.frequency.exponentialRampToValueAtTime(600, now + dur);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.01, now);
  nGain.gain.linearRampToValueAtTime(0.45, now + 0.02);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.9);
  noise.connect(nFilter);
  nFilter.connect(nGain);
  nGain.connect(sfxGain);
  noise.start(now);
  noise.stop(now + dur * 0.92);
  autoDisconnect(noise, [noise, nFilter, nGain], tracker);
}

export function playMultiLayerDeathSawCut(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  tracker?: Set<TrackedAudioChain>,
): void {
  const now = ctx.currentTime;
  const dur = 2.85;

  const sub = ctx.createOscillator();
  const subG = ctx.createGain();
  sub.type = 'triangle';
  sub.frequency.setValueAtTime(72, now);
  sub.frequency.exponentialRampToValueAtTime(26, now + dur);
  subG.gain.setValueAtTime(0.001, now);
  subG.gain.linearRampToValueAtTime(0.58, now + 0.02);
  subG.gain.exponentialRampToValueAtTime(0.001, now + dur);
  sub.connect(subG);
  subG.connect(sfxGain);
  sub.start(now);
  sub.stop(now + dur);
  autoDisconnect(sub, [sub, subG], tracker);

  const saw = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoG = ctx.createGain();
  const sawF = ctx.createBiquadFilter();
  const sawG = ctx.createGain();
  saw.type = 'sawtooth';
  saw.frequency.setValueAtTime(160, now);
  saw.frequency.linearRampToValueAtTime(320, now + 0.8);
  saw.frequency.exponentialRampToValueAtTime(90, now + dur);
  lfo.frequency.value = 18;
  lfoG.gain.value = 48;
  lfo.connect(lfoG);
  lfoG.connect(saw.frequency);

  sawF.type = 'bandpass';
  sawF.frequency.setValueAtTime(1200, now);
  sawF.frequency.exponentialRampToValueAtTime(2800, now + 0.9);
  sawF.Q.value = 2.8;

  sawG.gain.setValueAtTime(0.001, now);
  sawG.gain.linearRampToValueAtTime(0.52, now + 0.25);
  sawG.gain.exponentialRampToValueAtTime(0.001, now + dur);
  saw.connect(sawF);
  sawF.connect(sawG);
  sawG.connect(sfxGain);
  saw.start(now);
  lfo.start(now);
  saw.stop(now + dur);
  lfo.stop(now + dur);
  autoDisconnect(saw, [saw, lfo, lfoG, sawF, sawG], tracker, [lfo]);

  const rasp = ctx.createBufferSource();
  rasp.buffer = noiseBuffer;
  const rFilt = ctx.createBiquadFilter();
  rFilt.type = 'bandpass';
  rFilt.frequency.setValueAtTime(1800, now);
  rFilt.frequency.exponentialRampToValueAtTime(750, now + dur);
  const rG = ctx.createGain();
  rG.gain.setValueAtTime(0.0001, now);
  rG.gain.setValueAtTime(0.0001, now + 0.3);
  rG.gain.linearRampToValueAtTime(0.45, now + 0.38);
  rG.gain.exponentialRampToValueAtTime(0.001, now + dur);
  rasp.connect(rFilt);
  rFilt.connect(rG);
  rG.connect(sfxGain);
  rasp.start(now);
  rasp.stop(now + dur);
  autoDisconnect(rasp, [rasp, rFilt, rG], tracker);
}

export function playMultiLayerElectrocution(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  tracker?: Set<TrackedAudioChain>,
): void {
  const now = ctx.currentTime;
  const dur = 2.25;
  const mains = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoG = ctx.createGain();
  const mG = ctx.createGain();
  mains.type = 'sawtooth';
  mains.frequency.setValueAtTime(100, now);
  mains.frequency.linearRampToValueAtTime(150, now + 0.5);
  mains.frequency.linearRampToValueAtTime(52, now + dur);
  lfo.frequency.value = 24;
  lfoG.gain.value = 38;
  lfo.connect(lfoG);
  lfoG.connect(mains.frequency);
  mG.gain.setValueAtTime(0.001, now);
  mG.gain.linearRampToValueAtTime(0.42, now + 0.02);
  mG.gain.linearRampToValueAtTime(0.36, now + 1.45);
  mG.gain.exponentialRampToValueAtTime(0.001, now + dur);
  mains.connect(mG);
  mG.connect(sfxGain);
  mains.start(now);
  lfo.start(now);
  mains.stop(now + dur + 0.02);
  lfo.stop(now + dur + 0.02);
  autoDisconnect(mains, [mains, lfo, lfoG, mG], tracker, [lfo]);

  [0, 0.72, 1.38].forEach((offset, idx) => {
    const t0 = now + offset;
    const sub = ctx.createOscillator();
    const sG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(idx === 0 ? 128 : 96, t0);
    sub.frequency.exponentialRampToValueAtTime(24, t0 + 0.45);
    sG.gain.setValueAtTime(0.001, t0);
    sG.gain.linearRampToValueAtTime(idx === 0 ? 0.52 : 0.36, t0 + 0.015);
    sG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.48);
    sub.connect(sG);
    sG.connect(sfxGain);
    sub.start(t0);
    sub.stop(t0 + 0.5);
    autoDisconnect(sub, [sub, sG], tracker);
  });

  const arc = ctx.createBufferSource();
  arc.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(2800, now);
  f.frequency.exponentialRampToValueAtTime(750, now + dur);
  f.Q.value = 2.0;
  const aG = ctx.createGain();
  aG.gain.setValueAtTime(0.001, now);
  aG.gain.linearRampToValueAtTime(0.38, now + 0.015);
  aG.gain.linearRampToValueAtTime(0.3, now + 1.35);
  aG.gain.exponentialRampToValueAtTime(0.001, now + dur);
  arc.connect(f);
  f.connect(aG);
  aG.connect(sfxGain);
  arc.start(now);
  arc.stop(now + dur + 0.02);
  autoDisconnect(arc, [arc, f, aG], tracker);
}

export function playMultiLayerChaseSting(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
): void {
  const now = ctx.currentTime;
  const sub = ctx.createOscillator();
  const sG = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(98, now);
  sub.frequency.exponentialRampToValueAtTime(26, now + 0.55);
  sG.gain.setValueAtTime(0.62, now);
  sG.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
  sub.connect(sG);
  sG.connect(sfxGain);
  sub.start(now);
  sub.stop(now + 0.6);
  autoDisconnect(sub, [sub, sG]);

  [148, 222].forEach((base, idx) => {
    const osc = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * (idx === 0 ? 2.4 : 2.1), now + 0.45);
    f.type = 'bandpass';
    f.frequency.value = 1100;
    f.Q.value = 2.4;
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    osc.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.64);
    autoDisconnect(osc, [osc, f, g]);
  });

  const scrape = ctx.createBufferSource();
  scrape.buffer = noiseBuffer;
  const nF = ctx.createBiquadFilter();
  nF.type = 'highpass';
  nF.frequency.value = 1900;
  const nG = ctx.createGain();
  nG.gain.setValueAtTime(0.28, now);
  nG.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
  scrape.connect(nF);
  nF.connect(nG);
  nG.connect(sfxGain);
  scrape.start(now);
  scrape.stop(now + 0.37);
  autoDisconnect(scrape, [scrape, nF, nG]);
}

export function playMultiLayerEyeVision(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  entering: boolean,
): void {
  const now = ctx.currentTime;
  const sub = ctx.createOscillator();
  const sG = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(entering ? 68 : 42, now);
  sub.frequency.exponentialRampToValueAtTime(entering ? 30 : 76, now + 0.45);
  sG.gain.setValueAtTime(0.46, now);
  sG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
  sub.connect(sG);
  sG.connect(sfxGain);
  sub.start(now);
  sub.stop(now + 0.5);
  autoDisconnect(sub, [sub, sG]);

  [1.0, 1.032].forEach((mult) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((entering ? 190 : 480) * mult, now);
    osc.frequency.exponentialRampToValueAtTime((entering ? 520 : 160) * mult, now + 0.38);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.46);
    autoDisconnect(osc, [osc, g]);
  });

  const rush = ctx.createBufferSource();
  rush.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(entering ? 420 : 1200, now);
  f.frequency.exponentialRampToValueAtTime(entering ? 1400 : 320, now + 0.36);
  f.Q.value = 2.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.28, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
  rush.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  rush.start(now);
  rush.stop(now + 0.42);
  autoDisconnect(rush, [rush, f, g]);
}
