import * as THREE from 'three';
import type { BedStyle, SceneObjectRecord } from '../../../types/editor';
import {
  applyRecordTransform,
  enablePropsShadows,
  getDecorPalette,
  getSharedPropsGeos,
  tagSceneObjectHierarchy,
  type PropsBuildContext,
} from './PropsTypesAndGeos';

export function buildHospitalBed3D(rec: SceneObjectRecord, ctx: PropsBuildContext): THREE.Group {
  const { root, sceneObjectGroups, disposables, mats } = ctx;
  const geos = getSharedPropsGeos(ctx);
  const palette = getDecorPalette(ctx);
  const g = new THREE.Group();
  applyRecordTransform(g, rec);

  const style: BedStyle = rec.variant?.bedStyle ?? 'standard';

  if (style === 'bunk') {
    const postGeo = new THREE.CylinderGeometry(0.028, 0.028, 2.06, 8);
    const railSideGeo = new THREE.BoxGeometry(1.94, 0.08, 0.04);
    const railEndGeo = new THREE.BoxGeometry(0.04, 0.08, 0.94);
    const deckGeo = new THREE.BoxGeometry(1.88, 0.04, 0.9);
    const guardGeo = new THREE.BoxGeometry(1.5, 0.035, 0.035);
    const ladderRailGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.64, 6);
    const rungGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.36, 6);
    rungGeo.rotateZ(Math.PI / 2);
    disposables.push(postGeo, railSideGeo, railEndGeo, deckGeo, guardGeo, ladderRailGeo, rungGeo);

    for (const px of [-0.96, 0.96]) {
      for (const pz of [-0.47, 0.47]) {
        const post = new THREE.Mesh(postGeo, mats.rustPipeMat);
        post.position.set(px, 1.03, pz);
        g.add(post);
      }
    }

    for (const deckY of [0.34, 1.36]) {
      const deck = new THREE.Mesh(deckGeo, mats.bedFrameMat);
      deck.position.set(0, deckY, 0);
      const rF = new THREE.Mesh(railSideGeo, mats.rustPipeMat);
      rF.position.set(0, deckY + 0.02, 0.47);
      const rB = new THREE.Mesh(railSideGeo, mats.rustPipeMat);
      rB.position.set(0, deckY + 0.02, -0.47);
      const rH = new THREE.Mesh(railEndGeo, mats.rustPipeMat);
      rH.position.set(-0.96, deckY + 0.02, 0);
      const rT = new THREE.Mesh(railEndGeo, mats.rustPipeMat);
      rT.position.set(0.96, deckY + 0.02, 0);
      const mattress = new THREE.Mesh(geos.bedMattressGeo, mats.mattressMat);
      mattress.position.set(0.02, deckY + 0.105, 0);
      const pillow = new THREE.Mesh(geos.bedPillowGeo, mats.mattressMat);
      pillow.position.set(-0.62, deckY + 0.22, 0);
      g.add(deck, rF, rB, rH, rT, mattress, pillow);
    }

    const guardTop = new THREE.Mesh(guardGeo, mats.steelMat);
    guardTop.position.set(-0.14, 1.66, 0.48);
    const guardBack = new THREE.Mesh(guardGeo, mats.steelMat);
    guardBack.position.set(0, 1.66, -0.48);
    g.add(guardTop, guardBack);

    for (const lx of [0.54, 0.9]) {
      const lr = new THREE.Mesh(ladderRailGeo, mats.steelMat);
      lr.position.set(lx, 0.84, 0.51);
      g.add(lr);
    }
    for (let i = 0; i < 4; i++) {
      const rung = new THREE.Mesh(rungGeo, mats.steelMat);
      rung.position.set(0.72, 0.28 + i * 0.34, 0.51);
      g.add(rung);
    }
  } else if (style === 'iron') {
    const postHeadGeo = new THREE.CylinderGeometry(0.026, 0.026, 1.18, 8);
    const postFootGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.92, 8);
    const finialGeo = new THREE.SphereGeometry(0.042, 8, 8);
    const barGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6);
    const crossBarGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.9, 6);
    crossBarGeo.rotateX(Math.PI / 2);
    const sideRailGeo = new THREE.BoxGeometry(1.88, 0.055, 0.04);
    const slatGeo = new THREE.BoxGeometry(0.04, 0.018, 0.84);
    const thinMatGeo = new THREE.BoxGeometry(1.74, 0.13, 0.82);
    disposables.push(postHeadGeo, postFootGeo, finialGeo, barGeo, crossBarGeo, sideRailGeo, slatGeo, thinMatGeo);

    for (const pz of [-0.44, 0.44]) {
      const hp = new THREE.Mesh(postHeadGeo, mats.rustPipeMat);
      hp.position.set(-0.92, 0.59, pz);
      const hf = new THREE.Mesh(finialGeo, mats.brassMat);
      hf.position.set(-0.92, 1.2, pz);

      const fp = new THREE.Mesh(postFootGeo, mats.rustPipeMat);
      fp.position.set(0.92, 0.46, pz);
      const ff = new THREE.Mesh(finialGeo, mats.brassMat);
      ff.position.set(0.92, 0.94, pz);

      const rail = new THREE.Mesh(sideRailGeo, mats.rustPipeMat);
      rail.position.set(0, 0.32, pz);
      g.add(hp, hf, fp, ff, rail);
    }

    const headTop = new THREE.Mesh(crossBarGeo, mats.rustPipeMat);
    headTop.position.set(-0.92, 1.06, 0);
    const footTop = new THREE.Mesh(crossBarGeo, mats.rustPipeMat);
    footTop.position.set(0.92, 0.82, 0);
    g.add(headTop, footTop);

    for (const bz of [-0.28, -0.1, 0.1, 0.28]) {
      const hb = new THREE.Mesh(barGeo, mats.rustPipeMat);
      hb.position.set(-0.92, 0.72, bz);
      const fb = new THREE.Mesh(barGeo, mats.rustPipeMat);
      fb.scale.y = 0.72;
      fb.position.set(0.92, 0.58, bz);
      g.add(hb, fb);
    }

    for (let sx = -0.78; sx <= 0.78; sx += 0.22) {
      const slat = new THREE.Mesh(slatGeo, mats.steelMat);
      slat.position.set(sx, 0.31, 0);
      g.add(slat);
    }

    const mattress = new THREE.Mesh(thinMatGeo, mats.mattressMat);
    mattress.position.set(0, 0.4, 0);
    const pillow = new THREE.Mesh(geos.bedPillowGeo, mats.mattressMat);
    pillow.scale.set(0.9, 0.8, 0.9);
    pillow.position.set(-0.62, 0.5, 0);
    g.add(mattress, pillow);
  } else if (style === 'gurney') {
    const deckGeo = new THREE.BoxGeometry(1.94, 0.06, 0.78);
    const padGeo = new THREE.BoxGeometry(1.86, 0.12, 0.72);
    const scissorGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.92, 8);
    const wheelGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.04, 12);
    wheelGeo.rotateX(Math.PI / 2);
    const forkGeo = new THREE.BoxGeometry(0.05, 0.1, 0.05);
    const baseFrameGeo = new THREE.BoxGeometry(1.56, 0.045, 0.56);
    const guardTopGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.32, 6);
    guardTopGeo.rotateZ(Math.PI / 2);
    const guardPostGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.24, 6);
    const pushBarGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.68, 8);
    pushBarGeo.rotateX(Math.PI / 2);
    disposables.push(deckGeo, padGeo, scissorGeo, wheelGeo, forkGeo, baseFrameGeo, guardTopGeo, guardPostGeo, pushBarGeo);

    const baseFrame = new THREE.Mesh(baseFrameGeo, mats.steelMat);
    baseFrame.position.set(0, 0.14, 0);
    g.add(baseFrame);

    for (const wx of [-0.74, 0.74]) {
      for (const wz of [-0.26, 0.26]) {
        const wheel = new THREE.Mesh(wheelGeo, mats.gripMat);
        wheel.position.set(wx, 0.065, wz);
        const fork = new THREE.Mesh(forkGeo, mats.steelMat);
        fork.position.set(wx, 0.11, wz);
        g.add(wheel, fork);
      }
    }

    for (const sz of [-0.22, 0.22]) {
      const s1 = new THREE.Mesh(scissorGeo, mats.steelMat);
      s1.position.set(0, 0.44, sz);
      s1.rotation.z = 0.74;
      const s2 = new THREE.Mesh(scissorGeo, mats.steelMat);
      s2.position.set(0, 0.44, sz);
      s2.rotation.z = -0.74;
      g.add(s1, s2);
    }

    const deck = new THREE.Mesh(deckGeo, palette.whiteEnamelMat);
    deck.position.set(0, 0.72, 0);
    const pad = new THREE.Mesh(padGeo, mats.mattressMat);
    pad.position.set(0, 0.81, 0);
    const pillow = new THREE.Mesh(geos.bedPillowGeo, mats.mattressMat);
    pillow.scale.set(0.82, 0.75, 0.8);
    pillow.position.set(-0.68, 0.9, 0);
    g.add(deck, pad, pillow);

    for (const gz of [-0.41, 0.41]) {
      const gt = new THREE.Mesh(guardTopGeo, mats.steelMat);
      gt.position.set(0, 1.0, gz);
      g.add(gt);
      for (const gx of [-0.52, 0, 0.52]) {
        const gp = new THREE.Mesh(guardPostGeo, mats.steelMat);
        gp.position.set(gx, 0.88, gz);
        g.add(gp);
      }
    }

    for (const px of [-0.99, 0.99]) {
      const pb = new THREE.Mesh(pushBarGeo, mats.gripMat);
      pb.position.set(px, 0.84, 0);
      g.add(pb);
    }
  } else if (style === 'restraint') {
    const heavyFrameGeo = new THREE.BoxGeometry(1.94, 0.48, 0.98);
    const anchorFootGeo = new THREE.BoxGeometry(0.18, 0.04, 0.18);
    const strapTorsoGeo = new THREE.BoxGeometry(0.14, 0.21, 0.9);
    const cuffGeo = new THREE.BoxGeometry(0.1, 0.08, 0.16);
    const buckleGeo = new THREE.BoxGeometry(0.06, 0.03, 0.09);
    disposables.push(heavyFrameGeo, anchorFootGeo, strapTorsoGeo, cuffGeo, buckleGeo);

    const frame = new THREE.Mesh(heavyFrameGeo, mats.gripMat);
    frame.position.set(0, 0.26, 0);
    const head = new THREE.Mesh(geos.bedHeadGeo, mats.bedFrameMat);
    head.position.set(-0.92, 0.52, 0);
    const foot = new THREE.Mesh(geos.bedFootGeo, mats.bedFrameMat);
    foot.position.set(0.92, 0.42, 0);
    const mattress = new THREE.Mesh(geos.bedMattressGeo, mats.mattressMat);
    mattress.position.set(0, 0.57, 0);
    const pillow = new THREE.Mesh(geos.bedPillowGeo, mats.mattressMat);
    pillow.position.set(-0.62, 0.69, 0);
    g.add(frame, head, foot, mattress, pillow);

    for (const ax of [-0.88, 0.88]) {
      for (const az of [-0.46, 0.46]) {
        const af = new THREE.Mesh(anchorFootGeo, mats.steelMat);
        af.position.set(ax, 0.02, az);
        g.add(af);
      }
    }

    for (const sx of [-0.22, 0.24]) {
      const strap = new THREE.Mesh(strapTorsoGeo, palette.strapMat);
      strap.position.set(sx, 0.57, 0);
      const buckle = new THREE.Mesh(buckleGeo, mats.brassMat);
      buckle.position.set(sx, 0.68, 0.14);
      g.add(strap, buckle);
    }

    for (const cx of [-0.45, 0.68]) {
      for (const cz of [-0.36, 0.36]) {
        const cuff = new THREE.Mesh(cuffGeo, palette.strapMat);
        cuff.position.set(cx, 0.67, cz);
        const cb = new THREE.Mesh(buckleGeo, mats.brassMat);
        cb.scale.set(0.7, 0.7, 0.7);
        cb.position.set(cx, 0.71, cz);
        g.add(cuff, cb);
      }
    }
  } else {
    const frame = new THREE.Mesh(geos.bedFrameGeo, mats.bedFrameMat);
    frame.position.set(0, 0.21, 0);
    const head = new THREE.Mesh(geos.bedHeadGeo, mats.bedFrameMat);
    head.position.set(-0.88, 0.45, 0);
    const foot = new THREE.Mesh(geos.bedFootGeo, mats.bedFrameMat);
    foot.position.set(0.89, 0.34, 0);
    const mattress = new THREE.Mesh(geos.bedMattressGeo, mats.mattressMat);
    mattress.position.set(0.02, 0.49, 0);
    const pillow = new THREE.Mesh(geos.bedPillowGeo, mats.mattressMat);
    pillow.position.set(-0.58, 0.61, 0);
    const pole = new THREE.Mesh(geos.bedIvPoleGeo, mats.rustPipeMat);
    pole.position.set(-0.85, 0.88, 0.62);
    const bag = new THREE.Mesh(geos.bedIvBagGeo, mats.mattressMat);
    bag.position.set(-0.78, 1.62, 0.62);
    g.add(frame, head, foot, mattress, pillow, pole, bag);
  }

  enablePropsShadows(g, mats);
  tagSceneObjectHierarchy(g, rec.id);
  root.add(g);
  sceneObjectGroups.set(rec.id, g);
  return g;
}

