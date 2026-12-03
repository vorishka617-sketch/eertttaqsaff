import type { SceneSubtractionRecord } from '../../../types/editor';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PolyFace {
  normal: Vec3;
  verts: Vec3[];
}

export interface PolySolid {
  faces: PolyFace[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface PlaneEq {
  nx: number;
  ny: number;
  nz: number;
  d: number; // inside if nx*x + ny*y + nz*z <= d
}

export interface ObbSubtractionPlanes {
  sub: SceneSubtractionRecord;
  planes: PlaneEq[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export type CsgUvMode =
  | 'wall'
  | 'upper_floor'
  | 'upper_ceil'
  | 'basement_floor'
  | 'basement_ceil';

const EPS = 1e-4;

function computeSolidBounds(faces: PolyFace[]): Omit<PolySolid, 'faces'> {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < faces.length; i++) {
    const verts = faces[i].verts;
    for (let j = 0; j < verts.length; j++) {
      const v = verts[j];
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
      if (v.z < minZ) minZ = v.z;
      if (v.z > maxZ) maxZ = v.z;
    }
  }
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

export function createBoxPolySolid(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
): PolySolid {
  const faces: PolyFace[] = [
    {
      normal: { x: 1, y: 0, z: 0 },
      verts: [
        { x: maxX, y: minY, z: maxZ },
        { x: maxX, y: minY, z: minZ },
        { x: maxX, y: maxY, z: minZ },
        { x: maxX, y: maxY, z: maxZ },
      ],
    },
    {
      normal: { x: -1, y: 0, z: 0 },
      verts: [
        { x: minX, y: minY, z: minZ },
        { x: minX, y: minY, z: maxZ },
        { x: minX, y: maxY, z: maxZ },
        { x: minX, y: maxY, z: minZ },
      ],
    },
    {
      normal: { x: 0, y: 1, z: 0 },
      verts: [
        { x: minX, y: maxY, z: maxZ },
        { x: maxX, y: maxY, z: maxZ },
        { x: maxX, y: maxY, z: minZ },
        { x: minX, y: maxY, z: minZ },
      ],
    },
    {
      normal: { x: 0, y: -1, z: 0 },
      verts: [
        { x: minX, y: minY, z: minZ },
        { x: maxX, y: minY, z: minZ },
        { x: maxX, y: minY, z: maxZ },
        { x: minX, y: minY, z: maxZ },
      ],
    },
    {
      normal: { x: 0, y: 0, z: 1 },
      verts: [
        { x: minX, y: minY, z: maxZ },
        { x: maxX, y: minY, z: maxZ },
        { x: maxX, y: maxY, z: maxZ },
        { x: minX, y: maxY, z: maxZ },
      ],
    },
    {
      normal: { x: 0, y: 0, z: -1 },
      verts: [
        { x: maxX, y: minY, z: minZ },
        { x: minX, y: minY, z: minZ },
        { x: minX, y: maxY, z: minZ },
        { x: maxX, y: maxY, z: minZ },
      ],
    },
  ];
  return { faces, minX, maxX, minY, maxY, minZ, maxZ };
}

export function computeSubtractionObbPlanes(
  sub: SceneSubtractionRecord,
): ObbSubtractionPlanes {
  const hw = Math.max(0.05, sub.sizeX * 0.5);
  const hh = Math.max(0.05, sub.sizeY);
  const hd = Math.max(0.05, sub.sizeZ * 0.5);
  const yaw = sub.yaw || 0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);

  // Three.js rotation.y = yaw: local +X = (c, 0, -s), local +Z = (s, 0, c)
  const axX = c;
  const axZ = -s;
  const azX = s;
  const azZ = c;

  const dotX = axX * sub.x + axZ * sub.z;
  const dotZ = azX * sub.x + azZ * sub.z;

  const minY = sub.y;
  const maxY = sub.y + hh;

  const planes: PlaneEq[] = [
    { nx: axX, ny: 0, nz: axZ, d: dotX + hw },
    { nx: -axX, ny: 0, nz: -axZ, d: -dotX + hw },
    { nx: azX, ny: 0, nz: azZ, d: dotZ + hd },
    { nx: -azX, ny: 0, nz: -azZ, d: -dotZ + hd },
    { nx: 0, ny: 1, nz: 0, d: maxY },
    { nx: 0, ny: -1, nz: 0, d: -minY },
  ];

  const extX = Math.abs(axX) * hw + Math.abs(azX) * hd;
  const extZ = Math.abs(axZ) * hw + Math.abs(azZ) * hd;

  return {
    sub,
    planes,
    minX: sub.x - extX,
    maxX: sub.x + extX,
    minY,
    maxY,
    minZ: sub.z - extZ,
    maxZ: sub.z + extZ,
  };
}

function dedupeConsecutiveVerts(verts: Vec3[]): Vec3[] {
  if (verts.length <= 1) return verts;
  const out: Vec3[] = [];
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    if (out.length === 0) {
      out.push(a);
    } else {
      const b = out[out.length - 1];
      if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 1e-5) {
        out.push(a);
      }
    }
  }
  if (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z) <= 1e-5) {
      out.pop();
    }
  }
  return out;
}

