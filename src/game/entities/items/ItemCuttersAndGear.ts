import * as THREE from 'three';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import { applyAspectBandBoxUVs } from '../../world/MeshUvUtils';
import { loadAssetTexture } from '../../world/ProceduralTextures';
import { registerGeometryList, type SharedItemPalette } from './ItemSpecRegistry';

export function buildWireCuttersModel(p: SharedItemPalette): THREE.Group {
  const grp = new THREE.Group();
  const handleCurveGeo = new THREE.CylinderGeometry(0.011, 0.013, 0.145, 10);
  const tipCapGeo = new THREE.SphereGeometry(0.013, 8, 8);
  const jawShape = new THREE.Shape();
  jawShape.moveTo(0, 0);
  jawShape.lineTo(0.024, 0.006);
  jawShape.quadraticCurveTo(0.022, 0.056, 0.002, 0.088);
  jawShape.lineTo(-0.006, 0.086);
  jawShape.lineTo(-0.004, 0);
  jawShape.closePath();
  const jawGeo = new THREE.ExtrudeGeometry(jawShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  jawGeo.center();

  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(handleCurveGeo, p.insulatedCyan);
    h.position.set(s * 0.026, -0.072, 0);
    h.rotation.z = s * 0.22;
    const cap = new THREE.Mesh(tipCapGeo, p.rubberGrip);
    cap.position.set(s * 0.041, -0.142, 0);
    const j = new THREE.Mesh(jawGeo, p.forgedSteel);
    j.position.set(s * 0.012, 0.056, 0);
    j.rotation.z = -s * 0.16;
    if (s < 0) j.scale.x = -1;
    grp.add(h, cap, j);
  }

  const pivotGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.026, 12);
  pivotGeo.rotateX(Math.PI / 2);
  const pivot = new THREE.Mesh(pivotGeo, p.brass);
  pivot.position.y = 0.012;

  registerGeometryList(p, [handleCurveGeo, tipCapGeo, jawGeo, pivotGeo]);
  grp.add(pivot);
  return grp;
}

export function buildBoltCuttersModel(p: SharedItemPalette): THREE.Group {
  const grp = new THREE.Group();
  const armGeo = new THREE.CylinderGeometry(0.013, 0.014, 0.34, 10);
  const gripGeo = new THREE.CylinderGeometry(0.019, 0.02, 0.145, 10);
  const jawGeo = new THREE.BoxGeometry(0.028, 0.108, 0.024);

  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, p.enamelRed);
    arm.position.set(s * 0.038, -0.078, 0);
    arm.rotation.z = s * 0.13;
    const grip = new THREE.Mesh(gripGeo, p.rubberGrip);
    grip.position.set(s * 0.058, -0.205, 0);
    grip.rotation.z = s * 0.13;
    const jaw = new THREE.Mesh(jawGeo, p.darkSteel);
    jaw.position.set(s * 0.018, 0.155, 0);
    jaw.rotation.z = -s * 0.15;
    grp.add(arm, grip, jaw);
  }

  const plateGeo = new THREE.BoxGeometry(0.086, 0.058, 0.032);
  const plate = new THREE.Mesh(plateGeo, p.darkSteel);
  plate.position.y = 0.095;
  const boltGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.038, 6);
  boltGeo.rotateX(Math.PI / 2);
  for (const bx of [-0.024, 0.024]) {
    const bolt = new THREE.Mesh(boltGeo, p.forgedSteel);
    bolt.position.set(bx, 0.095, 0);
    grp.add(bolt);
  }

  registerGeometryList(p, [armGeo, gripGeo, jawGeo, plateGeo, boltGeo]);
  grp.add(plate);
  return grp;
}

export function buildDieselCanisterModel(p: SharedItemPalette): THREE.Group {
  const grp = new THREE.Group();
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.072, -0.085);
  bodyShape.lineTo(0.072, -0.085);
  bodyShape.lineTo(0.072, 0.055);
  bodyShape.lineTo(0.032, 0.092);
  bodyShape.lineTo(-0.072, 0.092);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.092,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  bodyGeo.center();
  const body = new THREE.Mesh(bodyGeo, p.enamelRed);

  // Stamped X-rib reinforcement on side walls
  const ribGeo = new THREE.BoxGeometry(0.11, 0.014, 0.114);
  const ribA = new THREE.Mesh(ribGeo, p.darkSteel);
  ribA.rotation.z = 0.65;
  const ribB = new THREE.Mesh(ribGeo, p.darkSteel);
  ribB.rotation.z = -0.65;

  // Top carry handle bridge & pouring spout
  const handleGeo = new THREE.BoxGeometry(0.086, 0.022, 0.028);
  const handle = new THREE.Mesh(handleGeo, p.enamelRed);
  handle.position.set(-0.02, 0.108, 0);
  const spoutGeo = new THREE.CylinderGeometry(0.013, 0.017, 0.058, 10);
  const spout = new THREE.Mesh(spoutGeo, p.brass);
  spout.position.set(0.048, 0.105, 0);
  spout.rotation.z = -0.38;
  const capGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.016, 10);
  const cap = new THREE.Mesh(capGeo, p.rubberGrip);
  cap.position.set(0.058, 0.132, 0);
  cap.rotation.z = -0.38;

  registerGeometryList(p, [bodyGeo, ribGeo, handleGeo, spoutGeo, capGeo]);
  grp.add(body, ribA, ribB, handle, spout, cap);
  return grp;
}