export function buildMedicalCrate3D(rec: SceneObjectRecord, ctx: PropsBuildContext): THREE.Group {
  const { root, sceneObjectGroups, mats } = ctx;
  const geos = getSharedPropsGeos(ctx);
  const g = new THREE.Group();
  applyRecordTransform(g, rec);

  const body = new THREE.Mesh(geos.crateBodyGeo, mats.woodCabinetMat);
  body.position.set(0, 0.41, 0);
  const topTrim = new THREE.Mesh(geos.crateTrimGeo, mats.gripMat);
  topTrim.position.set(0, 0.81, 0);
  const botTrim = new THREE.Mesh(geos.crateTrimGeo, mats.gripMat);
  botTrim.position.set(0, 0.05, 0);
  const crossH = new THREE.Mesh(geos.crateCrossHGeo, mats.redMat);
  crossH.position.set(0, 0.868, 0);
  const crossV = new THREE.Mesh(geos.crateCrossVGeo, mats.redMat);
  crossV.position.set(0, 0.868, 0);

  g.add(body, topTrim, botTrim, crossH, crossV);
  enablePropsShadows(g, mats);
  tagSceneObjectHierarchy(g, rec.id);
  root.add(g);
  sceneObjectGroups.set(rec.id, g);
  return g;
}

export function buildUtilityTable3D(rec: SceneObjectRecord, ctx: PropsBuildContext): THREE.Group {
  const { root, sceneObjectGroups, mats } = ctx;
  const geos = getSharedPropsGeos(ctx);
  const g = new THREE.Group();
  applyRecordTransform(g, rec);

  const top = new THREE.Mesh(geos.tableTopGeo, mats.steelMat);
  top.position.set(0, 0.79, 0);
  const rim = new THREE.Mesh(geos.tableRimGeo, mats.gripMat);
  rim.position.set(0, 0.73, 0);
  const shelf = new THREE.Mesh(geos.tableShelfGeo, mats.lockerMat);
  shelf.position.set(0, 0.24, 0);
  g.add(top, rim, shelf);

  for (const lx of [-0.64, 0.64]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(geos.tableLegGeo, mats.gripMat);
      leg.position.set(lx, 0.39, lz);
      g.add(leg);
    }
  }

  enablePropsShadows(g, mats);
  tagSceneObjectHierarchy(g, rec.id);
  root.add(g);
  sceneObjectGroups.set(rec.id, g);
  return g;
}
