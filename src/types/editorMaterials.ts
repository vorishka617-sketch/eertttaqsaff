export type RoomGroupId =
  | 'iso'
  | 'guard'
  | 'archive'
  | 'switchgear'
  | 'lab'
  | 'corridor'
  | 'morgue'
  | 'treatment'
  | 'surgery'
  | 'util'
  | 'padded'
  | 'reception'
  | 'hall'
  | 'stairs'
  | 'basement'
  | 'boiler';

export type SurfaceChannelKind = 'wall' | 'floor' | 'ceiling';

export type PbrSlotKey = 'albedo' | 'roughness' | 'metalness' | 'normal';

export type SurfaceScopeKey =
  | `global_${SurfaceChannelKind}`
  | `${RoomGroupId}_${SurfaceChannelKind}`;

export type SurfacePresetId =
  | 'asylum_plaster'
  | 'clinical_linoleum'
  | 'mossy_concrete'
  | 'wet_slate_floor'
  | 'acoustic_tiles'
  | 'surgical_tile';

export interface SurfaceMaterialConfig {
  presetId?: SurfacePresetId;
  albedoAssetId?: string | null;
  roughnessAssetId?: string | null;
  metalnessAssetId?: string | null;
  normalAssetId?: string | null;
  triplanar: boolean;
  tileScale: number;
  roughness: number;
  metalness: number;
  normalScale: number;
}

export const ROOM_GROUP_META: { id: RoomGroupId; label: string; isBasement?: boolean }[] = [
  { id: 'iso', label: 'Изолятор №407' },
  { id: 'guard', label: 'Пост охраны' },
  { id: 'archive', label: 'Архив' },
  { id: 'switchgear', label: 'Электрощитовая' },
  { id: 'lab', label: 'Лаборатория' },
  { id: 'corridor', label: 'Северный коридор' },
  { id: 'morgue', label: 'Морг и Секционная' },
  { id: 'treatment', label: 'Процедурная' },
  { id: 'surgery', label: 'Операционная' },
  { id: 'util', label: 'Хозблок и Склад' },
  { id: 'padded', label: 'Палата буйных' },
  { id: 'reception', label: 'Регистратура' },
  { id: 'hall', label: 'Южный холл (Выход)' },
  { id: 'stairs', label: 'Лестница в подвал' },
  { id: 'basement', label: 'Генератор и Сейф (-3.4м)', isBasement: true },
  { id: 'boiler', label: 'Котельная (-3.4м)', isBasement: true },
];

export const SURFACE_PRESET_META: { id: SurfacePresetId; label: string; channelHint: SurfaceChannelKind }[] = [
  { id: 'asylum_plaster', label: 'Штукатурка + Дуб (палата)', channelHint: 'wall' },
  { id: 'surgical_tile', label: 'Кафельная плитка (морг)', channelHint: 'wall' },
  { id: 'mossy_concrete', label: 'Замшелый бетон (подвал)', channelHint: 'wall' },
  { id: 'clinical_linoleum', label: 'Больничный линолеум', channelHint: 'floor' },
  { id: 'wet_slate_floor', label: 'Сырой бетон с лужами', channelHint: 'floor' },
  { id: 'acoustic_tiles', label: 'Акустические плиты', channelHint: 'ceiling' },
];

export interface AiNoiseConfig {
  sprintNoiseLevel: number; // default: 90
  sprintAlertThreshold: number; // default: 60
  globalNoiseHearing: boolean; // default: true
  patrolInspectRadius: number; // default: 3.2
  obstacleAvoidanceStrength: number; // default: 1.0
}

export const DEFAULT_AI_NOISE_CONFIG: AiNoiseConfig = {
  sprintNoiseLevel: 90,
  sprintAlertThreshold: 60,
  globalNoiseHearing: true,
  patrolInspectRadius: 3.2,
  obstacleAvoidanceStrength: 1.0,
};