function buildCapFace(rawPts: Vec3[], normal: Vec3): PolyFace | null {
  const pts: Vec3[] = [];
  for (let i = 0; i < rawPts.length; i++) {
    const p = rawPts[i];
    let dup = false;
    for (let j = 0; j < pts.length; j++) {
      const q = pts[j];
      if (Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 2e-4) {
        dup = true;
        break;
      }
    }
    if (!dup) pts.push(p);
  }
  if (pts.length < 3) return null;

  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < pts.length; i++) {
    cx += pts[i].x;
    cy += pts[i].y;
    cz += pts[i].z;
  }
  cx /= pts.length;
  cy /= pts.length;
  cz /= pts.length;

  const ref =
    Math.abs(normal.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let ux = ref.y * normal.z - ref.z * normal.y;
  let uy = ref.z * normal.x - ref.x * normal.z;
  let uz = ref.x * normal.y - ref.y * normal.x;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;

  const vx = normal.y * uz - normal.z * uy;
  const vy = normal.z * ux - normal.x * uz;
  const vz = normal.x * uy - normal.y * ux;

  const withAngles = pts.map((p) => {
    const rx = p.x - cx;
    const ry = p.y - cy;
    const rz = p.z - cz;
    const u = rx * ux + ry * uy + rz * uz;
    const v = rx * vx + ry * vy + rz * vz;
    return { p, ang: Math.atan2(v, u) };
  });
  withAngles.sort((a, b) => a.ang - b.ang);

  return {
    normal: { ...normal },
    verts: withAngles.map((item) => item.p),
  };
}

function isValidSolid(solid: PolySolid): boolean {
  if (solid.faces.length < 4) return false;
  return (
    solid.maxX - solid.minX > 0.005 &&
    solid.maxY - solid.minY > 0.005 &&
    solid.maxZ - solid.minZ > 0.005
  );
}

/**
 * Splits a convex PolySolid by plane (n·p <= d is "inside", n·p >= d is "outside").
 */
