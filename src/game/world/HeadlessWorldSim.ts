import * as THREE from 'three';
import type { SceneObjectRecord } from '../../types/editor';
import type { DifficultyMode, InteractableItem } from '../../types/game';
import { CELL_SIZE, getFloorHeightAt, HospitalLayout } from '../map/HospitalLayout';
import { HorrorSurfaceMaterial } from '../shaders/HorrorShaderEngine';
import type {
  Cabinet3D,
  ChainedBarrier3D,
  Door3D,
  ElectricalPanel3D,
  Locker3D,
  NailedCrate3D,
  VentGrate3D,
} from '../world/HospitalGeometryBuilder';

export interface HeadlessWorldSim {
  doors: Map<string, Door3D>;
  lockers: Map<string, Locker3D>;
  cabinets: Map<string, Cabinet3D>;
  electricalPanels: Map<string, ElectricalPanel3D>;
  chainedBarriers: Map<string, ChainedBarrier3D>;
  nailedCrates: Map<string, NailedCrate3D>;
  ventGrates: Map<string, VentGrate3D>;
}

const DUMMY_MAT = new THREE.MeshBasicMaterial();
const DUMMY_GEO = new THREE.BufferGeometry();

/**
 * Lightweight simulation-only entity registry used when WebGL meshes
 * live inside the OffscreenCanvas Render Worker (zero GPU mesh/texture allocations on main thread).
 */
export function buildHeadlessWorldSim(
  layout: HospitalLayout,
  interactables: InteractableItem[],
  difficulty: DifficultyMode,
): HeadlessWorldSim {
  const doors = new Map<string, Door3D>();
  const lockers = new Map<string, Locker3D>();
  const cabinets = new Map<string, Cabinet3D>();
  const electricalPanels = new Map<string, ElectricalPanel3D>();
  const chainedBarriers = new Map<string, ChainedBarrier3D>();
  const nailedCrates = new Map<string, NailedCrate3D>();
  const ventGrates = new Map<string, VentGrate3D>();

  const recordMap = new Map<string, SceneObjectRecord>();
  for (const rec of layout.sceneLayout.objects) {
    recordMap.set(rec.id, rec);
  }

  for (const item of interactables) {
    const rec = recordMap.get(item.id);
    if (!rec) continue;

    if (item.type === 'locker') {
      const ly = rec.y ?? getFloorHeightAt(rec.x, rec.z);
      const dummyGroup = new THREE.Group();
      const dummyPivot = new THREE.Group();
      lockers.set(item.id, {
        id: item.id,
        group: dummyGroup,
        doorPivot: dummyPivot,
        worldPos: new THREE.Vector3(rec.x, ly, rec.z),
        facingAngle: rec.yaw || 0,
        scaleZ: Math.max(0.1, rec.scale?.z ?? 1),
        targetDoorAngle: 0,
        currentDoorAngle: 0,
        doorAutoCloseTimer: 0,
        playerSpottedInside: false,
      });
    } else if (item.type === 'door' || item.type === 'basement_door') {
      const dc = layout.doorCells.find((d) => d.id === item.id);
      const isBasementEntry = dc?.isBasementEntry ?? item.type === 'basement_door';
      const col = dc?.col ?? Math.floor(rec.x / CELL_SIZE);
      const row = dc?.row ?? Math.floor(rec.z / CELL_SIZE);
      const dummyGroup = new THREE.Group();
      const dummyPivot = new THREE.Group();
      const padlockPivot = new THREE.Group();
      const padlockShacklePivot = new THREE.Group();
      const dummyLed = new HorrorSurfaceMaterial();
      const initLocked = rec.variant?.isLocked ?? isBasementEntry;
      doors.set(item.id, {
        id: item.id,
        group: dummyGroup,
        col,
        row,
        isBasementEntry,
        doorPivot: dummyPivot,
        worldPos: new THREE.Vector3(rec.x, rec.y ?? 0, rec.z),
        facingAngle: rec.yaw || 0,
        isOpen: Boolean(rec.variant?.isOpen),
        targetAngle: rec.variant?.isOpen ? Math.PI * 0.48 : 0,
        currentAngle: rec.variant?.isOpen ? Math.PI * 0.48 : 0,
        isLocked: initLocked,
        lockTimer: 0,
        breachProgress: 0,
        breachRequired: difficulty === 'nightmare' ? 5.2 : 6.5,
        nextBashSoundAt: 0,
        bashShake: 0,
        padlockPivot,
        padlockShacklePivot,
        lockProgress: initLocked ? 1 : 0,
        padlockSwingVel: 0,
        lockLedMat: dummyLed,
      });
    } else if (item.type === 'cabinet') {
      const style = rec.variant?.cabinetStyle ?? 'hinged';
      const dummyGroup = new THREE.Group();
      const dummyPivot = new THREE.Group();
      const cabRec: Cabinet3D = {
        id: item.id,
        group: dummyGroup,
        style,
        doorPivot: dummyPivot,
        secondDoorPivot: dummyPivot,
        drawerPivot: dummyPivot,
        lootMesh: null,
        targetOpen: 0,
        currentOpen: 0,
        setLootType: () => {},
      };
      cabinets.set(item.id, cabRec);
    } else if (item.type === 'electrical_panel') {
      const isOpen = Boolean(rec.variant?.isOpen);
      const isCut = item.collected === true;
      electricalPanels.set(item.id, {
        id: item.id,
        group: new THREE.Group(),
        coverPivot: new THREE.Group(),
        screws: [],
        cutWireMesh: new THREE.Mesh(DUMMY_GEO, DUMMY_MAT),
        cutWireBrokenMeshes: [],
        ledMat: new HorrorSurfaceMaterial(),
        targetOpen: isOpen ? 1 : 0,
        currentOpen: isOpen ? 1 : 0,
        isCut,
      });
    } else if (item.type === 'chained_barrier') {
      const isUnlocked = Boolean(rec.variant?.isOpen);
      chainedBarriers.set(item.id, {
        id: item.id,
        group: new THREE.Group(),
        gatePivot: new THREE.Group(),
        chainGroup: new THREE.Group(),
        padlockGroup: new THREE.Group(),
        targetAngle: isUnlocked ? -1.55 : 0,
        currentAngle: isUnlocked ? -1.55 : 0,
        isUnlocked,
      });
    } else if (item.type === 'nailed_crate') {
      nailedCrates.set(item.id, {
        id: item.id,
        group: new THREE.Group(),
        plankGroup: new THREE.Group(),
        lootHolder: new THREE.Group(),
        lootMesh: null,
        isBroken: Boolean(rec.variant?.isOpen),
      });
    } else if (item.type === 'vent_grate') {
      const isOpen = Boolean(rec.variant?.isOpen);
      ventGrates.set(item.id, {
        id: item.id,
        group: new THREE.Group(),
        gratePivot: new THREE.Group(),
        screwMeshes: [],
        targetAngle: isOpen ? -1.75 : 0,
        currentAngle: isOpen ? -1.75 : 0,
        isOpen,
      });
    }
  }

  return {
    doors,
    lockers,
    cabinets,
    electricalPanels,
    chainedBarriers,
    nailedCrates,
    ventGrates,
  };
}
