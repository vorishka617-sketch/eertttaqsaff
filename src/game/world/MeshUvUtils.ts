import * as THREE from 'three';

/**
 * Projects box UVs using real-world metric coordinates so every face keeps 1:1 texel proportions
 * with square 1024x1024 textures (no stretching on thin stiles, caps, planks, or furniture parts).
 */
export function applyMetricBoxUVs(
  geo: THREE.BufferGeometry,
  tileMeters = 1.0,
): THREE.BufferGeometry {
  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  const uvAttr = geo.getAttribute('uv');
  if (!posAttr || !normAttr || !uvAttr) return geo;

  const invTile = 1 / Math.max(0.05, tileMeters);
  for (let i = 0; i < uvAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);

    let u = 0;
    let v = 0;
    if (Math.abs(nx) > 0.5) {
      u = (nx > 0 ? -pz : pz) * invTile;
      v = py * invTile;
    } else if (Math.abs(ny) > 0.5) {
      u = px * invTile;
      v = (ny > 0 ? -pz : pz) * invTile;
    } else {
      u = (nz >= 0 ? px : -px) * invTile;
      v = py * invTile;
    }
    uvAttr.setXY(i, u + 0.5, v + 0.5);
  }
  uvAttr.needsUpdate = true;
  return geo;
}

/**
 * Projects front/back (+Z / -Z) faces of a door-leaf sub-mesh into unified [0..1] leaf coordinates
 * centered at (0, 0) in full-leaf space, while keeping thickness edges tiled at 1:1 metric scale.
 */
export function applyDoorLeafPartUVs(
  geo: THREE.BufferGeometry,
  offsetX: number,
  offsetY: number,
  leafW: number,
  leafH: number,
  edgeTileMeters = 1.2,
): THREE.BufferGeometry {
  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  const uvAttr = geo.getAttribute('uv');
  if (!posAttr || !normAttr || !uvAttr) return geo;

  const invW = 1 / Math.max(0.05, leafW);
  const invH = 1 / Math.max(0.05, leafH);
  const invEdge = 1 / Math.max(0.05, edgeTileMeters);

  for (let i = 0; i < uvAttr.count; i++) {
    const wx = posAttr.getX(i) + offsetX;
    const wy = posAttr.getY(i) + offsetY;
    const wz = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);

    if (Math.abs(nz) > 0.5) {
      const u = nz > 0 ? (wx + leafW * 0.5) * invW : (leafW * 0.5 - wx) * invW;
      const v = (wy + leafH * 0.5) * invH;
      uvAttr.setXY(i, u, v);
    } else if (Math.abs(nx) > 0.5) {
      const u = (nx > 0 ? -wz : wz) * invEdge + 0.5;
      const v = (wy + leafH * 0.5) * invH;
      uvAttr.setXY(i, u, v);
    } else {
      const u = (wx + leafW * 0.5) * invW;
      const v = (ny > 0 ? -wz : wz) * invEdge + 0.5;
      uvAttr.setXY(i, u, v);
    }
  }
  uvAttr.needsUpdate = true;
  return geo;
}

/**
 * Maps front/back faces along `faceAxis` ('x' or 'z') of a box into a specific [uMin..uMax] x [vMin..vMax]
 * sub-rect of a 1:1 texture (e.g. drawer_front or handheld hospital_map) and tiles edges metrically.
 */
export function applyAspectBandBoxUVs(
  geo: THREE.BufferGeometry,
  faceAxis: 'x' | 'z',
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
  edgeTileMeters = 0.8,
): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  const uvAttr = geo.getAttribute('uv');
  if (!bb || !posAttr || !normAttr || !uvAttr) return geo;

  const sizeX = Math.max(0.001, bb.max.x - bb.min.x);
  const sizeY = Math.max(0.001, bb.max.y - bb.min.y);
  const sizeZ = Math.max(0.001, bb.max.z - bb.min.z);
  const invEdge = 1 / Math.max(0.05, edgeTileMeters);

  for (let i = 0; i < uvAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);

    if (faceAxis === 'z' && Math.abs(nz) > 0.5) {
      const tx = (px - bb.min.x) / sizeX;
      const ty = (py - bb.min.y) / sizeY;
      const uNorm = nz > 0 ? tx : 1 - tx;
      uvAttr.setXY(i, uMin + uNorm * (uMax - uMin), vMin + ty * (vMax - vMin));
    } else if (faceAxis === 'x' && Math.abs(nx) > 0.5) {
      const tz = (pz - bb.min.z) / sizeZ;
      const ty = (py - bb.min.y) / sizeY;
      const uNorm = nx > 0 ? 1 - tz : tz;
      uvAttr.setXY(i, uMin + uNorm * (uMax - uMin), vMin + ty * (vMax - vMin));
    } else if (Math.abs(nx) > 0.5) {
      uvAttr.setXY(i, (nx > 0 ? -pz : pz) * invEdge + 0.5, py * invEdge + 0.5);
    } else if (Math.abs(ny) > 0.5) {
      uvAttr.setXY(i, px * invEdge + 0.5, (ny > 0 ? -pz : pz) * invEdge + 0.5);
    } else {
      uvAttr.setXY(i, (nz >= 0 ? px : -px) * invEdge + 0.5, py * invEdge + 0.5);
    }
  }
  uvAttr.needsUpdate = true;
  return geo;
}

/**
 * Remaps a PlaneGeometry's [0..1] UVs to a proportional sub-band [uMin..uMax] x [vMin..vMax]
 * so rectangular posters/maps sit distortion-free inside a square 1024x1024 texture.
 */
export function applyAspectBandPlaneUVs(
  geo: THREE.BufferGeometry,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
): THREE.BufferGeometry {
  const uvAttr = geo.getAttribute('uv');
  if (!uvAttr) return geo;
  for (let i = 0; i < uvAttr.count; i++) {
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    uvAttr.setXY(i, uMin + u * (uMax - uMin), vMin + v * (vMax - vMin));
  }
  uvAttr.needsUpdate = true;
  return geo;
}

/**
 * Scales cylinder UVs along circumference and length to keep texels proportional on long pipes.
 */
export function scaleCylinderUVs(
  geo: THREE.BufferGeometry,
  repeatU: number,
  repeatV: number,
): THREE.BufferGeometry {
  const uvAttr = geo.getAttribute('uv');
  if (!uvAttr) return geo;
  for (let i = 0; i < uvAttr.count; i++) {
    uvAttr.setXY(i, uvAttr.getX(i) * repeatU, uvAttr.getY(i) * repeatV);
  }
  uvAttr.needsUpdate = true;
  return geo;
}
