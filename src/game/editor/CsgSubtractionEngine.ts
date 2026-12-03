export {
  type Vec3,
  type PolyFace,
  type PolySolid,
  type PlaneEq,
  type ObbSubtractionPlanes,
  type CsgUvMode,
  createBoxPolySolid,
  computeSubtractionObbPlanes,
  splitPolySolidByPlane,
  subtractObbFromSolids,
} from './csg/CsgSolidOps';

export {
  solidsToBufferGeometry,
  computeConvexHullXZ,
  isPointInsideConvexPolygonXZ,
  extractCarvedCollidersAndPassability,
  type AffectedCellsSummary,
  computeAffectedArchitectureCells,
  createDoorJambSolids,
} from './csg/CsgColliderAndMesh';
