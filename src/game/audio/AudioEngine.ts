import type { GameSettings, PickupSoundKind, PotionEffectType } from '../../types/game';
import type { SoundAssetKey } from '../assets/AssetRegistry';
import { rustAudioPlaySfx } from '../../utils/tauriBridge';
import { AudioAmbientController } from './AudioAmbientController';
import { stepAudioGameplayFrame, type AudioFrameMutableState } from './AudioFrameSync';
import { createWebAudioGraph } from './AudioGraphSetup';
import { playItemPhysicsSfx } from './SoundSynthesizers';
import {
  synthBoltCutterSnap,
  synthCrateBreak,
  synthElectricalPanelOpen,
  synthScrewdriverUnscrew,
  synthWakeUpGasp,
  synthWireCutSnip,
} from './synths/SynthQuestToolsSfx';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private readonly ambientCtrl = new AudioAmbientController();
  private tinnitusOsc: OscillatorNode | null = null;
  private tinnitusGain: GainNode | null = null;
  private doctorPanner: StereoPannerNode | null = null;
  private doctorFilter: BiquadFilterNode | null = null;
  private doctorSawGain: GainNode | null = null;
  private doctorBreachPanner: StereoPannerNode | null = null;

  private readonly frameSt: AudioFrameMutableState = {
    lastHeartbeatTime: 0,
    lastDoctorStepTime: 0,
    lastParamUpdateTime: 0,
    lastTinnitusTarget: -1,
    lastPanTarget: 99,
    lastFilterTarget: -1,
    lastSawTarget: -1,
    nextRandomEventTime: 0,
  };
  private lastScrollAt = 0;
  private lastDoorAt = 0;
  private lastCabinetAt = 0;
  private lastRattleAt = 0;
  private lastPhysicsImpactAt = 0;
  private isMenuMode = true;
  private settings: GameSettings;

  constructor(settings: GameSettings) {
    this.settings = { ...settings };
  }

  public unlockAndStartAmbient(menuMode = false): void {
    this.isMenuMode = menuMode;
    if (!this.ctx) {
      const nodes = createWebAudioGraph();
      this.ctx = nodes.ctx;
      this.masterGain = nodes.masterGain;
      this.ambientGain = nodes.ambientGain;
      this.sfxGain = nodes.sfxGain;
      this.tinnitusOsc = nodes.tinnitusOsc;
      this.tinnitusGain = nodes.tinnitusGain;
      this.doctorPanner = nodes.doctorPanner;
      this.doctorFilter = nodes.doctorFilter;
      this.doctorSawGain = nodes.doctorSawGain;
      this.doctorBreachPanner = nodes.doctorBreachPanner;
      this.applyVolumes();
      this.ambientCtrl.preloadCoreAudioBuffers(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (!this.ambientCtrl.ambientStarted && this.ambientGain && this.doctorSawGain) {
      this.ambientCtrl.startLoops(
        this.ctx,
        this.ambientGain,
        this.doctorSawGain,
        this.settings,
        menuMode,
      );
      this.frameSt.nextRandomEventTime = (this.ctx?.currentTime ?? 0) + 5.0;
    }
  }

  public setMenuMode(menuMode: boolean): void {
    this.isMenuMode = menuMode;
    this.applyVolumes();
    if (menuMode) {
      this.silenceGameplayLoops(0.04);
      this.stopPreviewSound();
    }
  }

  public silenceGameplayLoops(fadeSec = 0.035): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.doctorSawGain) {
      const g = this.doctorSawGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + fadeSec);
    }
    if (this.tinnitusGain) {
      const g = this.tinnitusGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + fadeSec);
    }
    this.frameSt.lastSawTarget = 0;
    this.frameSt.lastTinnitusTarget = 0;
  }

  public stopCriticalSounds(): void {
    this.silenceGameplayLoops(0.02);
    this.stopPreviewSound();
  }

  public stopAmbient(): void {
    this.ambientCtrl.stopLoops();
    try {
      this.tinnitusOsc?.stop();
      this.tinnitusOsc?.disconnect();
      this.tinnitusGain?.disconnect();
    } catch {}
    this.tinnitusOsc = null;
    this.tinnitusGain = null;
    this.frameSt.lastSawTarget = -1;
    this.frameSt.lastTinnitusTarget = -1;
  }

  public dispose(): void {
    this.stopCriticalSounds();
    this.stopAmbient();
    this.ambientCtrl.clear();
    try {
      this.masterGain?.disconnect();
      this.ambientGain?.disconnect();
      this.sfxGain?.disconnect();
      this.doctorPanner?.disconnect();
      this.doctorFilter?.disconnect();
      this.doctorBreachPanner?.disconnect();
      this.doctorSawGain?.disconnect();
    } catch {}
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.masterGain = null;
    this.ambientGain = null;
    this.sfxGain = null;
    this.doctorPanner = null;
    this.doctorFilter = null;
    this.doctorBreachPanner = null;
    this.doctorSawGain = null;
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = { ...settings };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.ambientGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.masterVolume, now, 0.05);
    const ambScale = this.isMenuMode ? 0.55 : 1.0;
    this.ambientGain.gain.setTargetAtTime(this.settings.ambientVolume * 0.48 * ambScale, now, 0.15);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.05);
  }

  public updateGameplayFrame(params: {
    dangerLevel: number;
    doctorPan: number;
    doctorDistanceMeters: number;
    doctorSpeed: number;
    doctorHasLOS: boolean;
    doctorAlive: boolean;
    isHiding: boolean;
  }): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    stepAudioGameplayFrame(
      this.ctx,
      {
        tinnitusGain: this.tinnitusGain,
        doctorPanner: this.doctorPanner,
        doctorFilter: this.doctorFilter,
        doctorSawGain: this.doctorSawGain,
      },
      this.ambientCtrl,
      this.settings,
      this.isMenuMode,
      this.frameSt,
      params,
      {
        playDoctorSpatialStep: (d, s) => this.playDoctorSpatialStep(d, s),
        playHeartbeat: (i) => this.playHeartbeat(i),
        playDistantAsylumSting: () => this.playDistantAsylumSting(),
      },
    );
  }

  private canPlaySfx(): boolean {
    if (this.settings.masterVolume <= 0.001 || this.settings.sfxVolume <= 0.001) return false;
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return Boolean(this.ctx && this.ctx.state === 'running' && this.sfxGain);
  }

  private playBufferNode(
    buffer: AudioBuffer,
    destination: AudioNode,
    volume = 1.0,
    pitchRate = 1.0,
  ): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = pitchRate;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(destination);
    src.start(ctx.currentTime);
    src.onended = () => {
      try {
        src.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  private playSample(
    key: SoundAssetKey,
    destination: AudioNode | null = null,
    volume = 1.0,
    detuneRange = 0.04,
  ): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const dest = destination ?? this.sfxGain!;
    const pitch = 1.0 + (Math.random() * 2 - 1) * detuneRange;

    const cached = this.ambientCtrl.bufferCache.get(key);
    if (cached) {
      this.playBufferNode(cached, dest, volume, pitch);
      return;
    }

    void this.ambientCtrl.fetchAndDecodeSoundBuffer(this.ctx, key).then((buf) => {
      if (buf && this.ctx) {
        this.playBufferNode(buf, dest, volume, pitch);
      }
    });
  }

  public playDoctorSpatialStep(distanceMeters: number, isSprinting: boolean): void {
    if (!this.canPlaySfx() || !this.doctorFilter) return;
    const atten = Math.max(0, 1 - distanceMeters / 27);
    const vol = atten * atten * (isSprinting ? 0.65 : 0.38);
    if (vol >= 0.015) this.playSample('doctor_step', this.doctorFilter, vol, 0.06);
  }

  public playHeartbeat(intensity: number): void {
    this.playSample('heartbeat', this.sfxGain, Math.min(1.0, intensity), 0.03);
  }

  public playDistantAsylumSting(): void {
    if (!this.canPlaySfx() || !this.ambientGain || !this.ctx) return;
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.ambientGain);
    this.playSample('distant_sting', pan, 0.45, 0.08);
  }

  public playPlayerStep(sprinting: boolean, crouching = false): void {
    const key = crouching ? 'player_crouch_step' : sprinting ? 'player_sprint_step' : 'player_step';
    this.playSample(key, this.sfxGain, crouching ? 0.28 : sprinting ? 0.55 : 0.42, 0.05);
  }

  public playFlashlightClick(): void {
    this.playSample('flashlight_click', this.sfxGain, 0.65, 0.04);
  }

  public playFloorCreak(volume = 1.0): void {
    this.playSample('floor_creak', this.sfxGain, 0.75 * volume, 0.06);
    if (this.ambientCtrl.rustDspReady) {
      void rustAudioPlaySfx('door_creak', 0.32 * volume * this.settings.masterVolume, 0);
    }
  }

  public playPickup(kind: PickupSoundKind = 'tech'): void {
    const map: Record<PickupSoundKind, SoundAssetKey> = {
      heavy: 'pickup_heavy',
      key: 'pickup_key',
      paper: 'pickup_paper',
      eye: 'pickup_eye',
      tech: 'pickup_tech',
    };
    this.playSample(map[kind] ?? 'pickup_tech', this.sfxGain, 0.72, 0.05);
  }

  public playGrabSound(weightKg = 1.0): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const noise = this.ambientCtrl.getOrCreateNoiseBuffer(this.ctx);
    playItemPhysicsSfx(this.ctx, this.sfxGain, noise, 'grab', 0.75 + Math.min(0.45, weightKg * 0.1));
  }

  public playStowSound(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const noise = this.ambientCtrl.getOrCreateNoiseBuffer(this.ctx);
    playItemPhysicsSfx(this.ctx, this.sfxGain, noise, 'stow', 0.9);
  }

  public playItemImpactSound(impactSpeed: number, isDrop = false): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (!isDrop && now - this.lastPhysicsImpactAt < 0.18) return;
    this.lastPhysicsImpactAt = now;
    const noise = this.ambientCtrl.getOrCreateNoiseBuffer(this.ctx);
    const strength = Math.max(0.25, Math.min(1.2, impactSpeed / 3.2));
    playItemPhysicsSfx(this.ctx, this.sfxGain, noise, isDrop ? 'drop' : 'collide', strength);
  }

  public playInventoryScroll(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastScrollAt < 0.035) return;
    this.lastScrollAt = now;
    this.playSample('inventory_scroll', this.sfxGain, 0.48, 0.04);
  }

  public playDoorToggle(opening: boolean): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastDoorAt < 0.07) return;
    this.lastDoorAt = now;
    this.playSample(opening ? 'door_open' : 'door_close', this.sfxGain, 0.68, 0.05);
  }

  public playDoorLockToggle(locking: boolean): void {
    this.playSample(locking ? 'door_lock' : 'door_unlock', this.sfxGain, 0.65, 0.03);
  }

  public playLockedRattle(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastRattleAt < 0.14) return;
    this.lastRattleAt = now;
    this.playSample('door_locked_rattle', this.sfxGain, 0.7, 0.04);
  }

  public playDoorBreachAttempt(pan: number, distance: number, _progress: number): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const pNode = this.ctx.createStereoPanner();
    pNode.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), this.ctx.currentTime);
    pNode.connect(this.sfxGain!);
    const atten = Math.max(0.2, 1 - distance / 26);
    this.playSample('door_breach_attempt', pNode, 0.85 * atten, 0.05);
  }

  public playDoorBreachBreak(pan: number): void {
    if (!this.canPlaySfx()) return;
    const dest = this.doctorBreachPanner ?? this.sfxGain!;
    if (this.doctorBreachPanner && this.ctx) {
      this.doctorBreachPanner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), this.ctx.currentTime);
    }
    this.playSample('door_breach_break', dest, 0.95, 0.03);
  }

  public playWeaponStrike(): void {
    this.playSample('axe_strike', this.sfxGain, 0.88, 0.05);
  }

  public playSwingWhoosh(isCrowbar = false): void {
    this.playSample(isCrowbar ? 'swing_crowbar' : 'swing_axe', this.sfxGain, 0.6, 0.06);
  }

  public playGlassShatter(): void {
    this.playSample('glass_shatter', this.sfxGain, 0.88, 0.04);
  }

  public playGeneratorFuel(): void {
    this.playSample('generator_fuel', this.sfxGain, 0.75, 0.04);
  }

  public playGeneratorSwitch(isBlackoutSwitch: boolean): void {
    this.playSample(isBlackoutSwitch ? 'generator_lights' : 'generator_power', this.sfxGain, 0.85, 0.03);
  }

  public playCabinetOpen(opening = true): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCabinetAt < 0.07) return;
    this.lastCabinetAt = now;
    this.playSample(opening ? 'cabinet_open' : 'cabinet_close', this.sfxGain, 0.62, 0.05);
  }

  public playSafeOpen(): void {
    this.playSample('safe_open', this.sfxGain, 0.78, 0.03);
  }

  public playJumpscare(isNightmare = false): void {
    this.silenceGameplayLoops(0.02);
    this.playSample(isNightmare ? 'jumpscare_nightmare' : 'jumpscare', this.sfxGain, 1.0, 0.02);
  }

  public playDeathSawCut(): void {
    this.silenceGameplayLoops(0.02);
    this.playSample('death_saw', this.sfxGain, 1.0, 0.02);
  }

  public playEscapeChime(): void {
    this.silenceGameplayLoops(0.04);
    this.playSample('escape_chime', this.sfxGain, 0.85, 0.01);
  }

  public playElectrocution(): void {
    this.silenceGameplayLoops(0.02);
    this.playSample('electrocution', this.sfxGain, 0.95, 0.02);
  }

  public playChaseSting(): void {
    this.playSample('chase_sting', this.sfxGain, 0.85, 0.03);
  }

  public playEyeVisionToggle(entering: boolean): void {
    this.playSample(entering ? 'eye_vision_in' : 'eye_vision_out', this.sfxGain, 0.72, 0.03);
  }

  public playLockerEnter(enter: boolean): void {
    this.playSample(enter ? 'locker_enter' : 'locker_exit', this.sfxGain, 0.7, 0.04);
  }

  public playPlankBreak(): void {
    this.playSample('plank_break', this.sfxGain, 0.82, 0.05);
  }

  public playPotionDrink(effect: PotionEffectType, isCombo: boolean): void {
    const key: SoundAssetKey = isCombo
      ? effect === 'invisibility_nv'
        ? 'potion_invisibility'
        : 'potion_speed'
      : effect === 'dizziness'
      ? 'potion_dizziness'
      : 'potion_disorientation';
    this.playSample(key, this.sfxGain, 0.82, 0.03);
  }

  public playDoctorRespawn(): void {
    this.playChaseSting();
  }

  public playScrewdriverUnscrew(): void {
    if (this.canPlaySfx() && this.ctx && this.sfxGain) synthScrewdriverUnscrew(this.ctx, this.sfxGain);
  }
  public playElectricalPanelOpen(): void {
    if (this.canPlaySfx() && this.ctx && this.sfxGain) synthElectricalPanelOpen(this.ctx, this.sfxGain);
  }
  public playWireCutSnip(): void {
    if (this.canPlaySfx() && this.ctx && this.sfxGain) synthWireCutSnip(this.ctx, this.sfxGain);
  }
  public playBoltCutterSnap(): void {
    if (this.canPlaySfx() && this.ctx && this.sfxGain) synthBoltCutterSnap(this.ctx, this.sfxGain);
  }
  public playCrateBreak(): void {
    if (this.canPlaySfx() && this.ctx && this.sfxGain) synthCrateBreak(this.ctx, this.sfxGain);
  }
  public playWakeUpGasp(): void {
    if (this.canPlaySfx() && this.ctx && this.sfxGain) synthWakeUpGasp(this.ctx, this.sfxGain);
  }

  public previewSoundAsset(key: SoundAssetKey): void {
    this.unlockAndStartAmbient(this.isMenuMode);
    if (!this.ctx || !this.sfxGain) return;
    this.ambientCtrl.previewAsset(this.ctx, this.sfxGain, key);
  }

  public stopPreviewSound(): void {
    this.ambientCtrl.stopPreview();
  }

  public getActivePreviewKey(): SoundAssetKey | null {
    return this.ambientCtrl.getActivePreviewKey();
  }
}
