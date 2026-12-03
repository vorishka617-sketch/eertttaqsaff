import type {
  SceneAnchorsSpec,
  SceneArchBlockRecord,
  SceneObjectRecord,
  SceneObjectType,
  SceneVariantSpec,
} from '../../../types/editor';
import {
  CELL_SIZE,
  DOOR_OPENING_WIDTH,
  getFloorHeightAt,
  MAP_COLS,
  MAP_ROWS,
  type ObstacleBox,
} from '../../map/MapConstants';
import { getTypeDefaultMeta } from './ObjectTypeDefaults';
import {
  getBedVariantMeta,
  getCabinetVariantMeta,
  getDecorVariantMeta,
  localToWorldXZ,
  r3,
} from './ObjectVariantSpecs';

export function recomputeDerivedAnchors(rec: SceneObjectRecord): SceneAnchorsSpec {
  const sx = rec.scale?.x ?? 1;
  const sy = rec.scale?.y ?? 1;
  const sz = rec.scale?.z ?? 1;
  const yaw = rec.yaw || 0;
  const baseY = rec.y ?? 0;

  if (rec.type === 'locker') {
    const lDoorW = (1.04 - 0.1) * sx;
    const lh = 2.15 * sy;
    const ld = 0.84 * sz;
    const front = localToWorldXZ(rec.x, rec.z, yaw, 0, 0.92 * sz);
    const inside = localToWorldXZ(rec.x, rec.z, yaw, 0, -0.08 * sz);
    const exit = localToWorldXZ(rec.x, rec.z, yaw, 0, 1.15 * sz);
    const docOpen = localToWorldXZ(rec.x, rec.z, yaw, 0, 1.18 * sz);
    return {
      hingeOffset: { x: r3(-lDoorW * 0.5), y: r3(lh * 0.5), z: r3(ld * 0.5 - 0.02 * sz) },
      enterFrontPoint: { x: front.x, y: r3(baseY), z: front.z },
      enterInsidePoint: { x: inside.x, y: r3(baseY + 1.6 * sy), z: inside.z },
      exitPoint: { x: exit.x, y: r3(baseY), z: exit.z },
      doctorOpenPoint: { x: docOpen.x, y: r3(baseY), z: docOpen.z },
    };
  }

  if (rec.type === 'door' || rec.type === 'basement_door') {
    const halfDoor = ((DOOR_OPENING_WIDTH - 0.04) * 0.5) * sx;
    const hingeW = localToWorldXZ(rec.x, rec.z, yaw, -halfDoor, 0);
    return {
      hingeOffset: { x: r3(-halfDoor), y: r3(1.18 * sy), z: 0 },
      hingeWorld: { x: hingeW.x, y: r3(baseY + 1.18 * sy), z: hingeW.z },
    };
  }

  if (rec.type === 'cabinet') {
    const st = rec.variant?.cabinetStyle ?? 'hinged';
    if (st === 'tall') {
      return { hingeOffset: { x: r3(-0.46 * sx), y: r3(1.025 * sy), z: r3(0.25 * sz) } };
    }
    if (st === 'wall_med') {
      return { hingeOffset: { x: r3(-0.29 * sx), y: r3(0.41 * sy), z: r3(0.11 * sz) } };
    }
    if (st === 'double_door') {
      return { hingeOffset: { x: r3(-0.55 * sx), y: r3(0.95 * sy), z: r3(0.27 * sz) } };
    }
    if (st === 'pedestal') {
      return { hingeOffset: { x: r3(-0.23 * sx), y: r3(0.75 * sy), z: r3(0.24 * sz) } };
    }
    return { hingeOffset: { x: r3(-0.35 * sx), y: r3(0.46 * sy), z: r3(0.27 * sz) } };
  }

  if (rec.type === 'morgue_glass') {
    const smash = localToWorldXZ(rec.x, rec.z, yaw, 0, 0.85 * sz);
    return {
      smashPoint: { x: smash.x, y: r3(baseY), z: smash.z },
      keyInsidePoint: { x: r3(rec.x), y: r3(baseY + 1.24 * sy), z: r3(rec.z) },
    };
  }

  if (rec.type === 'safe_box') {
    const hingeW = localToWorldXZ(rec.x, rec.z, yaw, -0.41 * sx, -0.4 * sz);
    return {
      hingeOffset: { x: r3(-0.41 * sx), y: r3(0.59 * sy), z: r3(-0.4 * sz) },
      hingeWorld: { x: hingeW.x, y: r3(baseY + 0.59 * sy), z: hingeW.z },
      keyInsidePoint: { x: r3(rec.x), y: r3(baseY + 0.45 * sy), z: r3(rec.z) },
    };
  }

  if (rec.type === 'generator_power') {
    const btnA = localToWorldXZ(rec.x, rec.z, yaw, -0.52 * sx, -0.35 * sz);
    const btnB = localToWorldXZ(rec.x, rec.z, yaw, 0.52 * sx, -0.35 * sz);
    return {
      buttonPowerPoint: { x: btnA.x, y: r3(baseY + 0.9 * sy), z: btnA.z },
      buttonLightsPoint: { x: btnB.x, y: r3(baseY + 0.9 * sy), z: btnB.z },
    };
  }

  if (rec.type === 'exit') {
    const hingeW = localToWorldXZ(rec.x, rec.z, yaw, -1.175 * sx, 0);
    const escStart = localToWorldXZ(rec.x, rec.z, yaw, 0, -1.86 * sz);
    const escEnd = localToWorldXZ(rec.x, rec.z, yaw, 0, 5.94 * sz);
    return {
      hingeOffset: { x: r3(-1.175 * sx), y: 0, z: 0 },
      hingeWorld: { x: hingeW.x, y: r3(baseY), z: hingeW.z },
      escapeStartPoint: { x: escStart.x, y: r3(baseY), z: escStart.z },
      escapeEndPoint: { x: escEnd.x, y: r3(baseY), z: escEnd.z },
    };
  }

  if (rec.type === 'chained_barrier') {
    const hingeW = localToWorldXZ(rec.x, rec.z, yaw, -1.32 * sx, 0);
    return {
      hingeOffset: { x: r3(-1.32 * sx), y: r3(1.25 * sy), z: 0 },
      hingeWorld: { x: hingeW.x, y: r3(baseY + 1.25 * sy), z: hingeW.z },
    };
  }

  if (rec.type === 'vent_grate') {
    const hingeW = localToWorldXZ(rec.x, rec.z, yaw, -0.62 * sx, 0);
    return {
      hingeOffset: { x: r3(-0.62 * sx), y: r3(0.55 * sy), z: 0 },
      hingeWorld: { x: hingeW.x, y: r3(baseY + 0.55 * sy), z: hingeW.z },
    };
  }

  if (rec.type === 'electrical_panel') {
    return {
      hingeOffset: { x: r3(-0.34 * sx), y: r3(1.38 * sy), z: r3(0.11 * sz) },
    };
  }

  return {};
}

