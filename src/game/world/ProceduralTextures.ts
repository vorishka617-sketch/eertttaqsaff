import * as THREE from 'three';
import type { DifficultyMode } from '../../types/game';
import { resolveTextureAssetUrl, type TextureAssetKey } from '../assets/AssetRegistry';
import { createFallbackCanvasTexture } from './ProceduralTextureMasks';

export * from './ProceduralTextureMasks';

export interface HospitalTextureSet {
  floorMap: THREE.Texture;
  floorNormalMap: THREE.Texture;
  floorRoughnessMap: THREE.Texture;
  wallMap: THREE.Texture;
  wallNormalMap: THREE.Texture;
  wallRoughnessMap: THREE.Texture;
  ceilingMap: THREE.Texture;
  ceilingNormalMap: THREE.Texture;
  basementFloorMap: THREE.Texture;
  basementFloorNormalMap: THREE.Texture;
  basementFloorRoughnessMap: THREE.Texture;
  basementWallMap: THREE.Texture;
  basementWallNormalMap: THREE.Texture;
  basementWallRoughnessMap: THREE.Texture;
  lockerMap: THREE.Texture;
  lockerNormalMap: THREE.Texture;
  lockerRoughnessMap: THREE.Texture;
  woodCabinetMap: THREE.Texture;
  woodCabinetNormalMap: THREE.Texture;
  drawerFrontMap: THREE.Texture;
  doorMap: THREE.Texture;
  doorNormalMap: THREE.Texture;
  doorRoughnessMap: THREE.Texture;
  plankMap: THREE.Texture;
  bloodDecalMap: THREE.Texture;
  hospitalMapTex: THREE.Texture;
  doctorCoatMap: THREE.Texture;
  doctorCoatRoughnessMap: THREE.Texture;
  doctorCoatNormalMap: THREE.Texture;
  doctorSkinMap: THREE.Texture;
  doctorSkinRoughnessMap: THREE.Texture;
  doctorSkinNormalMap: THREE.Texture;
  signTextures: THREE.Texture[];
  dispose: () => void;
}

const decodedBitmapCache = new Map<string, ImageBitmap>();
const pendingBitmapCache = new Map<string, Promise<ImageBitmap | null>>();
const textureClonesMap = new WeakMap<THREE.Texture, THREE.Texture[]>();

const MAX_CONCURRENT_TEXTURE_FETCHES = 4;
let activeTextureFetches = 0;
const prioritizedFetchQueue: Array<{
  priority: number;
  run: () => void;
}> = [];

function pumpTextureFetchQueue(): void {
  while (
    activeTextureFetches < MAX_CONCURRENT_TEXTURE_FETCHES &&
    prioritizedFetchQueue.length > 0
  ) {
    let bestIdx = 0;
    for (let i = 1; i < prioritizedFetchQueue.length; i++) {
      if (prioritizedFetchQueue[i].priority < prioritizedFetchQueue[bestIdx].priority) {
        bestIdx = i;
      }
    }
    const job = prioritizedFetchQueue.splice(bestIdx, 1)[0];
    activeTextureFetches++;
    job.run();
  }
}

function enqueuePrioritizedBitmapFetch(
  url: string,
  priority: number,
): Promise<ImageBitmap | null> {
  const cached = decodedBitmapCache.get(url);
  if (cached) return Promise.resolve(cached);
  const inflight = pendingBitmapCache.get(url);
  if (inflight) return inflight;

  const task = new Promise<ImageBitmap | null>((resolve) => {
    const startFetch = async () => {
      try {
        if (typeof fetch === 'undefined' || typeof createImageBitmap === 'undefined') {
          resolve(null);
          return;
        }
        const res = await fetch(url);
        if (!res.ok) {
          resolve(null);
          return;
        }
        const blob = await res.blob();
        const bitmap = await createImageBitmap(blob, { imageOrientation: 'flipY' });
        decodedBitmapCache.set(url, bitmap);
        resolve(bitmap);
      } catch {
        resolve(null);
      } finally {
        pendingBitmapCache.delete(url);
        activeTextureFetches = Math.max(0, activeTextureFetches - 1);
        pumpTextureFetchQueue();
      }
    };

    prioritizedFetchQueue.push({
      priority,
      run: () => {
        void startFetch();
      },
    });
    pumpTextureFetchQueue();
  });

  pendingBitmapCache.set(url, task);
  return task;
}

function getTextureLoadPriority(key: TextureAssetKey): number {
  if (
    key.startsWith('floor_') ||
    key.startsWith('wall_') ||
    key.startsWith('ceiling') ||
    key.startsWith('door')
  ) {
    return 0;
  }
  return 1;
}

function upgradeTextureWithBitmap(target: THREE.Texture, bitmap: ImageBitmap): void {
  target.dispose();
  target.image = bitmap as unknown as TexImageSource;
  target.flipY = false;
  target.minFilter = THREE.LinearMipmapLinearFilter;
  target.magFilter = THREE.LinearFilter;
  target.generateMipmaps = true;
  target.needsUpdate = true;
}

