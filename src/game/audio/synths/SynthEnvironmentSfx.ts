import { autoDisconnect } from './SynthCoreAndHorror';

export function playMultiLayerDoorSound(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  opening: boolean,
): void {
  const now = ctx.currentTime;
  const thud = ctx.createOscillator();
  const tG = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(opening ? 96 : 116, now);
  thud.frequency.exponentialRampToValueAtTime(32, now + 0.24);
  tG.gain.setValueAtTime(0.44, now);
  tG.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
  thud.connect(tG);
  tG.connect(sfxGain);
  thud.start(now);
  thud.stop(now + 0.28);
  autoDisconnect(thud, [thud, tG]);

  const creak = ctx.createOscillator();
  const cF = ctx.createBiquadFilter();
  const cG = ctx.createGain();
  creak.type = 'sawtooth';
  creak.frequency.setValueAtTime(opening ? 185 : 290, now + 0.03);
  creak.frequency.exponentialRampToValueAtTime(opening ? 360 : 120, now + 0.34);
  cF.type = 'bandpass';
  cF.frequency.value = 820;
  cF.Q.value = 5.0;
  cG.gain.setValueAtTime(0.15, now + 0.03);
  cG.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
  creak.connect(cF);
  cF.connect(cG);
  cG.connect(sfxGain);
  creak.start(now + 0.03);
  creak.stop(now + 0.4);
  autoDisconnect(creak, [creak, cF, cG]);

  const latch = ctx.createBufferSource();
  latch.buffer = noiseBuffer;
  const lF = ctx.createBiquadFilter();
  lF.type = 'bandpass';
  lF.frequency.value = 1400;
  const lG = ctx.createGain();
  lG.gain.setValueAtTime(0.2, now);
  lG.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  latch.connect(lF);
  lF.connect(lG);
  lG.connect(sfxGain);
  latch.start(now);
  latch.stop(now + 0.12);
  autoDisconnect(latch, [latch, lF, lG]);
}

export function playMultiLayerCabinetSound(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  opening: boolean,
): void {
  const now = ctx.currentTime;
  const body = ctx.createOscillator();
  const bG = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(opening ? 190 : 230, now);
  body.frequency.exponentialRampToValueAtTime(68, now + 0.14);
  bG.gain.setValueAtTime(0.32, now);
  bG.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  body.connect(bG);
  bG.connect(sfxGain);
  body.start(now);
  body.stop(now + 0.17);
  autoDisconnect(body, [body, bG]);

  const squeak = ctx.createOscillator();
  const sF = ctx.createBiquadFilter();
  const sG = ctx.createGain();
  squeak.type = 'sawtooth';
  squeak.frequency.setValueAtTime(opening ? 640 : 880, now + 0.02);
  squeak.frequency.exponentialRampToValueAtTime(opening ? 960 : 520, now + 0.18);
  sF.type = 'bandpass';
  sF.frequency.value = 1650;
  sF.Q.value = 6.0;
  sG.gain.setValueAtTime(0.11, now + 0.02);
  sG.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  squeak.connect(sF);
  sF.connect(sG);
  sG.connect(sfxGain);
  squeak.start(now + 0.02);
  squeak.stop(now + 0.22);
  autoDisconnect(squeak, [squeak, sF, sG]);

  const snap = ctx.createBufferSource();
  snap.buffer = noiseBuffer;
  const nF = ctx.createBiquadFilter();
  nF.type = 'highpass';
  nF.frequency.value = 1900;
  const nG = ctx.createGain();
  nG.gain.setValueAtTime(0.22, now + (opening ? 0 : 0.1));
  nG.gain.exponentialRampToValueAtTime(0.001, now + (opening ? 0.06 : 0.17));
  snap.connect(nF);
  nF.connect(nG);
  nG.connect(sfxGain);
  snap.start(now + (opening ? 0 : 0.1));
  snap.stop(now + 0.2);
  autoDisconnect(snap, [snap, nF, nG]);
}

export function playMultiLayerLockerSound(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  entering: boolean,
): void {
  const now = ctx.currentTime;
  const sub = ctx.createOscillator();
  const subG = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(108, now + 0.04);
  sub.frequency.exponentialRampToValueAtTime(28, now + 0.34);
  subG.gain.setValueAtTime(0.56, now + 0.04);
  subG.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
  sub.connect(subG);
  subG.connect(sfxGain);
  sub.start(now + 0.04);
  sub.stop(now + 0.38);
  autoDisconnect(sub, [sub, subG]);

  const ring = ctx.createOscillator();
  const rG = ctx.createGain();
  ring.type = 'triangle';
  ring.frequency.setValueAtTime(entering ? 265 : 310, now + 0.04);
  ring.frequency.exponentialRampToValueAtTime(145, now + 0.38);
  rG.gain.setValueAtTime(0.24, now + 0.04);
  rG.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
  ring.connect(rG);
  rG.connect(sfxGain);
  ring.start(now + 0.04);
  ring.stop(now + 0.42);
  autoDisconnect(ring, [ring, rG]);

  const rattle = ctx.createBufferSource();
  rattle.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1280;
  f.Q.value = 3.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.36, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
  rattle.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  rattle.start(now);
  rattle.stop(now + 0.28);
  autoDisconnect(rattle, [rattle, f, g]);
}

