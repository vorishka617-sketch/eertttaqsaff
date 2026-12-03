import type {
  CarvedWallCollider,
  SceneLayoutData,
  SceneObjectRecord,
} from '../../types/editor';
import type { InteractableItem, InteractableType } from '../../types/game';
import {
  computeArchBlockObstacleBox,
  computeSyncedObstacleBox,
  localToWorldXZ,
  recomputeDerivedAnchors,
} from '../editor/ObjectSyncEngine';
import { loadActiveSceneLayout } from '../editor/SceneLayoutStore';
import {
  BASEMENT_DOOR_COL,
  BASEMENT_DOOR_ROW,
  BASEMENT_Y,
  CELL_SIZE,
  DOOR_OPENING_WIDTH,
  MAP_COLS,
  MAP_ROWS,
  type ObstacleBox,
  RAW_MAP,
} from './MapConstants';
import {
  type CeilingLampSpot,
  type DoorCellInfo,
  type DynamicDoorCollider,
  getDoorLabel,
  getZoneNameAt as lookupZoneNameAt,
  INTERACTABLE_TYPE_SET,
  populatePatrolLampsAndSigns,
  type WallSignSpec,
} from './HospitalRooms';

export * from './MapConstants';
export * from './HospitalRooms';

export class HospitalLayout {
  public readonly grid: number[][];
  public readonly patrolPoints: { x: number; z: number }[] = [];
  public readonly ceilingLamps: CeilingLampSpot[] = [];
  public readonly doorCells: DoorCellInfo[] = [];
  public readonly doorStateMap = new Map<string, boolean>();
  public readonly wallSigns: WallSignSpec[] = [];
  public readonly staticObstacles: ObstacleBox[] = [];
  public readonly dynamicDoorColliders: DynamicDoorCollider[] = [];
  public readonly carvedWallColliders: CarvedWallCollider[] = [];
  public readonly carvedWallCollidersByCell = new Map<number, CarvedWallCollider[]>();
  public readonly carvedWallCellKeys = new Set<number>();
  public readonly passableCarvedCells = new Set<number>();
  public readonly crouchVentCellKeys = new Set<number>();
  public readonly lockedBarrierCellKeys = new Set<number>();
  public playerSpawn: { x: number; z: number; yaw?: number };
  public doctorSpawn: { x: number; z: number; yaw?: number };
  public generatorSpot: { x: number; z: number };
  public readonly basementDoorCell = { col: BASEMENT_DOOR_COL, row: BASEMENT_DOOR_ROW };

  public sceneLayout: SceneLayoutData;
  public layoutSource: 'default' | 'localStorage' | 'imported' = 'default';

  constructor(initialSceneLayout?: SceneLayoutData) {
    this.grid = [];
    const c = CELL_SIZE;
    const pSpawn = { x: 2.5 * c, z: 2.5 * c, yaw: -Math.PI / 2 };
    const dSpawn = { x: 26.5 * c, z: 8.5 * c, yaw: -Math.PI / 2 };
    this.generatorSpot = { x: 24.5 * c, z: 23.0 * c };

    for (let r = 0; r < MAP_ROWS; r++) {
      const row: number[] = [];
      const line = RAW_MAP[r];
      for (let col = 0; col < MAP_COLS; col++) {
        const ch = line[col];
        if (ch === '#') {
          row.push(1);
        } else if (ch === 'P') {
          row.push(3);
          const isBasementEntry = col === BASEMENT_DOOR_COL && r === BASEMENT_DOOR_ROW;
          const id = isBasementEntry ? 'door_basement' : `door_${col}_${r}`;
          this.doorCells.push({
            id,
            col,
            row: r,
            x: (col + 0.5) * c,
            z: (r + 0.5) * c,
            label: getDoorLabel(col, r),
            isBasementEntry,
          });
          this.doorStateMap.set(`${col},${r}`, false);
        } else {
          row.push(0);
          if (ch === 'S') {
            pSpawn.x = (col + 0.5) * c;
            pSpawn.z = (r + 0.5) * c;
          } else if (ch === 'D') {
            dSpawn.x = (col + 0.5) * c;
            dSpawn.z = (r + 0.5) * c;
          }
        }
      }
      this.grid.push(row);
    }

    this.playerSpawn = pSpawn;
    this.doctorSpawn = dSpawn;
    populatePatrolLampsAndSigns(this.patrolPoints, this.ceilingLamps, this.wallSigns);

    if (initialSceneLayout) {
      this.sceneLayout = initialSceneLayout;
      this.layoutSource = 'imported';
    } else {
      const loaded = loadActiveSceneLayout();
      this.sceneLayout = loaded.data;
      this.layoutSource = loaded.source;
    }
    if (!this.sceneLayout.subtractions) this.sceneLayout.subtractions = [];
    if (!this.sceneLayout.archBlocks) this.sceneLayout.archBlocks = [];
    if (!this.sceneLayout.surfaceMaterials) this.sceneLayout.surfaceMaterials = {};
    this.syncLayoutMetadataFromSceneData(this.sceneLayout);
  }

