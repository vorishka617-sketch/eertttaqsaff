import * as THREE from 'three';
import type { DifficultyMode } from '../../types/game';
import {
  ComputeWorkerPool,
  createLutDataTexture,
  type ShaderLutTextures,
} from '../workers/ComputeWorkerPool';
import {
  cloneAssetTexture,
  createFallbackDataTexture,
  createHorrorAtmosphereMasks,
  createHospitalTextures,
  generateRustedMetalTexture,
  type HorrorAtmosphereMasks,
  type HospitalTextureSet,
} from './ProceduralTextures';

function shallowCloneWithImage(
  source: THREE.Texture,
  repeatX: number,
  repeatY: number,
): THREE.Texture {
  return cloneAssetTexture(source, repeatX, repeatY);
}

/**
 * Global startup texture cache preventing repeated Canvas2D/Sobel/Noise generation
 * across Main Menu, Main-Thread gameplay, restarts, and Render Worker transitions.
 */
class TextureManagerImpl {
  private cachedHospitalSet: HospitalTextureSet | null = null;
  private cachedHospitalAniso = 0;
  private cachedAtmosphereMasks: HorrorAtmosphereMasks | null = null;
  private cachedRustedMetalTex: THREE.Texture | null = null;
  private cachedLutTextures: ShaderLutTextures | null = null;
  private lutPromise: Promise<ShaderLutTextures> | null = null;
  private cachedCount = 0;

  private ensureCoreHospitalSet(
    maxAnisotropy: number,
    difficulty: DifficultyMode = 'normal',
  ): HospitalTextureSet {
    const targetAniso = Math.min(8, Math.max(1, maxAnisotropy));
    if (!this.cachedHospitalSet) {
      this.cachedHospitalSet = createHospitalTextures(targetAniso, difficulty);
      this.cachedHospitalAniso = targetAniso;
      this.cachedCount += 28;
    } else if (targetAniso !== this.cachedHospitalAniso) {
      this.cachedHospitalAniso = targetAniso;
    }
    return this.cachedHospitalSet;
  }

  /**
   * Returns cached gameplay HospitalTextureSet whose `dispose()` only cleans per-map
   * sign textures, keeping the global core texture cache hot for instant restarts.
   */
  public getHospitalTextures(
    maxAnisotropy: number,
    difficulty: DifficultyMode = 'normal',
  ): HospitalTextureSet {
    const base = this.ensureCoreHospitalSet(maxAnisotropy, difficulty);
    const localSigns: THREE.Texture[] = [];
    return {
      ...base,
      signTextures: localSigns,
      dispose: () => {
        for (let i = 0; i < localSigns.length; i++) {
          localSigns[i].dispose();
        }
        localSigns.length = 0;
      },
    };
  }

  /**
   * Returns a Menu-scoped lightweight wrapper sharing the cached CPU Canvas/DataTexture buffers
   * with separate `.repeat` settings so menu corridor repeats never overwrite gameplay repeats.
   */
  public getMenuTextures(maxAnisotropy: number): {
    floorMap: THREE.Texture;
    floorNormalMap: THREE.Texture;
    floorRoughnessMap: THREE.Texture;
    wallMap: THREE.Texture;
    wallNormalMap: THREE.Texture;
    wallRoughnessMap: THREE.Texture;
    ceilingMap: THREE.Texture;
    ceilingNormalMap: THREE.Texture;
    doorMap: THREE.Texture;
    doorNormalMap: THREE.Texture;
    doorRoughnessMap: THREE.Texture;
    doctorSet: HospitalTextureSet;
    dispose: () => void;
  } {
    const base = this.ensureCoreHospitalSet(maxAnisotropy, 'normal');
    const floorMap = shallowCloneWithImage(base.floorMap, 2, 10);
    const floorNormalMap = shallowCloneWithImage(base.floorNormalMap, 2, 10);
    const floorRoughnessMap = shallowCloneWithImage(base.floorRoughnessMap, 2, 10);
    const wallMap = shallowCloneWithImage(base.wallMap, 10, 1);
    const wallNormalMap = shallowCloneWithImage(base.wallNormalMap, 10, 1);
    const wallRoughnessMap = shallowCloneWithImage(base.wallRoughnessMap, 10, 1);
    const ceilingMap = shallowCloneWithImage(base.ceilingMap, 2, 10);
    const ceilingNormalMap = shallowCloneWithImage(base.ceilingNormalMap, 2, 10);
    const doorMap = shallowCloneWithImage(base.doorMap, 1, 1);
    const doorNormalMap = shallowCloneWithImage(base.doorNormalMap, 1, 1);
    const doorRoughnessMap = shallowCloneWithImage(base.doorRoughnessMap, 1, 1);

    return {
      floorMap,
      floorNormalMap,
      floorRoughnessMap,
      wallMap,
      wallNormalMap,
      wallRoughnessMap,
      ceilingMap,
      ceilingNormalMap,
      doorMap,
      doorNormalMap,
      doorRoughnessMap,
      doctorSet: this.getHospitalTextures(maxAnisotropy, 'normal'),
      dispose: () => {
        floorMap.dispose();
        floorNormalMap.dispose();
        floorRoughnessMap.dispose();
        wallMap.dispose();
        wallNormalMap.dispose();
        wallRoughnessMap.dispose();
        ceilingMap.dispose();
        ceilingNormalMap.dispose();
        doorMap.dispose();
        doorNormalMap.dispose();
        doorRoughnessMap.dispose();
      },
    };
  }