export function playMultiLayerBoltLock(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  locking: boolean,
): void {
  const now = ctx.currentTime;
  [0, 0.075].forEach((off, idx) => {
    const t0 = now + off;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const f0 = locking ? (idx === 0 ? 520 : 280) : idx === 0 ? 290 : 580;
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.48, t0 + 0.09);
    g.gain.setValueAtTime(0.32, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(t0);
    osc.stop(t0 + 0.12);
    autoDisconnect(osc, [osc, g]);
  });

  const thud = ctx.createOscillator();
  const tG = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(118, now + 0.07);
  thud.frequency.exponentialRampToValueAtTime(38, now + 0.22);
  tG.gain.setValueAtTime(0.38, now + 0.07);
  tG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  thud.connect(tG);
  tG.connect(sfxGain);
  thud.start(now + 0.07);
  thud.stop(now + 0.25);
  autoDisconnect(thud, [thud, tG]);

  const scrape = ctx.createBufferSource();
  scrape.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 2400;
  f.Q.value = 4.0;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.24, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  scrape.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  scrape.start(now);
  scrape.stop(now + 0.17);
  autoDisconnect(scrape, [scrape, f, g]);
}

export function playMultiLayerLockedRattle(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
): void {
  const now = ctx.currentTime;
  [0, 0.09].forEach((off, idx) => {
    const t0 = now + off;
    const thud = ctx.createOscillator();
    const tG = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(idx === 0 ? 115 : 98, t0);
    thud.frequency.exponentialRampToValueAtTime(36, t0 + 0.1);
    tG.gain.setValueAtTime(0.35, t0);
    tG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
    thud.connect(tG);
    tG.connect(sfxGain);
    thud.start(t0);
    thud.stop(t0 + 0.13);
    autoDisconnect(thud, [thud, tG]);

    const latch = ctx.createBufferSource();
    latch.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800 + idx * 350;
    f.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
    latch.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    latch.start(t0);
    latch.stop(t0 + 0.09);
    autoDisconnect(latch, [latch, f, g]);
  });
}

export function playMultiLayerSafeOpen(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
): void {
  const now = ctx.currentTime;
  [0, 0.08, 0.16].forEach((off, i) => {
    const t0 = now + off;
    const click = ctx.createOscillator();
    const cG = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(980 + i * 240, t0);
    click.frequency.exponentialRampToValueAtTime(320, t0 + 0.045);
    cG.gain.setValueAtTime(0.18, t0);
    cG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.05);
    click.connect(cG);
    cG.connect(sfxGain);
    click.start(t0);
    click.stop(t0 + 0.06);
    autoDisconnect(click, [click, cG]);
  });

  const bolt = ctx.createOscillator();
  const bG = ctx.createGain();
  bolt.type = 'sawtooth';
  bolt.frequency.setValueAtTime(140, now + 0.22);
  bolt.frequency.exponentialRampToValueAtTime(42, now + 0.72);
  const bF = ctx.createBiquadFilter();
  bF.type = 'lowpass';
  bF.frequency.value = 520;
  bG.gain.setValueAtTime(0.55, now + 0.22);
  bG.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
  bolt.connect(bF);
  bF.connect(bG);
  bG.connect(sfxGain);
  bolt.start(now + 0.22);
  bolt.stop(now + 0.78);
  autoDisconnect(bolt, [bolt, bF, bG]);

  const rasp = ctx.createBufferSource();
  rasp.buffer = noiseBuffer;
  const rF = ctx.createBiquadFilter();
  rF.type = 'bandpass';
  rF.frequency.value = 950;
  rF.Q.value = 3.8;
  const rG = ctx.createGain();
  rG.gain.setValueAtTime(0.32, now + 0.24);
  rG.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
  rasp.connect(rF);
  rF.connect(rG);
  rG.connect(sfxGain);
  rasp.start(now + 0.24);
  rasp.stop(now + 0.72);
  autoDisconnect(rasp, [rasp, rF, rG]);
}

