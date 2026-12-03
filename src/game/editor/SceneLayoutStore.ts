import {
  DEFAULT_AI_NOISE_CONFIG,
  type AiNoiseConfig,
  type SceneArchBlockRecord,
  type SceneArchGroup,
  type SceneArchMaterial,
  type SceneLayoutData,
  type SceneObjectRecord,
  type SceneObjectType,
  type SceneSubtractionRecord,
  type SurfaceMaterialConfig,
  type SurfacePresetId,
  type SurfaceScopeKey,
} from '../../types/editor';
import defaultLayoutJson from '../map/defaultSceneLayout.json';
import { getTypeDefaultMeta, recomputeDerivedAnchors } from './ObjectSyncEngine';

export const SCENE_LAYOUT_STORAGE_KEY = 'horror_sound_scene_layout_v1';

const VALID_ARCH_GROUPS = new Set<SceneArchGroup>(['wall', 'floor', 'ceiling']);
const VALID_ARCH_MATS = new Set<SceneArchMaterial>([
  'upper_wall',
  'basement_wall',
  'upper_floor',
  'basement_floor',
  'ceiling',
  'partition',
]);

function defaultMaterialForGroup(group: SceneArchGroup): SceneArchMaterial {
  if (group === 'floor') return 'upper_floor';
  if (group === 'ceiling') return 'ceiling';
  return 'upper_wall';
}

function cloneRecord(rec: SceneObjectRecord): SceneObjectRecord {
  return {
    ...rec,
    scale: rec.scale ? { ...rec.scale } : { x: 1, y: 1, z: 1 },
    variant: rec.variant ? { ...rec.variant } : undefined,
    collider: { ...rec.collider },
    trigger: { ...rec.trigger },
    anchors: recomputeDerivedAnchors(rec),
  };
}

function cloneSubtraction(sub: SceneSubtractionRecord): SceneSubtractionRecord {
  return { ...sub };
}

function cloneArchBlock(arch: SceneArchBlockRecord): SceneArchBlockRecord {
  return { ...arch };
}

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  const num = Number(v);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function normalizeAiNoiseConfig(raw: Partial<AiNoiseConfig> | undefined): AiNoiseConfig {
  const d = DEFAULT_AI_NOISE_CONFIG;
  return {
    globalNoiseHearing: raw?.globalNoiseHearing !== undefined ? Boolean(raw.globalNoiseHearing) : d.globalNoiseHearing,
    patrolInspectRadius: clampNum(raw?.patrolInspectRadius, d.patrolInspectRadius, 1.0, 14.0),
    sprintNoiseLevel: clampNum(raw?.sprintNoiseLevel, d.sprintNoiseLevel, 10, 150),
    sprintAlertThreshold: clampNum(raw?.sprintAlertThreshold, d.sprintAlertThreshold, 5, 100),
    obstacleAvoidanceStrength: clampNum(
      raw?.obstacleAvoidanceStrength,
      d.obstacleAvoidanceStrength,
      0.25,
      2.0,
    ),
  };
}

const VALID_SURFACE_PRESETS = new Set<SurfacePresetId>([
  'asylum_plaster',
  'clinical_linoleum',
  'mossy_concrete',
  'wet_slate_floor',
  'acoustic_tiles',
  'surgical_tile',
]);

