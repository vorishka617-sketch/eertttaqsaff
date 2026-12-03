import * as THREE from 'three';
import { registerGeometryList, type SharedItemPalette } from './ItemSpecRegistry';

function buildAxeBladeShape(broken: boolean): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -0.048);
  s.lineTo(-0.085, -0.065);
  s.quadraticCurveTo(-0.118, broken ? -0.02 : 0, -0.105, broken ? 0.015 : 0.068);
  if (broken) {
    s.lineTo(-0.055, 0.042);
    s.lineTo(-0.02, 0.055);
  }
  s.lineTo(0.055, 0.048);
  s.lineTo(0.115, 0.012); // rear fire-axe pick spike
  s.lineTo(0.048, -0.022);
  s.closePath();
  return s;
}

export function buildFireAxeModel(p: SharedItemPalette, broken = false): THREE.Group {
  const grp = new THREE.Group();
  const handleLen = broken ? 0.25 : 0.56;

  // Sculpted ergonomic ash handle via LatheGeometry
  const lathePts = broken
    ? [
        new THREE.Vector2(0.008, -handleLen * 0.5),
        new THREE.Vector2(0.016, -handleLen * 0.2),
        new THREE.Vector2(0.015, handleLen * 0.35),
        new THREE.Vector2(0.019, handleLen * 0.5),
      ]
    : [
        new THREE.Vector2(0.022, -handleLen * 0.5),
        new THREE.Vector2(0.025, -handleLen * 0.44),
        new THREE.Vector2(0.016, -handleLen * 0.26),
        new THREE.Vector2(0.015, 0.04),
        new THREE.Vector2(0.019, handleLen * 0.45),
        new THREE.Vector2(0.021, handleLen * 0.5),
      ];
  const handleGeo = new THREE.LatheGeometry(lathePts, 12);
  const handle = new THREE.Mesh(handleGeo, p.ashWood);
  if (broken) handle.position.y = 0.06;

  const extraGeos: THREE.BufferGeometry[] = [handleGeo];

  if (!broken) {
    // Knurled rubberized lower grip + brass pommel band
    const gripGeo = new THREE.CylinderGeometry(0.0195, 0.0215, 0.15, 12);
    const grip = new THREE.Mesh(gripGeo, p.rubberGrip);
    grip.position.y = -0.18;
    const bandGeo = new THREE.TorusGeometry(0.0205, 0.004, 8, 14);
    bandGeo.rotateX(Math.PI / 2);
    const band = new THREE.Mesh(bandGeo, p.brass);
    band.position.y = -0.105;
    grp.add(grip, band);
    extraGeos.push(gripGeo, bandGeo);
  } else {
    // Jagged wooden splinters at break point
    const splinterGeo = new THREE.ConeGeometry(0.012, 0.065, 5);
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(splinterGeo, p.ashWood);
      sp.rotation.x = Math.PI + (i - 1) * 0.22;
      sp.rotation.z = (i - 1) * 0.18;
      sp.position.set((i - 1) * 0.007, -0.075, (i % 2) * 0.005);
      grp.add(sp);
    }
    extraGeos.push(splinterGeo);
  }

  // Steel collar & rivets
  const headY = broken ? 0.16 : 0.205;
  const collarGeo = new THREE.BoxGeometry(0.042, 0.09, 0.062);
  const collar = new THREE.Mesh(collarGeo, p.darkSteel);
  collar.position.set(0, headY, 0);

  // Extruded beveled fire-axe head
  const bladeGeo = new THREE.ExtrudeGeometry(buildAxeBladeShape(broken), {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  bladeGeo.center();
  bladeGeo.rotateY(Math.PI / 2);
  const blade = new THREE.Mesh(bladeGeo, p.enamelRed);
  blade.position.set(0, headY + 0.006, -0.036);

  // Honed cutting edge bevel
  const edgeGeo = new THREE.BoxGeometry(0.01, broken ? 0.095 : 0.132, 0.034);
  const edge = new THREE.Mesh(edgeGeo, p.forgedSteel);
  edge.position.set(0, headY + 0.005, -0.138);

  const rivetGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.048, 8);
  rivetGeo.rotateZ(Math.PI / 2);
  const rivet = new THREE.Mesh(rivetGeo, p.forgedSteel);
  rivet.position.set(0, headY + 0.015, 0);

  registerGeometryList(p, [...extraGeos, collarGeo, bladeGeo, edgeGeo, rivetGeo]);
  grp.add(handle, collar, blade, edge, rivet);
  return grp;
}

