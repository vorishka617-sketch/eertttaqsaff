import * as THREE from 'three';
import type { DifficultyMode } from '../../../types/game';
import type { FlashlightFogUniforms } from '../../FogMaterials';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import type { HospitalTextureSet } from '../../world/ProceduralTextures';
import { TextureManager } from '../../world/TextureManager';

export interface DoctorMeshParts {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  backCoattailPivot: THREE.Group;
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
  shroudMat: HorrorSurfaceMaterial;
  coatMat: HorrorSurfaceMaterial;
  bloodMat: HorrorSurfaceMaterial;
  skinMat: HorrorSurfaceMaterial;
  maskMat: HorrorSurfaceMaterial;
  eyeGlowMat: HorrorSurfaceMaterial;
  disposables: { dispose: () => void }[];
}

export function buildDoctorMeshes(
  difficulty: DifficultyMode,
  textures?: HospitalTextureSet | null,
  fogUniforms?: FlashlightFogUniforms | null,
): DoctorMeshParts {
  const isNightmare = difficulty === 'nightmare';
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const disposables: { dispose: () => void }[] = [];

  const hasCoatMaps = Boolean(textures?.doctorCoatMap);
  const hasSkinMaps = Boolean(textures?.doctorSkinMap);

  const shroudMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: isNightmare ? 0x3b1f21 : 0x3c4340,
    map: textures?.doctorCoatMap ?? null,
    roughnessMap: textures?.doctorCoatRoughnessMap ?? null,
    normalMap: textures?.doctorCoatNormalMap ?? null,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: hasCoatMaps ? 0.96 : 0.9,
    metalness: 0.1,
  });

  const coatMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: isNightmare ? 0x9b5a5c : 0x9aa69e,
    map: textures?.doctorCoatMap ?? null,
    roughnessMap: textures?.doctorCoatRoughnessMap ?? null,
    normalMap: textures?.doctorCoatNormalMap ?? null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: hasCoatMaps ? 0.92 : 0.85,
    metalness: 0.08,
    clearcoat: 0.38,
  });

  const bloodMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: isNightmare ? 0x8f0a10 : 0x6b0b10,
    map: textures?.doctorCoatMap ?? null,
    normalMap: textures?.doctorCoatNormalMap ?? null,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.15,
    metalness: 0.12,
    clearcoat: 0.95,
  });

  const skinMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: isNightmare ? 0xa5938e : 0xaab0a4,
    map: textures?.doctorSkinMap ?? null,
    roughnessMap: textures?.doctorSkinRoughnessMap ?? null,
    normalMap: textures?.doctorSkinNormalMap ?? null,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: hasSkinMaps ? 0.88 : 0.68,
    metalness: 0.05,
    clearcoat: 0.45,
  });

  const bootMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: 0x3b312a,
    map: textures?.doctorCoatMap ?? null,
    roughnessMap: textures?.doctorCoatRoughnessMap ?? null,
    roughness: 0.44,
    metalness: 0.22,
  });

  const socketMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: 0x0e0a0b,
    roughness: 0.95,
  });

  const maskMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: isNightmare ? 0x624a4a : 0x678077,
    map: textures?.doctorCoatMap ?? null,
    roughnessMap: textures?.doctorCoatRoughnessMap ?? null,
    roughness: 0.88,
  });

  const steelMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: 0xcbd5e1,
    roughness: 0.2,
    metalness: 0.92,
  });

  const eyeGlowMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: 0xff2222,
    emissive: 0xff1a1a,
    emissiveIntensity: isNightmare ? 4.4 : 3.2,
    roughness: 0.2,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050101 });
  const mouthMat = new HorrorSurfaceMaterial({ globals: fogUniforms ?? undefined, color: 0x120203, roughness: 0.95 });
  const toothMat = new HorrorSurfaceMaterial({ globals: fogUniforms ?? undefined, color: 0xcbc2ab, roughness: 0.45 });

  disposables.push(
    shroudMat, coatMat, bloodMat, skinMat, bootMat, socketMat,
    maskMat, steelMat, eyeGlowMat, pupilMat, mouthMat, toothMat,
  );

  const makeLeg = (offsetX: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(offsetX, 0.96, 0);

    const thighGeo = new THREE.CylinderGeometry(0.118, 0.095, 0.46, 10);
    const thigh = new THREE.Mesh(thighGeo, coatMat);
    thigh.position.set(0, -0.22, 0);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.44, 0);

    const kneeCapGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const kneeCap = new THREE.Mesh(kneeCapGeo, shroudMat);
    const shinGeo = new THREE.CylinderGeometry(0.092, 0.078, 0.44, 10);
    const shin = new THREE.Mesh(shinGeo, shroudMat);
    shin.position.set(0, -0.22, 0);
    const bootGeo = new THREE.BoxGeometry(0.165, 0.13, 0.3);
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(0, -0.46, 0.06);
    const toeCapGeo = new THREE.BoxGeometry(0.15, 0.075, 0.09);
    const toeCap = new THREE.Mesh(toeCapGeo, steelMat);
    toeCap.position.set(0, -0.48, 0.18);

    disposables.push(thighGeo, kneeCapGeo, shinGeo, bootGeo, toeCapGeo);
    kneePivot.add(kneeCap, shin, boot, toeCap);
    hipPivot.add(thigh, kneePivot);
    bodyPivot.add(hipPivot);
    return { hipPivot, kneePivot };
  };

  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);

  const torsoGroup = new THREE.Group();
  const torsoGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.94, 12);
  const torso = new THREE.Mesh(torsoGeo, coatMat);
  torso.position.set(0, 1.34, 0);

  const pelvisGeo = new THREE.CylinderGeometry(0.33, 0.34, 0.22, 12);
  const pelvis = new THREE.Mesh(pelvisGeo, shroudMat);
  pelvis.position.set(0, 0.9, 0);

  const backCoattailPivot = new THREE.Group();
  backCoattailPivot.position.set(0, 0.88, -0.24);
  const backTailGeo = new THREE.BoxGeometry(0.5, 0.56, 0.06);
  const backTail = new THREE.Mesh(backTailGeo, coatMat);
  backTail.position.set(0, -0.27, -0.02);
  backCoattailPivot.add(backTail);
  torsoGroup.add(backCoattailPivot);

  const sideFlapGeo = new THREE.BoxGeometry(0.05, 0.42, 0.26);
  const leftFlap = new THREE.Mesh(sideFlapGeo, coatMat);
  leftFlap.position.set(-0.33, 0.72, -0.05);
  leftFlap.rotation.z = 0.08;
  const rightFlap = new THREE.Mesh(sideFlapGeo, coatMat);
  rightFlap.position.set(0.33, 0.72, -0.05);
  rightFlap.rotation.z = -0.08;

  const mantleGeo = new THREE.SphereGeometry(0.42, 14, 10);
  const mantle = new THREE.Mesh(mantleGeo, shroudMat);
  mantle.scale.set(1.05, 0.52, 0.85);
  mantle.position.set(0, 1.66, -0.04);

  const humpGeo = new THREE.SphereGeometry(0.24, 10, 10);
  const hump = new THREE.Mesh(humpGeo, shroudMat);
  hump.scale.set(0.88, 1.05, 0.95);
  hump.position.set(0.03, 1.7, -0.22);

  const vertGeo = new THREE.BoxGeometry(0.06, 0.055, 0.08);
  for (let i = 0; i < 4; i++) {
    const v = new THREE.Mesh(vertGeo, skinMat);
    v.position.set(0.02, 1.48 + i * 0.1, -0.28 - (i === 2 ? 0.04 : 0));
    torsoGroup.add(v);
  }

  const apronGeo = new THREE.BoxGeometry(0.39, 0.64, 0.07);
  const apron = new THREE.Mesh(apronGeo, bloodMat);
  apron.position.set(0, 1.24, 0.25);

  const strapGeo = new THREE.BoxGeometry(0.05, 0.48, 0.04);
  const strapL = new THREE.Mesh(strapGeo, shroudMat);
  strapL.position.set(-0.14, 1.62, 0.22);
  strapL.rotation.z = 0.2;
  const strapR = new THREE.Mesh(strapGeo, shroudMat);
  strapR.position.set(0.14, 1.62, 0.22);
  strapR.rotation.z = -0.2;

  const neckGeo = new THREE.CylinderGeometry(0.1, 0.14, 0.18, 10);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 1.8, 0.04);
  neck.rotation.x = 0.35;

  const tubeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.09, 1.82, 0.12),
    new THREE.Vector3(-0.22, 1.76, 0.02),
    new THREE.Vector3(-0.18, 1.64, -0.26),
  ]);
  const tubeGeo = new THREE.TubeGeometry(tubeCurve, 12, 0.018, 6, false);
  const tube = new THREE.Mesh(tubeGeo, shroudMat);

  disposables.push(
    torsoGeo, pelvisGeo, backTailGeo, sideFlapGeo, mantleGeo,
    humpGeo, vertGeo, apronGeo, strapGeo, neckGeo, tubeGeo,
  );
  torsoGroup.add(torso, pelvis, leftFlap, rightFlap, mantle, hump, apron, strapL, strapR, neck, tube);
  bodyPivot.add(torsoGroup);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.37, 1.65, 0.02);
  const shoulderPadGeo = new THREE.SphereGeometry(0.115, 10, 10);
  const lShoulder = new THREE.Mesh(shoulderPadGeo, shroudMat);
  const lArmGeo = new THREE.CylinderGeometry(0.085, 0.068, 0.72, 10);
  const lArm = new THREE.Mesh(lArmGeo, coatMat);
  lArm.position.set(0, -0.32, 0.06);
  lArm.rotation.x = -0.32;
  const lWrapGeo = new THREE.CylinderGeometry(0.075, 0.072, 0.24, 10);
  const lWrap = new THREE.Mesh(lWrapGeo, bloodMat);
  lWrap.position.set(0, -0.52, 0.14);
  lWrap.rotation.x = -0.32;
  const lHandGeo = new THREE.SphereGeometry(0.075, 8, 8);
  const lHand = new THREE.Mesh(lHandGeo, skinMat);
  lHand.position.set(0, -0.68, 0.19);
  disposables.push(shoulderPadGeo, lArmGeo, lWrapGeo, lHandGeo);
  leftArmPivot.add(lShoulder, lArm, lWrap, lHand);
  torsoGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.37, 1.65, 0.02);
  const rShoulder = new THREE.Mesh(shoulderPadGeo, shroudMat);
  const rArmGeo = new THREE.CylinderGeometry(0.085, 0.068, 0.72, 10);
  const rArm = new THREE.Mesh(rArmGeo, coatMat);
  rArm.position.set(0, -0.3, 0.12);
  rArm.rotation.x = -0.65;
  const rWrap = new THREE.Mesh(lWrapGeo, shroudMat);
  rWrap.position.set(0, -0.48, 0.24);
  rWrap.rotation.x = -0.65;
  const rHand = new THREE.Mesh(lHandGeo, skinMat);
  rHand.position.set(0, -0.58, 0.32);

  const sawMotorGeo = new THREE.BoxGeometry(0.11, 0.16, 0.22);
  const sawMotor = new THREE.Mesh(sawMotorGeo, shroudMat);
  sawMotor.position.set(0, -0.55, 0.41);
  const sawGuardGeo = new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI);
  const sawGuard = new THREE.Mesh(sawGuardGeo, steelMat);
  sawGuard.position.set(0, -0.62, 0.36);
  const sawBladeGeo = new THREE.BoxGeometry(0.016, 0.12, 0.74);
  const sawBladeMesh = new THREE.Mesh(sawBladeGeo, steelMat);
  sawBladeMesh.position.set(0, -0.53, 0.82);
  const sawBloodGeo = new THREE.BoxGeometry(0.02, 0.055, 0.5);
  const sawBlood = new THREE.Mesh(sawBloodGeo, bloodMat);
  sawBlood.position.set(0, -0.56, 0.9);
  const sawToothGeo = new THREE.ConeGeometry(0.022, 0.048, 4);
  sawToothGeo.rotateX(Math.PI);
  for (let i = 0; i < 7; i++) {
    const tooth = new THREE.Mesh(sawToothGeo, steelMat);
    tooth.position.set(0, -0.6, 0.54 + i * 0.095);
    rightArmPivot.add(tooth);
  }
  disposables.push(rArmGeo, sawMotorGeo, sawGuardGeo, sawBladeGeo, sawBloodGeo, sawToothGeo);
  rightArmPivot.add(rShoulder, rArm, rWrap, rHand, sawMotor, sawGuard, sawBladeMesh, sawBlood);
  torsoGroup.add(rightArmPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.86, 0.08);
  const craniumGeo = new THREE.SphereGeometry(0.195, 14, 14);
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.scale.set(0.9, 1.18, 1.0);
  cranium.position.set(0, 0.12, 0);

  const hoodGeo = new THREE.SphereGeometry(0.205, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const hood = new THREE.Mesh(hoodGeo, shroudMat);
  hood.position.set(0, 0.16, -0.02);
  hood.rotation.x = -0.22;

  const browGeo = new THREE.BoxGeometry(0.24, 0.042, 0.1);
  const brow = new THREE.Mesh(browGeo, socketMat);
  brow.position.set(0, 0.2, 0.14);

  const scarGeo = new THREE.BoxGeometry(0.015, 0.05, 0.02);
  for (let s = -2; s <= 2; s++) {
    const st = new THREE.Mesh(scarGeo, bloodMat);
    st.position.set(s * 0.032, 0.24, 0.165);
    st.rotation.z = (s % 2 === 0 ? 1 : -1) * 0.25;
    headPivot.add(st);
  }

  const socketGeo = new THREE.SphereGeometry(0.054, 10, 10);
  const leftSocket = new THREE.Mesh(socketGeo, socketMat);
  leftSocket.position.set(-0.07, 0.145, 0.145);
  const rightSocket = new THREE.Mesh(socketGeo, socketMat);
  rightSocket.position.set(0.07, 0.145, 0.145);

  const eyeGeo = new THREE.SphereGeometry(0.035, 10, 10);
  const leftEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
  leftEye.position.set(-0.07, 0.148, 0.17);
  const rightEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
  rightEye.position.set(0.07, 0.148, 0.17);

  const pupilGeo = new THREE.SphereGeometry(0.012, 6, 6);
  const leftPupil = new THREE.Mesh(pupilGeo, pupilMat);
  leftPupil.position.set(-0.07, 0.148, 0.2);
  const rightPupil = new THREE.Mesh(pupilGeo, pupilMat);
  rightPupil.position.set(0.07, 0.148, 0.2);

  const goggleRimGeo = new THREE.TorusGeometry(0.05, 0.014, 8, 16);
  const leftRim = new THREE.Mesh(goggleRimGeo, steelMat);
  leftRim.position.set(-0.07, 0.148, 0.18);
  const rightRim = new THREE.Mesh(goggleRimGeo, steelMat);
  rightRim.position.set(0.07, 0.148, 0.18);

  const mouthGeo = new THREE.BoxGeometry(0.16, 0.14, 0.09);
  const mouth = new THREE.Mesh(mouthGeo, mouthMat);
  mouth.position.set(0, 0.015, 0.138);

  const fangGeo = new THREE.ConeGeometry(0.013, 0.038, 4);
  const fangDownGeo = new THREE.ConeGeometry(0.013, 0.038, 4);
  fangDownGeo.rotateX(Math.PI);
  for (let t = -2; t <= 2; t++) {
    const uTooth = new THREE.Mesh(fangDownGeo, toothMat);
    uTooth.position.set(t * 0.028, 0.055, 0.176);
    headPivot.add(uTooth);
  }

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.02, 0.04);
  const jawGeo = new THREE.BoxGeometry(0.16, 0.095, 0.18);
  const jaw = new THREE.Mesh(jawGeo, skinMat);
  jaw.position.set(0, -0.04, 0.07);
  for (let t = -2; t <= 2; t++) {
    const lTooth = new THREE.Mesh(fangGeo, toothMat);
    lTooth.position.set(t * 0.026, 0.014, 0.142);
    jawPivot.add(lTooth);
  }
  const tornMaskGeo = new THREE.BoxGeometry(0.17, 0.09, 0.04);
  const tornMask = new THREE.Mesh(tornMaskGeo, maskMat);
  tornMask.position.set(0.035, -0.06, 0.145);
  tornMask.rotation.z = -0.3;
  const maskBloodGeo = new THREE.BoxGeometry(0.09, 0.055, 0.044);
  const maskBlood = new THREE.Mesh(maskBloodGeo, bloodMat);
  maskBlood.position.set(-0.01, -0.055, 0.146);
  maskBlood.rotation.z = -0.3;
  jawPivot.add(jaw, tornMask, maskBlood);

  const lampHousingGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.065, 10);
  lampHousingGeo.rotateX(Math.PI / 2);
  const lampHousing = new THREE.Mesh(lampHousingGeo, steelMat);
  lampHousing.position.set(0, 0.25, 0.185);
  const lampLensGeo = new THREE.CircleGeometry(0.036, 12);
  const lampLens = new THREE.Mesh(lampLensGeo, eyeGlowMat);
  lampLens.position.set(0, 0.25, 0.22);

  const haloTex = TextureManager.getAtmosphereMasks().redHaloTex;
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex, color: 0xff2b2b, transparent: true, opacity: 0.72,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const headlampHalo = new THREE.Sprite(haloMat);
  headlampHalo.position.set(0, 0.25, 0.26);
  headlampHalo.scale.set(0.78, 0.78, 1);

  const headlamp = new THREE.SpotLight(0xef4444, 18, 16.0, Math.PI / 5.5, 0.55, 1.15);
  headlamp.position.set(0, 0.25, 0.24);
  const headlampTarget = new THREE.Object3D();
  headlampTarget.position.set(0, -0.22, 8);
  headPivot.add(headlampTarget);
  headlamp.target = headlampTarget;

  disposables.push(
    craniumGeo, hoodGeo, browGeo, scarGeo, socketGeo, eyeGeo, pupilGeo, goggleRimGeo,
    mouthGeo, fangGeo, fangDownGeo, jawGeo, tornMaskGeo, maskBloodGeo,
    lampHousingGeo, lampLensGeo, haloMat,
  );

  headPivot.add(
    cranium, hood, brow, leftSocket, rightSocket, leftEye, rightEye, leftPupil, rightPupil,
    leftRim, rightRim, mouth, jawPivot, lampHousing, lampLens, headlampHalo, headlamp,
  );
  torsoGroup.add(headPivot);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.frustumCulled = false;
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    root,
    bodyPivot,
    torsoGroup,
    backCoattailPivot,
    headPivot,
    jawPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot: leftLeg.hipPivot,
    rightLegPivot: rightLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightKneePivot: rightLeg.kneePivot,
    sawBladeMesh,
    headlamp,
    headlampHalo,
    shroudMat,
    coatMat,
    bloodMat,
    skinMat,
    maskMat,
    eyeGlowMat,
    disposables,
  };
}