function normalizeSurfaceMaterials(
  raw: unknown,
): Partial<Record<SurfaceScopeKey, SurfaceMaterialConfig>> {
  const out: Partial<Record<SurfaceScopeKey, SurfaceMaterialConfig>> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, val] of Object.entries(raw as Record<string, Partial<SurfaceMaterialConfig>>)) {
    if (!val || typeof val !== 'object') continue;
    const presetId =
      typeof val.presetId === 'string' && VALID_SURFACE_PRESETS.has(val.presetId as SurfacePresetId)
        ? (val.presetId as SurfacePresetId)
        : undefined;
    out[key as SurfaceScopeKey] = {
      presetId,
      albedoAssetId: typeof val.albedoAssetId === 'string' ? val.albedoAssetId : null,
      roughnessAssetId: typeof val.roughnessAssetId === 'string' ? val.roughnessAssetId : null,
      metalnessAssetId: typeof val.metalnessAssetId === 'string' ? val.metalnessAssetId : null,
      normalAssetId: typeof val.normalAssetId === 'string' ? val.normalAssetId : null,
      triplanar: val.triplanar !== false,
      tileScale: clampNum(val.tileScale, 0.3333, 0.08, 2.5),
      roughness: clampNum(val.roughness, 0.85, 0.05, 1.0),
      metalness: clampNum(val.metalness, 0.05, 0.0, 1.0),
      normalScale: clampNum(val.normalScale, 0.85, 0.0, 2.5),
    };
  }
  return out;
}

export function normalizeLayoutData(raw: unknown): SceneLayoutData {
  const src = raw as Partial<SceneLayoutData> | null;
  const rawObjects = Array.isArray(src?.objects) ? src!.objects : [];
  const seenIds = new Set<string>();
  const objects: SceneObjectRecord[] = [];

  for (let i = 0; i < rawObjects.length; i++) {
    const item = rawObjects[i] as Partial<SceneObjectRecord> | null;
    if (!item || typeof item.type !== 'string') continue;
    const type = item.type as SceneObjectType;
    const defaults = getTypeDefaultMeta(type);
    const id =
      typeof item.id === 'string' && item.id.trim().length > 0 && !seenIds.has(item.id)
        ? item.id.trim()
        : `${type}_${i + 1}`;
    seenIds.add(id);

    const x = Number.isFinite(item.x) ? Number(item.x) : 10;
    const y = Number.isFinite(item.y) ? Number(item.y) : 0;
    const z = Number.isFinite(item.z) ? Number(item.z) : 10;
    const yaw = Number.isFinite(item.yaw) ? Number(item.yaw) : 0;
    const sx = Number.isFinite(item.scale?.x) ? Math.max(0.15, Math.min(6, Number(item.scale!.x))) : 1;
    const sy = Number.isFinite(item.scale?.y) ? Math.max(0.15, Math.min(6, Number(item.scale!.y))) : 1;
    const sz = Number.isFinite(item.scale?.z) ? Math.max(0.15, Math.min(6, Number(item.scale!.z))) : 1;

    const normalized: SceneObjectRecord = {
      id,
      kind: item.kind ?? defaults.kind,
      type,
      label: typeof item.label === 'string' && item.label.length > 0 ? item.label : defaults.label,
      sublabel: typeof item.sublabel === 'string' ? item.sublabel : defaults.sublabel,
      x,
      y,
      z,
      yaw,
      scale: { x: sx, y: sy, z: sz },
      variant: defaults.variant || item.variant ? { ...defaults.variant, ...item.variant } : undefined,
      collider: {
        ...defaults.collider,
        ...(item.collider ?? {}),
      },
      trigger: {
        ...defaults.trigger,
        ...(item.trigger ?? {}),
      },
      anchors: {},
    };
    normalized.anchors = recomputeDerivedAnchors(normalized);
    objects.push(normalized);
  }

  const rawSubs = Array.isArray(src?.subtractions) ? src!.subtractions : [];
  const seenSubIds = new Set<string>();
  const subtractions: SceneSubtractionRecord[] = [];
  for (let i = 0; i < rawSubs.length; i++) {
    const s = rawSubs[i] as Partial<SceneSubtractionRecord> | null;
    if (!s || typeof s !== 'object') continue;
    const sid =
      typeof s.id === 'string' && s.id.trim().length > 0 && !seenSubIds.has(s.id.trim())
        ? s.id.trim()
        : `sub_${i + 1}`;
    seenSubIds.add(sid);
    subtractions.push({
      id: sid,
      label:
        typeof s.label === 'string' && s.label.trim().length > 0
          ? s.label.trim()
          : `Вырез CSG #${subtractions.length + 1}`,
      x: clampNum(s.x, 10, -20, 120),
      y: clampNum(s.y, 0, -10, 12),
      z: clampNum(s.z, 10, -20, 120),
      yaw: Number.isFinite(s.yaw) ? Number(s.yaw) : 0,
      sizeX: clampNum(s.sizeX, 1.8, 0.25, 16),
      sizeY: clampNum(s.sizeY, 2.35, 0.25, 8),
      sizeZ: clampNum(s.sizeZ, 3.4, 0.25, 16),
      carveCollision: s.carveCollision !== false,
      enabled: s.enabled !== false,
    });
  }

  const rawArch = Array.isArray(src?.archBlocks) ? src!.archBlocks : [];
  const seenArchIds = new Set<string>();
  const archBlocks: SceneArchBlockRecord[] = [];
  for (let i = 0; i < rawArch.length; i++) {
    const a = rawArch[i] as Partial<SceneArchBlockRecord> | null;
    if (!a || typeof a !== 'object') continue;
    const group: SceneArchGroup = VALID_ARCH_GROUPS.has(a.group as SceneArchGroup)
      ? (a.group as SceneArchGroup)
      : 'wall';
    const aid =
      typeof a.id === 'string' && a.id.trim().length > 0 && !seenArchIds.has(a.id.trim())
        ? a.id.trim()
        : `arch_${group}_${i + 1}`;
    seenArchIds.add(aid);
    const material: SceneArchMaterial = VALID_ARCH_MATS.has(a.material as SceneArchMaterial)
      ? (a.material as SceneArchMaterial)
      : defaultMaterialForGroup(group);
    const defaultLabel =
      group === 'wall'
        ? `Стена #${archBlocks.length + 1}`
        : group === 'floor'
          ? `Пол #${archBlocks.length + 1}`
          : `Потолок #${archBlocks.length + 1}`;
    archBlocks.push({
      id: aid,
      group,
      label:
        typeof a.label === 'string' && a.label.trim().length > 0
          ? a.label.trim()
          : defaultLabel,
      x: clampNum(a.x, 10, -20, 120),
      y: clampNum(a.y, group === 'ceiling' ? 3.3 : 0, -10, 16),
      z: clampNum(a.z, 10, -20, 120),
      yaw: Number.isFinite(a.yaw) ? Number(a.yaw) : 0,
      sizeX: clampNum(a.sizeX, 3.0, 0.12, 36),
      sizeY: clampNum(a.sizeY, group === 'wall' ? 3.3 : 0.2, 0.08, 10),
      sizeZ: clampNum(a.sizeZ, group === 'wall' ? 0.45 : 3.0, 0.12, 36),
      material,
      collide: group === 'wall' ? a.collide !== false : Boolean(a.collide),
    });
  }

  return {
    version: typeof src?.version === 'number' ? src.version : 1,
    aiNoiseConfig: normalizeAiNoiseConfig(src?.aiNoiseConfig),
    surfaceMaterials: normalizeSurfaceMaterials(src?.surfaceMaterials),
    objects,
    subtractions,
    archBlocks,
  };
}