export function computeSyncedObstacleBox(rec: SceneObjectRecord): ObstacleBox | null {
  if (!rec.collider.enabled) return null;
  if (rec.type === 'door' || rec.type === 'basement_door') return null;
  if (rec.type === 'chained_barrier' && rec.variant?.isOpen) return null;

  const sx = Math.max(0.1, rec.scale?.x ?? 1);
  const sz = Math.max(0.1, rec.scale?.z ?? 1);
  const halfW = Math.max(0.05, rec.collider.halfW * (rec.collider.autoSync ? sx : 1));
  const halfD = Math.max(0.05, rec.collider.halfD * (rec.collider.autoSync ? sz : 1));
  const yaw = rec.yaw || 0;
  const center = localToWorldXZ(
    rec.x,
    rec.z,
    yaw,
    rec.collider.offsetX * sx,
    rec.collider.offsetZ * sz,
  );
  const absCos = Math.abs(Math.cos(yaw));
  const absSin = Math.abs(Math.sin(yaw));
  const aabbHalfW = halfW * absCos + halfD * absSin;
  const aabbHalfD = halfW * absSin + halfD * absCos;

  const boxId = rec.type === 'generator_power' ? 'generator_unit' : rec.id;

  return {
    id: boxId,
    minX: center.x - aabbHalfW,
    maxX: center.x + aabbHalfW,
    minZ: center.z - aabbHalfD,
    maxZ: center.z + aabbHalfD,
    exemptWhenHiding: rec.collider.exemptWhenHiding,
    crouchPassable: rec.type === 'vent_grate' && Boolean(rec.variant?.isOpen),
    cx: center.x,
    cz: center.z,
    halfW,
    halfD,
    yaw,
  };
}

export function computeArchBlockObstacleBox(arch: SceneArchBlockRecord): ObstacleBox | null {
  if (!arch.collide || arch.group !== 'wall') return null;
  const halfW = Math.max(0.05, arch.sizeX * 0.5);
  const halfD = Math.max(0.05, arch.sizeZ * 0.5);
  const yaw = arch.yaw || 0;
  const absCos = Math.abs(Math.cos(yaw));
  const absSin = Math.abs(Math.sin(yaw));
  const aabbHalfW = halfW * absCos + halfD * absSin;
  const aabbHalfD = halfW * absSin + halfD * absCos;
  return {
    id: `arch_${arch.id}`,
    minX: arch.x - aabbHalfW,
    maxX: arch.x + aabbHalfW,
    minZ: arch.z - aabbHalfD,
    maxZ: arch.z + aabbHalfD,
    cx: arch.x,
    cz: arch.z,
    halfW,
    halfD,
    yaw,
  };
}

export function snapValue(val: number, step: number | null): number {
  if (!step || step <= 0) return val;
  return Math.round(val / step) * step;
}

export function snapAngleRad(yaw: number, stepDeg: number | null): number {
  if (!stepDeg || stepDeg <= 0) return yaw;
  const stepRad = (stepDeg * Math.PI) / 180;
  return Math.round(yaw / stepRad) * stepRad;
}

