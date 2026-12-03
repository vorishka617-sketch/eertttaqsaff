import type * as THREE from 'three';
import type { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import type {
  AiNoiseConfig,
  DebugEditorState,
  EditorGizmoMode,
  EditorSnapSettings,
  LevelWallSegmentSummary,
  SceneArchBlockRecord,
  SceneObjectRecord,
  SceneObjectType,
  SceneSubtractionRecord,
  SurfaceMaterialConfig,
} from '../../../types/editor';
import type { GameSettings, InteractableItem } from '../../../types/game';
import type { HospitalLayout } from '../../map/HospitalLayout';
import type { Pathfinder } from '../../map/Pathfinder';
import type { HospitalGeometryResult } from '../../world/HospitalGeometryBuilder';

export interface DebugEditorEngineBridge {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  layout: HospitalLayout;
  pathfinder: Pathfinder;
  worldGeom: HospitalGeometryResult;
  interactables: InteractableItem[];
  interactableById: Map<string, InteractableItem>;
  getSettings: () => GameSettings;
  onSyncEngineAfterLayoutImport: () => void;
  onAiNoiseConfigChange?: (cfg: AiNoiseConfig) => void;
  onSurfaceMaterialsChange?: (configs: Record<string, SurfaceMaterialConfig>) => void;
  onEditorStateChange: (state: DebugEditorState) => void;
}

export const NON_DELETABLE_TYPES = new Set<SceneObjectType>([
  'player_spawn',
  'doctor_spawn',
  'exit',
  'generator_power',
  'morgue_glass',
  'safe_box',
]);

export const r3 = (v: number): number => Math.round(v * 1000) / 1000;

export interface EditorVisualBundle {
  markersGroup: THREE.Group;
  helpersGroup: THREE.Group;
  subtractionsGroup: THREE.Group;
  wallHighlightGroup: THREE.Group;
  markerGroups: Map<string, THREE.Group>;
  subtractionMeshes: Map<string, THREE.Group>;
  patrolLine: THREE.Line;
  patrolLineGeo: THREE.BufferGeometry;
  selectedColliderMesh: THREE.LineSegments;
  selectedTriggerMesh: THREE.LineSegments;
  anchorSpheres: THREE.Mesh[];
  obstaclesOverviewLines: THREE.LineSegments;
  obstaclesOverviewGeo: THREE.BufferGeometry;
  markerCylGeo: THREE.CylinderGeometry;
  markerConeGeo: THREE.ConeGeometry;
  unitBoxGeo: THREE.BoxGeometry;
  unitBoxEdgesGeo: THREE.EdgesGeometry;
  anchorSphereGeo: THREE.SphereGeometry;
  playerSpawnMat: THREE.MeshBasicMaterial;
  doctorSpawnMat: THREE.MeshBasicMaterial;
  patrolPointMat: THREE.MeshBasicMaterial;
  patrolLineMat: THREE.LineBasicMaterial;
  colliderWireMat: THREE.LineBasicMaterial;
  triggerWireMat: THREE.LineBasicMaterial;
  overviewWireMat: THREE.LineBasicMaterial;
  anchorMat: THREE.MeshBasicMaterial;
  anchorSecondaryMat: THREE.MeshBasicMaterial;
  subFillMat: THREE.MeshBasicMaterial;
  subDisabledMat: THREE.MeshBasicMaterial;
  subWireMat: THREE.LineBasicMaterial;
  wallHighlightFillMat: THREE.MeshBasicMaterial;
  wallHighlightWireMat: THREE.LineBasicMaterial;
}

export interface EditorHostInternal {
  bridge: DebugEditorEngineBridge;
  visuals: EditorVisualBundle;
  transformControls: TransformControls;
  gizmoHelper: THREE.Object3D;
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
  levelWallSegmentsCache: LevelWallSegmentSummary[];
  dirty: boolean;
  csgDirty: boolean;
  lastCsgMs: number;
  isGizmoDragging: boolean;
  pendingDragKind: 'object' | 'subtraction' | 'arch' | null;
  pendingDragId: string | null;
  cameraYaw: number;
  cameraPitch: number;
  toastMessage: string | null;
  getSubtractions: () => SceneSubtractionRecord[];
  getArchBlocks: () => SceneArchBlockRecord[];
  getRecordById: (id: string | null) => SceneObjectRecord | null;
  getSubtractionById: (id: string | null) => SceneSubtractionRecord | null;
  getArchBlockById: (id: string | null) => SceneArchBlockRecord | null;
  getTargetObject3D: (id: string | null, kind?: 'object' | 'subtraction' | 'arch' | null) => THREE.Object3D | null;
  selectById: (id: string | null) => void;
  selectSubtractionById: (id: string | null) => void;
  selectArchById: (id: string | null) => void;
  selectWallSegmentById: (segmentId: string | null, focus?: boolean) => void;
  refreshSelectionAttachment: () => void;
  rebuildMarkers: () => void;
  updatePatrolRouteLine: () => void;
  rebuildSubtractionMeshes: () => void;
  syncSubtractionMesh: (sub: SceneSubtractionRecord) => void;
  rebuildObstacleOverviewGeometry: () => void;
  updateSelectedHelperVisuals: () => void;
  rebuildCsgLive: () => void;
  bakeSubtractions: (showToast?: boolean) => void;
  syncObjectToRuntime: (rec: SceneObjectRecord, syncThreeTransform: boolean, deferHeavy?: boolean) => void;
  syncArchToRuntime: (arch: SceneArchBlockRecord, syncThreeTransform: boolean, deferHeavy: boolean) => void;
  focusCameraOnSelected: () => void;
  setToast: (msg: string) => void;
  scheduleStorageSave: (delayMs?: number) => void;
  emitStateThrottled: () => void;
  emitStateImmediate: () => void;
}
