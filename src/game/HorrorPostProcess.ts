import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { EffectResolutionScale } from '../types/game';
import {
  BloomExtractShader,
  HorrorCompositeShader,
  KawaseBlurShader,
  type HorrorPostProcessParams,
  type HorrorPostProcessPipeline,
} from './postprocess/HorrorPostShaders';

export type { HorrorPostProcessParams, HorrorPostProcessPipeline };

class FullscreenQuad {
  private mesh: THREE.Mesh;
  private orthoCam: THREE.OrthographicCamera;
  private quadScene: THREE.Scene;

  constructor(material: THREE.ShaderMaterial) {
    this.orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new THREE.Scene();
    const geo = new THREE.PlaneGeometry(2, 2);
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.frustumCulled = false;
    this.quadScene.add(this.mesh);
  }

  public render(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null): void {
    renderer.setRenderTarget(target);
    renderer.render(this.quadScene, this.orthoCam);
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
  }
}

export function createHorrorPostProcess(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  isSoftwareGl: boolean,
): HorrorPostProcessPipeline {
  const getExposure = (
    brightness: number,
    hallucination: number,
    potionMode = 0,
    potionStrength = 0,
  ) =>
    (0.92 + Math.max(0, brightness - 2.0) * 0.14) *
    (hallucination > 0.02
      ? 1.45
      : potionMode > 0.5 && potionMode < 1.5 && potionStrength > 0.02
        ? 1.0 + 0.95 * potionStrength
        : 1.0);

  if (isSoftwareGl) {
    return {
      render: () => renderer.render(scene, camera),
      setSize: (w, h) => renderer.setSize(w, h, false),
      setQuality: () => {},
      setEffectScale: () => {},
      setLutTextures: () => {},
      prewarm: async () => {},
      stepPrewarm: () => true,
      recreateAfterContextRestore: () => {},
      updateUniforms: (params) => {
        renderer.toneMappingExposure = getExposure(
          params.brightness,
          params.hallucination,
          params.potionMode ?? 0,
          params.potionStrength ?? 0,
        );
      },
      dispose: () => {},
    };
  }

  let composer: EffectComposer | null = null;
  let compositePass: ShaderPass | null = null;
  let bloomExtractMat: THREE.ShaderMaterial | null = null;
  let kawaseMat: THREE.ShaderMaterial | null = null;
  let bloomQuad: FullscreenQuad | null = null;
  let kawaseQuad: FullscreenQuad | null = null;
  let bloomRtA: THREE.WebGLRenderTarget | null = null;
  let bloomRtB: THREE.WebGLRenderTarget | null = null;
  let bloomRtQ: THREE.WebGLRenderTarget | null = null;
  let cachedBlueNoise: THREE.Texture | null = null;
  let cachedMistTex: THREE.Texture | null = null;

  const sizeVec = new THREE.Vector2();
  renderer.getSize(sizeVec);
  let curWidth = Math.max(1, sizeVec.x);
  let curHeight = Math.max(1, sizeVec.y);
  let effectScale: EffectResolutionScale = 1.0;
  let prewarmStage: 0 | 1 | 2 = 0;
  let curQualityHigh = true;
  let curEditorBright = false;

  const getEffWidth = () => Math.max(1, Math.round(curWidth * effectScale));
  const getEffHeight = () => Math.max(1, Math.round(curHeight * effectScale));

  const supportsHalfFloat = (() => {
    const gl = renderer.getContext();
    return renderer.capabilities.isWebGL2 || Boolean(gl.getExtension('OES_texture_half_float'));
  })();

  renderer.toneMapping = THREE.NoToneMapping;

  const createBloomTarget = (w: number, h: number) =>
    new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
      type: supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      colorSpace: THREE.NoColorSpace,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    });

  const syncBufferDimensions = () => {
    const ew = getEffWidth();
    const eh = getEffHeight();
    composer?.setSize(ew, eh);
    const hw = Math.max(1, Math.floor(ew * 0.5));
    const hh = Math.max(1, Math.floor(eh * 0.5));
    const qw = Math.max(1, Math.floor(ew * 0.25));
    const qh = Math.max(1, Math.floor(eh * 0.25));
    bloomRtA?.setSize(hw, hh);
    bloomRtB?.setSize(hw, hh);
    bloomRtQ?.setSize(qw, qh);
    if (compositePass) {
      compositePass.uniforms.uTexelSize.value.set(1 / ew, 1 / eh);
      compositePass.uniforms.uEffectScale.value = effectScale;
    }
  };

  const ensureComposer = () => {
    if (composer && compositePass) return;

    renderer.toneMapping = THREE.NoToneMapping;
    const ew = getEffWidth();
    const eh = getEffHeight();
    const rt = new THREE.WebGLRenderTarget(ew, eh, {
      type: supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      colorSpace: THREE.NoColorSpace,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });

    composer = new EffectComposer(renderer, rt);
    const rPass = new RenderPass(scene, camera);
    rPass.renderToScreen = false;
    composer.addPass(rPass);
    compositePass = new ShaderPass(HorrorCompositeShader);
    compositePass.renderToScreen = true;
    composer.addPass(compositePass);
    composer.setSize(ew, eh);

    bloomExtractMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(BloomExtractShader.uniforms),
      vertexShader: BloomExtractShader.vertexShader,
      fragmentShader: BloomExtractShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    kawaseMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(KawaseBlurShader.uniforms),
      vertexShader: KawaseBlurShader.vertexShader,
      fragmentShader: KawaseBlurShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });

    bloomQuad = new FullscreenQuad(bloomExtractMat);
    kawaseQuad = new FullscreenQuad(kawaseMat);
    bloomRtA = createBloomTarget(ew * 0.5, eh * 0.5);
    bloomRtB = createBloomTarget(ew * 0.5, eh * 0.5);
    bloomRtQ = createBloomTarget(ew * 0.25, eh * 0.25);

    compositePass.uniforms.tBlueNoise.value = cachedBlueNoise;
    compositePass.uniforms.tMistTex.value = cachedMistTex;
    compositePass.uniforms.uHasLuts.value = cachedBlueNoise && cachedMistTex ? 1 : 0;
    compositePass.uniforms.uTexelSize.value.set(1 / ew, 1 / eh);
    compositePass.uniforms.uEffectScale.value = effectScale;
    prewarmStage = 0;
  };

  const disposeComposer = () => {
    if (!composer) return;
    composer.renderTarget1?.dispose();
    composer.renderTarget2?.dispose();
    composer.dispose();
    bloomQuad?.dispose();
    kawaseQuad?.dispose();
    bloomExtractMat?.dispose();
    kawaseMat?.dispose();
    bloomRtA?.dispose();
    bloomRtB?.dispose();
    bloomRtQ?.dispose();
    composer = null;
    compositePass = null;
    bloomQuad = null;
    kawaseQuad = null;
    bloomExtractMat = null;
    kawaseMat = null;
    bloomRtA = null;
    bloomRtB = null;
    bloomRtQ = null;
    prewarmStage = 0;
  };

  const runBloomChain = () => {
    if (
      !composer ||
      !compositePass ||
      !bloomQuad ||
      !kawaseQuad ||
      !bloomExtractMat ||
      !kawaseMat ||
      !bloomRtA ||
      !bloomRtB ||
      !bloomRtQ
    ) {
      return;
    }

    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;

    const ew = getEffWidth();
    const eh = getEffHeight();

    const renderPass = composer.passes[0] as RenderPass;
    renderPass.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false);

    bloomExtractMat.uniforms.tDiffuse.value = composer.readBuffer.texture;
    bloomQuad.render(renderer, bloomRtA);

    const invHalfX = 1 / Math.max(1, ew * 0.5);
    const invHalfY = 1 / Math.max(1, eh * 0.5);
    kawaseMat.uniforms.tDiffuse.value = bloomRtA.texture;
    kawaseMat.uniforms.uTexelOffset.value.set(invHalfX * 1.5, invHalfY * 1.5);
    kawaseQuad.render(renderer, bloomRtQ);

    const invQuarterX = 1 / Math.max(1, ew * 0.25);
    const invQuarterY = 1 / Math.max(1, eh * 0.25);
    kawaseMat.uniforms.tDiffuse.value = bloomRtQ.texture;
    kawaseMat.uniforms.uTexelOffset.value.set(invQuarterX * 2.25, invQuarterY * 2.25);
    kawaseQuad.render(renderer, bloomRtB);

    kawaseMat.uniforms.tDiffuse.value = bloomRtB.texture;
    kawaseMat.uniforms.uTexelOffset.value.set(invHalfX * 1.25, invHalfY * 1.25);
    kawaseQuad.render(renderer, bloomRtA);

    compositePass.uniforms.tBloom.value = bloomRtA.texture;
    compositePass.uniforms.uHasBloom.value = 1;
    compositePass.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false);

    renderer.autoClear = prevAutoClear;
    renderer.setRenderTarget(prevTarget);
  };

  const triggerCompileAsync = () => {
    const maybeCompileAsync = (
      renderer as unknown as {
        compileAsync?: (s: THREE.Scene, c: THREE.Camera) => Promise<void>;
      }
    ).compileAsync;

    if (typeof maybeCompileAsync === 'function') {
      try {
        void maybeCompileAsync.call(renderer, scene, camera).catch(() => {});
      } catch {
        // Ignore if context disposed mid-warm
      }
    }
  };

  const stepPrewarm = (highQuality: boolean): boolean => {
    curQualityHigh = highQuality;
    if (prewarmStage >= 2) return true;
    ensureComposer();
    if (!composer || !compositePass) {
      prewarmStage = 2;
      return true;
    }

    if (prewarmStage === 0) {
      triggerCompileAsync();
      prewarmStage = 1;
      return false;
    }

    prewarmStage = 2;
    return true;
  };

  const runPrewarm = async (highQuality: boolean) => {
    curQualityHigh = highQuality;
    ensureComposer();
    if (!composer || prewarmStage >= 2) return;
    triggerCompileAsync();
    if (highQuality) {
      runBloomChain();
    } else {
      composer.render();
    }
    prewarmStage = 2;
  };

  const tmpColor = new THREE.Color();

  return {
    render: (highQuality: boolean) => {
      curQualityHigh = highQuality;
      if (curEditorBright) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
      }
      renderer.toneMapping = THREE.NoToneMapping;
      ensureComposer();
      if (!composer || !compositePass) {
        renderer.render(scene, camera);
        return;
      }
      if (highQuality) {
        runBloomChain();
      } else {
        compositePass.uniforms.uHasBloom.value = 0;
        composer.render();
      }
    },
    setSize: (w, h) => {
      curWidth = Math.max(1, w);
      curHeight = Math.max(1, h);
      syncBufferDimensions();
    },
    setQuality: (highQuality: boolean) => {
      curQualityHigh = highQuality;
      ensureComposer();
      if (compositePass) {
        compositePass.uniforms.uQuality.value = highQuality ? 1.0 : 0.0;
        compositePass.uniforms.uHasBloom.value = highQuality ? 1.0 : 0.0;
      }
    },
    setEffectScale: (scale: EffectResolutionScale) => {
      const clamped: EffectResolutionScale =
        scale <= 0.55 ? 0.5 : scale <= 0.8 ? 0.75 : 1.0;
      if (clamped === effectScale) return;
      effectScale = clamped;
      syncBufferDimensions();
    },
    setLutTextures: (blueNoise, mistTex) => {
      cachedBlueNoise = blueNoise;
      cachedMistTex = mistTex;
      if (compositePass) {
        compositePass.uniforms.tBlueNoise.value = blueNoise;
        compositePass.uniforms.tMistTex.value = mistTex;
        compositePass.uniforms.uHasLuts.value = blueNoise && mistTex ? 1 : 0;
      }
    },
    prewarm: (highQuality: boolean) => runPrewarm(highQuality),
    stepPrewarm,
    recreateAfterContextRestore: () => {
      disposeComposer();
      ensureComposer();
    },
    updateUniforms: (params) => {
      curQualityHigh = params.highQuality;
      curEditorBright = Boolean(params.editorBright);
      renderer.toneMappingExposure = curEditorBright
        ? 1.08
        : getExposure(
            params.brightness,
            params.hallucination,
            params.potionMode ?? 0,
            params.potionStrength ?? 0,
          );
      if (curEditorBright) return;
      ensureComposer();
      if (!compositePass) return;
      const u = compositePass.uniforms;
      u.uTime.value = params.time;
      u.uBrightness.value = params.brightness;
      u.uDanger.value = params.danger;
      u.uJumpscare.value = params.jumpscare;
      u.uElectroFlash.value = params.electroFlash;
      u.uThreatDir.value = params.threatDir;
      u.uVhsIntensity.value = params.vhsIntensity;
      u.uZoomAmount.value = params.zoomAmount;
      u.uHallucination.value = params.hallucination;
      u.uNightmareBlood.value = params.nightmareBlood;
      u.uFlashPower.value = params.flashPower ?? 0;
      if (params.flashColorHex !== undefined) {
        tmpColor.setHex(params.flashColorHex);
        u.uFlashColor.value.set(tmpColor.r, tmpColor.g, tmpColor.b);
      }
      u.uQuality.value = curQualityHigh ? 1.0 : 0.0;
      u.uEffectScale.value = effectScale;
      u.uPotionMode.value = params.potionMode ?? 0;
      u.uPotionStrength.value = params.potionStrength ?? 0;
    },
    dispose: () => {
      disposeComposer();
    },
  };
}
