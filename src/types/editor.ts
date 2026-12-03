import type { InteractableItem, InteractableType } from './game';
import type {
  AiNoiseConfig,
  RoomGroupId,
  SurfaceMaterialConfig,
  SurfaceScopeKey,
} from './editorMaterials';

export * from './editorMaterials';
export * from './editorTemplates';

export type SceneObjectKind = 'interactable' | 'furniture' | 'spawn' | 'patrol';

export type BedStyle = 'standard' | 'bunk' | 'iron' | 'gurney' | 'restraint';

export type CabinetStyle =
  | 'hinged'
  | 'drawer'
  | 'tall'
  | 'wall_med'
  | 'double_door'
  | 'chest_drawer'
  | 'pedestal';

export type DecorStyle =
  | 'potted_ficus'
  | 'potted_cactus'
  | 'iv_stand'
  | 'ecg_monitor'
  | 'med_cart'
  | 'chair'
  | 'desk_lamp'
  | 'clutter_boxes';

export type DecorCategory = 'flora' | 'medtech' | 'everyday';

export type SceneObjectType =
  | InteractableType
  | 'bed'
  | 'crate'
  | 'table'
  | 'decor'
  | 'creaking_floor'
  | 'player_spawn'
  | 'doctor_spawn'
  | 'patrol_point';

export interface Vec3Spec {
  x: number;
  y: number;
  z: number;
}

export interface SceneColliderSpec {
  enabled: boolean;
  autoSync: boolean;
  halfW: number;
  halfD: number;
  offsetX: number;
  offsetZ: number;
  exemptWhenHiding?: boolean;
}

export interface SceneTriggerSpec {
  autoSync: boolean;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
}

export interface SceneAnchorsSpec {
  hingeOffset?: Vec3Spec;
  hingeWorld?: Vec3Spec;
  enterFrontPoint?: Vec3Spec;
  enterInsidePoint?: Vec3Spec;
  exitPoint?: Vec3Spec;
  doctorOpenPoint?: Vec3Spec;
  smashPoint?: Vec3Spec;
  keyInsidePoint?: Vec3Spec;
  escapeStartPoint?: Vec3Spec;
  escapeEndPoint?: Vec3Spec;
  buttonPowerPoint?: Vec3Spec;
  buttonLightsPoint?: Vec3Spec;
}

export interface SceneVariantSpec {
  lootType?: InteractableItem['lootType'];
  bedStyle?: BedStyle;
  cabinetStyle?: CabinetStyle;
  decorStyle?: DecorStyle;
  inspectTitle?: string;
  inspectText?: string;
  isLocked?: boolean;
  isOpen?: boolean;
  planksCount?: number;
  noteTitle?: string;
  noteAuthor?: string;
  noteBody?: string;
  isTriggeredByPlayer?: boolean;
  creakNoiseLevel?: number;
  creakCooldown?: number;
}

export interface SceneObjectRecord {
  id: string;
  kind: SceneObjectKind;
  type: SceneObjectType;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: Vec3Spec;
  variant?: SceneVariantSpec;
  collider: SceneColliderSpec;
  trigger: SceneTriggerSpec;
  anchors: SceneAnchorsSpec;
}

export interface SceneSubtractionRecord {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  carveCollision: boolean;
  enabled: boolean;
}

export type SceneArchGroup = 'wall' | 'floor' | 'ceiling';

export type SceneArchMaterial =
  | 'upper_wall'
  | 'basement_wall'
  | 'upper_floor'
  | 'basement_floor'
  | 'ceiling'
  | 'partition';

export interface SceneArchBlockRecord {
  id: string;
  group: SceneArchGroup;
  label: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  material: SceneArchMaterial;
  collide: boolean;
}

export interface CarvedWallCollider {
  id: string;
  col: number;
  row: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  polyXZ: { x: number; z: number }[];
}

export interface SceneLayoutData {
  version: number;
  objects: SceneObjectRecord[];
  subtractions?: SceneSubtractionRecord[];
  archBlocks?: SceneArchBlockRecord[];
  aiNoiseConfig?: AiNoiseConfig;
  surfaceMaterials?: Partial<Record<SurfaceScopeKey, SurfaceMaterialConfig>>;
}

export type EditorGizmoMode = 'translate' | 'rotate' | 'scale';

export interface EditorSnapSettings {
  gridStep: number | null;
  angleStepDeg: number | null;
  autoFloor: boolean;
}

export interface SceneObjectSummary {
  id: string;
  kind: SceneObjectKind;
  type: SceneObjectType;
  label: string;
  x: number;
  y: number;
  z: number;
  bedStyle?: BedStyle;
  cabinetStyle?: CabinetStyle;
  decorStyle?: DecorStyle;
  lootType?: InteractableItem['lootType'];
  hasInspect?: boolean;
}

export interface LevelWallSegmentSummary {
  id: string;
  room: RoomGroupId;
  tier: 'upper' | 'basement' | 'shared';
  label: string;
  x: number;
  y: number;
  z: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  row: number;
  colStart: number;
  colEnd: number;
  cellsCount: number;
}

export interface DebugEditorState {
  active: boolean;
  noclip: boolean;
  freezeEnemy: boolean;
  brightLight: boolean;
  showHelpers: boolean;
  gizmoMode: EditorGizmoMode;
  snap: EditorSnapSettings;
  selectedId: string | null;
  selectedKind: 'object' | 'subtraction' | 'arch' | null;
  selectedWallSegmentId: string | null;
  layoutSource: 'default' | 'localStorage' | 'imported';
  dirty: boolean;
  csgDirty: boolean;
  lastCsgMs: number;
  objects: SceneObjectSummary[];
  subtractions: SceneSubtractionRecord[];
  archBlocks: SceneArchBlockRecord[];
  levelWallSegments: LevelWallSegmentSummary[];
  selectedObject: SceneObjectRecord | null;
  selectedSubtraction: SceneSubtractionRecord | null;
  selectedArchBlock: SceneArchBlockRecord | null;
  aiNoiseConfig?: AiNoiseConfig;
  surfaceMaterials: Partial<Record<SurfaceScopeKey, SurfaceMaterialConfig>>;
  statusToast: string | null;
}
