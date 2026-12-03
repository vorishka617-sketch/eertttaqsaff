import * as THREE from 'three';
import { getFloorHeightAt } from '../../map/HospitalLayout';
import { localToWorldXZ } from '../ObjectSyncEngine';
import type { SceneSubtractionRecord } from '../../../types/editor';
import type { EditorHostInternal, EditorVisualBundle } from './EditorTypes';

export function createEditorVisualResources(scene: THREE.Scene): EditorVisualBundle {
  const markersGroup = new THREE.Group();
  const helpersGroup = new THREE.Group();
  const subtractionsGroup = new THREE.Group();
  const wallHighlightGroup = new THREE.Group();
  markersGroup.visible = false;
  helpersGroup.visible = false;
  subtractionsGroup.visible = false;
  wallHighlightGroup.visible = false;
  scene.add(markersGroup, helpersGroup, subtractionsGroup, wallHighlightGroup);

  const markerCylGeo = new THREE.CylinderGeometry(0.28, 0.32, 1.35, 12);
  const markerConeGeo = new THREE.ConeGeometry(0.16, 0.42, 8);
  markerConeGeo.rotateX(Math.PI / 2);
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const unitBoxEdgesGeo = new THREE.EdgesGeometry(unitBoxGeo);
  const anchorSphereGeo = new THREE.SphereGeometry(0.12, 10, 8);

  const playerSpawnMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true });
  const doctorSpawnMat = new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true });
  const patrolPointMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true });
  const patrolLineMat = new THREE.LineBasicMaterial({ color: 0xf59e0b });
  const colliderWireMat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });
  const triggerWireMat = new THREE.LineBasicMaterial({ color: 0x34d399 });
  const overviewWireMat = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.28 });
  const anchorMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const anchorSecondaryMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
  const subFillMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.22, depthWrite: false });
  const subDisabledMat = new THREE.MeshBasicMaterial({ color: 0x71717a, transparent: true, opacity: 0.12, depthWrite: false });
  const subWireMat = new THREE.LineBasicMaterial({ color: 0xfb7185 });
  const wallHighlightFillMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.18, depthWrite: false });
  const wallHighlightWireMat = new THREE.LineBasicMaterial({ color: 0x67e8f9 });

  wallHighlightGroup.add(new THREE.Mesh(unitBoxGeo, wallHighlightFillMat), new THREE.LineSegments(unitBoxEdgesGeo, wallHighlightWireMat));

  const patrolLineGeo = new THREE.BufferGeometry();
  const patrolLine = new THREE.Line(patrolLineGeo, patrolLineMat);
  patrolLine.frustumCulled = false;
  markersGroup.add(patrolLine);

  const selectedColliderMesh = new THREE.LineSegments(unitBoxEdgesGeo, colliderWireMat);
  selectedColliderMesh.visible = false;
  const selectedTriggerMesh = new THREE.LineSegments(unitBoxEdgesGeo, triggerWireMat);
  selectedTriggerMesh.visible = false;
  const obstaclesOverviewGeo = new THREE.BufferGeometry();
  const obstaclesOverviewLines = new THREE.LineSegments(obstaclesOverviewGeo, overviewWireMat);
  obstaclesOverviewLines.frustumCulled = false;
  helpersGroup.add(obstaclesOverviewLines, selectedColliderMesh, selectedTriggerMesh);

  const anchorSpheres: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(anchorSphereGeo, i % 2 === 0 ? anchorMat : anchorSecondaryMat);
    m.visible = false;
    helpersGroup.add(m);
    anchorSpheres.push(m);
  }

  return {
    markersGroup, helpersGroup, subtractionsGroup, wallHighlightGroup,
    markerGroups: new Map(), subtractionMeshes: new Map(),
    patrolLine, patrolLineGeo, selectedColliderMesh, selectedTriggerMesh,
    anchorSpheres, obstaclesOverviewLines, obstaclesOverviewGeo,
    markerCylGeo, markerConeGeo, unitBoxGeo, unitBoxEdgesGeo, anchorSphereGeo,
    playerSpawnMat, doctorSpawnMat, patrolPointMat, patrolLineMat, colliderWireMat,
    triggerWireMat, overviewWireMat, anchorMat, anchorSecondaryMat, subFillMat,
    subDisabledMat, subWireMat, wallHighlightFillMat, wallHighlightWireMat,
  };
}

