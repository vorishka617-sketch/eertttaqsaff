import * as THREE from 'three';
import type { DifficultyMode } from '../../../types/game';
import type { DoctorMeshParts } from './DoctorMeshBuilder';

export function createDoctorAnimator(
  parts: DoctorMeshParts,
  initialDifficulty: DifficultyMode,
) {
  let isNightmare = initialDifficulty === 'nightmare';
  let walkPhase = 0;

  const {
    bodyPivot,
    torsoGroup,
    backCoattailPivot,
    headPivot,
    jawPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    sawBladeMesh,
    headlamp,
    headlampHalo,
    shroudMat,
    coatMat,
    bloodMat,
    skinMat,
    maskMat,
    eyeGlowMat,
  } = parts;

  const updateAnimation = (
    dt: number,
    time: number,
    speed: number,
    state: string,
    lightEnraged = false,
  ): void => {
    if (state === 'DEAD_RESPAWN') {
      bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, -Math.PI / 2, 11, dt);
      bodyPivot.rotation.z = THREE.MathUtils.damp(bodyPivot.rotation.z, 0.14, 8, dt);
      bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, 0.24, 11, dt);
      leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, -0.58, 9, dt);
      rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, -0.82, 9, dt);
      leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, 0.15, 8, dt);
      rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, -0.1, 8, dt);
      leftKneePivot.rotation.x = THREE.MathUtils.damp(leftKneePivot.rotation.x, 0.28, 8, dt);
      rightKneePivot.rotation.x = THREE.MathUtils.damp(rightKneePivot.rotation.x, 0.18, 8, dt);
      torsoGroup.position.y = THREE.MathUtils.damp(torsoGroup.position.y, 0, 10, dt);
      torsoGroup.rotation.y = THREE.MathUtils.damp(torsoGroup.rotation.y, 0, 10, dt);
      headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, -0.22, 8, dt);
      headlamp.intensity = THREE.MathUtils.damp(headlamp.intensity, 0, 12, dt);
      headlampHalo.visible = false;
      eyeGlowMat.emissiveIntensity = 0.2;
      return;
    }

    if (state === 'REVIVING') {
      bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, 0.12, 6, dt);
      bodyPivot.rotation.z = THREE.MathUtils.damp(bodyPivot.rotation.z, Math.sin(time * 8.0) * 0.08, 6, dt);
      bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, 0, 7, dt);
      leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, -0.95, 7, dt);
      rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, -0.85, 7, dt);
      leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, -0.12, 7, dt);
      rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, 0.12, 7, dt);
      leftKneePivot.rotation.x = THREE.MathUtils.damp(leftKneePivot.rotation.x, 0.35, 7, dt);
      rightKneePivot.rotation.x = THREE.MathUtils.damp(rightKneePivot.rotation.x, 0.25, 7, dt);
      headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, 0.18, 7, dt);
      headPivot.rotation.z = THREE.MathUtils.damp(headPivot.rotation.z, Math.sin(time * 9.5) * 0.14, 8, dt);
      headlamp.intensity = THREE.MathUtils.damp(headlamp.intensity, 12, 8, dt);
      headlampHalo.visible = true;
      eyeGlowMat.emissiveIntensity = 2.6 + Math.sin(time * 16) * 0.8;
      return;
    }

    bodyPivot.rotation.z = THREE.MathUtils.damp(bodyPivot.rotation.z, 0, 10, dt);
    bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, 0, 12, dt);
    eyeGlowMat.emissiveIntensity = lightEnraged
      ? 5.5
      : state === 'CHASE' || state === 'JUMPSCARE' || state === 'CUTSCENE_SLASH'
        ? 4.6
        : 2.8;
    headlamp.color.setHex(0xef4444);
    headlamp.intensity = lightEnraged ? 34 : state === 'CHASE' ? 24 : 14;
    headlampHalo.visible = true;
    headlampHalo.scale.setScalar(
      lightEnraged
        ? 1.18 + Math.sin(time * 9.0) * 0.12
        : state === 'CHASE'
          ? 0.98 + Math.sin(time * 6.5) * 0.08
          : 0.68,
    );

    if (state === 'CUTSCENE_SLASH') {
      bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, 0.34, 8, dt);
      torsoGroup.position.y = THREE.MathUtils.damp(torsoGroup.position.y, 0, 10, dt);
      torsoGroup.rotation.y = THREE.MathUtils.damp(torsoGroup.rotation.y, 0, 10, dt);
      headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, 0.32, 8, dt);
      headPivot.rotation.z = THREE.MathUtils.damp(headPivot.rotation.z, Math.sin(time * 5.2) * 0.14, 8, dt);
      jawPivot.rotation.x = THREE.MathUtils.damp(jawPivot.rotation.x, 0.8 + Math.sin(time * 9) * 0.1, 10, dt);
      rightArmPivot.rotation.x = THREE.MathUtils.damp(
        rightArmPivot.rotation.x,
        -1.45 + Math.sin(time * 8.2) * 0.56,
        11,
        dt,
      );
      leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, -1.08, 8, dt);
      sawBladeMesh.position.z = 0.82 + Math.sin(time * 34) * 0.018;
      headlamp.color.setHex(isNightmare ? 0xdc2626 : 0xff4444);
      headlamp.intensity = 32 + Math.sin(time * 14) * 10;
      return;
    }

    if (state === 'JUMPSCARE') {
      bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, 0.1, 10, dt);
      torsoGroup.position.y = THREE.MathUtils.damp(torsoGroup.position.y, 0, 10, dt);
      torsoGroup.rotation.y = THREE.MathUtils.damp(torsoGroup.rotation.y, 0, 10, dt);
      jawPivot.rotation.x = THREE.MathUtils.damp(jawPivot.rotation.x, 0.82 + Math.sin(time * 10) * 0.12, 14, dt);
      headPivot.rotation.z = THREE.MathUtils.damp(headPivot.rotation.z, Math.sin(time * 7.2) * 0.14, 14, dt);
      headPivot.rotation.y = THREE.MathUtils.damp(headPivot.rotation.y, Math.cos(time * 5.8) * 0.08, 14, dt);
      headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, -0.06, 12, dt);
      rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, -1.25 + Math.sin(time * 9) * 0.18, 12, dt);
      leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, -1.05 + Math.cos(time * 9) * 0.18, 12, dt);

      const pulse = Math.sin(time * 18) * 0.5 + 0.5;
      headlamp.color.setHex(isNightmare ? 0xef2222 : pulse > 0.5 ? 0xffb4be : 0xff1e1e);
      headlamp.intensity = 24 + pulse * (isNightmare ? 24 : 16);
      return;
    }

    const targetHeadY = state === 'SEARCH' ? Math.sin(time * 1.9) * 0.48 : 0;
    headPivot.rotation.y = THREE.MathUtils.damp(headPivot.rotation.y, targetHeadY, 7, dt);
    headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, 0.04, 7, dt);

    if (state === 'BREACH') {
      bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, 0.16, 8, dt);
      torsoGroup.position.y = THREE.MathUtils.damp(torsoGroup.position.y, 0, 10, dt);
      torsoGroup.rotation.y = THREE.MathUtils.damp(torsoGroup.rotation.y, 0, 10, dt);
      leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, -0.18, 10, dt);
      rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, 0.22, 10, dt);
      leftKneePivot.rotation.x = THREE.MathUtils.damp(leftKneePivot.rotation.x, 0.16, 10, dt);
      rightKneePivot.rotation.x = THREE.MathUtils.damp(rightKneePivot.rotation.x, 0.12, 10, dt);
      jawPivot.rotation.x = THREE.MathUtils.damp(jawPivot.rotation.x, 0.4, 8, dt);
      leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, -0.95 + Math.sin(time * 7.0) * 0.45, 10, dt);
      rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, -1.05 - Math.sin(time * 7.0) * 0.45, 10, dt);
      headPivot.rotation.z = THREE.MathUtils.damp(headPivot.rotation.z, Math.sin(time * 6.5) * 0.08, 10, dt);
      return;
    }

    const targetJaw = state === 'CHASE' ? 0.36 + Math.sin(time * 6.5) * 0.08 : 0.08 + Math.sin(time * 1.8) * 0.04;
    jawPivot.rotation.x = THREE.MathUtils.damp(jawPivot.rotation.x, targetJaw, 8, dt);

    const targetLean = state === 'CHASE' ? 0.2 : state === 'RESTORE_LIGHTS' ? 0.14 : 0.07;
    bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, targetLean, 7, dt);

    if (speed > 0.12) {
      walkPhase += dt * Math.max(2.2, speed * 2.4);
      const isChase = state === 'CHASE';
      const strideAmp = isChase ? 0.72 : 0.52;
      const swingSin = Math.sin(walkPhase);
      const swingCos = Math.cos(walkPhase);

      leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, -swingSin * strideAmp, 15, dt);
      rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, swingSin * strideAmp, 15, dt);

      const kneeAmp = isChase ? 0.92 : 0.68;
      leftKneePivot.rotation.x = THREE.MathUtils.damp(
        leftKneePivot.rotation.x,
        Math.max(0.06, (swingCos * 0.45 + Math.max(0, swingSin) * 0.55) * kneeAmp),
        15,
        dt,
      );
      rightKneePivot.rotation.x = THREE.MathUtils.damp(
        rightKneePivot.rotation.x,
        Math.max(0.06, (-swingCos * 0.45 + Math.max(0, -swingSin) * 0.55) * kneeAmp),
        15,
        dt,
      );

      torsoGroup.position.y = THREE.MathUtils.damp(torsoGroup.position.y, Math.abs(swingSin) * (isChase ? 0.065 : 0.045), 14, dt);
      torsoGroup.rotation.y = THREE.MathUtils.damp(torsoGroup.rotation.y, swingSin * 0.09, 12, dt);
      backCoattailPivot.rotation.x = THREE.MathUtils.damp(
        backCoattailPivot.rotation.x,
        (isChase ? 0.28 : 0.15) + Math.abs(swingSin) * 0.16,
        10,
        dt,
      );

      if (lightEnraged) {
        leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, -1.05 - Math.sin(time * 9.0) * 0.25, 12, dt);
        leftArmPivot.rotation.z = THREE.MathUtils.damp(leftArmPivot.rotation.z, -0.14, 10, dt);
        rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, -1.18 + Math.sin(time * 10.5) * 0.48, 12, dt);
        rightArmPivot.rotation.y = THREE.MathUtils.damp(rightArmPivot.rotation.y, Math.sin(time * 7.5) * 0.22, 10, dt);
        rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, Math.cos(time * 8.5) * 0.28, 10, dt);
      } else {
        const lTarget = isChase ? -0.68 + swingSin * 0.55 : swingSin * 0.48;
        const rTarget = isChase ? -0.88 - swingSin * 0.42 : -0.22 - swingSin * 0.24;
        leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, lTarget, 12, dt);
        leftArmPivot.rotation.z = THREE.MathUtils.damp(leftArmPivot.rotation.z, 0, 10, dt);
        rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, rTarget, 12, dt);
        rightArmPivot.rotation.y = THREE.MathUtils.damp(rightArmPivot.rotation.y, 0, 10, dt);
        rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, 0, 10, dt);
      }
    } else {
      leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, 0, 9, dt);
      rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, 0, 9, dt);
      leftKneePivot.rotation.x = THREE.MathUtils.damp(leftKneePivot.rotation.x, 0.04, 9, dt);
      rightKneePivot.rotation.x = THREE.MathUtils.damp(rightKneePivot.rotation.x, 0.04, 9, dt);
      torsoGroup.position.y = THREE.MathUtils.damp(torsoGroup.position.y, Math.sin(time * 1.8) * 0.014, 7, dt);
      torsoGroup.rotation.y = THREE.MathUtils.damp(torsoGroup.rotation.y, 0, 8, dt);
      backCoattailPivot.rotation.x = THREE.MathUtils.damp(backCoattailPivot.rotation.x, 0.08, 8, dt);
      leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, 0.04 * Math.sin(time * 1.4), 7, dt);
      rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, -0.22 + 0.04 * Math.sin(time * 1.4), 7, dt);
      rightArmPivot.rotation.y = THREE.MathUtils.damp(rightArmPivot.rotation.y, 0, 8, dt);
      rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, 0, 8, dt);
    }

    sawBladeMesh.position.z = 0.82 + Math.sin(time * 24) * 0.005;
    const headRoll = lightEnraged
      ? Math.sin(time * 7.5) * 0.14
      : state === 'CHASE'
        ? Math.sin(time * 5.2) * 0.09
        : Math.sin(time * 1.8) * 0.06;
    headPivot.rotation.z = THREE.MathUtils.damp(headPivot.rotation.z, headRoll, 8, dt);
  };

  const setDifficulty = (nextDiff: DifficultyMode): void => {
    isNightmare = nextDiff === 'nightmare';
    shroudMat.color.setHex(isNightmare ? 0x3b1f21 : 0x3c4340);
    coatMat.color.setHex(isNightmare ? 0x9b5a5c : 0x9aa69e);
    bloodMat.color.setHex(isNightmare ? 0x8f0a10 : 0x6b0b10);
    skinMat.color.setHex(isNightmare ? 0xa5938e : 0xaab0a4);
    maskMat.color.setHex(isNightmare ? 0x624a4a : 0x678077);
    eyeGlowMat.emissiveIntensity = isNightmare ? 4.4 : 3.2;
  };

  return { updateAnimation, setDifficulty };
}
