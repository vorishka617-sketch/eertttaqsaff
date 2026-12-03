import * as THREE from 'three';
import type { DifficultyMode } from '../../types/game';
import type { FlashlightFogUniforms } from '../FogMaterials';
import type { HospitalTextureSet } from '../world/ProceduralTextures';
import { createDoctorAnimator } from './doctor/DoctorAnimator';
import { buildDoctorMeshes } from './doctor/DoctorMeshBuilder';

export interface DoctorRig3D {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  sawBladeMesh: THREE.Mesh;
  headlamp: THREE.SpotLight;
  headlampHalo: THREE.Sprite;
  updateAnimation: (
    dt: number,
    time: number,
    speed: number,
    state: string,
    lightEnraged?: boolean,
  ) => void;
  setPerformanceMode: (perf: boolean) => void;
  setDifficulty: (difficulty: DifficultyMode) => void;
  dispose: () => void;
}

export function createDoctorModel3D(
  difficulty: DifficultyMode = 'normal',
  textures?: HospitalTextureSet | null,
  fogUniforms?: FlashlightFogUniforms | null,
): DoctorRig3D {
  const parts = buildDoctorMeshes(difficulty, textures, fogUniforms);
  const anim = createDoctorAnimator(parts, difficulty);

  return {
    root: parts.root,
    bodyPivot: parts.bodyPivot,
    headPivot: parts.headPivot,
    jawPivot: parts.jawPivot,
    leftArmPivot: parts.leftArmPivot,
    rightArmPivot: parts.rightArmPivot,
    leftLegPivot: parts.leftLegPivot,
    rightLegPivot: parts.rightLegPivot,
    leftKneePivot: parts.leftKneePivot,
    rightKneePivot: parts.rightKneePivot,
    sawBladeMesh: parts.sawBladeMesh,
    headlamp: parts.headlamp,
    headlampHalo: parts.headlampHalo,
    updateAnimation: anim.updateAnimation,
    setPerformanceMode: (perf: boolean) => {
      parts.headlamp.visible = !perf;
      if (perf) parts.headlamp.intensity = 0;
    },
    setDifficulty: anim.setDifficulty,
    dispose: () => parts.disposables.forEach((d) => d.dispose()),
  };
}