export function playMultiLayerGeneratorPower(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  isBlackoutSwitch: boolean,
): void {
  const now = ctx.currentTime;
  const dur = 1.15;

  const sub = ctx.createOscillator();
  const subG = ctx.createGain();
  sub.type = 'sawtooth';
  sub.frequency.setValueAtTime(isBlackoutSwitch ? 95 : 42, now);
  sub.frequency.exponentialRampToValueAtTime(isBlackoutSwitch ? 26 : 118, now + dur * 0.85);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(340, now);
  lp.frequency.exponentialRampToValueAtTime(isBlackoutSwitch ? 80 : 950, now + dur * 0.8);
  subG.gain.setValueAtTime(0.48, now);
  subG.gain.exponentialRampToValueAtTime(0.001, now + dur);
  sub.connect(lp);
  lp.connect(subG);
  subG.connect(sfxGain);
  sub.start(now);
  sub.stop(now + dur);
  autoDisconnect(sub, [sub, lp, subG]);

  const clank = ctx.createOscillator();
  const cG = ctx.createGain();
  clank.type = 'triangle';
  clank.frequency.setValueAtTime(240, now);
  clank.frequency.exponentialRampToValueAtTime(52, now + 0.2);
  cG.gain.setValueAtTime(0.55, now);
  cG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  clank.connect(cG);
  cG.connect(sfxGain);
  clank.start(now);
  clank.stop(now + 0.23);
  autoDisconnect(clank, [clank, cG]);

  const snap = ctx.createBufferSource();
  snap.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1850;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.52, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  snap.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  snap.start(now);
  snap.stop(now + 0.2);
  autoDisconnect(snap, [snap, f, g]);
}

export function playMultiLayerGeneratorFuel(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
): void {
  const now = ctx.currentTime;
  const thud = ctx.createOscillator();
  const tG = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(125, now);
  thud.frequency.exponentialRampToValueAtTime(34, now + 0.28);
  tG.gain.setValueAtTime(0.54, now);
  tG.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
  thud.connect(tG);
  tG.connect(sfxGain);
  thud.start(now);
  thud.stop(now + 0.32);
  autoDisconnect(thud, [thud, tG]);

  const glug = ctx.createOscillator();
  const gG = ctx.createGain();
  glug.type = 'triangle';
  glug.frequency.setValueAtTime(220, now + 0.08);
  glug.frequency.exponentialRampToValueAtTime(480, now + 0.22);
  glug.frequency.exponentialRampToValueAtTime(160, now + 0.4);
  gG.gain.setValueAtTime(0.26, now + 0.08);
  gG.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
  glug.connect(gG);
  gG.connect(sfxGain);
  glug.start(now + 0.08);
  glug.stop(now + 0.44);
  autoDisconnect(glug, [glug, gG]);

  const latch = ctx.createBufferSource();
  latch.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1450;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.32, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  latch.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  latch.start(now);
  latch.stop(now + 0.16);
  autoDisconnect(latch, [latch, f, g]);
}

export function playMultiLayerFloorCreak(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  volume = 1.0,
): void {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = Math.max(0.1, Math.min(1.5, volume));
  master.connect(sfxGain);

  [0, 0.08].forEach((offset, idx) => {
    const t0 = now + offset;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = idx === 0 ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(idx === 0 ? 145 : 98, t0);
    osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 275 : 185, t0 + 0.18);
    osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 82 : 64, t0 + 0.52);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, t0);
    filter.frequency.exponentialRampToValueAtTime(1100, t0 + 0.2);
    filter.frequency.exponentialRampToValueAtTime(340, t0 + 0.52);
    filter.Q.value = 4.2;

    g.gain.setValueAtTime(0.001, t0);
    g.gain.exponentialRampToValueAtTime(0.42, t0 + 0.06);
    g.gain.exponentialRampToValueAtTime(0.28, t0 + 0.32);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.56);

    osc.connect(filter);
    filter.connect(g);
    g.connect(master);

    osc.start(t0);
    osc.stop(t0 + 0.58);
    autoDisconnect(osc, [osc, filter, g]);
  });

  [0.04, 0.14, 0.26].forEach((off, idx) => {
    const t0 = now + off;
    const crackle = ctx.createBufferSource();
    crackle.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1600 + idx * 450;
    f.Q.value = 5.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
    crackle.connect(f);
    f.connect(g);
    g.connect(master);
    crackle.start(t0);
    crackle.stop(t0 + 0.09);
    autoDisconnect(crackle, [crackle, f, g]);
  });

  const thud = ctx.createOscillator();
  const thudGain = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(86, now);
  thud.frequency.exponentialRampToValueAtTime(38, now + 0.28);
  thudGain.gain.setValueAtTime(0.48, now);
  thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
  thud.connect(thudGain);
  thudGain.connect(master);
  thud.start(now);
  thud.stop(now + 0.34);
  autoDisconnect(thud, [thud, thudGain, master]);
}