export function loadAssetTexture(
  key: TextureAssetKey,
  options: {
    anisotropy?: number;
    repeatWrap?: boolean;
    isData?: boolean;
    fallbackRgba?: [number, number, number, number];
  } = {},
): THREE.Texture {
  const aniso = Math.max(1, Math.min(8, options.anisotropy ?? 4));
  const repeatWrap = options.repeatWrap ?? true;
  const isData = options.isData ?? false;
  const fallbackRgba: [number, number, number, number] =
    options.fallbackRgba ?? (isData ? [128, 128, 255, 255] : [140, 145, 142, 255]);

  const url = resolveTextureAssetUrl(key);
  if (url) {
    const cachedBitmap = decodedBitmapCache.get(url);
    if (cachedBitmap) {
      const tex = new THREE.Texture(cachedBitmap as unknown as TexImageSource);
      tex.flipY = false;
      tex.colorSpace = isData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      tex.wrapS = repeatWrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      tex.wrapT = repeatWrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      tex.anisotropy = aniso;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      return tex;
    }
  }

  const tex = createFallbackCanvasTexture(fallbackRgba, isData, repeatWrap, aniso);

  if (url && typeof createImageBitmap !== 'undefined') {
    const priority = getTextureLoadPriority(key);
    void enqueuePrioritizedBitmapFetch(url, priority).then((bitmap) => {
      if (!bitmap) return;
      upgradeTextureWithBitmap(tex, bitmap);

      const clones = textureClonesMap.get(tex);
      if (clones) {
        for (let i = 0; i < clones.length; i++) {
          upgradeTextureWithBitmap(clones[i], bitmap);
        }
      }
    });
  }

  return tex;
}

export function cloneAssetTexture(
  source: THREE.Texture,
  repeatX: number,
  repeatY: number,
): THREE.Texture {
  const clone = source.clone();
  clone.image = source.image;
  clone.flipY = source.flipY;
  clone.repeat.set(repeatX, repeatY);
  clone.needsUpdate = true;

  let list = textureClonesMap.get(source);
  if (!list) {
    list = [];
    textureClonesMap.set(source, list);
  }
  list.push(clone);
  return clone;
}

export function generateRustedMetalTexture(aniso: number): THREE.Texture {
  return loadAssetTexture('rusted_metal', {
    anisotropy: aniso,
    repeatWrap: true,
    isData: false,
    fallbackRgba: [68, 52, 44, 255],
  });
}

