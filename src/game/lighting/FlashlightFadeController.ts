import * as THREE from 'three';

export interface FlashlightStepInput {
  dt: number;
  timeAccum: number;
  flashlightOn: boolean;
  battery: number;
  upgraded: boolean;
  eyeVisionActive: boolean;
  wakeFadeScale?: number;
}

export interface FlashlightFrameState {
  activeLevel: number;
  spotIntensity: number;
  bounceIntensity: number;
  fogPower: number;
  distance: number;
  angle: number;
  penumbra: number;
  decay: number;
  spotColorHex: number;
  bounceColorHex: number;
  lensGlow: number;
  isIlluminating: boolean;
}

const COLOR_FILAMENT_WARM = new THREE.Color(0xff9b4a);
const COLOR_NORMAL_SPOT = new THREE.Color(0xfff1dc);
const COLOR_UPGRADED_SPOT = new THREE.Color(0xf4fbff);
const COLOR_EYE_SPOT = new THREE.Color(0xffdfdf);
const COLOR_NORMAL_BOUNCE = new THREE.Color(0xffe9cf);
const COLOR_UPGRADED_BOUNCE = new THREE.Color(0xe6f4ff);
const COLOR_EYE_BOUNCE = new THREE.Color(0xffd2d2);
const TEMP_SPOT_COLOR = new THREE.Color();
const TEMP_BOUNCE_COLOR = new THREE.Color();

export class FlashlightFadeController {
  private beamLevel = 0;
  private batteryRipple = 1;
  private eyeBlend = 0;

  public reset(initiallyOn = false): void {
    this.beamLevel = initiallyOn ? 1 : 0;
    this.batteryRipple = 1;
    this.eyeBlend = 0;
  }

  public getBeamLevel(): number {
    return this.beamLevel;
  }

  public step(input: FlashlightStepInput): FlashlightFrameState {
    const dt = Math.min(0.05, Math.max(0.0001, input.dt));
    const wakeScale = Math.max(0, Math.min(1, input.wakeFadeScale ?? 1));
    const wantsNormalBeam =
      input.flashlightOn && input.battery > 0.2 && !input.eyeVisionActive && wakeScale > 0.01;
    const targetLevel = wantsNormalBeam ? wakeScale : 0;

    // Asymmetric smooth filament ramp: ~0.26s warm attack, ~0.42s gentle thermal decay
    const dampRate = targetLevel > this.beamLevel ? 9.5 : 5.4;
    this.beamLevel = THREE.MathUtils.damp(this.beamLevel, targetLevel, dampRate, dt);
    if (targetLevel === 0 && this.beamLevel < 0.004) this.beamLevel = 0;
    if (targetLevel === 1 && this.beamLevel > 0.997) this.beamLevel = 1;

    // Smooth Eye Vision crossfade
    this.eyeBlend = THREE.MathUtils.damp(this.eyeBlend, input.eyeVisionActive ? 1 : 0, 8.5, dt);
    if (!input.eyeVisionActive && this.eyeBlend < 0.004) this.eyeBlend = 0;

    // Gentle dual-sine low-battery breath/brownout (never harsh square-wave snapping)
    let targetRipple = 1.0;
    if (wantsNormalBeam && input.battery < 22) {
      const lowFrac = Math.max(0, Math.min(1, (22 - input.battery) / 21.5));
      const t = input.timeAccum;
      const slowSwell = 0.5 + 0.5 * Math.sin(t * 3.1 + Math.sin(t * 1.15) * 1.4);
      const softDip = 0.5 + 0.5 * Math.sin(t * 8.4 + Math.cos(t * 2.7) * 0.9);
      const wave = 0.68 * slowSwell + 0.32 * softDip;
      const smoothWave = wave * wave * (3 - 2 * wave);
      targetRipple = 1.0 - lowFrac * 0.44 * (1.0 - smoothWave);
    }
    this.batteryRipple = THREE.MathUtils.damp(this.batteryRipple, targetRipple, 7.5, dt);

    // Smooth S-curve shaping so low-intensity tail feels volumetric & gradual
    const shapedBeam =
      this.beamLevel * this.beamLevel * (3 - 2 * this.beamLevel) * this.batteryRipple;

    const normalMaxSpot = input.upgraded ? 64 : 42;
    const normalMaxBounce = input.upgraded ? 2.1 : 1.4;
    const normalMaxFog = input.upgraded ? 1.45 : 1.0;
    const normalDist = input.upgraded ? 48 : 36;
    const normalAngle = input.upgraded ? Math.PI / 3.5 : Math.PI / 4.2;

    const spotNormal = normalMaxSpot * shapedBeam;
    const bounceNormal = normalMaxBounce * shapedBeam;
    const fogNormal = normalMaxFog * shapedBeam;

    const spotIntensity = THREE.MathUtils.lerp(spotNormal, 62, this.eyeBlend);
    const bounceIntensity = THREE.MathUtils.lerp(bounceNormal, 2.2, this.eyeBlend);
    const fogPower = THREE.MathUtils.lerp(fogNormal, 1.35, this.eyeBlend);
    const distance = THREE.MathUtils.lerp(normalDist, 44, this.eyeBlend);
    const angle = THREE.MathUtils.lerp(normalAngle, Math.PI / 2.1, this.eyeBlend);
    const penumbra = THREE.MathUtils.lerp(0.58, 0.8, this.eyeBlend);
    const decay = THREE.MathUtils.lerp(0.88, 0.72, this.eyeBlend);

    // Warm amber filament color shift while fading in/out or browning out
    const warmthMix = Math.max(0, Math.min(1, this.beamLevel * this.batteryRipple * 1.15));
    const nominalSpot = input.upgraded ? COLOR_UPGRADED_SPOT : COLOR_NORMAL_SPOT;
    TEMP_SPOT_COLOR.copy(COLOR_FILAMENT_WARM).lerp(nominalSpot, warmthMix);
    if (this.eyeBlend > 0.005) {
      TEMP_SPOT_COLOR.lerp(COLOR_EYE_SPOT, this.eyeBlend);
    }

    const nominalBounce = input.upgraded ? COLOR_UPGRADED_BOUNCE : COLOR_NORMAL_BOUNCE;
    TEMP_BOUNCE_COLOR.copy(COLOR_FILAMENT_WARM).lerp(nominalBounce, warmthMix);
    if (this.eyeBlend > 0.005) {
      TEMP_BOUNCE_COLOR.lerp(COLOR_EYE_BOUNCE, this.eyeBlend);
    }

    return {
      activeLevel: shapedBeam,
      spotIntensity,
      bounceIntensity,
      fogPower,
      distance,
      angle,
      penumbra,
      decay,
      spotColorHex: TEMP_SPOT_COLOR.getHex(),
      bounceColorHex: TEMP_BOUNCE_COLOR.getHex(),
      lensGlow: Math.max(0, Math.min(1, shapedBeam)),
      isIlluminating: shapedBeam > 0.14 && !input.eyeVisionActive,
    };
  }
}

export function applyFlashlightFrameToLights(
  frame: FlashlightFrameState,
  flashlight: THREE.SpotLight,
  bounceLight: THREE.PointLight,
): void {
  flashlight.color.setHex(frame.spotColorHex);
  flashlight.intensity = frame.spotIntensity;
  flashlight.distance = frame.distance;
  flashlight.angle = frame.angle;
  flashlight.penumbra = frame.penumbra;
  flashlight.decay = frame.decay;

  bounceLight.color.setHex(frame.bounceColorHex);
  bounceLight.intensity = frame.bounceIntensity;
}