export function disposeEditorVisualResources(scene: THREE.Scene, v: EditorVisualBundle): void {
  scene.remove(v.markersGroup, v.helpersGroup, v.subtractionsGroup, v.wallHighlightGroup);
  v.markerCylGeo.dispose(); v.markerConeGeo.dispose(); v.unitBoxGeo.dispose();
  v.unitBoxEdgesGeo.dispose(); v.anchorSphereGeo.dispose(); v.patrolLineGeo.dispose(); v.obstaclesOverviewGeo.dispose();
  v.playerSpawnMat.dispose(); v.doctorSpawnMat.dispose(); v.patrolPointMat.dispose(); v.patrolLineMat.dispose();
  v.colliderWireMat.dispose(); v.triggerWireMat.dispose(); v.overviewWireMat.dispose(); v.anchorMat.dispose();
  v.anchorSecondaryMat.dispose(); v.subFillMat.dispose(); v.subDisabledMat.dispose(); v.subWireMat.dispose();
  v.wallHighlightFillMat.dispose(); v.wallHighlightWireMat.dispose();
}

export function rebuildMarkersImpl(h: EditorHostInternal): void {
  const v = h.visuals;
  for (const grp of v.markerGroups.values()) v.markersGroup.remove(grp);
  v.markerGroups.clear();

  for (const rec of h.bridge.layout.sceneLayout.objects) {
    if (rec.kind !== 'spawn' && rec.kind !== 'patrol') continue;
    const g = new THREE.Group();
    g.position.set(rec.x, rec.y ?? 0, rec.z);
    g.rotation.set(0, rec.yaw || 0, 0);
    const mat = rec.type === 'player_spawn' ? v.playerSpawnMat : rec.type === 'doctor_spawn' ? v.doctorSpawnMat : v.patrolPointMat;
    const cyl = new THREE.Mesh(v.markerCylGeo, mat);
    cyl.position.set(0, 0.68, 0);
    g.add(cyl);
    if (rec.kind === 'spawn') {
      const arrow = new THREE.Mesh(v.markerConeGeo, mat);
      arrow.position.set(0, 1.35, -0.45);
      arrow.rotation.y = Math.PI;
      g.add(arrow);
    }
    g.userData.sceneObjectId = rec.id;
    cyl.userData.sceneObjectId = rec.id;
    v.markersGroup.add(g);
    v.markerGroups.set(rec.id, g);
  }
  updatePatrolRouteLineImpl(h);
}

export function updatePatrolRouteLineImpl(h: EditorHostInternal): void {
  const pts = h.bridge.layout.sceneLayout.objects.filter((o) => o.kind === 'patrol');
  if (pts.length < 2) {
    h.visuals.patrolLineGeo.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    return;
  }
  const arr = new Float32Array((pts.length + 1) * 3);
  for (let i = 0; i < pts.length; i++) {
    arr[i * 3] = pts[i].x;
    arr[i * 3 + 1] = (pts[i].y ?? 0) + 0.55;
    arr[i * 3 + 2] = pts[i].z;
  }
  arr[pts.length * 3] = pts[0].x;
  arr[pts.length * 3 + 1] = (pts[0].y ?? 0) + 0.55;
  arr[pts.length * 3 + 2] = pts[0].z;
  h.visuals.patrolLineGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  h.visuals.patrolLineGeo.computeBoundingSphere();
}

