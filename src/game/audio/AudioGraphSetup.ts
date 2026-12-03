export interface AudioGraphNodes {
  ctx: AudioContext;
  masterGain: GainNode;
  ambientGain: GainNode;
  sfxGain: GainNode;
  tinnitusOsc: OscillatorNode;
  tinnitusGain: GainNode;
  doctorPanner: StereoPannerNode;
  doctorFilter: BiquadFilterNode;
  doctorSawGain: GainNode;
  doctorBreachPanner: StereoPannerNode;
}

export function createWebAudioGraph(): AudioGraphNodes {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 18;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.2;

  const masterGain = ctx.createGain();
  const ambientGain = ctx.createGain();
  const sfxGain = ctx.createGain();

  const reverbSend = ctx.createGain();
  reverbSend.gain.value = 0.22;
  const delayL = ctx.createDelay(0.5);
  delayL.delayTime.value = 0.095;
  const delayR = ctx.createDelay(0.5);
  delayR.delayTime.value = 0.145;
  const fbL = ctx.createGain();
  fbL.gain.value = 0.26;
  const fbR = ctx.createGain();
  fbR.gain.value = 0.22;
  const reverbFilter = ctx.createBiquadFilter();
  reverbFilter.type = 'lowpass';
  reverbFilter.frequency.value = 1150;

  sfxGain.connect(reverbSend);
  reverbSend.connect(reverbFilter);
  reverbFilter.connect(delayL);
  reverbFilter.connect(delayR);
  delayL.connect(fbL);
  fbL.connect(delayR);
  delayR.connect(fbR);
  fbR.connect(delayL);
  delayL.connect(masterGain);
  delayR.connect(masterGain);

  const doctorPanner = ctx.createStereoPanner();
  const doctorFilter = ctx.createBiquadFilter();
  doctorFilter.type = 'lowpass';
  doctorFilter.frequency.value = 2200;
  doctorFilter.connect(doctorPanner);
  doctorPanner.connect(sfxGain);

  const doctorBreachPanner = ctx.createStereoPanner();
  doctorBreachPanner.connect(sfxGain);

  const doctorSawGain = ctx.createGain();
  doctorSawGain.gain.value = 0;
  doctorSawGain.connect(doctorFilter);

  const tinnitusOsc = ctx.createOscillator();
  tinnitusOsc.type = 'sine';
  tinnitusOsc.frequency.value = 2850;
  const tinnitusGain = ctx.createGain();
  tinnitusGain.gain.value = 0;
  tinnitusOsc.connect(tinnitusGain);
  tinnitusGain.connect(ambientGain);
  tinnitusOsc.start();

  ambientGain.connect(masterGain);
  sfxGain.connect(masterGain);
  masterGain.connect(compressor);
  compressor.connect(ctx.destination);

  return {
    ctx,
    masterGain,
    ambientGain,
    sfxGain,
    tinnitusOsc,
    tinnitusGain,
    doctorPanner,
    doctorFilter,
    doctorSawGain,
    doctorBreachPanner,
  };
}
