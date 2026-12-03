import * as THREE from 'three';
import type { LevelWallSegmentSummary } from '../../../types/editor';
import type { EditorHostInternal } from './EditorTypes';

const _camDir = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _ndc = new THREE.Vector2();

export function isPickableEditorMesh(obj: THREE.Object3D): boolean {
  if (obj.userData?.isTriggerHit) return false;
  const mat = (obj as THREE.Mesh).material;
  if (mat) {
    if (Array.isArray(mat)) {
      if (mat.every((m) => m && m.visible === false)) return false;
    } else if (mat.visible === false) {
      return false;
    }
  }
  return true;
}

export function computeEditorCameraBasis(
  cameraYaw: number,
  cameraPitch: number,
  outForward: THREE.Vector3,
  outRight: THREE.Vector3,
): void {
  const cosP = Math.cos(cameraPitch);
  const sinP = Math.sin(cameraPitch);
  const sinY = Math.sin(cameraYaw);
  const cosY = Math.cos(cameraYaw);
  outForward.set(-sinY * cosP, sinP, -cosY * cosP).normalize();
  outRight.set(cosY, 0, -sinY).normalize();
}

export function createEditorInputController(
  h: EditorHostInternal,
  ops: {
    setGizmoMode: (m: 'translate' | 'rotate' | 'scale') => void;
    duplicateSelected: () => void;
    deleteSelected: () => void;
    saveAllNow: () => void;
  },
) {
  const keysDown = new Set<string>();
  const raycaster = new THREE.Raycaster();
  const pickHits: THREE.Intersection[] = [];
  const pickCandidates: THREE.Object3D[] = [];
  let draggingLook = false;
  let lookButtonMask = 0;
  let activeLookPointerId: number | null = null;
  const pointerDownPos = { x: 0, y: 0 };
  const lastLookPos = { x: 0, y: 0 };
  let pendingPointerSelect = false;
  let gizmoDraggedSinceDown = false;

  const stopDraggingLook = () => {
    const dom = h.bridge.renderer.domElement;
    if (activeLookPointerId !== null) {
      try {
        if (dom.hasPointerCapture(activeLookPointerId)) dom.releasePointerCapture(activeLookPointerId);
      } catch {
        // ignore pointer capture release errors
      }
      activeLookPointerId = null;
    }
    draggingLook = false;
    lookButtonMask = 0;
    h.transformControls.enabled = true;
  };

  const clearInputState = () => {
    keysDown.clear();
    stopDraggingLook();
    pendingPointerSelect = false;
    gizmoDraggedSinceDown = false;
  };

  const isTypingInInput = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    if (tag === 'TEXTAREA') return true;
    if (tag === 'INPUT') {
      const t = ((target as HTMLInputElement).type || 'text').toLowerCase();
      return t === 'text' || t === 'number' || t === 'search' || t === 'email' || t === 'password' || t === 'url';
    }
    return false;
  };

  const findLevelWallSegmentAtPoint = (point: THREE.Vector3, tierHint?: 'upper' | 'basement' | 'shared'): LevelWallSegmentSummary | null => {
    const convertedIds = new Set(h.getSubtractions().filter((s) => s.enabled).map((s) => s.id));
    let best: LevelWallSegmentSummary | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < h.levelWallSegmentsCache.length; i++) {
      const seg = h.levelWallSegmentsCache[i];
      const hx = seg.sizeX * 0.5 + 0.16, hy = seg.sizeY * 0.5 + 0.16, hz = seg.sizeZ * 0.5 + 0.16;
      const dx = Math.max(0, Math.abs(point.x - seg.x) - seg.sizeX * 0.5);
      const dy = Math.max(0, Math.abs(point.y - seg.y) - seg.sizeY * 0.5);
      const dz = Math.max(0, Math.abs(point.z - seg.z) - seg.sizeZ * 0.5);
      const insideExpanded = Math.abs(point.x - seg.x) <= hx && Math.abs(point.y - seg.y) <= hy && Math.abs(point.z - seg.z) <= hz;
      if (!insideExpanded && Math.hypot(dx, dy, dz) > 0.65) continue;
      const distSq = dx * dx + dy * dy + dz * dz;
      const centerDistSq = (point.x - seg.x) ** 2 + (point.y - seg.y) ** 2 + (point.z - seg.z) ** 2;
      const score = distSq * 100 + centerDistSq * 0.05 + (tierHint && seg.tier !== tierHint ? 12 : 0) + (convertedIds.has(`sub_wall_${seg.id}`) ? 25 : 0);
      if (score < bestScore) { bestScore = score; best = seg; }
    }
    return best;
  };

  const pickObjectAtClientPos = (clientX: number, clientY: number) => {
    const rect = h.bridge.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(_ndc, h.bridge.camera);
    raycaster.far = 90;
    pickCandidates.length = 0;
    if (h.visuals.subtractionsGroup.visible) for (const sGrp of h.visuals.subtractionMeshes.values()) pickCandidates.push(sGrp);
    for (const grp of h.bridge.worldGeom.sceneObjectGroups.values()) if (grp.visible) pickCandidates.push(grp);
    for (const aGrp of h.bridge.worldGeom.archBlockGroups.values()) if (aGrp.visible) pickCandidates.push(aGrp);
    for (const mGrp of h.visuals.markerGroups.values()) pickCandidates.push(mGrp);

    pickHits.length = 0;
    raycaster.intersectObjects(pickCandidates, true, pickHits);
    for (const hit of pickHits) {
      if (!isPickableEditorMesh(hit.object)) continue;
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        const subId = cur.userData?.subtractionId as string | undefined;
        if (subId) { h.selectSubtractionById(subId); return; }
        const archId = cur.userData?.archBlockId as string | undefined;
        if (archId) { h.selectArchById(archId); return; }
        const sid = cur.userData?.sceneObjectId as string | undefined;
        if (sid) { h.selectById(sid); return; }
        cur = cur.parent;
      }
    }

    const wallMeshes = h.bridge.worldGeom.levelWallMeshes;
    if (wallMeshes.length > 0) {
      pickHits.length = 0;
      raycaster.intersectObjects(wallMeshes.filter((m) => m.visible), false, pickHits);
      for (const hit of pickHits) {
        if (hit.object.userData?.isLevelWallMesh) {
          const tierHint = hit.object.userData.levelWallTier as 'upper' | 'basement' | 'shared' | undefined;
          const seg = findLevelWallSegmentAtPoint(hit.point, tierHint);
          if (seg) { h.selectWallSegmentById(seg.id, false); return; }
        }
      }
    }
    h.selectById(null);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!h.active) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
      e.preventDefault(); keysDown.clear();
      if (!e.repeat) ops.saveAllNow();
      return;
    }
    if (isTypingInInput(e.target)) {
      if ((e.code === 'Escape' || e.code === 'Enter') && e.target instanceof HTMLInputElement) e.target.blur();
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      if (!e.repeat && e.code === 'KeyD') { e.preventDefault(); keysDown.clear(); ops.duplicateSelected(); }
      return;
    }
    if (e.altKey) return;
    if (!e.repeat) {
      if (e.code === 'Delete' || e.code === 'Backspace') { e.preventDefault(); ops.deleteSelected(); return; }
      if (e.code === 'KeyG' || e.code === 'Digit1') { ops.setGizmoMode('translate'); return; }
      if (e.code === 'KeyR' || e.code === 'Digit2') { ops.setGizmoMode('rotate'); return; }
      if (e.code === 'KeyT' || e.code === 'Digit3') { ops.setGizmoMode('scale'); return; }
      if (e.code === 'KeyF') { h.focusCameraOnSelected(); return; }
    }
    const isNavKey = e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD' ||
      e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'KeyC' || e.code === 'Space' ||
      e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code.startsWith('Arrow');
    if (isNavKey) {
      const activeEl = document.activeElement;
      if (activeEl instanceof HTMLElement && activeEl !== document.body && !isTypingInInput(activeEl)) activeEl.blur();
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    }
    keysDown.add(e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => { keysDown.delete(e.code); };
  const onBlur = () => { clearInputState(); };
  const onVisibilityChange = () => { if (document.hidden) clearInputState(); };

  const onTransformDraggingChanged = (event: { value?: unknown }) => {
    if (event.value) gizmoDraggedSinceDown = true;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!h.active || h.isGizmoDragging) return;
    pointerDownPos.x = e.clientX; pointerDownPos.y = e.clientY;
    lastLookPos.x = e.clientX; lastLookPos.y = e.clientY;
    const isLookTrigger = e.button === 2 || e.button === 1 || (e.button === 0 && e.altKey);
    if (isLookTrigger) {
      e.preventDefault(); e.stopPropagation();
      pendingPointerSelect = false; gizmoDraggedSinceDown = false; draggingLook = true;
      lookButtonMask = e.button === 2 ? 2 : e.button === 1 ? 4 : 1;
      h.transformControls.enabled = false;
      const dom = h.bridge.renderer.domElement;
      try { dom.setPointerCapture(e.pointerId); activeLookPointerId = e.pointerId; } catch { activeLookPointerId = null; }
      return;
    }
    if (e.button === 0) {
      stopDraggingLook();
      gizmoDraggedSinceDown = false;
      pendingPointerSelect = !Boolean(h.gizmoHelper.visible && h.transformControls.axis);
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!h.active || !draggingLook || h.isGizmoDragging) return;
    if ((e.buttons & lookButtonMask) === 0) { stopDraggingLook(); return; }
    const rawDx = e.clientX - lastLookPos.x, rawDy = e.clientY - lastLookPos.y;
    lastLookPos.x = e.clientX; lastLookPos.y = e.clientY;
    const sens = 0.0028 * h.bridge.getSettings().lookSensitivity;
    h.cameraYaw -= Math.max(-90, Math.min(90, rawDx)) * sens;
    h.cameraPitch = Math.max(-1.45, Math.min(1.45, h.cameraPitch - Math.max(-90, Math.min(90, rawDy)) * sens));
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!h.active) return;
    if (draggingLook) {
      const releasedMask = e.button === 2 ? 2 : e.button === 1 ? 4 : e.button === 0 ? 1 : 0;
      if (releasedMask === lookButtonMask || (e.buttons & lookButtonMask) === 0) stopDraggingLook();
      return;
    }
    if (e.button === 0 && pendingPointerSelect) {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      const hadGizmoDrag = gizmoDraggedSinceDown || h.isGizmoDragging;
      pendingPointerSelect = false;
      gizmoDraggedSinceDown = false;
      if (dist < 8 && !hadGizmoDrag) pickObjectAtClientPos(e.clientX, e.clientY);
    } else {
      pendingPointerSelect = false;
      gizmoDraggedSinceDown = false;
    }
  };

  const onPointerCancel = () => { stopDraggingLook(); pendingPointerSelect = false; gizmoDraggedSinceDown = false; };
  const onWheel = (e: WheelEvent) => {
    if (!h.active || !h.noclip || e.deltaY === 0) return;
    e.preventDefault();
    computeEditorCameraBasis(h.cameraYaw, h.cameraPitch, _camDir, _camRight);
    const step = (e.shiftKey ? 2.6 : 1.15) * (e.deltaY < 0 ? 1 : -1);
    const mag = Math.min(2.0, Math.max(0.45, Math.abs(e.deltaY) / 100));
    h.bridge.camera.position.addScaledVector(_camDir, step * mag);
  };

  const attachDomEvents = () => {
    const dom = h.bridge.renderer.domElement;
    window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur); document.addEventListener('visibilitychange', onVisibilityChange);
    dom.addEventListener('pointerdown', onPointerDown, { capture: true }); dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onPointerMove); window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    h.transformControls.addEventListener('dragging-changed', onTransformDraggingChanged);
  };
  const detachDomEvents = () => {
    const dom = h.bridge.renderer.domElement;
    window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur); document.removeEventListener('visibilitychange', onVisibilityChange);
    dom.removeEventListener('pointerdown', onPointerDown, { capture: true }); dom.removeEventListener('wheel', onWheel);
    window.removeEventListener('pointermove', onPointerMove); window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
    h.transformControls.removeEventListener('dragging-changed', onTransformDraggingChanged);
  };
  const updateCameraNoclip = (dt: number) => {
    if (!h.active) return;
    const cam = h.bridge.camera;
    cam.rotation.set(h.cameraPitch, h.cameraYaw, 0, 'YXZ');
    let fwd = 0, right = 0, up = 0;
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) fwd += 1;
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) fwd -= 1;
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) right += 1;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) right -= 1;
    if (keysDown.has('Space') || keysDown.has('KeyE')) up += 1;
    if (keysDown.has('KeyC') || keysDown.has('KeyQ')) up -= 1;
    if (fwd === 0 && right === 0 && up === 0) return;
    const speed = (keysDown.has('ShiftLeft') || keysDown.has('ShiftRight')) ? 16.0 : 7.5;
    computeEditorCameraBasis(h.cameraYaw, h.cameraPitch, _camDir, _camRight);
    if (fwd !== 0) cam.position.addScaledVector(_camDir, fwd * speed * dt);
    if (right !== 0) cam.position.addScaledVector(_camRight, right * speed * dt);
    if (up !== 0) cam.position.y += up * speed * dt;
  };

  return { clearInputState, attachDomEvents, detachDomEvents, updateCameraNoclip };
}