export function rebuildSubtractionMeshesImpl(h: EditorHostInternal): void {
  const v = h.visuals;
  for (const grp of v.subtractionMeshes.values()) v.subtractionsGroup.remove(grp);
  v.subtractionMeshes.clear();

  const subs = h.getSubtractions();
  for (let i = 0; i < subs.length; i++) {
    const sub = subs[i];
    const g = new THREE.Group();
    const fill = new THREE.Mesh(v.unitBoxGeo, sub.enabled ? v.subFillMat : v.subDisabledMat);
    fill.position.set(0, 0.5, 0);
    const wire = new THREE.LineSegments(v.unitBoxEdgesGeo, v.subWireMat);
    wire.position.set(0, 0.5, 0);
    g.add(fill, wire);
    g.userData.subtractionId = sub.id;
    fill.userData.subtractionId = sub.id;
    g.position.set(sub.x, sub.y, sub.z);
    g.rotation.set(0, sub.yaw || 0, 0);
    g.scale.set(sub.sizeX, sub.sizeY, sub.sizeZ);
    v.subtractionsGroup.add(g);
    v.subtractionMeshes.set(sub.id, g);
  }
}

export function syncSubtractionMeshImpl(h: EditorHostInternal, sub: SceneSubtractionRecord): void {
  const grp = h.visuals.subtractionMeshes.get(sub.id);
  if (!grp) return;
  grp.position.set(sub.x, sub.y, sub.z);
  grp.rotation.set(0, sub.yaw || 0, 0);
  grp.scale.set(sub.sizeX, sub.sizeY, sub.sizeZ);
  const fill = grp.children[0] as THREE.Mesh | undefined;
  if (fill) fill.material = sub.enabled ? h.visuals.subFillMat : h.visuals.subDisabledMat;
}

export function rebuildObstacleOverviewGeometryImpl(h: EditorHostInternal): void {
  const boxes = h.bridge.layout.staticObstacles;
  const doors = h.bridge.layout.dynamicDoorColliders;
  const carved = h.bridge.layout.carvedWallColliders;
  const verts: number[] = [];
  const seg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
    verts.push(ax, ay, az, bx, by, bz);
  };
  const pushObb = (cx: number, y0: number, y1: number, cz: number, hw: number, hd: number, yaw: number) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const px = (lx: number, lz: number) => cx + lx * c + lz * s;
    const pz = (lx: number, lz: number) => cz - lx * s + lz * c;
    const x00 = px(-hw, -hd), z00 = pz(-hw, -hd), x10 = px(hw, -hd), z10 = pz(hw, -hd);
    const x11 = px(hw, hd), z11 = pz(hw, hd), x01 = px(-hw, hd), z01 = pz(-hw, hd);
    seg(x00, y0, z00, x10, y0, z10); seg(x10, y0, z10, x11, y0, z11);
    seg(x11, y0, z11, x01, y0, z01); seg(x01, y0, z01, x00, y0, z00);
    seg(x00, y1, z00, x10, y1, z10); seg(x10, y1, z10, x11, y1, z11);
    seg(x11, y1, z11, x01, y1, z01); seg(x01, y1, z01, x00, y1, z00);
    seg(x00, y0, z00, x00, y1, z00); seg(x10, y0, z10, x10, y1, z10);
    seg(x11, y0, z11, x11, y1, z11); seg(x01, y0, z01, x01, y1, z01);
  };

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const cx = b.cx ?? (b.minX + b.maxX) * 0.5, cz = b.cz ?? (b.minZ + b.maxZ) * 0.5;
    const hw = b.halfW ?? (b.maxX - b.minX) * 0.5, hd = b.halfD ?? (b.maxZ - b.minZ) * 0.5;
    const baseY = getFloorHeightAt(cx, cz);
    pushObb(cx, baseY + 0.04, baseY + 1.4, cz, hw, hd, b.yaw ?? 0);
  }
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i], baseY = getFloorHeightAt(d.cx, d.cz);
    pushObb(d.cx, baseY + 0.04, baseY + 2.35, d.cz, d.halfW, d.halfD, d.yaw);
  }
  for (let i = 0; i < carved.length; i++) {
    const cv = carved[i], poly = cv.polyXZ, y0 = cv.minY + 0.04, y1 = Math.min(cv.maxY, cv.minY + 1.55);
    for (let p = 0; p < poly.length; p++) {
      const a = poly[p], b = poly[(p + 1) % poly.length];
      seg(a.x, y0, a.z, b.x, y0, b.z); seg(a.x, y1, a.z, b.x, y1, b.z); seg(a.x, y0, a.z, a.x, y1, a.z);
    }
  }
  h.visuals.obstaclesOverviewGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  h.visuals.obstaclesOverviewGeo.computeBoundingSphere();
}