export function buildGenBatteryModel(p: SharedItemPalette): THREE.Group {
  const grp = new THREE.Group();
  const boxGeo = new THREE.BoxGeometry(0.17, 0.122, 0.115);
  const box = new THREE.Mesh(boxGeo, p.batteryCase);

  const lidGeo = new THREE.BoxGeometry(0.178, 0.022, 0.122);
  const lid = new THREE.Mesh(lidGeo, p.darkSteel);
  lid.position.y = 0.062;

  const cellGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.012, 8);
  for (let i = -2; i <= 2; i++) {
    const cell = new THREE.Mesh(cellGeo, p.amberAcetate);
    cell.position.set(i * 0.025, 0.075, -0.022);
    grp.add(cell);
  }

  const termGeo = new THREE.CylinderGeometry(0.012, 0.013, 0.028, 10);
  const posTerm = new THREE.Mesh(termGeo, p.brass);
  posTerm.position.set(0.055, 0.082, 0.028);
  const negTerm = new THREE.Mesh(termGeo, p.forgedSteel);
  negTerm.position.set(-0.055, 0.082, 0.028);

  const strapGeo = new THREE.BoxGeometry(0.14, 0.012, 0.022);
  const strap = new THREE.Mesh(strapGeo, p.rubberGrip);
  strap.position.set(0, 0.095, -0.01);

  registerGeometryList(p, [boxGeo, lidGeo, cellGeo, termGeo, strapGeo]);
  grp.add(box, lid, posTerm, negTerm, strap);
  return grp;
}

export function buildFlashlightModModel(p: SharedItemPalette): THREE.Group {
  const grp = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.026, -0.075),
    new THREE.Vector2(0.032, -0.068),
    new THREE.Vector2(0.032, 0.018),
    new THREE.Vector2(0.046, 0.044),
    new THREE.Vector2(0.046, 0.076),
    new THREE.Vector2(0.038, 0.076),
  ];
  const bodyGeo = new THREE.LatheGeometry(pts, 16);
  const body = new THREE.Mesh(bodyGeo, p.darkSteel);

  const finGeo = new THREE.TorusGeometry(0.037, 0.004, 6, 16);
  finGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(finGeo, p.copper);
    fin.position.y = 0.004 + i * 0.012;
    grp.add(fin);
  }

  const lensGeo = new THREE.SphereGeometry(0.037, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const lens = new THREE.Mesh(lensGeo, p.lensGlow);
  lens.position.y = 0.066;

  registerGeometryList(p, [bodyGeo, finGeo, lensGeo]);
  grp.add(body, lens);
  return grp;
}

export function buildKeyModel(p: SharedItemPalette, kind: 'master' | 'basement' | 'safe'): THREE.Group {
  const grp = new THREE.Group();
  const mat = kind === 'basement' ? p.forgedSteel : p.brass;
  const scale = kind === 'master' ? 1.08 : kind === 'safe' ? 0.92 : 1.0;
  grp.scale.setScalar(scale);

  const bowGeo = new THREE.TorusGeometry(0.044, 0.01, 10, 18);
  const bow = new THREE.Mesh(bowGeo, mat);
  bow.position.set(0, 0, 0.095);

  const collarGeo = new THREE.TorusGeometry(0.014, 0.005, 8, 12);
  const collar = new THREE.Mesh(collarGeo, mat);
  collar.position.set(0, 0, 0.045);

  const shaftGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.165, 10);
  shaftGeo.rotateX(Math.PI / 2);
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.position.set(0, 0, -0.035);

  const wardA = new THREE.BoxGeometry(0.009, 0.034, 0.018);
  const wardB = new THREE.BoxGeometry(0.009, 0.022, 0.014);
  const tooth1 = new THREE.Mesh(wardA, mat);
  tooth1.position.set(0, -0.021, -0.098);
  const tooth2 = new THREE.Mesh(wardB, mat);
  tooth2.position.set(0, -0.015, -0.074);

  registerGeometryList(p, [bowGeo, collarGeo, shaftGeo, wardA, wardB]);
  grp.add(bow, collar, shaft, tooth1, tooth2);
  return grp;
}

export function buildHospitalMapModel(p: SharedItemPalette): THREE.Group {
  const grp = new THREE.Group();
  const mapTex = loadAssetTexture('hospital_map', {
    anisotropy: 4,
    repeatWrap: false,
    fallbackRgba: [215, 206, 184, 255],
  });
  const mapPaperMat = new HorrorSurfaceMaterial({
    map: mapTex,
    roughness: 0.85,
    metalness: 0.02,
  });
  const sheetGeo = applyAspectBandBoxUVs(
    new THREE.BoxGeometry(0.2, 0.145, 0.006),
    'z',
    0.02,
    0.98,
    0.155,
    0.845,
    0.3,
  );
  const sheet = new THREE.Mesh(sheetGeo, mapPaperMat);
  const rollGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.156, 10);
  const rollL = new THREE.Mesh(rollGeo, p.ashWood);
  rollL.position.set(-0.1, 0, 0);
  const rollR = new THREE.Mesh(rollGeo, p.ashWood);
  rollR.position.set(0.1, 0, 0);

  p.disposables.push(mapTex, mapPaperMat, sheetGeo, rollGeo);
  grp.add(sheet, rollL, rollR);
  return grp;
}
