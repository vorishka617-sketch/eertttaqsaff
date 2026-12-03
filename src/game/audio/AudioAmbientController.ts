import type { GameSettings } from '../../types/game';
import {
  resolveSoundAssetUrl,
  type SoundAssetKey,
} from '../assets/AssetRegistry';
import {
  isTauriRuntime,
  rustAudioInit,
  rustAudioSetAmbience,
  rustAudioStopAll,
} from '../../utils/tauriBridge';

export class AudioAmbientController {
  public bufferCache = new Map<SoundAssetKey, AudioBuffer>();
  private bufferLoading = new Map<SoundAssetKey, Promise<AudioBuffer | null>>();
  private sharedNoiseBuffer: AudioBuffer | null = null;

  private ambientLoopSource: AudioBufferSourceNode | null = null;
  private doctorSawLoopSource: AudioBufferSourceNode | null = null;
  private previewSource: AudioBufferSourceNode | null = null;
  private previewKey: SoundAssetKey | null = null;

  public ambientStarted = false;
  public rustDspReady = false;
  private lastRustAmbUpdate = 0;

  public getOrCreateNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.sharedNoiseBuffer) return this.sharedNoiseBuffer;
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.sharedNoiseBuffer = buf;
    return buf;
  }

  public async fetchAndDecodeSoundBuffer(
    ctx: AudioContext | null,
    key: SoundAssetKey,
  ): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(key);
    if (cached) return cached;
    const inflight = this.bufferLoading.get(key);
    if (inflight) return inflight;

    const url = resolveSoundAssetUrl(key);
    if (!url || !ctx) return null;

    const task = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arrayBuf = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf);
        this.bufferCache.set(key, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.bufferLoading.delete(key);
      }
    })();

    this.bufferLoading.set(key, task);
    return task;
  }

  public preloadCoreAudioBuffers(ctx: AudioContext): void {
    const coreKeys: SoundAssetKey[] = [
      'ambient_corridor_loop',
      'doctor_chainsaw_loop',
      'player_step',
      'player_sprint_step',
      'player_crouch_step',
      'doctor_step',
      'heartbeat',
      'flashlight_click',
      'door_open',
      'door_close',
      'inventory_scroll',
      'pickup_key',
      'pickup_heavy',
      'pickup_tech',
      'axe_strike',
      'jumpscare',
    ];
    for (const k of coreKeys) {
      void this.fetchAndDecodeSoundBuffer(ctx, k);
    }
  }

  public startLoops(
    ctx: AudioContext,
    ambientGain: GainNode,
    doctorSawGain: GainNode,
    settings: GameSettings,
    menuMode: boolean,
  ): void {
    if (this.ambientStarted) return;
    void this.fetchAndDecodeSoundBuffer(ctx, 'ambient_corridor_loop').then((buf) => {
      if (!buf || this.ambientLoopSource) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(ambientGain);
      src.start(0);
      this.ambientLoopSource = src;
    });

    void this.fetchAndDecodeSoundBuffer(ctx, 'doctor_chainsaw_loop').then((buf) => {
      if (!buf || this.doctorSawLoopSource) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(doctorSawGain);
      src.start(0);
      this.doctorSawLoopSource = src;
    });

    this.ambientStarted = true;
    if (isTauriRuntime() && !this.rustDspReady) {
      void rustAudioInit().then((rep) => {
        if (rep?.initialized) {
          this.rustDspReady = true;
          void rustAudioSetAmbience({
            active: true,
            masterVol: settings.masterVolume,
            ambientVol: settings.ambientVolume * (menuMode ? 0.45 : 0.7),
            doctorProximity: 0,
          });
        }
      });
    }
  }

  public syncRustAmbience(
    now: number,
    settings: GameSettings,
    isMenuMode: boolean,
    doctorAlive: boolean,
    doctorDistanceMeters: number,
  ): void {
    if (!this.rustDspReady || now - this.lastRustAmbUpdate < 0.25) return;
    this.lastRustAmbUpdate = now;
    const prox = doctorAlive ? Math.max(0, 1 - doctorDistanceMeters / 28) : 0;
    void rustAudioSetAmbience({
      active: !isMenuMode,
      masterVol: settings.masterVolume,
      ambientVol: settings.ambientVolume * 0.65,
      doctorProximity: prox,
    });
  }

  public stopLoops(): void {
    try {
      this.ambientLoopSource?.stop();
      this.ambientLoopSource?.disconnect();
    } catch {}
    this.ambientLoopSource = null;

    try {
      this.doctorSawLoopSource?.stop();
      this.doctorSawLoopSource?.disconnect();
    } catch {}
    this.doctorSawLoopSource = null;

    this.ambientStarted = false;
    if (this.rustDspReady) {
      void rustAudioStopAll();
    }
  }

  public previewAsset(
    ctx: AudioContext,
    sfxGain: GainNode,
    key: SoundAssetKey,
  ): void {
    this.stopPreview();
    void this.fetchAndDecodeSoundBuffer(ctx, key).then((buf) => {
      if (!buf) return;
      this.previewKey = key;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = key.includes('loop');
      src.connect(sfxGain);
      src.start(0);
      src.onended = () => {
        if (this.previewSource === src) {
          this.previewSource = null;
          this.previewKey = null;
        }
      };
      this.previewSource = src;
    });
  }

  public stopPreview(): void {
    if (this.previewSource) {
      try {
        this.previewSource.stop();
        this.previewSource.disconnect();
      } catch {}
      this.previewSource = null;
      this.previewKey = null;
    }
  }

  public getActivePreviewKey(): SoundAssetKey | null {
    return this.previewKey;
  }

  public clear(): void {
    this.stopPreview();
    this.stopLoops();
    this.sharedNoiseBuffer = null;
    this.bufferCache.clear();
    this.bufferLoading.clear();
  }
}
