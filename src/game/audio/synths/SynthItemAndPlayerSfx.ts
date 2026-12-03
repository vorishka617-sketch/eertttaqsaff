import { autoDisconnect, type PickupSoundKind } from './SynthCoreAndHorror';

export function playMultiLayerAxeStrike(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
): void {
  const now = ctx.currentTime;
  const bass = ctx.createOscillator();
  const bassG = ctx.createGain();
  bass.type = 'sine';
  bass.frequency.setValueAtTime(135, now);
  bass.frequency.exponentialRampToValueAtTime(32, now + 0.44);
  bassG.gain.setValueAtTime(0.84, now);
  bassG.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
  bass.connect(bassG);
  bassG.connect(sfxGain);
  bass.start(now);
  bass.stop(now + 0.48);
  autoDisconnect(bass, [bass, bassG]);

  const metal = ctx.createOscillator();
  const metalG = ctx.createGain();
  metal.type = 'triangle';
  metal.frequency.setValueAtTime(440, now);
  metal.frequency.exponentialRampToValueAtTime(910, now + 0.08);
  metal.frequency.exponentialRampToValueAtTime(185, now + 0.52);
  metalG.gain.setValueAtTime(0.44, now);
  metalG.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
  metal.connect(metalG);
  metalG.connect(sfxGain);
  metal.start(now);
  metal.stop(now + 0.56);
  autoDisconnect(metal, [metal, metalG]);

  const crack = ctx.createBufferSource();
  crack.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(1650, now);
  f.Q.value = 1.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.6, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
  crack.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  crack.start(now);
  crack.stop(now + 0.3);
  autoDisconnect(crack, [crack, f, g]);
}

export function playMultiLayerSwingWhoosh(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  isCrowbar: boolean,
): void {
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(isCrowbar ? 340 : 240, now);
  f.frequency.exponentialRampToValueAtTime(isCrowbar ? 1200 : 880, now + 0.14);
  f.frequency.exponentialRampToValueAtTime(190, now + 0.3);
  f.Q.value = 1.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.01, now);
  g.gain.linearRampToValueAtTime(0.32, now + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
  src.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  src.start(now);
  src.stop(now + 0.34);
  autoDisconnect(src, [src, f, g]);

  const body = ctx.createOscillator();
  const bG = ctx.createGain();
  body.type = 'sine';
  body.frequency.setValueAtTime(isCrowbar ? 210 : 145, now + 0.04);
  body.frequency.exponentialRampToValueAtTime(68, now + 0.24);
  bG.gain.setValueAtTime(0.16, now + 0.04);
  bG.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
  body.connect(bG);
  bG.connect(sfxGain);
  body.start(now + 0.04);
  body.stop(now + 0.26);
  autoDisconnect(body, [body, bG]);
}

export function playMultiLayerGlassShatter(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
): void {
  const now = ctx.currentTime;
  const bass = ctx.createOscillator();
  const bG = ctx.createGain();
  bass.type = 'sine';
  bass.frequency.setValueAtTime(160, now);
  bass.frequency.exponentialRampToValueAtTime(42, now + 0.22);
  bG.gain.setValueAtTime(0.55, now);
  bG.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
  bass.connect(bG);
  bG.connect(sfxGain);
  bass.start(now);
  bass.stop(now + 0.26);
  autoDisconnect(bass, [bass, bG]);

  [2150, 2980, 3640, 4420, 5120].forEach((freq, idx) => {
    const t0 = now + idx * 0.045;
    const shard = ctx.createOscillator();
    const sG = ctx.createGain();
    shard.type = 'sine';
    shard.frequency.setValueAtTime(freq, t0);
    shard.frequency.exponentialRampToValueAtTime(freq * 1.18, t0 + 0.14);
    sG.gain.setValueAtTime(0.16, t0);
    sG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
    shard.connect(sG);
    sG.connect(sfxGain);
    shard.start(t0);
    shard.stop(t0 + 0.24);
    autoDisconnect(shard, [shard, sG]);
  });

  const scatter = ctx.createBufferSource();
  scatter.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 2800;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.5, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
  scatter.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  scatter.start(now);
  scatter.stop(now + 0.55);
  autoDisconnect(scatter, [scatter, f, g]);
}

