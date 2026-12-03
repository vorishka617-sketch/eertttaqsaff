import * as THREE from 'three';
import { CELL_SIZE, HospitalLayout, MAP_COLS, MAP_ROWS } from '../map/HospitalLayout';
import type { CeilingLampVisual } from '../world/HospitalGeometryBuilder';
import type { SceneCuller } from '../world/SceneCuller';

export interface PooledCorridorShadowRig {
  shadowSpots: THREE.SpotLight[];
  fillPoints: THREE.PointLight[];
  dispose: () => void;
}

const KEY_CORRIDOR_LAMP_IDS = new Set<string>([
  'lamp_corr_w',
  'lamp_corr_c1',
  'lamp_corr_c2',
  'lamp_corr_e',
  'lamp_east_hall',
  'lamp_hall',
  'lamp_stairs_top',
  'lamp_basement_1',
  'lamp_basement_2',
  'lamp_boiler',
]);

/**
 * Configures renderer shadow maps (BasicShadowMap for WebGL2-legal sampler2D depthTexture access,
 * smoothed via rotated 4-tap PCF in GLSL) and player flashlight 512x512 dynamic shadow casting.
 */
export function configureRendererAndFlashlightShadows(
  renderer: THREE.WebGLRenderer,
  flashlight: THREE.SpotLight,
  highQuality: boolean,
): void {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.shadowMap.autoUpdate = true;

  flashlight.castShadow = true;
  flashlight.shadow.mapSize.set(512, 512);
  flashlight.shadow.camera.near = 0.16;
  flashlight.shadow.camera.far = highQuality ? 32 : 24;
  flashlight.shadow.camera.fov = 86;
  flashlight.shadow.bias = -0.00045;
  flashlight.shadow.normalBias = 0.022;
  flashlight.shadow.radius = 1.0;
}

/**
 * Creates a pooled set of 2 downward 512x512 shadow-casting SpotLights for key corridor lamps
 * paired with pooled fill PointLights for wall/ceiling bounce.
 */
export function createPooledCorridorShadowRig(root: THREE.Group): PooledCorridorShadowRig {
  const shadowSpots: THREE.SpotLight[] = [];
  const fillPoints: THREE.PointLight[] = [];

  for (let i = 0; i < 2; i++) {
    const spot = new THREE.SpotLight(0xa3c2b8, 0, 15.5, Math.PI * 0.44, 0.82, 1.32);
    spot.castShadow = false;
    spot.visible = false;
    root.add(spot, spot.target);
    shadowSpots.push(spot);

    const fill = new THREE.PointLight(0xa3c2b8, 0, 12.5, 1.45);
    fill.castShadow = false;
    fill.visible = false;
    root.add(fill);
    fillPoints.push(fill);
  }

  return {
    shadowSpots,
    fillPoints,
    dispose: () => {
      for (const s of shadowSpots) {
        s.shadow.map?.dispose();
        root.remove(s, s.target);
        s.dispose();
      }
      for (const p of fillPoints) {
        root.remove(p);
        p.dispose();
      }
    },
  };
}

export interface LightCullParams {
  timeAccum: number;
  camera: THREE.PerspectiveCamera;
  playerX: number;
  playerY: number;
  playerZ: number;
  lightsOn: boolean;
  eyeVisionActive: boolean;
  isNightmare: boolean;
  highQuality: boolean;
  isSoftwareGl?: boolean;
  isEditorBright: boolean;
  lamps: CeilingLampVisual[];
  pooledFillLights: THREE.PointLight[];
  shadowRig: PooledCorridorShadowRig | null;
  ambientLight: THREE.AmbientLight;
  hemiLight: THREE.HemisphereLight;
  culler: SceneCuller;
  layout: HospitalLayout;
  state: {
    blackedOut: boolean;
    needsSync: boolean;
  };
}

const _frustum = new THREE.Frustum();
const _projScreen = new THREE.Matrix4();
const _lightSphere = new THREE.Sphere();

export interface ActiveCulledLampInfo {
  x: number;
  y: number;
  z: number;
  range: number;
  colorHex: number;
  intensity: number;
}

