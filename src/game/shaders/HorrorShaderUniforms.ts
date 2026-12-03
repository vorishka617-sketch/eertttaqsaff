import * as THREE from 'three';

let _dummyWhiteTex: THREE.DataTexture | null = null;
let _dummyNormalTex: THREE.DataTexture | null = null;

export function getDummyWhiteTexture(): THREE.DataTexture {
  if (!_dummyWhiteTex) {
    const data = new Uint8Array([255, 255, 255, 255]);
    _dummyWhiteTex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    _dummyWhiteTex.needsUpdate = true;
  }
  return _dummyWhiteTex;
}

export function getDummyNormalTexture(): THREE.DataTexture {
  if (!_dummyNormalTex) {
    const data = new Uint8Array([128, 128, 255, 255]);
    _dummyNormalTex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    _dummyNormalTex.needsUpdate = true;
  }
  return _dummyNormalTex;
}

export interface HorrorShaderGlobals {
  uTime: { value: number };
  uQualityLevel: { value: number };
  uEditorBright: { value: number };
  uOutputSrgb: { value: number };
  uExposure: { value: number };

  uFlashOrigin: { value: THREE.Vector3 };
  uFlashDirPower: { value: THREE.Vector4 };
  uFlashColor: { value: THREE.Color };
  uFlashRange: { value: number };
  uFlashCosInner: { value: number };
  uFlashCosOuter: { value: number };
  uFlashShadowMatrix: { value: THREE.Matrix4 };
  uFlashShadowMap: { value: THREE.Texture };
  uFlashShadowTexel: { value: THREE.Vector2 };
  uHasFlashShadow: { value: number };

  uBouncePos: { value: THREE.Vector3 };
  uBounceColorInt: { value: THREE.Vector4 };
  uDocLampOrigin: { value: THREE.Vector3 };
  uDocLampDirCos: { value: THREE.Vector4 };
  uDocLampColorInt: { value: THREE.Vector4 };

  uLampPosRange: { value: THREE.Vector4[] };
  uLampColorInt: { value: THREE.Vector4[] };

  uAmbientColor: { value: THREE.Color };
  uAmbientInt: { value: number };
  uHemiSkyColor: { value: THREE.Color };
  uHemiGroundColor: { value: THREE.Color };
  uHemiInt: { value: number };

  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
  uMistTex: { value: THREE.Texture };
  uHasMistTex: { value: number };
}

export function createHorrorShaderGlobals(): HorrorShaderGlobals {
  const dummy = getDummyWhiteTexture();
  return {
    uTime: { value: 0 },
    uQualityLevel: { value: 1 },
    uEditorBright: { value: 0 },
    uOutputSrgb: { value: 0 },
    uExposure: { value: 1.0 },

    uFlashOrigin: { value: new THREE.Vector3() },
    uFlashDirPower: { value: new THREE.Vector4(0, 0, -1, 0) },
    uFlashColor: { value: new THREE.Color(0xf4fbf8) },
    uFlashRange: { value: 40.0 },
    uFlashCosInner: { value: Math.cos(0.22) },
    uFlashCosOuter: { value: Math.cos(0.6) },
    uFlashShadowMatrix: { value: new THREE.Matrix4() },
    uFlashShadowMap: { value: dummy },
    uFlashShadowTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) },
    uHasFlashShadow: { value: 0 },

    uBouncePos: { value: new THREE.Vector3() },
    uBounceColorInt: { value: new THREE.Vector4(0.84, 0.94, 0.9, 0) },
    uDocLampOrigin: { value: new THREE.Vector3(0, -50, 0) },
    uDocLampDirCos: { value: new THREE.Vector4(0, 0, 1, 0.72) },
    uDocLampColorInt: { value: new THREE.Vector4(0.95, 0.14, 0.14, 0) },

    uLampPosRange: {
      value: [
        new THREE.Vector4(0, -50, 0, 1),
        new THREE.Vector4(0, -50, 0, 1),
        new THREE.Vector4(0, -50, 0, 1),
        new THREE.Vector4(0, -50, 0, 1),
      ],
    },
    uLampColorInt: {
      value: [
        new THREE.Vector4(0, 0, 0, 0),
        new THREE.Vector4(0, 0, 0, 0),
        new THREE.Vector4(0, 0, 0, 0),
        new THREE.Vector4(0, 0, 0, 0),
      ],
    },

    uAmbientColor: { value: new THREE.Color(0x1f2e29) },
    uAmbientInt: { value: 0.2 },
    uHemiSkyColor: { value: new THREE.Color(0x3a544a) },
    uHemiGroundColor: { value: new THREE.Color(0x0c1110) },
    uHemiInt: { value: 0.25 },

    uFogColor: { value: new THREE.Color(0x040706) },
    uFogDensity: { value: 0.055 },
    uMistTex: { value: dummy },
    uHasMistTex: { value: 0 },
  };
}

export const DEFAULT_HORROR_GLOBALS = createHorrorShaderGlobals();

export interface PooledLampInput {
  x: number;
  y: number;
  z: number;
  range: number;
  colorHex: number;
  intensity: number;
}

const _tmpOrigin = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpCol = new THREE.Color();