export function playMultiLayerPlankBreak(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
): void {
  const now = ctx.currentTime;
  const pry = ctx.createOscillator();
  const pryF = ctx.createBiquadFilter();
  const pryG = ctx.createGain();
  pry.type = 'sawtooth';
  pry.frequency.setValueAtTime(490, now);
  pry.frequency.exponentialRampToValueAtTime(220, now + 0.24);
  pryF.type = 'bandpass';
  pryF.frequency.value = 1150;
  pryF.Q.value = 4.2;
  pryG.gain.setValueAtTime(0.24, now);
  pryG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
  pry.connect(pryF);
  pryF.connect(pryG);
  pryG.connect(sfxGain);
  pry.start(now);
  pry.stop(now + 0.27);
  autoDisconnect(pry, [pry, pryF, pryG]);

  [0.03, 0.09, 0.16].forEach((offset, i) => {
    const t0 = now + offset;
    const snap = ctx.createBufferSource();
    snap.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1400 + i * 380, t0);
    f.Q.value = 2.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.48 - i * 0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
    snap.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    snap.start(t0);
    snap.stop(t0 + 0.16);
    autoDisconnect(snap, [snap, f, g]);
  });

  const thud = ctx.createOscillator();
  const tG = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(124, now + 0.06);
  thud.frequency.exponentialRampToValueAtTime(30, now + 0.42);
  tG.gain.setValueAtTime(0.68, now + 0.06);
  tG.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
  thud.connect(tG);
  tG.connect(sfxGain);
  thud.start(now + 0.06);
  thud.stop(now + 0.46);
  autoDisconnect(thud, [thud, tG]);
}

export function playMultiLayerFlashlightClick(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
): void {
  const now = ctx.currentTime;
  const body = ctx.createOscillator();
  const bG = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(420, now);
  body.frequency.exponentialRampToValueAtTime(115, now + 0.045);
  bG.gain.setValueAtTime(0.24, now);
  bG.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  body.connect(bG);
  bG.connect(sfxGain);
  body.start(now);
  body.stop(now + 0.055);
  autoDisconnect(body, [body, bG]);

  const snap = ctx.createOscillator();
  const sG = ctx.createGain();
  snap.type = 'square';
  snap.frequency.setValueAtTime(1680, now);
  snap.frequency.exponentialRampToValueAtTime(520, now + 0.03);
  sG.gain.setValueAtTime(0.14, now);
  sG.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
  snap.connect(sG);
  sG.connect(sfxGain);
  snap.start(now);
  snap.stop(now + 0.04);
  autoDisconnect(snap, [snap, sG]);

  const tick = ctx.createBufferSource();
  tick.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 2600;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.22, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
  tick.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  tick.start(now);
  tick.stop(now + 0.04);
  autoDisconnect(tick, [tick, f, g]);
}

