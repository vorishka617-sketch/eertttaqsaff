import * as THREE from 'three';
import type {
  RoomGroupId,
  SurfaceChannelKind,
  SurfaceMaterialConfig,
  SurfacePresetId,
} from '../../../types/editor';
import type { FlashlightFogUniforms, TriplanarUniformOptions } from '../../FogMaterials';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import { BASEMENT_COL_END, BASEMENT_COL_START, BASEMENT_END_ROW, BASEMENT_START_ROW, MAP_COLS, MAP_ROWS, UPPER_MAX_ROW } from '../../map/HospitalLayout';
import { buildHospitalPresetTextures, type PresetTextureBundle } from '../PbrTextureAssetStore';
import type { HospitalTextureSet } from '../ProceduralTextures';

export const ROOM_IDS: RoomGroupId[] = [
  'iso', 'guard', 'archive', 'switchgear', 'lab', 'corridor',
  'morgue', 'treatment', 'surgery', 'util', 'padded', 'reception',
  'hall', 'stairs', 'basement', 'boiler',
];

export const CHANNELS: SurfaceChannelKind[] = ['wall', 'floor', 'ceiling'];

export interface PooledSurfaceSlot {
  mat: HorrorSurfaceMaterial;
  triplanar: TriplanarUniformOptions;
  defaultMap: THREE.Texture | null;
  defaultNormalMap: THREE.Texture | null;
  defaultRoughnessMap: THREE.Texture | null;
  defaultNormalScale: number;
  defaultRoughness: number;
  defaultMetalness: number;
  defaultClearcoat: number;
}

export interface SurfaceMaterialPool {
  getRoomMat: (room: RoomGroupId, channel: SurfaceChannelKind) => HorrorSurfaceMaterial;
  applySurfaceMaterials: (
    configs: Record<string, SurfaceMaterialConfig>,
    customTextures: Map<
      string,
      {
        albedo?: THREE.Texture;
        roughness?: THREE.Texture;
        metalness?: THREE.Texture;
        normal?: THREE.Texture;
      }
    >,
    maxAnisotropy?: number,
  ) => void;
}