export function computeFloorSnapY(rec: SceneObjectRecord): number {
  const baseFloor = getFloorHeightAt(rec.x, rec.z);
  if (rec.type === 'eye') return baseFloor + 1.55;
  if (rec.type === 'hospital_map') return baseFloor + 1.62;
  if (rec.type === 'cabinet' && rec.variant?.cabinetStyle === 'wall_med') {
    return baseFloor + 1.35;
  }
  return baseFloor;
}

export function computeNearestWallSnap(
  rec: SceneObjectRecord,
  grid: number[][],
): { x: number; z: number; yaw: number } | null {
  const col = Math.floor(rec.x / CELL_SIZE);
  const row = Math.floor(rec.z / CELL_SIZE);
  const sx = Math.max(0.1, rec.scale?.x ?? 1);
  const sz = Math.max(0.1, rec.scale?.z ?? 1);
  const pad = Math.max(0.05, rec.collider.halfD * sz) + 0.03;

  let bestDist = 2.6;
  let best: { x: number; z: number; yaw: number } | null = null;

  const isWall = (c: number, r: number) =>
    r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS || grid[r][c] === 1;

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nc = col + dc;
      const nr = row + dr;
      if (!isWall(nc, nr)) continue;

      const left = nc * CELL_SIZE;
      const right = (nc + 1) * CELL_SIZE;
      const top = nr * CELL_SIZE;
      const bottom = (nr + 1) * CELL_SIZE;

      if (!isWall(nc, nr + 1) && rec.x >= left - 0.5 && rec.x <= right + 0.5) {
        const d = Math.abs(rec.z - bottom);
        if (d < bestDist) {
          bestDist = d;
          best = { x: Math.max(left + 0.35, Math.min(right - 0.35, rec.x)), z: bottom + pad, yaw: 0 };
        }
      }
      if (!isWall(nc, nr - 1) && rec.x >= left - 0.5 && rec.x <= right + 0.5) {
        const d = Math.abs(top - rec.z);
        if (d < bestDist) {
          bestDist = d;
          best = { x: Math.max(left + 0.35, Math.min(right - 0.35, rec.x)), z: top - pad, yaw: Math.PI };
        }
      }
      if (!isWall(nc + 1, nr) && rec.z >= top - 0.5 && rec.z <= bottom + 0.5) {
        const d = Math.abs(rec.x - right);
        if (d < bestDist) {
          bestDist = d;
          best = { x: right + pad, z: Math.max(top + 0.35, Math.min(bottom - 0.35, rec.z)), yaw: Math.PI / 2 };
        }
      }
      if (!isWall(nc - 1, nr) && rec.z >= top - 0.5 && rec.z <= bottom + 0.5) {
        const d = Math.abs(left - rec.x);
        if (d < bestDist) {
          bestDist = d;
          best = { x: left - pad, z: Math.max(top + 0.35, Math.min(bottom - 0.35, rec.z)), yaw: -Math.PI / 2 };
        }
      }
    }
  }
  void sx;
  return best;
}

export function createObjectFromTemplate(
  type: SceneObjectType,
  id: string,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  variantOverride?: SceneVariantSpec,
): SceneObjectRecord {
  const meta = getTypeDefaultMeta(type);
  const mergedVariant =
    meta.variant || variantOverride
      ? { ...(meta.variant ?? {}), ...(variantOverride ?? {}) }
      : undefined;

  let label = meta.label;
  let collider = { ...meta.collider };
  let trigger = { ...meta.trigger };

  if (type === 'bed' && mergedVariant?.bedStyle) {
    const bm = getBedVariantMeta(mergedVariant.bedStyle);
    label = bm.label;
    collider = { ...bm.collider };
    trigger = { ...bm.trigger };
  } else if (type === 'cabinet' && mergedVariant?.cabinetStyle) {
    const cm = getCabinetVariantMeta(mergedVariant.cabinetStyle);
    label = cm.label;
    collider = { ...cm.collider };
    trigger = { ...cm.trigger };
  } else if (type === 'decor' && mergedVariant?.decorStyle) {
    const dm = getDecorVariantMeta(mergedVariant.decorStyle);
    label = dm.label;
    collider = { ...dm.collider };
    trigger = { ...dm.trigger };
  }

  const rec: SceneObjectRecord = {
    id,
    kind: meta.kind,
    type,
    label,
    sublabel: meta.sublabel,
    x: r3(x),
    y: r3(y),
    z: r3(z),
    yaw: r3(yaw),
    scale: { x: 1, y: 1, z: 1 },
    variant: mergedVariant,
    collider,
    trigger,
    anchors: {},
  };
  if (type === 'cabinet' && mergedVariant?.cabinetStyle === 'wall_med') {
    rec.y = r3(getFloorHeightAt(x, z) + 1.35);
  }
  rec.anchors = recomputeDerivedAnchors(rec);
  return rec;
}