export function createHospitalTextures(
  maxAnisotropy: number,
  difficulty: DifficultyMode = 'normal',
): HospitalTextureSet {
  void difficulty;
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  const floorMap = loadAssetTexture('floor_upper', { anisotropy: aniso, repeatWrap: true, fallbackRgba: [110, 120, 115, 255] });
  const floorNormalMap = loadAssetTexture('floor_upper_normal', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [128, 128, 255, 255] });
  const floorRoughnessMap = loadAssetTexture('floor_upper_roughness', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [175, 175, 175, 255] });

  const wallMap = loadAssetTexture('wall_upper', { anisotropy: aniso, repeatWrap: true, fallbackRgba: [130, 138, 132, 255] });
  const wallNormalMap = loadAssetTexture('wall_upper_normal', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [128, 128, 255, 255] });
  const wallRoughnessMap = loadAssetTexture('wall_upper_roughness', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [200, 200, 200, 255] });

  const ceilingMap = loadAssetTexture('ceiling', { anisotropy: aniso, repeatWrap: true, fallbackRgba: [96, 102, 98, 255] });
  const ceilingNormalMap = loadAssetTexture('ceiling_normal', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [128, 128, 255, 255] });

  const basementFloorMap = loadAssetTexture('floor_basement', { anisotropy: aniso, repeatWrap: true, fallbackRgba: [64, 68, 66, 255] });
  const basementFloorNormalMap = loadAssetTexture('floor_basement_normal', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [128, 128, 255, 255] });
  const basementFloorRoughnessMap = loadAssetTexture('floor_basement_roughness', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [160, 160, 160, 255] });

  const basementWallMap = loadAssetTexture('wall_basement', { anisotropy: aniso, repeatWrap: true, fallbackRgba: [76, 78, 76, 255] });
  const basementWallNormalMap = loadAssetTexture('wall_basement_normal', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [128, 128, 255, 255] });
  const basementWallRoughnessMap = loadAssetTexture('wall_basement_roughness', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [200, 200, 200, 255] });

  const lockerMap = loadAssetTexture('locker', { anisotropy: aniso, repeatWrap: true, fallbackRgba: [92, 104, 102, 255] });
  const lockerNormalMap = loadAssetTexture('locker_normal', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [128, 128, 255, 255] });
  const lockerRoughnessMap = loadAssetTexture('locker_roughness', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [130, 130, 130, 255] });

  const woodCabinetMap = loadAssetTexture('wood_cabinet', { anisotropy: aniso, repeatWrap: true, fallbackRgba: [104, 72, 46, 255] });
  const woodCabinetNormalMap = loadAssetTexture('wood_cabinet_normal', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [128, 128, 255, 255] });
  const drawerFrontMap = loadAssetTexture('drawer_front', { anisotropy: aniso, repeatWrap: false, fallbackRgba: [100, 68, 42, 255] });

  const doorMap = loadAssetTexture('door', { anisotropy: aniso, repeatWrap: false, fallbackRgba: [110, 118, 114, 255] });
  const doorNormalMap = loadAssetTexture('door_normal', { anisotropy: aniso, repeatWrap: false, isData: true, fallbackRgba: [128, 128, 255, 255] });
  const doorRoughnessMap = loadAssetTexture('door_roughness', { anisotropy: aniso, repeatWrap: false, isData: true, fallbackRgba: [165, 165, 165, 255] });

  const plankMap = loadAssetTexture('plank', { anisotropy: aniso, repeatWrap: true, fallbackRgba: [124, 88, 52, 255] });
  const bloodDecalMap = loadAssetTexture('blood_decal', { anisotropy: aniso, repeatWrap: false, fallbackRgba: [120, 12, 16, 255] });
  const hospitalMapTex = loadAssetTexture('hospital_map', { anisotropy: aniso, repeatWrap: false, fallbackRgba: [215, 206, 184, 255] });

  const doctorCoatMap = loadAssetTexture('doctor_coat', { anisotropy: aniso, repeatWrap: true, fallbackRgba: [210, 212, 210, 255] });
  const doctorCoatRoughnessMap = loadAssetTexture('doctor_coat_roughness', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [185, 185, 185, 255] });
  const doctorCoatNormalMap = loadAssetTexture('doctor_coat_normal', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [128, 128, 255, 255] });

  const doctorSkinMap = loadAssetTexture('doctor_skin', { anisotropy: aniso, repeatWrap: true, fallbackRgba: [180, 146, 134, 255] });
  const doctorSkinRoughnessMap = loadAssetTexture('doctor_skin_roughness', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [145, 145, 145, 255] });
  const doctorSkinNormalMap = loadAssetTexture('doctor_skin_normal', { anisotropy: aniso, repeatWrap: true, isData: true, fallbackRgba: [128, 128, 255, 255] });

  const signTextures: THREE.Texture[] = [];

  return {
    floorMap,
    floorNormalMap,
    floorRoughnessMap,
    wallMap,
    wallNormalMap,
    wallRoughnessMap,
    ceilingMap,
    ceilingNormalMap,
    basementFloorMap,
    basementFloorNormalMap,
    basementFloorRoughnessMap,
    basementWallMap,
    basementWallNormalMap,
    basementWallRoughnessMap,
    lockerMap,
    lockerNormalMap,
    lockerRoughnessMap,
    woodCabinetMap,
    woodCabinetNormalMap,
    drawerFrontMap,
    doorMap,
    doorNormalMap,
    doorRoughnessMap,
    plankMap,
    bloodDecalMap,
    hospitalMapTex,
    doctorCoatMap,
    doctorCoatRoughnessMap,
    doctorCoatNormalMap,
    doctorSkinMap,
    doctorSkinRoughnessMap,
    doctorSkinNormalMap,
    signTextures,
    dispose: () => {
      floorMap.dispose();
      floorNormalMap.dispose();
      floorRoughnessMap.dispose();
      wallMap.dispose();
      wallNormalMap.dispose();
      wallRoughnessMap.dispose();
      ceilingMap.dispose();
      ceilingNormalMap.dispose();
      basementFloorMap.dispose();
      basementFloorNormalMap.dispose();
      basementFloorRoughnessMap.dispose();
      basementWallMap.dispose();
      basementWallNormalMap.dispose();
      basementWallRoughnessMap.dispose();
      lockerMap.dispose();
      lockerNormalMap.dispose();
      lockerRoughnessMap.dispose();
      woodCabinetMap.dispose();
      woodCabinetNormalMap.dispose();
      drawerFrontMap.dispose();
      doorMap.dispose();
      doorNormalMap.dispose();
      doorRoughnessMap.dispose();
      plankMap.dispose();
      bloodDecalMap.dispose();
      hospitalMapTex.dispose();
      doctorCoatMap.dispose();
      doctorCoatRoughnessMap.dispose();
      doctorCoatNormalMap.dispose();
      doctorSkinMap.dispose();
      doctorSkinRoughnessMap.dispose();
      doctorSkinNormalMap.dispose();
      signTextures.forEach((t) => t.dispose());
    },
  };
}
