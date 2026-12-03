import * as THREE from 'three';
import type { PbrSlotKey, SurfacePresetId } from '../../types/editor';
import { createCanvas2D } from './ProceduralTextures';

const DB_NAME = 'hospital_pbr_assets_v1';
const STORE_NAME = 'textures';
const DB_VERSION = 1;

export interface StoredPbrAssetRecord {
  assetId: string;
  name: string;
  width: number;
  height: number;
  mimeType: string;
  rgbaBuffer: ArrayBuffer;
  thumbnailDataUrl: string;
  createdAt: number;
}

export interface DecodedPbrWorkerAsset {
  assetId: string;
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
}

export type PbrUploadValidationResult =
  | { ok: true; record: StoredPbrAssetRecord }
  | { ok: false; error: string };

function openPbrDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB недоступен в текущей среде.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'assetId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Не удалось открыть IndexedDB.'));
  });
}

export async function listStoredPbrAssets(): Promise<StoredPbrAssetRecord[]> {
  try {
    const db = await openPbrDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as StoredPbrAssetRecord[] | undefined) ?? [];
        list.sort((a, b) => b.createdAt - a.createdAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getStoredPbrAsset(assetId: string): Promise<StoredPbrAssetRecord | null> {
  if (!assetId) return null;
  try {
    const db = await openPbrDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(assetId);
      req.onsuccess = () => resolve((req.result as StoredPbrAssetRecord | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveStoredPbrAsset(record: StoredPbrAssetRecord): Promise<void> {
  const db = await openPbrDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Ошибка записи PBR-текстуры.'));
  });
}

export async function deleteStoredPbrAsset(assetId: string): Promise<void> {
  const db = await openPbrDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(assetId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Ошибка удаления PBR-текстуры.'));
  });
}

const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);

async function decodeImageFileToSource(file: File): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(file);
    return {
      source: bmp,
      width: bmp.width,
      height: bmp.height,
      cleanup: () => bmp.close(),
    };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Не удалось декодировать изображение.'));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

/**
 * Validates strict pixel resolution (512 <= width <= 1024 and 512 <= height <= 1024),
 * extracts clean RGBA pixel data and persists into IndexedDB.
 */
export async function validateAndImportPbrFile(file: File): Promise<PbrUploadValidationResult> {
  const lowerName = file.name.toLowerCase();
  const extOk =
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.webp');
  if (file.type && !ALLOWED_IMAGE_MIME.has(file.type) && !extOk) {
    return {
      ok: false,
      error: `Формат "${file.type || file.name}" не поддерживается. Загрузите PNG, JPG или WebP.`,
    };
  }

  let decoded: Awaited<ReturnType<typeof decodeImageFileToSource>>;
  try {
    decoded = await decodeImageFileToSource(file);
  } catch {
    return {
      ok: false,
      error: 'Файл повреждён или не является корректным изображением.',
    };
  }

  try {
    const { width, height, source } = decoded;
    if (width < 512 || width > 1024 || height < 512 || height > 1024) {
      return {
        ok: false,
        error: `Размер ${width}×${height} px отклонён. Допустимы только текстуры от 512×512 до 1024×1024 px.`,
      };
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { ok: false, error: 'Не удалось создать 2D-контекст для обработки текстуры.' };
    }
    ctx.drawImage(source as CanvasImageSource, 0, 0, width, height);
    const imgData = ctx.getImageData(0, 0, width, height);
    const rgbaCopy = new Uint8ClampedArray(imgData.data.length);
    rgbaCopy.set(imgData.data);

    // Compact 96x96 thumbnail for F2 UI preview
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 96;
    thumbCanvas.height = 96;
    const thumbCtx = thumbCanvas.getContext('2d');
    thumbCtx?.drawImage(canvas, 0, 0, 96, 96);
    const thumbnailDataUrl = thumbCanvas.toDataURL('image/png');

    const record: StoredPbrAssetRecord = {
      assetId: `pbr_${Date.now().toString(36)}_${Math.floor(Math.random() * 9999)}`,
      name: file.name,
      width,
      height,
      mimeType: file.type || 'image/png',
      rgbaBuffer: rgbaCopy.buffer,
      thumbnailDataUrl,
      createdAt: Date.now(),
    };
    await saveStoredPbrAsset(record);
    return { ok: true, record };
  } finally {
    decoded.cleanup();
  }
}

export function buildThreeTextureFromRgba(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  slot: PbrSlotKey,
  anisotropy = 4,
): THREE.DataTexture {
  const bytes = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
  const tex = new THREE.DataTexture(bytes, width, height, THREE.RGBAFormat);
  tex.colorSpace = slot === 'albedo' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.max(1, Math.min(8, anisotropy));
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

export interface PresetTextureBundle {
  albedo: THREE.DataTexture;
  roughness: THREE.DataTexture;
  metalness: THREE.DataTexture;
  normal: THREE.DataTexture;
}

function makeSeedRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates clean 512x512 procedural hospital PBR preset textures (Albedo + Roughness + Metalness + Normal)
 * that work seamlessly on both main thread and OffscreenCanvas Worker.
 */
export function buildHospitalPresetTextures(
  presetId: SurfacePresetId,
  anisotropy = 4,
): PresetTextureBundle {
  const size = 512;
  const { canvas: diffC, ctx: diff } = createCanvas2D(size, size);
  const { canvas: roughC, ctx: rough } = createCanvas2D(size, size);
  const { canvas: metalC, ctx: metal } = createCanvas2D(size, size);
  const rand = makeSeedRng(presetId.length * 19937 + 42);

  metal.fillStyle = '#080808';
  metal.fillRect(0, 0, size, size);

  if (presetId === 'asylum_plaster') {
    diff.fillStyle = '#4e564e';
    diff.fillRect(0, 0, size, size);
    rough.fillStyle = '#d8d8d8';
    rough.fillRect(0, 0, size, size);

    for (let i = 0; i < 3200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      diff.fillStyle = rand() > 0.5 ? 'rgba(32,38,32,0.22)' : 'rgba(98,108,98,0.16)';
      diff.fillRect(x, y, 2, 2);
    }
    // Wood wainscot lower half
    diff.fillStyle = '#3f2716';
    diff.fillRect(0, 268, size, 244);
    rough.fillStyle = '#9a9a9a';
    rough.fillRect(0, 268, size, 244);
    diff.fillStyle = '#6b4325';
    diff.fillRect(0, 258, size, 12);
    for (let p = 0; p < 4; p++) {
      diff.strokeStyle = '#1f1209';
      diff.lineWidth = 4;
      diff.strokeRect(p * 128 + 10, 282, 108, 200);
    }
  } else if (presetId === 'surgical_tile') {
    diff.fillStyle = '#42504c';
    diff.fillRect(0, 0, size, size);
    rough.fillStyle = '#606060';
    rough.fillRect(0, 0, size, size);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 4; c++) {
        const x = c * 128 + (r % 2) * 64;
        const y = r * 64;
        diff.fillStyle = rand() > 0.5 ? '#556560' : '#4a5a55';
        diff.fillRect(x % size, y, 124, 60);
        diff.strokeStyle = '#1b221f';
        diff.lineWidth = 3;
        diff.strokeRect(x % size, y, 124, 60);
        if (rand() > 0.72) {
          rough.fillStyle = '#a0a0a0';
          rough.fillRect((x + 12) % size, y + 8, 42, 24);
        }
      }
    }
  } else if (presetId === 'mossy_concrete') {
    diff.fillStyle = '#242a26';
    diff.fillRect(0, 0, size, size);
    rough.fillStyle = '#dcdcdc';
    rough.fillRect(0, 0, size, size);
    for (let i = 0; i < 4200; i++) {
      diff.fillStyle = rand() > 0.4 ? 'rgba(12,16,14,0.45)' : 'rgba(66,74,68,0.22)';
      diff.fillRect(rand() * size, rand() * size, 2, 2);
    }
    for (let m = 0; m < 18; m++) {
      const mx = rand() * size;
      const my = 180 + rand() * 320;
      const rad = 18 + rand() * 44;
      const g = diff.createRadialGradient(mx, my, 2, mx, my, rad);
      g.addColorStop(0, 'rgba(42,66,28,0.82)');
      g.addColorStop(1, 'rgba(28,44,20,0)');
      diff.fillStyle = g;
      diff.beginPath();
      diff.arc(mx, my, rad, 0, Math.PI * 2);
      diff.fill();
    }
  } else if (presetId === 'clinical_linoleum') {
    diff.fillStyle = '#3f4742';
    diff.fillRect(0, 0, size, size);
    rough.fillStyle = '#929292';
    rough.fillRect(0, 0, size, size);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        diff.fillStyle = (r + c) % 2 === 0 ? '#464f4a' : '#3a423d';
        diff.fillRect(c * 128 + 2, r * 128 + 2, 124, 124);
        diff.strokeStyle = '#1b211d';
        diff.lineWidth = 3;
        diff.strokeRect(c * 128 + 1, r * 128 + 1, 126, 126);
      }
    }
  } else if (presetId === 'wet_slate_floor') {
    diff.fillStyle = '#1e2420';
    diff.fillRect(0, 0, size, size);
    rough.fillStyle = '#c8c8c8';
    rough.fillRect(0, 0, size, size);
    for (let p = 0; p < 10; p++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 28 + rand() * 54;
      diff.fillStyle = 'rgba(10,14,12,0.72)';
      diff.beginPath();
      diff.arc(px, py, rad, 0, Math.PI * 2);
      diff.fill();
      rough.fillStyle = '#242424';
      rough.beginPath();
      rough.arc(px, py, rad * 0.85, 0, Math.PI * 2);
      rough.fill();
    }
  } else {
    // acoustic_tiles
    diff.fillStyle = '#505650';
    diff.fillRect(0, 0, size, size);
    rough.fillStyle = '#e5e5e5';
    rough.fillRect(0, 0, size, size);
    metal.fillStyle = '#383838';
    metal.fillRect(0, 0, size, size);
    diff.fillStyle = 'rgba(24,28,24,0.4)';
    for (let y = 10; y < size; y += 14) {
      for (let x = 10; x < size; x += 14) {
        diff.fillRect(x, y, 2, 2);
      }
    }
    diff.strokeStyle = '#1a1e1a';
    diff.lineWidth = 6;
    diff.strokeRect(2, 2, size - 4, size - 4);
    diff.beginPath();
    diff.moveTo(256, 0);
    diff.lineTo(256, size);
    diff.moveTo(0, 256);
    diff.lineTo(size, 256);
    diff.stroke();
  }

  const diffData = diff.getImageData(0, 0, size, size).data;
  const roughData = rough.getImageData(0, 0, size, size).data;
  const metalData = metal.getImageData(0, 0, size, size).data;

  // Build clean 512x512 Sobel normal map directly from diffuse luminance
  const normPixels = new Uint8ClampedArray(size * size * 4);
  const sampleLuma = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    const idx = (wy * size + wx) * 4;
    return (diffData[idx] * 0.299 + diffData[idx + 1] * 0.587 + diffData[idx + 2] * 0.114) / 255;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleLuma(x - 1, y - 1);
      const t = sampleLuma(x, y - 1);
      const tr = sampleLuma(x + 1, y - 1);
      const l = sampleLuma(x - 1, y);
      const r = sampleLuma(x + 1, y);
      const bl = sampleLuma(x - 1, y + 1);
      const b = sampleLuma(x, y + 1);
      const br = sampleLuma(x + 1, y + 1);
      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * 2.8;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * 2.8;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + 1.0);
      const idx = (y * size + x) * 4;
      normPixels[idx] = Math.round(((-dX * invLen) * 0.5 + 0.5) * 255);
      normPixels[idx + 1] = Math.round(((-dY * invLen) * 0.5 + 0.5) * 255);
      normPixels[idx + 2] = Math.round(((1.0 * invLen) * 0.5 + 0.5) * 255);
      normPixels[idx + 3] = 255;
    }
  }

  return {
    albedo: buildThreeTextureFromRgba(diffData, size, size, 'albedo', anisotropy),
    roughness: buildThreeTextureFromRgba(roughData, size, size, 'roughness', anisotropy),
    metalness: buildThreeTextureFromRgba(metalData, size, size, 'metalness', anisotropy),
    normal: buildThreeTextureFromRgba(normPixels, size, size, 'normal', anisotropy),
  };
}
