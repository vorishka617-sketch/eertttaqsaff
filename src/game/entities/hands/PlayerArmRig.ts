import * as THREE from 'three';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';

export interface FingerJoints {
  root: THREE.Group;
  tip: THREE.Group;
}

export interface ArticulatedArmSide {
  shoulder: THREE.Group;
  upperArm: THREE.Group;
  forearm: THREE.Group;
  wrist: THREE.Group;
  palm: THREE.Group;
  fingers: FingerJoints[];
  mount: THREE.Group;
}

export interface PlayerArmRig {
  left: ArticulatedArmSide;
  right: ArticulatedArmSide;
  flashlightProp: THREE.Group;
  flashlightLensMat: HorrorSurfaceMaterial;
  disposables: { dispose: () => void }[];
}

function buildArmSide(
  isRight: boolean,
  gownMat: HorrorSurfaceMaterial,
  skinMat: HorrorSurfaceMaterial,
  bandMat: HorrorSurfaceMaterial,
  disposables: { dispose: () => void }[],
): ArticulatedArmSide {
  const sign = isRight ? 1 : -1;
  const shoulder = new THREE.Group();
  shoulder.position.set(sign * 0.25, -0.27, 0.08);

  const upperArm = new THREE.Group();
  const sleeveGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.27, 10);
  sleeveGeo.rotateX(Math.PI / 2);
  sleeveGeo.translate(0, 0, -0.13);
  const sleeveMesh = new THREE.Mesh(sleeveGeo, gownMat);

  // Rolled-up gown cuff ring
  const cuffGeo = new THREE.TorusGeometry(0.045, 0.008, 8, 12);
  const cuffMesh = new THREE.Mesh(cuffGeo, gownMat);
  cuffMesh.position.set(0, 0, -0.255);
  upperArm.add(sleeveMesh, cuffMesh);
  shoulder.add(upperArm);

  const forearm = new THREE.Group();
  forearm.position.set(0, 0, -0.26);
  const forearmGeo = new THREE.CylinderGeometry(0.036, 0.028, 0.24, 10);
  forearmGeo.rotateX(Math.PI / 2);
  forearmGeo.translate(0, 0, -0.12);
  const forearmMesh = new THREE.Mesh(forearmGeo, skinMat);
  forearm.add(forearmMesh);

  // Patient plastic ID wristband on left forearm
  if (!isRight) {
    const bandGeo = new THREE.CylinderGeometry(0.031, 0.031, 0.022, 10);
    bandGeo.rotateX(Math.PI / 2);
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    bandMesh.position.set(0, 0, -0.21);
    forearm.add(bandMesh);
    disposables.push(bandGeo);
  }
  upperArm.add(forearm);

  const wrist = new THREE.Group();
  wrist.position.set(0, 0, -0.24);
  forearm.add(wrist);

  const palm = new THREE.Group();
  const palmGeo = new THREE.BoxGeometry(0.064, 0.026, 0.072);
  palmGeo.translate(0, 0, -0.034);
  const palmMesh = new THREE.Mesh(palmGeo, skinMat);
  palm.add(palmMesh);
  wrist.add(palm);

  // 5 articulated fingers (thumb + 4 fingers)
  const fingerSpecs = [
    { name: 'thumb', x: -sign * 0.034, y: -0.004, z: -0.022, len: 0.034, rotY: -sign * 0.55 },
    { name: 'index', x: -sign * 0.022, y: 0.002, z: -0.068, len: 0.044, rotY: -sign * 0.08 },
    { name: 'middle', x: -sign * 0.007, y: 0.003, z: -0.071, len: 0.048, rotY: 0 },
    { name: 'ring', x: sign * 0.009, y: 0.002, z: -0.069, len: 0.045, rotY: sign * 0.06 },
    { name: 'pinky', x: sign * 0.023, y: 0.0, z: -0.065, len: 0.036, rotY: sign * 0.12 },
  ];

  const fingers: FingerJoints[] = [];
  for (let i = 0; i < fingerSpecs.length; i++) {
    const fs = fingerSpecs[i];
    const root = new THREE.Group();
    root.position.set(fs.x, fs.y, fs.z);
    root.rotation.y = fs.rotY;

    const proxGeo = new THREE.CylinderGeometry(0.0075, 0.0068, fs.len * 0.58, 7);
    proxGeo.rotateX(Math.PI / 2);
    proxGeo.translate(0, 0, -fs.len * 0.29);
    const proxMesh = new THREE.Mesh(proxGeo, skinMat);
    root.add(proxMesh);

    const tip = new THREE.Group();
    tip.position.set(0, 0, -fs.len * 0.58);
    const distGeo = new THREE.CylinderGeometry(0.0065, 0.0052, fs.len * 0.5, 7);
    distGeo.rotateX(Math.PI / 2);
    distGeo.translate(0, 0, -fs.len * 0.25);
    const distMesh = new THREE.Mesh(distGeo, skinMat);
    tip.add(distMesh);
    root.add(tip);

    palm.add(root);
    fingers.push({ root, tip });
    disposables.push(proxGeo, distGeo);
  }

  const mount = new THREE.Group();
  mount.position.set(0, 0.012, -0.042);
  palm.add(mount);

  disposables.push(sleeveGeo, cuffGeo, forearmGeo, palmGeo);
  return { shoulder, upperArm, forearm, wrist, palm, fingers, mount };
}