export function getDefaultSceneLayout(): SceneLayoutData {
  const base = normalizeLayoutData(defaultLayoutJson);
  return {
    version: base.version,
    aiNoiseConfig: normalizeAiNoiseConfig(base.aiNoiseConfig),
    surfaceMaterials: normalizeSurfaceMaterials(base.surfaceMaterials),
    objects: base.objects.map(cloneRecord),
    subtractions: (base.subtractions ?? []).map(cloneSubtraction),
    archBlocks: (base.archBlocks ?? []).map(cloneArchBlock),
  };
}

export function loadActiveSceneLayout(): {
  data: SceneLayoutData;
  source: 'default' | 'localStorage';
} {
  try {
    const raw = localStorage.getItem(SCENE_LAYOUT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const normalized = normalizeLayoutData(parsed);
      if (normalized.version < 2) {
        const fresh = getDefaultSceneLayout();
        fresh.aiNoiseConfig = normalizeAiNoiseConfig(parsed?.aiNoiseConfig);
        fresh.surfaceMaterials = normalizeSurfaceMaterials(parsed?.surfaceMaterials);
        saveSceneLayoutToStorage(fresh);
        return { data: fresh, source: 'default' };
      }
      if (normalized.objects.length > 0) {
        return { data: normalized, source: 'localStorage' };
      }
    }
  } catch {
    // fallback cleanly to bundled default JSON
  }
  return { data: getDefaultSceneLayout(), source: 'default' };
}

