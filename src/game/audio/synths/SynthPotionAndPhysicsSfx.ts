import { autoDisconnect } from './SynthCoreAndHorror';

export function playMultiLayerInventoryScroll(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
): void {
  const now = ctx.currentTime;
  const tick = ctx.createOscillator();
  const tG = ctx.createGain();
  tick.type = 'triangle';
  tick.frequency.setValueAtTime(540, now);
  tick.frequency.exponentialRampToValueAtTime(220, now + 0.035);
  tG.gain.setValueAtTime(0.14, now);
  tG.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
  tick.connect(tG);
  tG.connect(sfxGain);
  tick.start(now);
  tick.stop(now + 0.045);
  autoDisconnect(tick, [tick, tG]);

  const cloth = ctx.createBufferSource();
  cloth.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1050;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.11, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  cloth.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  cloth.start(now);
  cloth.stop(now + 0.055);
  autoDisconnect(cloth, [cloth, f, g]);
}

export function playMultiLayerPotionDrink(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  effect: 'none' | 'invisibility_nv' | 'speed' | 'dizziness' | 'disorientation',
  isCombo: boolean,
): void {
  const now = ctx.currentTime;
  const cork = ctx.createOscillator();
  const corkG = ctx.createGain();
  cork.type = 'triangle';
  cork.frequency.setValueAtTime(520, now);
  cork.frequency.exponentialRampToValueAtTime(1180, now + 0.055);
  corkG.gain.setValueAtTime(0.28, now);
  corkG.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
  cork.connect(corkG);
  corkG.connect(sfxGain);
  cork.start(now);
  cork.stop(now + 0.085);
  autoDisconnect(cork, [cork, corkG]);

  [0.07, 0.19].forEach((offset, idx) => {
    const t0 = now + offset;
    const gulp = ctx.createOscillator();
    const gF = ctx.createBiquadFilter();
    const gG = ctx.createGain();
    gulp.type = 'sine';
    gulp.frequency.setValueAtTime(idx === 0 ? 220 : 185, t0);
    gulp.frequency.exponentialRampToValueAtTime(idx === 0 ? 460 : 390, t0 + 0.075);
    gulp.frequency.exponentialRampToValueAtTime(135, t0 + 0.14);
    gF.type = 'bandpass';
    gF.frequency.value = 540;
    gF.Q.value = 2.4;
    gG.gain.setValueAtTime(0.001, t0);
    gG.gain.linearRampToValueAtTime(0.32, t0 + 0.025);
    gG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
    gulp.connect(gF);
    gF.connect(gG);
    gG.connect(sfxGain);
    gulp.start(t0);
    gulp.stop(t0 + 0.16);
    autoDisconnect(gulp, [gulp, gF, gG]);

    const swish = ctx.createBufferSource();
    swish.buffer = noiseBuffer;
    const sF = ctx.createBiquadFilter();
    sF.type = 'bandpass';
    sF.frequency.setValueAtTime(750, t0);
    sF.frequency.exponentialRampToValueAtTime(1600, t0 + 0.09);
    sF.Q.value = 3.2;
    const sG = ctx.createGain();
    sG.gain.setValueAtTime(0.16, t0);
    sG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
    swish.connect(sF);
    sF.connect(sG);
    sG.connect(sfxGain);
    swish.start(t0);
    swish.stop(t0 + 0.12);
    autoDisconnect(swish, [swish, sF, sG]);
  });

  const tailStart = now + 0.24;
  if (isCombo && effect === 'invisibility_nv') {
    [330, 495, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.92, tailStart);
      osc.frequency.exponentialRampToValueAtTime(freq, tailStart + 0.45);
      g.gain.setValueAtTime(0.001, tailStart);
      g.gain.linearRampToValueAtTime(0.14 - i * 0.03, tailStart + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, tailStart + 0.72);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(tailStart);
      osc.stop(tailStart + 0.75);
      autoDisconnect(osc, [osc, g]);
    });
  } else if (isCombo && effect === 'speed') {
    const rush = ctx.createOscillator();
    const rG = ctx.createGain();
    rush.type = 'triangle';
    rush.frequency.setValueAtTime(190, tailStart);
    rush.frequency.exponentialRampToValueAtTime(740, tailStart + 0.48);
    rG.gain.setValueAtTime(0.2, tailStart);
    rG.gain.exponentialRampToValueAtTime(0.001, tailStart + 0.56);
    rush.connect(rG);
    rG.connect(sfxGain);
    rush.start(tailStart);
    rush.stop(tailStart + 0.58);
    autoDisconnect(rush, [rush, rG]);
  } else if (effect === 'dizziness' || effect === 'disorientation') {
    const wobbleFreq = effect === 'disorientation' ? 148 : 112;
    [1.0, 1.07].forEach((mult) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(wobbleFreq * mult, tailStart);
      osc.frequency.exponentialRampToValueAtTime(52 * mult, tailStart + 0.65);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      g.gain.setValueAtTime(0.18, tailStart);
      g.gain.exponentialRampToValueAtTime(0.001, tailStart + 0.68);
      osc.connect(lp);
      lp.connect(g);
      g.connect(sfxGain);
      osc.start(tailStart);
      osc.stop(tailStart + 0.7);
      autoDisconnect(osc, [osc, lp, g]);
    });
  }
}

