export {
  type TypeDefaultMeta,
  type VariantDefaultMeta,
  localToWorldXZ,
  getBedVariantMeta,
  getCabinetVariantMeta,
  getDecorVariantMeta,
} from './sync/ObjectVariantSpecs';

export { getTypeDefaultMeta } from './sync/ObjectTypeDefaults';

export {
  recomputeDerivedAnchors,
  computeSyncedObstacleBox,
  computeArchBlockObstacleBox,
  snapValue,
  snapAngleRad,
  computeFloorSnapY,
  computeNearestWallSnap,
  createObjectFromTemplate,
} from './sync/ObjectAnchorAndPhysics';