export function buildCrowbarModel(p: SharedItemPalette): THREE.Group {
  const grp = new THREE.Group();
  // Hexagonal forged crowbar shaft
  const shaftGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.44, 6);
  const shaft = new THREE.Mesh(shaftGeo, p.enamelRed);

  // Ribbed rubber sleeve
  const sleeveGeo = new THREE.CylinderGeometry(0.0185, 0.0185, 0.16, 10);
  const sleeve = new THREE.Mesh(sleeveGeo, p.rubberGrip);
  sleeve.position.y = -0.07;

  // Gooseneck J-hook bend with split claw tips
  const bendGeo = new THREE.TorusGeometry(0.044, 0.013, 8, 16, Math.PI * 1.08);
  bendGeo.rotateY(Math.PI / 2);
  const bend = new THREE.Mesh(bendGeo, p.forgedSteel);
  bend.position.set(0, 0.22, -0.044);

  const prongGeo = new THREE.BoxGeometry(0.009, 0.036, 0.022);
  const prongL = new THREE.Mesh(prongGeo, p.forgedSteel);
  prongL.position.set(-0.008, 0.196, -0.088);
  prongL.rotation.x = 0.28;
  const prongR = new THREE.Mesh(prongGeo, p.forgedSteel);
  prongR.position.set(0.008, 0.196, -0.088);
  prongR.rotation.x = 0.28;

  // Flared chisel wedge at lower end
  const chiselGeo = new THREE.ConeGeometry(0.018, 0.055, 4);
  chiselGeo.rotateX(Math.PI);
  chiselGeo.scale(1.2, 1, 0.45);
  const chisel = new THREE.Mesh(chiselGeo, p.forgedSteel);
  chisel.position.set(0, -0.245, 0);

  registerGeometryList(p, [shaftGeo, sleeveGeo, bendGeo, prongGeo, chiselGeo]);
  grp.add(shaft, sleeve, bend, prongL, prongR, chisel);
  return grp;
}

export function buildHammerModel(p: SharedItemPalette): THREE.Group {
  const grp = new THREE.Group();
  const handlePts = [
    new THREE.Vector2(0.019, -0.2),
    new THREE.Vector2(0.021, -0.14),
    new THREE.Vector2(0.014, -0.02),
    new THREE.Vector2(0.016, 0.14),
    new THREE.Vector2(0.018, 0.19),
  ];
  const handleGeo = new THREE.LatheGeometry(handlePts, 10);
  const handle = new THREE.Mesh(handleGeo, p.ashWood);

  const gripGeo = new THREE.CylinderGeometry(0.021, 0.022, 0.14, 10);
  const grip = new THREE.Mesh(gripGeo, p.rubberGrip);
  grip.position.y = -0.13;

  // Forged head block + octagonal face bell + curved claw
  const neckGeo = new THREE.BoxGeometry(0.068, 0.048, 0.044);
  const neck = new THREE.Mesh(neckGeo, p.darkSteel);
  neck.position.set(0, 0.185, 0);

  const faceGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.062, 8);
  faceGeo.rotateZ(-Math.PI / 2);
  const face = new THREE.Mesh(faceGeo, p.forgedSteel);
  face.position.set(0.052, 0.188, 0);

  const clawShape = new THREE.Shape();
  clawShape.moveTo(0, 0.02);
  clawShape.quadraticCurveTo(-0.045, 0.015, -0.072, -0.025);
  clawShape.lineTo(-0.058, -0.032);
  clawShape.quadraticCurveTo(-0.03, 0.0, 0, -0.008);
  clawShape.closePath();
  const clawGeo = new THREE.ExtrudeGeometry(clawShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  clawGeo.center();
  const claw = new THREE.Mesh(clawGeo, p.forgedSteel);
  claw.position.set(-0.052, 0.175, 0);

  registerGeometryList(p, [handleGeo, gripGeo, neckGeo, faceGeo, clawGeo]);
  grp.add(handle, grip, neck, face, claw);
  return grp;
}

export function buildScrewdriverModel(p: SharedItemPalette): THREE.Group {
  const grp = new THREE.Group();
  // Fluted amber acetate grip via LatheGeometry
  const pts = [
    new THREE.Vector2(0.012, -0.155),
    new THREE.Vector2(0.021, -0.14),
    new THREE.Vector2(0.023, -0.085),
    new THREE.Vector2(0.016, -0.065),
    new THREE.Vector2(0.021, -0.04),
    new THREE.Vector2(0.018, -0.015),
    new THREE.Vector2(0.011, -0.005),
  ];
  const handleGeo = new THREE.LatheGeometry(pts, 8);
  const handle = new THREE.Mesh(handleGeo, p.amberAcetate);

  // Rubberized black longitudinal grip flutes
  const fluteGeo = new THREE.BoxGeometry(0.006, 0.1, 0.046);
  const fluteA = new THREE.Mesh(fluteGeo, p.rubberGrip);
  fluteA.position.y = -0.085;
  const fluteB = new THREE.Mesh(fluteGeo, p.rubberGrip);
  fluteB.position.y = -0.085;
  fluteB.rotation.y = Math.PI / 2;

  const collarGeo = new THREE.CylinderGeometry(0.014, 0.016, 0.024, 10);
  const collar = new THREE.Mesh(collarGeo, p.darkSteel);
  collar.position.y = 0.005;

  const shaftGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.21, 10);
  const shaft = new THREE.Mesh(shaftGeo, p.forgedSteel);
  shaft.position.y = 0.12;

  const tipGeo = new THREE.ConeGeometry(0.008, 0.028, 4);
  tipGeo.scale(1.3, 1, 0.45);
  const tip = new THREE.Mesh(tipGeo, p.darkSteel);
  tip.position.y = 0.236;

  registerGeometryList(p, [handleGeo, fluteGeo, collarGeo, shaftGeo, tipGeo]);
  grp.add(handle, fluteA, fluteB, collar, shaft, tip);
  return grp;
}