  public setDoorOpen(col: number, row: number, isOpen: boolean, doorId?: string): void {
    this.doorStateMap.set(`${col},${row}`, isOpen);
    if (doorId) {
      for (let i = 0; i < this.dynamicDoorColliders.length; i++) {
        if (this.dynamicDoorColliders[i].id === doorId) {
          this.dynamicDoorColliders[i].isOpen = isOpen;
          break;
        }
      }
    }
  }

  public setBarrierUnlocked(x: number, z: number, unlocked: boolean): void {
    const col = Math.floor(x / CELL_SIZE);
    const row = Math.floor(z / CELL_SIZE);
    if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return;
    const key = row * MAP_COLS + col;
    if (unlocked) {
      this.lockedBarrierCellKeys.delete(key);
    } else {
      this.lockedBarrierCellKeys.add(key);
    }
  }

  public setVentOpen(id: string, _x: number, _z: number, isOpen: boolean): void {
    const rec = this.sceneLayout.objects.find((o) => o.id === id);
    if (rec) {
      rec.variant = { ...(rec.variant ?? {}), isOpen };
      const nextBox = computeSyncedObstacleBox(rec);
      this.upsertStaticObstacle(nextBox, id);
    } else {
      const box = this.staticObstacles.find((b) => b.id === id);
      if (box) box.crouchPassable = isOpen;
    }
  }

  public setChainedBarrierOpen(id: string, x: number, z: number, isOpen: boolean): void {
    this.setBarrierUnlocked(x, z, isOpen);
    const rec = this.sceneLayout.objects.find((o) => o.id === id);
    if (rec) {
      rec.variant = { ...(rec.variant ?? {}), isOpen, isLocked: !isOpen };
      const nextBox = computeSyncedObstacleBox(rec);
      this.upsertStaticObstacle(nextBox, id);
    } else if (isOpen) {
      this.upsertStaticObstacle(null, id);
    }
  }

  public isDoorOpenAt(col: number, row: number): boolean {
    return this.doorStateMap.get(`${col},${row}`) ?? true;
  }

  public getZoneNameAt(x: number, z: number): string {
    return lookupZoneNameAt(x, z);
  }

  public applySceneLayout(
    data: SceneLayoutData,
    source: 'default' | 'localStorage' | 'imported',
  ): void {
    this.sceneLayout = data;
    if (!this.sceneLayout.subtractions) this.sceneLayout.subtractions = [];
    if (!this.sceneLayout.archBlocks) this.sceneLayout.archBlocks = [];
    this.layoutSource = source;
    this.syncLayoutMetadataFromSceneData(data);
  }

  public applyBakedCsgColliders(
    colliders: CarvedWallCollider[],
    carvedCells: Set<number>,
    passableCells: Set<number>,
  ): void {
    this.carvedWallColliders.length = 0;
    this.carvedWallColliders.push(...colliders);
    this.carvedWallCollidersByCell.clear();
    for (let i = 0; i < colliders.length; i++) {
      const col = colliders[i];
      const key = col.row * MAP_COLS + col.col;
      let list = this.carvedWallCollidersByCell.get(key);
      if (!list) {
        list = [];
        this.carvedWallCollidersByCell.set(key, list);
      }
      list.push(col);
    }
    this.carvedWallCellKeys.clear();
    for (const k of carvedCells) this.carvedWallCellKeys.add(k);
    this.passableCarvedCells.clear();
    for (const k of passableCells) this.passableCarvedCells.add(k);
  }

