import * as THREE from 'three';
import {
  createHorrorShaderGlobals,
  HorrorSurfaceMaterial,
  type HorrorShaderGlobals,
} from './shaders/HorrorShaderEngine';

export type FlashlightFogUniforms = HorrorShaderGlobals;

export function createFlashlightFogUniforms(): FlashlightFogUniforms {
  return createHorrorShaderGlobals();
}

export interface TriplanarUniformOptions {
  enabled: { value: number };
  tileScale: { value: number };
}

/**
 * Configures triplanar world-space mapping on unified HorrorSurfaceMaterial instances
 * without slow MeshStandardMaterial `onBeforeCompile` shader patching.
 */
export function applyFlashlightPiercingFog<T extends THREE.Material>(
  material: T,
  uniforms: FlashlightFogUniforms,
  triplanarOpts?: TriplanarUniformOptions,
): T {
  if (material instanceof HorrorSurfaceMaterial) {
    if (triplanarOpts) {
      material.uniforms.uTriplanar = triplanarOpts.enabled;
      material.uniforms.uTriplanarScale = triplanarOpts.tileScale;
    }
    // Ensure global references are bound if created separately
    material.uniforms.uTime = uniforms.uTime;
    material.uniforms.uQualityLevel = uniforms.uQualityLevel;
    material.uniforms.uEditorBright = uniforms.uEditorBright;
    material.uniforms.uOutputSrgb = uniforms.uOutputSrgb;
    material.uniforms.uExposure = uniforms.uExposure;
    material.uniforms.uFlashOrigin = uniforms.uFlashOrigin;
    material.uniforms.uFlashDirPower = uniforms.uFlashDirPower;
    material.uniforms.uFlashColor = uniforms.uFlashColor;
    material.uniforms.uFlashRange = uniforms.uFlashRange;
    material.uniforms.uFlashCosInner = uniforms.uFlashCosInner;
    material.uniforms.uFlashCosOuter = uniforms.uFlashCosOuter;
    material.uniforms.uFlashShadowMatrix = uniforms.uFlashShadowMatrix;
    material.uniforms.uFlashShadowMap = uniforms.uFlashShadowMap;
    material.uniforms.uFlashShadowTexel = uniforms.uFlashShadowTexel;
    material.uniforms.uHasFlashShadow = uniforms.uHasFlashShadow;
    material.uniforms.uBouncePos = uniforms.uBouncePos;
    material.uniforms.uBounceColorInt = uniforms.uBounceColorInt;
    material.uniforms.uDocLampOrigin = uniforms.uDocLampOrigin;
    material.uniforms.uDocLampDirCos = uniforms.uDocLampDirCos;
    material.uniforms.uDocLampColorInt = uniforms.uDocLampColorInt;
    material.uniforms.uLampPosRange = uniforms.uLampPosRange;
    material.uniforms.uLampColorInt = uniforms.uLampColorInt;
    material.uniforms.uAmbientColor = uniforms.uAmbientColor;
    material.uniforms.uAmbientInt = uniforms.uAmbientInt;
    material.uniforms.uHemiSkyColor = uniforms.uHemiSkyColor;
    material.uniforms.uHemiGroundColor = uniforms.uHemiGroundColor;
    material.uniforms.uHemiInt = uniforms.uHemiInt;
    material.uniforms.uFogColor = uniforms.uFogColor;
    material.uniforms.uFogDensity = uniforms.uFogDensity;
    material.uniforms.uMistTex = uniforms.uMistTex;
    material.uniforms.uHasMistTex = uniforms.uHasMistTex;
  }
  return material;
}