export function playMultiLayerItemPickup(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  kind: PickupSoundKind,
): void {
  const now = ctx.currentTime;

  if (kind === 'heavy') {
    const thud = ctx.createOscillator();
    const tG = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(118, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    tG.gain.setValueAtTime(0.48, now);
    tG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    thud.connect(tG);
    tG.connect(sfxGain);
    thud.start(now);
    thud.stop(now + 0.25);
    autoDisconnect(thud, [thud, tG]);

    const clang = ctx.createOscillator();
    const cG = ctx.createGain();
    clang.type = 'triangle';
    clang.frequency.setValueAtTime(360, now + 0.02);
    clang.frequency.exponentialRampToValueAtTime(720, now + 0.06);
    clang.frequency.exponentialRampToValueAtTime(240, now + 0.26);
    cG.gain.setValueAtTime(0.26, now + 0.02);
    cG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    clang.connect(cG);
    cG.connect(sfxGain);
    clang.start(now + 0.02);
    clang.stop(now + 0.3);
    autoDisconnect(clang, [clang, cG]);

    const rustle = ctx.createBufferSource();
    rustle.buffer = noiseBuffer;
    const rF = ctx.createBiquadFilter();
    rF.type = 'bandpass';
    rF.frequency.value = 950;
    const rG = ctx.createGain();
    rG.gain.setValueAtTime(0.24, now);
    rG.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    rustle.connect(rF);
    rF.connect(rG);
    rG.connect(sfxGain);
    rustle.start(now);
    rustle.stop(now + 0.16);
    autoDisconnect(rustle, [rustle, rF, rG]);
    return;
  }

  if (kind === 'key') {
    [2250, 3080, 3890].forEach((freq, i) => {
      const t0 = now + i * 0.04;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, t0 + 0.22);
      g.gain.setValueAtTime(0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.26);
      autoDisconnect(osc, [osc, g]);
    });
    const rustle = ctx.createBufferSource();
    rustle.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    rustle.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    rustle.start(now);
    rustle.stop(now + 0.14);
    autoDisconnect(rustle, [rustle, f, g]);
    return;
  }

  if (kind === 'paper') {
    const paper = ctx.createBufferSource();
    paper.buffer = noiseBuffer;
    const pF = ctx.createBiquadFilter();
    pF.type = 'bandpass';
    pF.frequency.setValueAtTime(2200, now);
    pF.frequency.exponentialRampToValueAtTime(3400, now + 0.14);
    pF.Q.value = 1.6;
    const pG = ctx.createGain();
    pG.gain.setValueAtTime(0.32, now);
    pG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    paper.connect(pF);
    pF.connect(pG);
    pG.connect(sfxGain);
    paper.start(now);
    paper.stop(now + 0.24);
    autoDisconnect(paper, [paper, pF, pG]);

    const sub = ctx.createOscillator();
    const sG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(62, now + 0.35);
    sG.gain.setValueAtTime(0.16, now);
    sG.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(sG);
    sG.connect(sfxGain);
    sub.start(now);
    sub.stop(now + 0.38);
    autoDisconnect(sub, [sub, sG]);
    return;
  }

  if (kind === 'eye') {
    const glass = ctx.createOscillator();
    const gG = ctx.createGain();
    glass.type = 'sine';
    glass.frequency.setValueAtTime(2680, now);
    glass.frequency.exponentialRampToValueAtTime(2150, now + 0.22);
    gG.gain.setValueAtTime(0.16, now);
    gG.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    glass.connect(gG);
    gG.connect(sfxGain);
    glass.start(now);
    glass.stop(now + 0.26);
    autoDisconnect(glass, [glass, gG]);

    const sub = ctx.createOscillator();
    const sG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(94, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    sG.gain.setValueAtTime(0.42, now);
    sG.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    sub.connect(sG);
    sG.connect(sfxGain);
    sub.start(now);
    sub.stop(now + 0.45);
    autoDisconnect(sub, [sub, sG]);
    return;
  }

  const snap = ctx.createOscillator();
  const spG = ctx.createGain();
  snap.type = 'triangle';
  snap.frequency.setValueAtTime(320, now);
  snap.frequency.exponentialRampToValueAtTime(640, now + 0.14);
  spG.gain.setValueAtTime(0.24, now);
  spG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  snap.connect(spG);
  spG.connect(sfxGain);
  snap.start(now);
  snap.stop(now + 0.2);
  autoDisconnect(snap, [snap, spG]);

  const hum = ctx.createOscillator();
  const hG = ctx.createGain();
  hum.type = 'sine';
  hum.frequency.setValueAtTime(140, now);
  hum.frequency.exponentialRampToValueAtTime(52, now + 0.2);
  hG.gain.setValueAtTime(0.32, now);
  hG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  hum.connect(hG);
  hG.connect(sfxGain);
  hum.start(now);
  hum.stop(now + 0.24);
  autoDisconnect(hum, [hum, hG]);
}

export {
  playItemPhysicsSfx,
  playMultiLayerInventoryScroll,
  playMultiLayerPotionDrink,
} from './SynthPotionAndPhysicsSfx';