  public getAtmosphereMasks(): HorrorAtmosphereMasks {
    if (!this.cachedAtmosphereMasks) {
      this.cachedAtmosphereMasks = createHorrorAtmosphereMasks();
      this.cachedCount += 4;
    }
    return this.cachedAtmosphereMasks;
  }

  public getRustedMetalTexture(maxAnisotropy = 4): THREE.Texture {
    if (!this.cachedRustedMetalTex) {
      try {
        this.cachedRustedMetalTex = generateRustedMetalTexture(maxAnisotropy);
      } catch {
        this.cachedRustedMetalTex = createFallbackDataTexture([64, 48, 40, 255]);
      }
      this.cachedCount += 1;
    }
    return this.cachedRustedMetalTex;
  }

  public getCachedLutTextures(): ShaderLutTextures | null {
    return this.cachedLutTextures;
  }

  public setCachedLutTextures(
    size: number,
    blueNoisePixels: Uint8Array,
    volumetricMistPixels: Uint8Array,
  ): ShaderLutTextures {
    if (this.cachedLutTextures && this.cachedLutTextures.size === size) {
      return this.cachedLutTextures;
    }
    const blueCopy = new Uint8Array(blueNoisePixels);
    const mistCopy = new Uint8Array(volumetricMistPixels);
    const blueNoiseTex = createLutDataTexture(blueCopy, size, THREE.NearestFilter);
    const volumetricMistTex = createLutDataTexture(mistCopy, size, THREE.LinearFilter);
    this.cachedCount += 2;
    this.cachedLutTextures = {
      blueNoiseTex,
      volumetricMistTex,
      blueNoisePixels: blueCopy,
      volumetricMistPixels: mistCopy,
      size,
      dispose: () => {
        // Global LUT cache stays resident across scenes; cleared only via TextureManager.disposeAll()
      },
    };
    return this.cachedLutTextures;
  }

  public async getOrBakeShaderLuts(
    pool?: ComputeWorkerPool | null,
    size = 128,
  ): Promise<ShaderLutTextures> {
    if (this.cachedLutTextures) {
      return this.cachedLutTextures;
    }
    if (this.lutPromise) {
      return this.lutPromise;
    }

    const tempPool = pool ?? new ComputeWorkerPool();
    const ownsPool = !pool;

    this.lutPromise = tempPool
      .bakeShaderLuts(size)
      .then((luts) => {
        if (ownsPool) tempPool.dispose();
        const blueNoiseTex = luts.blueNoiseTex;
        const volumetricMistTex = luts.volumetricMistTex;
        const bluePixels = luts.blueNoisePixels;
        const mistPixels = luts.volumetricMistPixels;
        this.cachedCount += 2;
        this.cachedLutTextures = {
          blueNoiseTex,
          volumetricMistTex,
          blueNoisePixels: bluePixels,
          volumetricMistPixels: mistPixels,
          size: luts.size,
          dispose: () => {
            // Kept cached globally
          },
        };
        this.lutPromise = null;
        return this.cachedLutTextures;
      })
      .catch((err) => {
        if (ownsPool) tempPool.dispose();
        this.lutPromise = null;
        throw err;
      });

    return this.lutPromise;
  }

  public getStats(): { cachedTextures: number; hasLuts: boolean } {
    return {
      cachedTextures: this.cachedCount,
      hasLuts: Boolean(this.cachedLutTextures),
    };
  }

  public disposeAll(): void {
    this.cachedHospitalSet?.dispose();
    this.cachedHospitalSet = null;
    this.cachedAtmosphereMasks?.dispose();
    this.cachedAtmosphereMasks = null;
    this.cachedRustedMetalTex?.dispose();
    this.cachedRustedMetalTex = null;
    if (this.cachedLutTextures) {
      this.cachedLutTextures.blueNoiseTex.dispose();
      this.cachedLutTextures.volumetricMistTex.dispose();
      this.cachedLutTextures = null;
    }
    this.lutPromise = null;
    this.cachedCount = 0;
  }
}

export const TextureManager = new TextureManagerImpl();
