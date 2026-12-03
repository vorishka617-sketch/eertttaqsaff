import * as THREE from 'three';
import type { EffectResolutionScale } from '../../types/game';

export const BloomExtractShader = {
  uniforms: {
    tDiffuse: { value: null },
    uThreshold: { value: 1.05 },
    uSoftKnee: { value: 0.42 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uThreshold;
    uniform float uSoftKnee;
    varying vec2 vUv;

    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float knee = uThreshold * uSoftKnee + 0.0001;
      float soft = clamp(luma - uThreshold + knee, 0.0, 2.0 * knee);
      soft = (soft * soft) / (4.0 * knee);
      float contrib = max(soft, luma - uThreshold) / max(luma, 0.0001);
      gl_FragColor = vec4(c * max(0.0, contrib), 1.0);
    }
  `,
};

export const KawaseBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTexelOffset: { value: new THREE.Vector2(0.002, 0.002) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uTexelOffset;
    varying vec2 vUv;

    void main() {
      vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.25;
      sum += texture2D(tDiffuse, clamp(vUv + vec2(-uTexelOffset.x, -uTexelOffset.y), 0.002, 0.998)).rgb * 0.1875;
      sum += texture2D(tDiffuse, clamp(vUv + vec2( uTexelOffset.x, -uTexelOffset.y), 0.002, 0.998)).rgb * 0.1875;
      sum += texture2D(tDiffuse, clamp(vUv + vec2(-uTexelOffset.x,  uTexelOffset.y), 0.002, 0.998)).rgb * 0.1875;
      sum += texture2D(tDiffuse, clamp(vUv + vec2( uTexelOffset.x,  uTexelOffset.y), 0.002, 0.998)).rgb * 0.1875;
      gl_FragColor = vec4(sum, 1.0);
    }
  `,
};

export const HorrorCompositeShader = {
  uniforms: {
    tDiffuse: { value: null },
    tBloom: { value: null },
    tBlueNoise: { value: null },
    tMistTex: { value: null },
    uHasBloom: { value: 0 },
    uHasLuts: { value: 0 },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uTime: { value: 0 },
    uBrightness: { value: 4.5 },
    uDanger: { value: 0 },
    uJumpscare: { value: 0 },
    uElectroFlash: { value: 0 },
    uThreatDir: { value: 0 },
    uVhsIntensity: { value: 0 },
    uZoomAmount: { value: 0 },
    uHallucination: { value: 0 },
    uNightmareBlood: { value: 0 },
    uFlashPower: { value: 0 },
    uFlashColor: { value: new THREE.Vector3(1.0, 0.94, 0.85) },
    uQuality: { value: 1.0 },
    uEffectScale: { value: 1.0 },
    uPotionMode: { value: 0 },
    uPotionStrength: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tBloom;
    uniform sampler2D tBlueNoise;
    uniform sampler2D tMistTex;
    uniform float uHasBloom;
    uniform float uHasLuts;
    uniform vec2 uTexelSize;
    uniform float uTime;
    uniform float uBrightness;
    uniform float uDanger;
    uniform float uJumpscare;
    uniform float uElectroFlash;
    uniform float uThreatDir;
    uniform float uVhsIntensity;
    uniform float uZoomAmount;
    uniform float uHallucination;
    uniform float uNightmareBlood;
    uniform float uFlashPower;
    uniform vec3 uFlashColor;
    uniform float uQuality;
    uniform float uEffectScale;
    uniform float uPotionMode;
    uniform float uPotionStrength;
    varying vec2 vUv;

    float fastHash(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    vec3 acesHorrorCurve(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    void main() {
      vec2 uv = vUv;

      if (uHallucination > 0.01) {
        float breathe = sin(uTime * 2.0 + uv.y * 4.5) * 0.0042 * uHallucination;
        float sway = cos(uTime * 1.4 + uv.x * 3.8) * 0.0035 * uHallucination;
        uv += vec2(breathe, sway);
      } else if (uPotionStrength > 0.01 && uPotionMode > 2.5) {
        float isSevere = step(3.5, uPotionMode);
        float amp = mix(0.0045, 0.014, isSevere) * uPotionStrength;
        float spd = mix(1.9, 3.3, isSevere);
        uv.x += sin(uTime * spd + uv.y * 5.0) * amp;
        uv.y += cos(uTime * (spd * 0.8) + uv.x * 4.2) * amp * 0.85;
      }

      float dirWave = clamp(1.0 + uThreatDir * (uv.x - 0.5) * 1.65, 0.25, 1.85);
      float vhsAmt = clamp(uVhsIntensity * dirWave + uJumpscare * 0.75 + uHallucination * 0.2, 0.0, 1.3);
      if (uQuality > 0.5 && vhsAmt > 0.06) {
        float tearBand = step(0.86, fract(sin(floor(uv.y * 16.0) * 29.7 + floor(uTime * 10.0)) * 437.2));
        float jit = uHasLuts > 0.5
          ? texture2D(tBlueNoise, vec2(uv.y * 0.35, fract(uTime * 1.7))).r - 0.5
          : fastHash(vec2(floor(uv.y * 64.0), floor(uTime * 20.0))) - 0.5;
        uv.x += jit * 0.022 * vhsAmt * tearBand;
      }

      vec2 centered = uv - 0.5;
      float rDist = length(centered);
      vec2 sampleUv = clamp(uv, 0.002, 0.998);
      vec3 col = texture2D(tDiffuse, sampleUv).rgb;

      if (uQuality > 0.5 && uEffectScale > 0.9 && uHallucination < 0.05 && uPotionMode < 2.5) {
        vec3 nU = texture2D(tDiffuse, clamp(sampleUv + vec2(0.0, uTexelSize.y), 0.002, 0.998)).rgb;
        vec3 nD = texture2D(tDiffuse, clamp(sampleUv - vec2(0.0, uTexelSize.y), 0.002, 0.998)).rgb;
        vec3 nL = texture2D(tDiffuse, clamp(sampleUv - vec2(uTexelSize.x, 0.0), 0.002, 0.998)).rgb;
        vec3 nR = texture2D(tDiffuse, clamp(sampleUv + vec2(uTexelSize.x, 0.0), 0.002, 0.998)).rgb;
        vec3 avgN = (nU + nD + nL + nR) * 0.25;
        float edgeDelta = dot(abs(col - avgN), vec3(0.333));
        col = mix(col + (col - avgN) * 0.24, avgN, smoothstep(0.14, 0.38, edgeDelta) * 0.42);
      }

      float disorientChrom = uPotionStrength * (uPotionMode > 3.5 ? 0.011 : (uPotionMode > 2.5 ? 0.0035 : (uPotionMode > 1.5 ? 0.002 : 0.0)));
      if (uDanger > 0.14 || uJumpscare > 0.05 || uHallucination > 0.05 || disorientChrom > 0.0005) {
        float aber = (0.0008 + uDanger * 0.0034 + uJumpscare * 0.0115 + uHallucination * 0.003 + disorientChrom) * rDist;
        float rCh = texture2D(tDiffuse, clamp(uv + vec2(aber, 0.0), 0.002, 0.998)).r;
        float bCh = texture2D(tDiffuse, clamp(uv - vec2(aber, 0.0), 0.002, 0.998)).b;
        col = vec3(rCh, col.g, bCh);
      }

      if (uHallucination > 0.02) {
        float blurOff = 0.002 * uHallucination;
        vec3 b1 = texture2D(tDiffuse, clamp(uv + vec2(blurOff, blurOff * 0.7), 0.002, 0.998)).rgb;
        vec3 b2 = texture2D(tDiffuse, clamp(uv - vec2(blurOff, blurOff * 0.7), 0.002, 0.998)).rgb;
        col = mix(col, (col + b1 + b2) * 0.333333, clamp(uHallucination * 0.42, 0.0, 0.42));
      } else if (uPotionStrength > 0.02 && uPotionMode > 2.5) {
        float isSevere = step(3.5, uPotionMode);
        float blurOff = mix(0.0032, 0.0085, isSevere) * uPotionStrength;
        vec3 b1 = texture2D(tDiffuse, clamp(uv + vec2(blurOff, blurOff * 0.65), 0.002, 0.998)).rgb;
        vec3 b2 = texture2D(tDiffuse, clamp(uv - vec2(blurOff, blurOff * 0.65), 0.002, 0.998)).rgb;
        if (uEffectScale > 0.85) {
          vec3 b3 = texture2D(tDiffuse, clamp(uv + vec2(-blurOff * 0.8, blurOff), 0.002, 0.998)).rgb;
          vec3 b4 = texture2D(tDiffuse, clamp(uv + vec2(blurOff * 0.8, -blurOff), 0.002, 0.998)).rgb;
          col = mix(col, (col + b1 + b2 + b3 + b4) * 0.2, clamp(uPotionStrength * mix(0.45, 0.78, isSevere), 0.0, 0.8));
        } else {
          col = mix(col, (col + b1 + b2) * 0.333333, clamp(uPotionStrength * mix(0.45, 0.78, isSevere), 0.0, 0.8));
        }
      }

      if (uQuality > 0.5 && uHasBloom > 0.5) {
        vec3 bloomCol = texture2D(tBloom, sampleUv).rgb;
        col += bloomCol * (0.20 + uElectroFlash * 0.24 + uDanger * 0.08);
      }

      float brightScale = 0.94 + max(0.0, uBrightness - 2.0) * 0.11;
      if (uHallucination > 0.02) {
        brightScale *= 1.0 + uHallucination * 0.55;
      }
      if (uPotionStrength > 0.02 && uPotionMode > 0.5 && uPotionMode < 1.5) {
        brightScale *= 1.0 + uPotionStrength * 1.45;
      }
      col *= brightScale;

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = col * vec3(0.88, 0.97, 1.04);
      vec3 midHighTint = col * vec3(1.04, 1.01, 0.96);
      vec3 graded = mix(shadowTint, midHighTint, smoothstep(0.05, 0.65, luma));
      col = mix(col, acesHorrorCurve(graded * 1.15), uQuality > 0.5 ? 0.82 : 0.65);

      if (uQuality > 0.5 && (vhsAmt > 0.06 || (uPotionStrength > 0.05 && uPotionMode > 0.5 && uPotionMode < 1.5))) {
        float nvScan = (uPotionMode > 0.5 && uPotionMode < 1.5) ? 0.018 * uPotionStrength : 0.0;
        float scan = sin(uv.y * 360.0 + uTime * 16.0) * max(0.032 * min(1.0, vhsAmt), nvScan);
        col *= (1.0 - scan);
      }

      float vig = smoothstep(0.98, 0.28, rDist);
      float vigFloor = mix(0.46 - 0.14 * uDanger, 0.86, max(uHallucination, uPotionMode > 0.5 && uPotionMode < 1.5 ? uPotionStrength * 0.9 : 0.0));
      col *= mix(vigFloor, 1.0, vig);

      float edgeMask = smoothstep(0.32, 0.92, rDist);
      float bloodPower = clamp(uJumpscare * 0.75 + uNightmareBlood * (0.12 + 0.38 * uDanger), 0.0, 0.88);
      col = mix(col, vec3(0.45, 0.02, 0.03), bloodPower * edgeMask);

      if (uHallucination > 0.02) {
        col = mix(col, col * vec3(1.08, 0.92, 0.96), uHallucination * 0.45);
        col = mix(col, vec3(0.24, 0.03, 0.09), smoothstep(0.38, 0.95, rDist) * 0.26 * uHallucination);
      } else if (uPotionStrength > 0.02) {
        if (uPotionMode < 1.5) {
          float nvLuma = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 nvTint = vec3(nvLuma * 0.32 + col.r * 0.22, nvLuma * 1.18 + 0.03, nvLuma * 0.78 + 0.02);
          col = mix(col, nvTint, uPotionStrength * 0.72);
          col = mix(col, vec3(0.04, 0.28, 0.22), edgeMask * 0.25 * uPotionStrength);
        } else if (uPotionMode < 2.5) {
          col = mix(col, col * vec3(1.06, 1.03, 0.92), uPotionStrength * 0.45);
          col = mix(col, vec3(0.36, 0.22, 0.04), edgeMask * 0.32 * uPotionStrength);
        } else if (uPotionMode < 3.5) {
          col = mix(col, col * vec3(0.88, 0.84, 0.95), uPotionStrength * 0.55);
          col = mix(col, vec3(0.11, 0.05, 0.18), edgeMask * 0.48 * uPotionStrength);
        } else {
          float pulseWave = 0.5 + 0.5 * sin(uTime * 5.2);
          col = mix(col, col * vec3(0.76, 0.86, 1.12), uPotionStrength * 0.65);
          col = mix(col, vec3(0.04, 0.14, 0.36), edgeMask * (0.42 + 0.16 * pulseWave) * uPotionStrength);
        }
      }

      if (uElectroFlash > 0.01) {
        float pulse = 0.5 + 0.5 * sin(uTime * 48.0);
        col += vec3(0.2, 0.58, 0.98) * uElectroFlash * pulse * 0.85;
      }

      if (uHallucination < 0.02) {
        if (uHasLuts > 0.5) {
          vec2 noiseUv = gl_FragCoord.xy / 128.0 + vec2(fract(uTime * 13.7), fract(uTime * 7.3));
          vec4 bn = texture2D(tBlueNoise, noiseUv);
          float grainAmp = uQuality > 0.5 ? (0.018 + uDanger * 0.012) : 0.009;
          col += (bn.r - 0.5) * grainAmp;
          col += (bn.a - 0.5) * (1.0 / 255.0);
        } else if (uQuality > 0.5) {
          float grain = (fastHash(uv * 200.0 + fract(uTime * 11.0)) - 0.5) * 0.016;
          col += grain;
        }
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      #include <colorspace_fragment>
    }
  `,
};

export interface HorrorPostProcessParams {
  time: number;
  brightness: number;
  danger: number;
  jumpscare: number;
  electroFlash: number;
  threatDir: number;
  vhsIntensity: number;
  zoomAmount: number;
  hallucination: number;
  nightmareBlood: number;
  highQuality: boolean;
  editorBright?: boolean;
  flashPower?: number;
  flashColorHex?: number;
  potionMode?: number;
  potionStrength?: number;
}

export interface HorrorPostProcessPipeline {
  render: (highQuality: boolean) => void;
  setSize: (w: number, h: number) => void;
  setQuality: (highQuality: boolean) => void;
  setEffectScale: (scale: EffectResolutionScale) => void;
  setLutTextures: (blueNoise: THREE.Texture | null, mistTex: THREE.Texture | null) => void;
  prewarm: (highQuality: boolean) => Promise<void>;
  stepPrewarm: (highQuality: boolean) => boolean;
  recreateAfterContextRestore: () => void;
  updateUniforms: (params: HorrorPostProcessParams) => void;
  dispose: () => void;
}