export function saveSceneLayoutToStorage(data: SceneLayoutData): boolean {
  try {
    const payload = serializeSceneLayoutJson(data);
    localStorage.setItem(SCENE_LAYOUT_STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function resetSceneLayoutStorage(): SceneLayoutData {
  try {
    localStorage.removeItem(SCENE_LAYOUT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  return getDefaultSceneLayout();
}

export function serializeSceneLayoutJson(data: SceneLayoutData): string {
  const prepared: SceneLayoutData = {
    version: data.version || 1,
    aiNoiseConfig: normalizeAiNoiseConfig(data.aiNoiseConfig),
    surfaceMaterials: normalizeSurfaceMaterials(data.surfaceMaterials),
    objects: data.objects.map((o) => ({
      ...o,
      x: Math.round(o.x * 1000) / 1000,
      y: Math.round(o.y * 1000) / 1000,
      z: Math.round(o.z * 1000) / 1000,
      yaw: Math.round(o.yaw * 10000) / 10000,
      scale: {
        x: Math.round(o.scale.x * 1000) / 1000,
        y: Math.round(o.scale.y * 1000) / 1000,
        z: Math.round(o.scale.z * 1000) / 1000,
      },
      anchors: recomputeDerivedAnchors(o),
    })),
    subtractions: (data.subtractions ?? []).map((s) => ({
      ...s,
      x: Math.round(s.x * 1000) / 1000,
      y: Math.round(s.y * 1000) / 1000,
      z: Math.round(s.z * 1000) / 1000,
      yaw: Math.round(s.yaw * 10000) / 10000,
      sizeX: Math.round(s.sizeX * 1000) / 1000,
      sizeY: Math.round(s.sizeY * 1000) / 1000,
      sizeZ: Math.round(s.sizeZ * 1000) / 1000,
    })),
    archBlocks: (data.archBlocks ?? []).map((a) => ({
      ...a,
      x: Math.round(a.x * 1000) / 1000,
      y: Math.round(a.y * 1000) / 1000,
      z: Math.round(a.z * 1000) / 1000,
      yaw: Math.round(a.yaw * 10000) / 10000,
      sizeX: Math.round(a.sizeX * 1000) / 1000,
      sizeY: Math.round(a.sizeY * 1000) / 1000,
      sizeZ: Math.round(a.sizeZ * 1000) / 1000,
    })),
  };
  return JSON.stringify(prepared, null, 2);
}

export function parseAndValidateSceneLayoutJson(
  raw: string,
): { ok: true; data: SceneLayoutData } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.objects)) {
      return { ok: false, error: 'Некорректный JSON: ожидается объект с массивом "objects".' };
    }
    const normalized = normalizeLayoutData(parsed);
    if (normalized.objects.length === 0) {
      return { ok: false, error: 'Список "objects" пуст или не содержит допустимых записей.' };
    }
    return { ok: true, data: normalized };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Ошибка разбора JSON.',
    };
  }
}

export function cloneSceneLayoutData(data: SceneLayoutData): SceneLayoutData {
  return {
    version: data.version || 1,
    aiNoiseConfig: normalizeAiNoiseConfig(data.aiNoiseConfig),
    surfaceMaterials: normalizeSurfaceMaterials(data.surfaceMaterials),
    objects: data.objects.map(cloneRecord),
    subtractions: (data.subtractions ?? []).map(cloneSubtraction),
    archBlocks: (data.archBlocks ?? []).map(cloneArchBlock),
  };
}