  public syncLayoutMetadataFromSceneData(data: SceneLayoutData): void {
    const patrols: { x: number; z: number }[] = [];
    this.crouchVentCellKeys.clear();
    this.lockedBarrierCellKeys.clear();
    for (const rec of data.objects) {
      if (rec.type === 'player_spawn') {
        this.playerSpawn = { x: rec.x, z: rec.z, yaw: rec.yaw };
      } else if (rec.type === 'doctor_spawn') {
        this.doctorSpawn = { x: rec.x, z: rec.z, yaw: rec.yaw };
      } else if (rec.type === 'patrol_point') {
        patrols.push({ x: rec.x, z: rec.z });
      } else if (rec.type === 'generator_power') {
        this.generatorSpot = { x: rec.x, z: rec.z };
      } else if (rec.type === 'vent_grate') {
        const col = Math.floor(rec.x / CELL_SIZE);
        const row = Math.floor(rec.z / CELL_SIZE);
        if (col >= 0 && col < MAP_COLS && row >= 0 && row < MAP_ROWS) {
          this.crouchVentCellKeys.add(row * MAP_COLS + col);
        }
      } else if (rec.type === 'chained_barrier' && !(rec.variant?.isOpen ?? false)) {
        const col = Math.floor(rec.x / CELL_SIZE);
        const row = Math.floor(rec.z / CELL_SIZE);
        if (col >= 0 && col < MAP_COLS && row >= 0 && row < MAP_ROWS) {
          this.lockedBarrierCellKeys.add(row * MAP_COLS + col);
        }
      }
    }
    if (patrols.length > 0) {
      this.patrolPoints.length = 0;
      this.patrolPoints.push(...patrols);
    }
  }

  public upsertStaticObstacle(box: ObstacleBox | null, removeId?: string): void {
    const id = box?.id ?? removeId;
    if (!id) return;
    const idx = this.staticObstacles.findIndex((b) => b.id === id);
    if (!box) {
      if (idx !== -1) this.staticObstacles.splice(idx, 1);
      return;
    }
    if (idx !== -1) {
      this.staticObstacles[idx] = box;
    } else {
      this.staticObstacles.push(box);
    }
  }

  public upsertDynamicDoorCollider(rec: SceneObjectRecord, isOpen: boolean): void {
    if (rec.type !== 'door' && rec.type !== 'basement_door') return;
    const sx = Math.max(0.1, rec.scale?.x ?? 1);
    const sz = Math.max(0.1, rec.scale?.z ?? 1);
    const halfW = (DOOR_OPENING_WIDTH * 0.5) * sx;
    const halfD = 0.12 * sz;
    const idx = this.dynamicDoorColliders.findIndex((d) => d.id === rec.id);
    const entry: DynamicDoorCollider = {
      id: rec.id,
      cx: rec.x,
      cz: rec.z,
      halfW,
      halfD,
      yaw: rec.yaw || 0,
      isOpen,
    };
    if (idx !== -1) {
      this.dynamicDoorColliders[idx] = entry;
    } else {
      this.dynamicDoorColliders.push(entry);
    }
  }

  public removeDynamicDoorCollider(id: string): void {
    const idx = this.dynamicDoorColliders.findIndex((d) => d.id === id);
    if (idx !== -1) this.dynamicDoorColliders.splice(idx, 1);
  }

  public recordToInteractableItem(rec: SceneObjectRecord): InteractableItem | null {
    if (!INTERACTABLE_TYPE_SET.has(rec.type)) return null;
    const isInspectableDecor =
      rec.type === 'decor' && Boolean(rec.variant?.inspectText?.trim());
    if (rec.kind !== 'interactable' && !isInspectableDecor) return null;
    if (rec.type === 'decor' && !isInspectableDecor) return null;
    return {
      id: rec.id,
      type: rec.type as InteractableType,
      label: rec.label,
      sublabel: isInspectableDecor
        ? rec.variant?.inspectText?.trim()
        : rec.sublabel,
      x: rec.x,
      y: rec.y,
      z: rec.z,
      facingAngle: rec.yaw,
      collected: false,
      isOpen: rec.variant?.isOpen ?? false,
      isLocked: rec.variant?.isLocked ?? rec.type === 'basement_door',
      lootType: rec.variant?.lootType,
      noteTitle: isInspectableDecor
        ? (rec.variant?.inspectTitle?.trim() || rec.label)
        : rec.variant?.noteTitle,
      noteAuthor: rec.variant?.noteAuthor,
      noteBody: isInspectableDecor
        ? rec.variant?.inspectText?.trim()
        : rec.variant?.noteBody,
    };
  }