/**
 * Dual-Layer Light Culling:
 * 1. Floor / Y isolation & max distance check
 * 2. Frustum culling (disables lights behind/outside camera)
 * 3. Wall occlusion / PVS culling (disables lights behind opaque walls)
 * 4. Assigns top-2 visible corridor/nearby lamps to GLSL light engine + fill bounce.
 */
export function updateCeilingLightsWithCulling(p: LightCullParams): ActiveCulledLampInfo[] {
  const {
    timeAccum,
    camera,
    playerX,
    playerY,
    playerZ,
    lightsOn,
    eyeVisionActive,
    isNightmare,
    highQuality,
    isSoftwareGl,
    isEditorBright,
    lamps,
    pooledFillLights,
    shadowRig,
    ambientLight,
    hemiLight,
    culler,
    layout,
    state,
  } = p;

  if (isEditorBright) return [];

  if (!lightsOn) {
    // Crisp dark horror blackout silhouette — flashlight carves stark pools of light
    ambientLight.intensity = eyeVisionActive ? 0.94 : isNightmare ? 0.065 : 0.085;
    hemiLight.intensity = eyeVisionActive ? 0.96 : isNightmare ? 0.095 : 0.125;

    if (!state.blackedOut) {
      for (let i = 0; i < lamps.length; i++) lamps[i].bulbMat.emissiveIntensity = 0;
      for (let i = 0; i < pooledFillLights.length; i++) {
        pooledFillLights[i].intensity = 0;
        pooledFillLights[i].visible = false;
      }
      if (shadowRig) {
        for (let i = 0; i < shadowRig.shadowSpots.length; i++) {
          shadowRig.shadowSpots[i].intensity = 0;
          shadowRig.shadowSpots[i].castShadow = false;
          shadowRig.shadowSpots[i].visible = false;
        }
        for (let i = 0; i < shadowRig.fillPoints.length; i++) {
          shadowRig.fillPoints[i].intensity = 0;
          shadowRig.fillPoints[i].visible = false;
        }
      }
      state.blackedOut = true;
      state.needsSync = true;
    }
    return [];
  }

  state.blackedOut = false;
  // Low ambient floor with punchy ceiling pools & strong specular/normal relief
  ambientLight.intensity = eyeVisionActive ? 0.96 : isNightmare ? 0.13 : 0.17;
  hemiLight.intensity = eyeVisionActive ? 0.98 : isNightmare ? 0.18 : 0.24;

  camera.updateMatrixWorld();
  _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_projScreen);

  const camX = camera.position.x;
  const camZ = camera.position.z;
  const camCol = Math.floor(camX / CELL_SIZE);
  const camRow = Math.floor(camZ / CELL_SIZE);
  const camCellIdx =
    camCol >= 0 && camCol < MAP_COLS && camRow >= 0 && camRow < MAP_ROWS
      ? camRow * MAP_COLS + camCol
      : -1;

  // Top 2 visible lamps for 512x512 dynamic shadow spots + fill bounce
  let bestIdx0 = -1;
  let bestScore0 = Infinity;
  let bestFlick0 = 1;
  let bestIdx1 = -1;
  let bestScore1 = Infinity;
  let bestFlick1 = 1;

  const forceAll = state.needsSync;
  state.needsSync = false;

  for (let i = 0; i < lamps.length; i++) {
    const l = lamps[i];
    const dx = l.x - playerX;
    const dy = l.y - playerY;
    const dz = l.z - playerZ;
    const distSq = dx * dx + dy * dy + dz * dz;

    if (!forceAll && (Math.abs(dy) > 5.0 || distSq > 676)) {
      continue;
    }

    const wave = Math.sin(timeAccum * l.speed + i * 2.1);
    const flick = wave > 0.89 ? 0.26 : 0.78 + wave * 0.22;
    l.bulbMat.emissiveIntensity = 1.95 * flick;

    if (Math.abs(dy) > 4.6 || distSq > 576) continue;

    // 1. Frustum Light Culling (sphere radius = influence range 13.5m)
    _lightSphere.center.set(l.x, l.y - 0.5, l.z);
    _lightSphere.radius = 12.5;
    if (!_frustum.intersectsSphere(_lightSphere)) {
      continue;
    }

    // 2. Wall Occlusion / PVS Light Culling (cull lights behind walls!)
    if (!culler.isLampPointVisible(camCellIdx, i, camX, camZ, l.x, l.z, layout)) {
      continue;
    }

    // Prioritize key corridor lamps + closeness
    const isCorridorKey = KEY_CORRIDOR_LAMP_IDS.has(l.id);
    const score = isCorridorKey ? distSq * 0.72 : distSq;

    if (score < bestScore0) {
      bestIdx1 = bestIdx0;
      bestScore1 = bestScore0;
      bestFlick1 = bestFlick0;
      bestIdx0 = i;
      bestScore0 = score;
      bestFlick0 = flick;
    } else if (score < bestScore1) {
      bestIdx1 = i;
      bestScore1 = score;
      bestFlick1 = flick;
    }
  }

  const slotTargets: { idx: number; flick: number }[] = [
    { idx: bestIdx0, flick: bestFlick0 },
    { idx: bestIdx1, flick: bestFlick1 },
  ];

  // Assign pooled 512x512 dynamic shadow SpotLights (disabled on CPU software GL for fast frame times)
  if (shadowRig) {
    const maxShadowSpots = isSoftwareGl ? 0 : highQuality ? 2 : 1;
    for (let s = 0; s < shadowRig.shadowSpots.length; s++) {
      const spot = shadowRig.shadowSpots[s];
      const fill = shadowRig.fillPoints[s];
      const slot = slotTargets[s];
      const allowShadow = !isSoftwareGl && s < maxShadowSpots && slot.idx >= 0;

      if (slot.idx >= 0) {
        const l = lamps[slot.idx];
        spot.position.set(l.x, l.y - 0.1, l.z);
        spot.target.position.set(l.x, l.y - 4.0, l.z);
        spot.target.updateMatrixWorld();
        spot.color.setHex(l.color);
        spot.intensity = (isNightmare ? 16.5 : 19.5) * slot.flick;
        spot.castShadow = allowShadow;
        spot.visible = true;

        fill.position.set(l.x, l.y - 0.25, l.z);
        fill.color.setHex(l.color);
        fill.intensity = (isNightmare ? 2.2 : 2.7) * slot.flick;
        fill.visible = true;
      } else {
        spot.intensity = 0;
        spot.castShadow = false;
        spot.visible = false;
        fill.intensity = 0;
        fill.visible = false;
      }
    }
  }

  // Keep legacy pooled PointLights cleanly synced / muted if shadowRig handles them
  if (pooledFillLights[0]) {
    if (!shadowRig && bestIdx0 >= 0) {
      const l = lamps[bestIdx0];
      pooledFillLights[0].position.set(l.x, l.y - 0.18, l.z);
      pooledFillLights[0].color.setHex(l.color);
      pooledFillLights[0].intensity = (isNightmare ? 3.4 : 4.0) * bestFlick0;
      pooledFillLights[0].visible = true;
    } else {
      pooledFillLights[0].intensity = 0;
      pooledFillLights[0].visible = false;
    }
  }
  if (pooledFillLights[1]) {
    if (!shadowRig && highQuality && bestIdx1 >= 0) {
      const l = lamps[bestIdx1];
      pooledFillLights[1].position.set(l.x, l.y - 0.18, l.z);
      pooledFillLights[1].color.setHex(l.color);
      pooledFillLights[1].intensity = (isNightmare ? 2.6 : 3.2) * bestFlick1;
      pooledFillLights[1].visible = true;
    } else {
      pooledFillLights[1].intensity = 0;
      pooledFillLights[1].visible = false;
    }
  }

  const activeLamps: ActiveCulledLampInfo[] = [];
  if (bestIdx0 >= 0 && bestFlick0 > 0.02) {
    const l = lamps[bestIdx0];
    activeLamps.push({
      x: l.x,
      y: l.y - 0.18,
      z: l.z,
      range: 15.5,
      colorHex: l.color,
      intensity: (isNightmare ? 20.0 : 24.5) * bestFlick0,
    });
  }
  if (bestIdx1 >= 0 && bestFlick1 > 0.02 && highQuality) {
    const l = lamps[bestIdx1];
    activeLamps.push({
      x: l.x,
      y: l.y - 0.18,
      z: l.z,
      range: 15.5,
      colorHex: l.color,
      intensity: (isNightmare ? 19.0 : 23.0) * bestFlick1,
    });
  }
  return activeLamps;
}