export function syncHorrorShaderGlobals(
  globals: HorrorShaderGlobals,
  params: {
    time: number;
    qualityLevel: number;
    editorBright?: boolean;
    outputSrgb?: boolean;
    exposure?: number;
    flashlight?: THREE.SpotLight | null;
    flashPower: number;
    bounceLight?: THREE.PointLight | null;
    doctorHeadlamp?: THREE.SpotLight | null;
    doctorIntensity?: number;
    ambientColorHex: number;
    ambientIntensity: number;
    hemiSkyHex: number;
    hemiGroundHex: number;
    hemiIntensity: number;
    fogColorHex: number;
    fogDensity: number;
    lamps?: PooledLampInput[];
    mistTex?: THREE.Texture | null;
  },
): void {
  globals.uTime.value = params.time;
  globals.uQualityLevel.value = params.qualityLevel;
  globals.uEditorBright.value = params.editorBright ? 1.0 : 0.0;
  if (params.outputSrgb !== undefined) {
    globals.uOutputSrgb.value = params.outputSrgb ? 1.0 : 0.0;
  }
  if (params.exposure !== undefined) {
    globals.uExposure.value = params.exposure;
  }

  if (params.flashlight) {
    params.flashlight.getWorldPosition(_tmpOrigin);
    params.flashlight.target.getWorldPosition(_tmpTarget);
    _tmpDir.subVectors(_tmpTarget, _tmpOrigin);
    if (_tmpDir.lengthSq() > 1e-6) {
      _tmpDir.normalize();
    } else {
      _tmpDir.set(0, 0, -1);
    }

    globals.uFlashOrigin.value.copy(_tmpOrigin);
    const activePower = params.flashlight.visible && params.flashlight.intensity > 0.01 ? params.flashPower : 0;
    globals.uFlashDirPower.value.set(_tmpDir.x, _tmpDir.y, _tmpDir.z, activePower);
    globals.uFlashColor.value.copy(params.flashlight.color);
    globals.uFlashRange.value = Math.max(12, params.flashlight.distance || 40);

    const outerAngle = params.flashlight.angle || 0.56;
    const penumbra = params.flashlight.penumbra ?? 0.45;
    const innerAngle = outerAngle * Math.max(0.24, 1.0 - penumbra * 0.72);
    globals.uFlashCosOuter.value = Math.cos(outerAngle);
    globals.uFlashCosInner.value = Math.cos(innerAngle);

    globals.uFlashShadowMatrix.value = params.flashlight.shadow.matrix;
    const depthTex = params.flashlight.shadow.map?.depthTexture ?? null;
    const hasCompatibleSampler2DDepth =
      depthTex !== null && (depthTex as THREE.DepthTexture).compareFunction == null;
    if (params.flashlight.castShadow && hasCompatibleSampler2DDepth && activePower > 0.01) {
      globals.uFlashShadowMap.value = depthTex;
      const w = params.flashlight.shadow.mapSize.x || 512;
      const h = params.flashlight.shadow.mapSize.y || 512;
      globals.uFlashShadowTexel.value.set(1 / w, 1 / h);
      globals.uHasFlashShadow.value = 1;
    } else {
      globals.uFlashShadowMap.value = getDummyWhiteTexture();
      globals.uHasFlashShadow.value = 0;
    }
  } else {
    globals.uFlashDirPower.value.w = params.flashPower;
    globals.uHasFlashShadow.value = 0;
  }

  if (params.bounceLight && params.bounceLight.intensity > 0.005) {
    params.bounceLight.getWorldPosition(globals.uBouncePos.value);
    globals.uBounceColorInt.value.set(
      params.bounceLight.color.r,
      params.bounceLight.color.g,
      params.bounceLight.color.b,
      params.bounceLight.intensity,
    );
  } else {
    globals.uBounceColorInt.value.w = 0;
  }

  if (params.doctorHeadlamp && (params.doctorIntensity ?? params.doctorHeadlamp.intensity) > 0.05) {
    params.doctorHeadlamp.getWorldPosition(_tmpOrigin);
    params.doctorHeadlamp.target.getWorldPosition(_tmpTarget);
    _tmpDir.subVectors(_tmpTarget, _tmpOrigin);
    if (_tmpDir.lengthSq() > 1e-6) _tmpDir.normalize();
    else _tmpDir.set(0, 0, 1);

    globals.uDocLampOrigin.value.copy(_tmpOrigin);
    globals.uDocLampDirCos.value.set(
      _tmpDir.x,
      _tmpDir.y,
      _tmpDir.z,
      Math.cos(params.doctorHeadlamp.angle || 0.72),
    );
    const dInt = params.doctorIntensity ?? params.doctorHeadlamp.intensity;
    globals.uDocLampColorInt.value.set(
      params.doctorHeadlamp.color.r,
      params.doctorHeadlamp.color.g,
      params.doctorHeadlamp.color.b,
      dInt,
    );
  } else {
    globals.uDocLampColorInt.value.w = 0;
  }

  const lamps = params.lamps;
  for (let i = 0; i < 4; i++) {
    if (lamps && i < lamps.length && lamps[i].intensity > 0.01) {
      const l = lamps[i];
      _tmpCol.setHex(l.colorHex);
      globals.uLampPosRange.value[i].set(l.x, l.y, l.z, Math.max(2, l.range));
      globals.uLampColorInt.value[i].set(_tmpCol.r, _tmpCol.g, _tmpCol.b, l.intensity);
    } else {
      globals.uLampColorInt.value[i].w = 0;
    }
  }

  globals.uAmbientColor.value.setHex(params.ambientColorHex);
  globals.uAmbientInt.value = params.ambientIntensity;
  globals.uHemiSkyColor.value.setHex(params.hemiSkyHex);
  globals.uHemiGroundColor.value.setHex(params.hemiGroundHex);
  globals.uHemiInt.value = params.hemiIntensity;

  globals.uFogColor.value.setHex(params.fogColorHex);
  globals.uFogDensity.value = params.fogDensity;

  if (params.mistTex) {
    globals.uMistTex.value = params.mistTex;
    globals.uHasMistTex.value = 1;
  }
}