export function createSurfaceMaterialPool(
  textures: HospitalTextureSet,
  fogUniforms: FlashlightFogUniforms,
  disposables: { dispose: () => void }[],
): SurfaceMaterialPool {
  const bCols = BASEMENT_COL_END - BASEMENT_COL_START;
  const bRows = BASEMENT_END_ROW - BASEMENT_START_ROW;
  textures.floorMap.repeat.set(MAP_COLS, UPPER_MAX_ROW);
  textures.floorNormalMap.repeat.set(MAP_COLS, UPPER_MAX_ROW);
  textures.floorRoughnessMap.repeat.set(MAP_COLS, UPPER_MAX_ROW);

  textures.ceilingMap.repeat.set(MAP_COLS, MAP_ROWS);
  textures.ceilingNormalMap.repeat.set(MAP_COLS, MAP_ROWS);

  textures.basementFloorMap.repeat.set(bCols, bRows);
  textures.basementFloorNormalMap.repeat.set(bCols, bRows);
  textures.basementFloorRoughnessMap.repeat.set(bCols, bRows);

  const surfaceSlots = new Map<string, PooledSurfaceSlot>();
  const presetBundleCache = new Map<SurfacePresetId, PresetTextureBundle>();

  const makeSurfaceSlot = (room: RoomGroupId, channel: SurfaceChannelKind): PooledSurfaceSlot => {
    const isBasement = room === 'basement' || room === 'boiler' || room === 'stairs';
    let defaultMap: THREE.Texture | null = textures.wallMap;
    let defaultNormalMap: THREE.Texture | null = textures.wallNormalMap;
    let defaultRoughnessMap: THREE.Texture | null = textures.wallRoughnessMap;
    let defaultNormalScale = 1.18;
    let defaultRoughness = 0.64;
    let defaultMetalness = 0.03;
    let defaultClearcoat = 0.16;

    if (channel === 'floor') {
      defaultMap = isBasement ? textures.basementFloorMap : textures.floorMap;
      defaultNormalMap = isBasement ? textures.basementFloorNormalMap : textures.floorNormalMap;
      defaultRoughnessMap = isBasement ? textures.basementFloorRoughnessMap : textures.floorRoughnessMap;
      defaultNormalScale = isBasement ? 1.15 : 1.05;
      defaultRoughness = isBasement ? 0.42 : 0.48;
      defaultMetalness = isBasement ? 0.08 : 0.05;
      defaultClearcoat = isBasement ? 0.56 : 0.44;
    } else if (channel === 'ceiling') {
      defaultMap = textures.ceilingMap;
      defaultNormalMap = textures.ceilingNormalMap;
      defaultRoughnessMap = null;
      defaultNormalScale = 0.80;
      defaultRoughness = 0.86;
      defaultMetalness = 0.0;
      defaultClearcoat = 0.0;
    } else if (isBasement) {
      defaultMap = textures.basementWallMap;
      defaultNormalMap = textures.basementWallNormalMap;
      defaultRoughnessMap = textures.basementWallRoughnessMap;
      defaultNormalScale = 1.25;
      defaultRoughness = 0.68;
      defaultMetalness = 0.04;
      defaultClearcoat = 0.20;
    }

    const triplanar: TriplanarUniformOptions = {
      enabled: { value: 0 },
      tileScale: { value: 0.3333 },
    };

    const mat = new HorrorSurfaceMaterial({
      globals: fogUniforms,
      map: defaultMap,
      normalMap: defaultNormalMap,
      normalScale: new THREE.Vector2(defaultNormalScale, defaultNormalScale),
      roughnessMap: defaultRoughnessMap,
      roughness: defaultRoughness,
      metalness: defaultMetalness,
      clearcoat: defaultClearcoat,
      vertexColors: true,
    });
    mat.uniforms.uTriplanar = triplanar.enabled;
    mat.uniforms.uTriplanarScale = triplanar.tileScale;
    disposables.push(mat);

    return {
      mat,
      triplanar,
      defaultMap,
      defaultNormalMap,
      defaultRoughnessMap,
      defaultNormalScale,
      defaultRoughness,
      defaultMetalness,
      defaultClearcoat,
    };
  };

  for (const room of ROOM_IDS) {
    for (const ch of CHANNELS) {
      surfaceSlots.set(`${room}_${ch}`, makeSurfaceSlot(room, ch));
    }
  }

  const getRoomMat = (room: RoomGroupId, channel: SurfaceChannelKind): HorrorSurfaceMaterial =>
    surfaceSlots.get(`${room}_${channel}`)!.mat;

  const applySurfaceMaterials: SurfaceMaterialPool['applySurfaceMaterials'] = (
    configs,
    customTextures,
    maxAnisotropy = 4,
  ) => {
    for (const room of ROOM_IDS) {
      for (const ch of CHANNELS) {
        const scopeKey = `${room}_${ch}`;
        const slot = surfaceSlots.get(scopeKey);
        if (!slot) continue;

        const cfg = configs[scopeKey] ?? configs[`global_${ch}`];
        let presetBundle: PresetTextureBundle | null = null;
        if (cfg?.presetId) {
          presetBundle = presetBundleCache.get(cfg.presetId) ?? null;
          if (!presetBundle) {
            presetBundle = buildHospitalPresetTextures(cfg.presetId, maxAnisotropy);
            presetBundleCache.set(cfg.presetId, presetBundle);
            disposables.push(
              presetBundle.albedo,
              presetBundle.roughness,
              presetBundle.metalness,
              presetBundle.normal,
            );
          }
        }

        const nextMap =
          (cfg?.albedoAssetId ? customTextures.get(cfg.albedoAssetId)?.albedo : undefined) ??
          presetBundle?.albedo ??
          slot.defaultMap;
        const nextRoughMap =
          (cfg?.roughnessAssetId ? customTextures.get(cfg.roughnessAssetId)?.roughness : undefined) ??
          presetBundle?.roughness ??
          slot.defaultRoughnessMap;
        const nextMetalMap =
          (cfg?.metalnessAssetId ? customTextures.get(cfg.metalnessAssetId)?.metalness : undefined) ??
          presetBundle?.metalness ??
          null;
        const nextNormalMap =
          (cfg?.normalAssetId ? customTextures.get(cfg.normalAssetId)?.normal : undefined) ??
          presetBundle?.normal ??
          slot.defaultNormalMap;

        const mat = slot.mat;
        mat.map = nextMap;
        mat.roughnessMap = nextRoughMap;
        mat.metalnessMap = nextMetalMap;
        mat.normalMap = nextNormalMap;
        const ns = cfg?.normalScale ?? slot.defaultNormalScale;
        mat.normalScale.set(ns, ns);
        mat.roughness = cfg?.roughness ?? slot.defaultRoughness;
        mat.metalness = cfg?.metalness ?? slot.defaultMetalness;
        mat.clearcoat = slot.defaultClearcoat;

        const hasCustomOrPreset = Boolean(
          cfg &&
            (cfg.presetId ||
              cfg.albedoAssetId ||
              cfg.roughnessAssetId ||
              cfg.metalnessAssetId ||
              cfg.normalAssetId),
        );
        slot.triplanar.enabled.value = cfg ? (cfg.triplanar ? 1 : 0) : hasCustomOrPreset ? 1 : 0;
        slot.triplanar.tileScale.value = cfg?.tileScale ?? 0.3333;
      }
    }
  };

  return { getRoomMat, applySurfaceMaterials };
}