export function playItemPhysicsSfx(
  ctx: AudioContext,
  sfxGain: AudioNode,
  noiseBuffer: AudioBuffer,
  kind: 'grab' | 'stow' | 'drop' | 'collide',
  intensity = 1.0,
): void {
  const now = ctx.currentTime;
  const vol = Math.max(0.12, Math.min(1.2, intensity));

  if (kind === 'grab') {
    const rustle = ctx.createBufferSource();
    rustle.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1100, now);
    f.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22 * vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    rustle.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    rustle.start(now);
    rustle.stop(now + 0.13);
    autoDisconnect(rustle, [rustle, f, g]);

    const grip = ctx.createOscillator();
    const gG = ctx.createGain();
    grip.type = 'triangle';
    grip.frequency.setValueAtTime(160, now);
    grip.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    gG.gain.setValueAtTime(0.24 * vol, now);
    gG.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    grip.connect(gG);
    gG.connect(sfxGain);
    grip.start(now);
    grip.stop(now + 0.11);
    autoDisconnect(grip, [grip, gG]);
    return;
  }

  if (kind === 'stow') {
    const zip = ctx.createBufferSource();
    zip.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1750, now);
    f.frequency.exponentialRampToValueAtTime(780, now + 0.14);
    f.Q.value = 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.26 * vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    zip.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    zip.start(now);
    zip.stop(now + 0.16);
    autoDisconnect(zip, [zip, f, g]);

    const latch = ctx.createOscillator();
    const lG = ctx.createGain();
    latch.type = 'sine';
    latch.frequency.setValueAtTime(340, now + 0.04);
    latch.frequency.exponentialRampToValueAtTime(140, now + 0.12);
    lG.gain.setValueAtTime(0.2, now + 0.04);
    lG.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    latch.connect(lG);
    lG.connect(sfxGain);
    latch.start(now + 0.04);
    latch.stop(now + 0.14);
    autoDisconnect(latch, [latch, lG]);
    return;
  }

  const thud = ctx.createOscillator();
  const tG = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(kind === 'drop' ? 145 : 195, now);
  thud.frequency.exponentialRampToValueAtTime(36, now + 0.18);
  tG.gain.setValueAtTime((kind === 'drop' ? 0.44 : 0.3) * vol, now);
  tG.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  thud.connect(tG);
  tG.connect(sfxGain);
  thud.start(now);
  thud.stop(now + 0.21);
  autoDisconnect(thud, [thud, tG]);

  const clatter = ctx.createBufferSource();
  clatter.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = kind === 'drop' ? 1280 : 1950;
  f.Q.value = 3.1;
  const g = ctx.createGain();
  g.gain.setValueAtTime((kind === 'drop' ? 0.34 : 0.24) * vol, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  clatter.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  clatter.start(now);
  clatter.stop(now + 0.17);
  autoDisconnect(clatter, [clatter, f, g]);
}
