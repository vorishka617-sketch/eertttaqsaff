export {
  applyCabinetOpenPose,
  applyRecordTransform,
  enablePropsShadows,
  getDecorPalette,
  getSharedPropsGeos,
  getSharedWorldItemPalette,
  syncTriggerHitMesh,
  tagSceneObjectHierarchy,
  trackGroupGeos,
  updateAnimatedDecorEntries,
  type AnimatedDecorEntry,
  type Cabinet3D,
  type Generator3D,
  type HitMeshEntry,
  type MorgueGlass3D,
  type PropsBuildContext,
  type PropsBuildMaterials,
  type Safe3D,
  type SharedDecorPalette,
  type SharedPropsGeometries,
} from './props/PropsTypesAndGeos';
export { buildLootItemVisual } from './props/LootItemVisualBuilder';
export { buildCabinet3D } from './props/CabinetBuilder';
export {
  buildBasementGenerator3D,
  buildBasementSafe3D,
  buildMorgueGlass3D,
} from './props/MedicalPropsMeshes';
export {
  buildHospitalBed3D,
  buildMedicalCrate3D,
  buildUtilityTable3D,
} from './props/FurnitureMeshes';
export { buildDecorProp3D } from './props/DecorPropBuilder';