function buildHandFlashlight(
  darkMetal: HorrorSurfaceMaterial,
  lensMat: HorrorSurfaceMaterial,
  disposables: { dispose: () => void }[],
): THREE.Group {
  const grp = new THREE.Group();
  // Rotate -PI/2 around X so Cylinder +Y (top/bezel) aims forward along -Z away from player
  const bodyGeo = new THREE.CylinderGeometry(0.019, 0.017, 0.17, 12);
  bodyGeo.rotateX(-Math.PI / 2);
  const headGeo = new THREE.CylinderGeometry(0.027, 0.02, 0.046, 14);
  headGeo.rotateX(-Math.PI / 2);
  headGeo.translate(0, 0, -0.095);
  const rimGeo = new THREE.TorusGeometry(0.024, 0.0035, 8, 16);
  rimGeo.translate(0, 0, -0.118);
  const lensGeo = new THREE.CircleGeometry(0.022, 14);
  lensGeo.rotateY(Math.PI);
  lensGeo.translate(0, 0, -0.117);
  const switchGeo = new THREE.BoxGeometry(0.01, 0.008, 0.018);
  switchGeo.translate(0, 0.021, -0.048);

  const body = new THREE.Mesh(bodyGeo, darkMetal);
  const head = new THREE.Mesh(headGeo, darkMetal);
  const rim = new THREE.Mesh(rimGeo, darkMetal);
  const lens = new THREE.Mesh(lensGeo, lensMat);
  const switchBtn = new THREE.Mesh(switchGeo, darkMetal);

  grp.add(body, head, rim, lens, switchBtn);
  disposables.push(bodyGeo, headGeo, rimGeo, lensGeo, switchGeo);
  return grp;
}

export function createPlayerArmRig(): PlayerArmRig {
  const disposables: { dispose: () => void }[] = [];

  const gownMat = new HorrorSurfaceMaterial({
    color: 0x56645e,
    roughness: 0.9,
    metalness: 0.02,
  });
  const skinMat = new HorrorSurfaceMaterial({
    color: 0xc29882,
    roughness: 0.72,
    metalness: 0.03,
  });
  const bandMat = new HorrorSurfaceMaterial({
    color: 0xdbeafe,
    roughness: 0.52,
    metalness: 0.05,
  });
  const darkMetal = new HorrorSurfaceMaterial({
    color: 0x20242a,
    roughness: 0.36,
    metalness: 0.85,
  });
  const lensMat = new HorrorSurfaceMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 1.5,
    roughness: 0.15,
    metalness: 0.05,
  });
  disposables.push(gownMat, skinMat, bandMat, darkMetal, lensMat);

  const left = buildArmSide(false, gownMat, skinMat, bandMat, disposables);
  const right = buildArmSide(true, gownMat, skinMat, bandMat, disposables);

  const flashlightProp = buildHandFlashlight(darkMetal, lensMat, disposables);
  flashlightProp.position.set(0.004, 0.012, -0.042);
  left.mount.add(flashlightProp);

  return { left, right, flashlightProp, flashlightLensMat: lensMat, disposables };
}
