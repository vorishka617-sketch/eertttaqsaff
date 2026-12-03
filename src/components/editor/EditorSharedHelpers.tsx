import React from 'react';
import {
  Archive,
  BedDouble,
  Box,
  Crosshair,
  DoorOpen,
  Flower2,
  KeyRound,
  LampDesk,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import type { SoundAssetKey } from '../../game/assets/AssetRegistry';
import {
  CABINET_LOOT_OPTIONS,
  type AiNoiseConfig,
  type BedStyle,
  type CabinetStyle,
  type DebugEditorState,
  type DecorCategory,
  type DecorStyle,
  type EditorGizmoMode,
  type EditorSnapSettings,
  type PbrSlotKey,
  type SceneArchBlockRecord,
  type SceneArchGroup,
  type SceneObjectRecord,
  type SceneObjectSummary,
  type SceneObjectType,
  type SceneSubtractionRecord,
  type SceneVariantSpec,
  type SurfaceMaterialConfig,
  type SurfaceScopeKey,
} from '../../types/editor';
import type { InteractableItem } from '../../types/game';

export interface DebugEditorOverlayProps {
  state: DebugEditorState;
  onExit: () => void;
  onSelectObject: (id: string | null) => void;
  onSelectSubtraction: (id: string | null) => void;
  onAddSubtraction: () => void;
  onUpdateSubtraction: (partial: Partial<Omit<SceneSubtractionRecord, 'id'>>) => void;
  onSelectArchBlock: (id: string | null) => void;
  onSelectWallSegment: (segmentId: string | null, focus?: boolean) => void;
  onConvertWallSegment: (segmentId?: string | null) => void;
  onAddArchBlock: (group: SceneArchGroup) => void;
  onUpdateArchBlock: (partial: Partial<Omit<SceneArchBlockRecord, 'id' | 'group'>>) => void;
  onBakeCsg: () => void;
  onSaveAll: () => void;
  onSetGizmoMode: (mode: EditorGizmoMode) => void;
  onSetSnap: (partial: Partial<EditorSnapSettings>) => void;
  onSetToggles: (partial: {
    noclip?: boolean;
    freezeEnemy?: boolean;
    brightLight?: boolean;
    showHelpers?: boolean;
  }) => void;
  onUpdateTransform: (partial: {
    x?: number;
    y?: number;
    z?: number;
    yaw?: number;
    scaleX?: number;
    scaleY?: number;
    scaleZ?: number;
    label?: string;
    sublabel?: string;
  }) => void;
  onUpdateVariant: (partial: NonNullable<SceneObjectRecord['variant']>) => void;
  onUpdateCollider: (partial: Partial<SceneObjectRecord['collider']>) => void;
  onUpdateTrigger: (partial: Partial<SceneObjectRecord['trigger']>) => void;
  onUpdateAiNoiseConfig: (partial: Partial<AiNoiseConfig>) => void;
  onSnapToFloor: () => void;
  onSnapToWall: () => void;
  onFocusSelected: () => void;
  onAddFromTemplate: (
    type: SceneObjectType,
    templateId?: string,
    variantOverride?: SceneVariantSpec,
  ) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => { ok: boolean; error?: string };
  onResetToDefault: () => void;
  onUpdateSurfaceMaterial: (
    scopeKey: SurfaceScopeKey,
    partial: Partial<SurfaceMaterialConfig>,
  ) => void;
  onResetSurfaceMaterial: (scopeKey: SurfaceScopeKey) => void;
  onResetAllSurfaceMaterials: () => void;
  onUploadSurfacePbr: (
    scopeKey: SurfaceScopeKey,
    slot: PbrSlotKey,
    file: File,
  ) => Promise<
    | {
        ok: true;
        assetId: string;
        name: string;
        width: number;
        height: number;
        thumbnailDataUrl: string;
      }
    | { ok: false; error: string }
  >;
  getPbrAssetThumbnails: () => Record<
    string,
    { name: string; width: number; height: number; thumbnailDataUrl: string }
  >;
  onPreviewSoundAsset?: (key: SoundAssetKey) => void;
  onStopPreviewSound?: () => void;
}

export const NON_DELETABLE_TYPES = new Set<SceneObjectType>([
  'player_spawn',
  'doctor_spawn',
  'exit',
  'generator_power',
  'morgue_glass',
  'safe_box',
]);

export type ListFilter =
  | 'all'
  | 'arch'
  | 'furniture'
  | 'cabinets'
  | 'decor'
  | 'doors'
  | 'loot'
  | 'ai';

export type LeftTabId = 'scene' | 'walls' | 'subtractions' | 'ai' | 'assets';

export const ANCHOR_LABELS: Record<string, string> = {
  hingeWorld: 'Петля (мир)',
  enterFrontPoint: 'Вход перед',
  enterInsidePoint: 'Внутри шкафа',
  exitPoint: 'Выход из шкафа',
  doctorOpenPoint: 'Точка врача',
  smashPoint: 'Точка удара',
  keyInsidePoint: 'Ключ внутри',
  escapeStartPoint: 'Старт побега',
  escapeEndPoint: 'Финиш побега',
  buttonPowerPoint: 'Кнопка А (380В)',
  buttonLightsPoint: 'Кнопка Б (Свет)',
};

export function getObjectFilterCategory(
  type: SceneObjectType,
  kind: SceneObjectRecord['kind'],
): ListFilter {
  if (kind === 'spawn' || kind === 'patrol') return 'ai';
  if (type === 'door' || type === 'basement_door' || type === 'exit') return 'doors';
  if (type === 'cabinet') return 'cabinets';
  if (type === 'decor') return 'decor';
  if (
    type === 'bed' ||
    type === 'crate' ||
    type === 'table' ||
    type === 'locker' ||
    type === 'morgue_glass' ||
    type === 'safe_box' ||
    type === 'generator_power' ||
    type === 'creaking_floor'
  ) {
    return 'furniture';
  }
  return 'loot';
}

export function getDecorCategory(style?: DecorStyle): DecorCategory {
  if (style === 'potted_ficus' || style === 'potted_cactus') return 'flora';
  if (style === 'iv_stand' || style === 'ecg_monitor' || style === 'med_cart') return 'medtech';
  return 'everyday';
}

export function getBedStyleTag(style?: BedStyle): string | null {
  if (!style || style === 'standard') return null;
  if (style === 'bunk') return '2-ярус';
  if (style === 'iron') return 'железн.';
  if (style === 'gurney') return 'каталка';
  if (style === 'restraint') return 'ремни';
  return null;
}

export function getCabinetStyleTag(style?: CabinetStyle): string {
  switch (style) {
    case 'drawer':
      return 'Ящик';
    case 'tall':
      return 'Выс.2м';
    case 'wall_med':
      return 'Аптечка';
    case 'double_door':
      return '2-ств.';
    case 'chest_drawer':
      return 'Комод';
    case 'pedestal':
      return 'Стойка';
    case 'hinged':
    default:
      return 'Дверца';
  }
}

export function getLootShortTag(lootType?: InteractableItem['lootType']): string {
  if (!lootType || lootType === 'empty') return 'Пусто';
  const match = CABINET_LOOT_OPTIONS.find((o) => o.value === lootType);
  return match?.shortLabel ?? lootType;
}

export function renderNodeClassIcon(obj: SceneObjectSummary): React.ReactNode {
  if (obj.type === 'bed') return <BedDouble className="h-3 w-3 text-amber-300 shrink-0" />;
  if (obj.type === 'cabinet') return <Archive className="h-3 w-3 text-cyan-300 shrink-0" />;
  if (obj.type === 'decor') {
    const cat = getDecorCategory(obj.decorStyle);
    if (cat === 'flora') return <Flower2 className="h-3 w-3 text-emerald-300 shrink-0" />;
    if (cat === 'medtech') return <Stethoscope className="h-3 w-3 text-sky-300 shrink-0" />;
    return <LampDesk className="h-3 w-3 text-amber-200 shrink-0" />;
  }
  if (obj.type === 'door' || obj.type === 'basement_door' || obj.type === 'exit') {
    return <DoorOpen className="h-3 w-3 text-orange-300 shrink-0" />;
  }
  if (obj.kind === 'spawn' || obj.kind === 'patrol') {
    return <Crosshair className="h-3 w-3 text-rose-400 shrink-0" />;
  }
  if (
    obj.type === 'basement_key' ||
    obj.type === 'safe_key' ||
    obj.type === 'master_key'
  ) {
    return <KeyRound className="h-3 w-3 text-yellow-300 shrink-0" />;
  }
  if (obj.kind === 'interactable') {
    return <Sparkles className="h-3 w-3 text-lime-300 shrink-0" />;
  }
  return <Box className="h-3 w-3 text-zinc-400 shrink-0" />;
}

export function radToDegNormalized(rad: number): number {
  const deg = ((rad * 180) / Math.PI) % 360;
  return Math.round(((deg + 360) % 360) * 10) / 10;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function formatNumInput(n: number, digits = 3): string {
  const f = Math.pow(10, digits);
  return String(Math.round(n * f) / f);
}

export const blurControl = (e: React.SyntheticEvent<HTMLElement>) => {
  e.currentTarget.blur();
};

export const stopCanvasLeak = (e: React.SyntheticEvent) => {
  e.stopPropagation();
};

export function detectPbrSlotFromFilename(filename: string): PbrSlotKey {
  const lower = filename.toLowerCase();
  if (/(^|[_\-. ])(rough|roughness|rgh|gloss)([_\-. ]|$)/.test(lower)) return 'roughness';
  if (/(^|[_\-. ])(metal|metallic|metalness|mtl)([_\-. ]|$)/.test(lower)) return 'metalness';
  if (/(^|[_\-. ])(norm|normal|nrm|bump|height)([_\-. ]|$)/.test(lower)) return 'normal';
  if (/(^|[_\-. ])(albedo|basecolor|base_color|diffuse|diff|col|color)([_\-. ]|$)/.test(lower)) {
    return 'albedo';
  }
  return 'albedo';
}