export function splitPolySolidByPlane(
  solid: PolySolid,
  plane: PlaneEq,
): { inside: PolySolid | null; outside: PolySolid | null } {
  const { nx, ny, nz, d } = plane;

  let anyPos = false;
  let anyNeg = false;
  for (let i = 0; i < solid.faces.length; i++) {
    const verts = solid.faces[i].verts;
    for (let j = 0; j < verts.length; j++) {
      const v = verts[j];
      const dist = nx * v.x + ny * v.y + nz * v.z - d;
      if (dist > EPS) anyPos = true;
      else if (dist < -EPS) anyNeg = true;
    }
    if (anyPos && anyNeg) break;
  }

  if (!anyPos) return { inside: solid, outside: null };
  if (!anyNeg) return { inside: null, outside: solid };

  const insideFaces: PolyFace[] = [];
  const outsideFaces: PolyFace[] = [];
  const capPoints: Vec3[] = [];

  for (let f = 0; f < solid.faces.length; f++) {
    const face = solid.faces[f];
    const verts = face.verts;
    const n = verts.length;
    if (n < 3) continue;

    const inVerts: Vec3[] = [];
    const outVerts: Vec3[] = [];

    for (let i = 0; i < n; i++) {
      const a = verts[i];
      const b = verts[(i + 1) % n];
      const da = nx * a.x + ny * a.y + nz * a.z - d;
      const db = nx * b.x + ny * b.y + nz * b.z - d;

      const aIn = da <= EPS;
      const bIn = db <= EPS;
      const aOut = da >= -EPS;

      if (aIn) inVerts.push(a);
      if (aOut) outVerts.push(a);

      if (Math.abs(da) <= EPS) {
        capPoints.push(a);
      }

      if ((da > EPS && db < -EPS) || (da < -EPS && db > EPS)) {
        const t = da / (da - db);
        const ix = a.x + (b.x - a.x) * t;
        const iy = a.y + (b.y - a.y) * t;
        const iz = a.z + (b.z - a.z) * t;
        const inter = { x: ix, y: iy, z: iz };
        inVerts.push(inter);
        outVerts.push(inter);
        capPoints.push(inter);
      } else if (bIn && !aIn && Math.abs(db) <= EPS) {
        capPoints.push(b);
      }
    }

    const cleanIn = dedupeConsecutiveVerts(inVerts);
    if (cleanIn.length >= 3) {
      insideFaces.push({ normal: { ...face.normal }, verts: cleanIn });
    }
    const cleanOut = dedupeConsecutiveVerts(outVerts);
    if (cleanOut.length >= 3) {
      outsideFaces.push({ normal: { ...face.normal }, verts: cleanOut });
    }
  }

  let insideSolid: PolySolid | null = null;
  if (insideFaces.length >= 3) {
    const capIn = buildCapFace(capPoints, { x: nx, y: ny, z: nz });
    if (capIn) insideFaces.push(capIn);
    const boundsIn = computeSolidBounds(insideFaces);
    const candidate = { faces: insideFaces, ...boundsIn };
    if (isValidSolid(candidate)) insideSolid = candidate;
  }

  let outsideSolid: PolySolid | null = null;
  if (outsideFaces.length >= 3) {
    const capOut = buildCapFace(capPoints, { x: -nx, y: -ny, z: -nz });
    if (capOut) outsideFaces.push(capOut);
    const boundsOut = computeSolidBounds(outsideFaces);
    const candidate = { faces: outsideFaces, ...boundsOut };
    if (isValidSolid(candidate)) outsideSolid = candidate;
  }

  return { inside: insideSolid, outside: outsideSolid };
}

export function subtractObbFromSolids(
  solids: PolySolid[],
  obb: ObbSubtractionPlanes,
): PolySolid[] {
  const result: PolySolid[] = [];

  for (let sIdx = 0; sIdx < solids.length; sIdx++) {
    const solid = solids[sIdx];
    if (
      solid.maxX <= obb.minX + EPS ||
      solid.minX >= obb.maxX - EPS ||
      solid.maxY <= obb.minY + EPS ||
      solid.minY >= obb.maxY - EPS ||
      solid.maxZ <= obb.minZ + EPS ||
      solid.minZ >= obb.maxZ - EPS
    ) {
      result.push(solid);
      continue;
    }

    let current: PolySolid | null = solid;
    const kept: PolySolid[] = [];
    for (let pIdx = 0; pIdx < obb.planes.length; pIdx++) {
      if (!current) break;
      const { inside, outside } = splitPolySolidByPlane(current, obb.planes[pIdx]);
      if (outside) kept.push(outside);
      current = inside;
    }
    for (let k = 0; k < kept.length; k++) {
      result.push(kept[k]);
    }
  }

  return result;
}