export function updateSelectedHelperVisualsImpl(h: EditorHostInternal): void {
  const v = h.visuals;
  const rec = h.selectedKind === 'object' ? h.getRecordById(h.selectedId) : null;
  for (const s of v.anchorSpheres) s.visible = false;
  if (!rec) {
    v.selectedColliderMesh.visible = false;
    v.selectedTriggerMesh.visible = false;
    return;
  }
  const sx = Math.max(0.25, rec.scale?.x ?? 1), sy = Math.max(0.25, rec.scale?.y ?? 1), sz = Math.max(0.25, rec.scale?.z ?? 1);
  const yaw = rec.yaw || 0, baseY = rec.y ?? 0;

  if (rec.collider.enabled) {
    const hw = rec.collider.halfW * (rec.collider.autoSync ? sx : 1);
    const hd = rec.collider.halfD * (rec.collider.autoSync ? sz : 1);
    const center = localToWorldXZ(rec.x, rec.z, yaw, rec.collider.offsetX * sx, rec.collider.offsetZ * sz);
    const ch = 1.85 * sy;
    v.selectedColliderMesh.visible = true;
    v.selectedColliderMesh.position.set(center.x, baseY + ch * 0.5, center.z);
    v.selectedColliderMesh.rotation.set(0, yaw, 0);
    v.selectedColliderMesh.scale.set(hw * 2, ch, hd * 2);
  } else {
    v.selectedColliderMesh.visible = false;
  }

  const trigMultX = rec.trigger.autoSync ? sx : 1, trigMultY = rec.trigger.autoSync ? sy : 1, trigMultZ = rec.trigger.autoSync ? sz : 1;
  const tPos = localToWorldXZ(rec.x, rec.z, yaw, rec.trigger.offsetX * trigMultX, rec.trigger.offsetZ * trigMultZ);
  v.selectedTriggerMesh.visible = true;
  v.selectedTriggerMesh.position.set(tPos.x, baseY + rec.trigger.offsetY * trigMultY, tPos.z);
  v.selectedTriggerMesh.rotation.set(0, yaw, 0);
  v.selectedTriggerMesh.scale.set(rec.trigger.sizeX * trigMultX, rec.trigger.sizeY * trigMultY, rec.trigger.sizeZ * trigMultZ);

  const anchorPoints = [
    rec.anchors.hingeWorld, rec.anchors.enterFrontPoint, rec.anchors.enterInsidePoint,
    rec.anchors.exitPoint, rec.anchors.smashPoint, rec.anchors.escapeStartPoint,
    rec.anchors.escapeEndPoint, rec.anchors.buttonPowerPoint, rec.anchors.buttonLightsPoint,
  ].filter((pt): pt is NonNullable<typeof pt> => Boolean(pt));

  for (let i = 0; i < Math.min(anchorPoints.length, v.anchorSpheres.length); i++) {
    const p = anchorPoints[i];
    v.anchorSpheres[i].visible = true;
    v.anchorSpheres[i].position.set(p.x, p.y, p.z);
  }
}