  public createInitialInteractables(): InteractableItem[] {
    this.staticObstacles.length = 0;
    this.dynamicDoorColliders.length = 0;
    this.syncLayoutMetadataFromSceneData(this.sceneLayout);

    const items: InteractableItem[] = [];
    let hasGeneratorLights = false;
    let hasSafeKey = false;
    let hasBasementKey = false;
    let hasMasterKey = false;
    let genRec: SceneObjectRecord | null = null;
    let morgueRec: SceneObjectRecord | null = null;

    for (const rec of this.sceneLayout.objects) {
      rec.anchors = recomputeDerivedAnchors(rec);

      const box = computeSyncedObstacleBox(rec);
      if (box) this.staticObstacles.push(box);

      if (rec.type === 'vent_grate') {
        const yaw = rec.yaw || 0;
        const sx = Math.max(0.1, rec.scale?.x ?? 1);
        const sz = Math.max(0.1, rec.scale?.z ?? 1);
        for (const [suffix, lx] of [
          ['jambL', -1.12 * sx],
          ['jambR', 1.12 * sx],
        ] as const) {
          const halfW = 0.38 * sx;
          const halfD = 1.48 * sz;
          const center = localToWorldXZ(rec.x, rec.z, yaw, lx, 0);
          const absCos = Math.abs(Math.cos(yaw));
          const absSin = Math.abs(Math.sin(yaw));
          const aabbHalfW = halfW * absCos + halfD * absSin;
          const aabbHalfD = halfW * absSin + halfD * absCos;
          this.staticObstacles.push({
            id: `vent_${rec.id}_${suffix}`,
            minX: center.x - aabbHalfW,
            maxX: center.x + aabbHalfW,
            minZ: center.z - aabbHalfD,
            maxZ: center.z + aabbHalfD,
            crouchPassable: false,
            cx: center.x,
            cz: center.z,
            halfW,
            halfD,
            yaw,
          });
        }
      }

      if (rec.type === 'door' || rec.type === 'basement_door') {
        this.upsertDynamicDoorCollider(rec, Boolean(rec.variant?.isOpen));
      }

      if (rec.type === 'generator_power') genRec = rec;
      if (rec.type === 'morgue_glass') morgueRec = rec;
      if (rec.type === 'generator_lights') hasGeneratorLights = true;
      if (rec.type === 'safe_key') hasSafeKey = true;
      if (rec.type === 'basement_key') hasBasementKey = true;
      if (rec.type === 'master_key') hasMasterKey = true;

      const item = this.recordToInteractableItem(rec);
      if (item) items.push(item);
    }

    for (const arch of this.sceneLayout.archBlocks ?? []) {
      const archBox = computeArchBlockObstacleBox(arch);
      if (archBox) this.staticObstacles.push(archBox);
    }

    if (!hasGeneratorLights) {
      const btnPt = genRec?.anchors.buttonLightsPoint ?? {
        x: this.generatorSpot.x + 0.52,
        y: BASEMENT_Y + 0.9,
        z: this.generatorSpot.z - 0.35,
      };
      items.push({
        id: 'gen_btn_lights',
        type: 'generator_lights',
        label: 'Генератор · Кнопка Б (Свет)',
        sublabel: 'Вырубить свет во всём здании (~60с тьмы)',
        x: btnPt.x,
        y: genRec?.y ?? BASEMENT_Y,
        z: btnPt.z,
        facingAngle: genRec?.yaw ?? 0,
      });
    }

    if (!hasSafeKey) {
      items.push({
        id: 'item_safe_key',
        type: 'safe_key',
        label: 'Ключ от сейфа',
        sublabel: 'Открывает сейф в подвале',
        x: morgueRec?.x ?? 4.1,
        y: morgueRec?.y ?? 0,
        z: morgueRec?.z ?? 34.85,
        collected: true,
      });
    }
    if (!hasBasementKey) {
      items.push({
        id: 'item_basement_key',
        type: 'basement_key',
        label: 'Ключ от подвала',
        sublabel: 'Открывает дверь в подвал (-3.4м)',
        x: -100,
        y: 0,
        z: -100,
        collected: true,
      });
    }
    if (!hasMasterKey) {
      items.push({
        id: 'item_master_key',
        type: 'master_key',
        label: 'Мастер-ключ Главной двери',
        sublabel: 'Открывает Главную дверь!',
        x: -100,
        y: BASEMENT_Y,
        z: -100,
        collected: true,
      });
    }

    return items;
  }
}
