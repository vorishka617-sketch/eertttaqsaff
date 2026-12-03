import type { GameSettings } from '../../../types/game';
import type { AudioEngine } from '../../audio/AudioEngine';
import type { DebugSceneEditor } from '../../editor/DebugSceneEditor';
import type { PlayerController } from '../../entities/PlayerController';
import type { FramePacer } from '../FramePacer';
import type { PotionAlchemyManager } from '../PotionAlchemyManager';
import type { EngineCallbacks, EngineCombinedState } from './EngineTypes';

export interface InputHandlerHost {
  st: EngineCombinedState;
  player: PlayerController;
  audio: AudioEngine;
  potionManager: PotionAlchemyManager;
  framePacer: FramePacer;
  callbacks: EngineCallbacks;
  getSettings: () => GameSettings;
  getIsPaused: () => boolean;
  getIsDisposed: () => boolean;
  getEditor: () => DebugSceneEditor | null;
  getActiveCanvas: () => HTMLCanvasElement | null;
  getContainerSize: () => { width: number; height: number };
  getIsSoftwareGl: () => boolean;
  onResizeRenderer: (w: number, h: number, pixelRatio: number, effectScale: number) => void;
  toggleDebugEditor: () => void;
  toggleFlashlight: () => void;
  triggerInteract: () => void;
  triggerGrabOrDrop: () => void;
  triggerStowCarried: () => void;
  toggleDoorLock: () => void;
  toggleEyeVision: () => void;
  toggleZoom: () => void;
  selectInventorySlot: (idx: number) => void;
  cycleInventory: (dir: 1 | -1) => void;
  installFlashlightUpgrade: () => void;
  updateCrosshairRaycast: (force: boolean) => void;
  canStrikeDoctorNow: () => boolean;
  triggerFightBack: () => void;
  addLookDelta: (dx: number, dy: number) => void;
  onResetPerfClock: () => void;
  emitNoise: (hudLevel: number, alertRadius: number) => void;
  emitHud: () => void;
}

export interface AttachedInputBundle {
  onMouseDown: (e: MouseEvent) => void;
  onContextMenu: (e: MouseEvent) => void;
  detach: () => void;
}

function isMovementOrStanceCode(code: string): boolean {
  return (
    code === 'KeyW' ||
    code === 'KeyA' ||
    code === 'KeyS' ||
    code === 'KeyD' ||
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'ShiftLeft' ||
    code === 'ShiftRight' ||
    code === 'Space' ||
    code === 'ControlLeft' ||
    code === 'KeyC'
  );
}

function isTypingInInput(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.tagName === 'TEXTAREA') return true;
  if (target.tagName === 'INPUT') {
    const t = ((target as HTMLInputElement).type || 'text').toLowerCase();
    return t === 'text' || t === 'number' || t === 'search' || t === 'email' || t === 'password' || t === 'url';
  }
  return false;
}

export function attachEngineInputHandlers(host: InputHandlerHost): AttachedInputBundle {
  let wheelAccum = 0;
  let lastWheelStepAt = 0;

  const adjustZoom = (delta: number) => {
    const next = Math.max(1.5, Math.min(4.5, Math.round((host.st.zoomLevel + delta) * 10) / 10));
    if (next !== host.st.zoomLevel) {
      host.st.zoomLevel = next;
      try {
        localStorage.setItem('deadbolt_zoom_level', String(next));
      } catch {
        // ignore storage error
      }
      host.emitHud();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const { st, player } = host;
    const editor = host.getEditor();

    if (
      e.code === 'F2' &&
      !e.repeat &&
      !isTypingInInput(e.target) &&
      st.endingMode === 'none' &&
      !st.jumpscareActive
    ) {
      e.preventDefault();
      host.toggleDebugEditor();
      return;
    }

    if (
      host.getIsPaused() ||
      st.endingMode !== 'none' ||
      st.jumpscareActive ||
      (st.wakeUpActive && !editor?.active)
    ) {
      return;
    }

    if (editor?.active) {
      if (editor.noclip || isTypingInInput(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!e.repeat) {
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') player.toggleCrouch();
        if ((e.code === 'Space' || e.code === 'ControlLeft' || e.code === 'KeyC') && player.crouchToggled) {
          player.crouchToggled = false;
          player.isCrouching = false;
        }
        if (e.code === 'KeyE') host.triggerInteract();
        if (e.code === 'KeyR') host.toggleDoorLock();
      }
      if (isMovementOrStanceCode(e.code)) {
        const activeEl = document.activeElement;
        if (activeEl instanceof HTMLElement && activeEl !== document.body && !isTypingInInput(activeEl)) {
          activeEl.blur();
        }
        if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
        player.keysDown.add(e.code);
      }
      return;
    }

    if (isTypingInInput(e.target)) return;
    if (isMovementOrStanceCode(e.code)) {
      const activeEl = document.activeElement;
      if (activeEl instanceof HTMLElement && activeEl !== document.body && !isTypingInInput(activeEl)) {
        activeEl.blur();
      }
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    }

    host.audio.unlockAndStartAmbient(false);
    if (!e.repeat) {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        player.toggleCrouch();
        host.emitHud();
      }
      if ((e.code === 'Space' || e.code === 'ControlLeft' || e.code === 'KeyC') && player.crouchToggled) {
        player.crouchToggled = false;
        player.isCrouching = false;
      }
      if (e.code === 'KeyF') host.toggleFlashlight();
      if (e.code === 'KeyE') {
        player.triggerInteractPulse();
        host.emitHud();
        host.triggerInteract();
      }
      if (e.code === 'KeyG') {
        player.triggerInteractPulse();
        host.triggerGrabOrDrop();
      }
      if (e.code === 'KeyQ') host.triggerStowCarried();
      if (e.code === 'KeyR') host.toggleDoorLock();
      if (e.code === 'KeyV') host.toggleEyeVision();
      if (e.code === 'KeyZ') host.toggleZoom();
      if (e.code === 'KeyM' && st.hasMap) host.callbacks.onToggleMap?.();
      if (e.code.startsWith('Digit')) {
        const slotIdx = Number(e.code.slice(5)) - 1;
        if (slotIdx >= 0 && slotIdx < 9) host.selectInventorySlot(slotIdx);
      }
    }
    const wasDown = player.keysDown.has(e.code);
    player.keysDown.add(e.code);
    if (!wasDown && (isMovementOrStanceCode(e.code) || e.code === 'KeyE')) host.emitHud();
  };

  const onKeyUp = (e: KeyboardEvent) => {
    const deleted = host.player.keysDown.delete(e.code);
    if (deleted && (isMovementOrStanceCode(e.code) || e.code === 'KeyE')) host.emitHud();
  };

  const onWheel = (e: WheelEvent) => {
    const { st } = host;
    if (host.getIsPaused() || st.endingMode !== 'none' || st.jumpscareActive || st.wakeUpActive || host.getEditor()?.active) {
      return;
    }
    if (host.getSettings().uiPreset === 'pc') e.preventDefault();
    if (e.deltaY === 0) return;

    const now = performance.now();
    if (st.manualZoom && !st.eyeVisionActive) {
      if (Math.abs(e.deltaY) >= 24) {
        if (now - lastWheelStepAt >= 35) {
          adjustZoom(e.deltaY < 0 ? 0.3 : -0.3);
          lastWheelStepAt = now;
        }
        wheelAccum = 0;
        return;
      }
      wheelAccum += e.deltaY;
      if (Math.abs(wheelAccum) >= 32) {
        if (now - lastWheelStepAt >= 35) {
          adjustZoom(wheelAccum < 0 ? 0.3 : -0.3);
          lastWheelStepAt = now;
        }
        wheelAccum = 0;
      }
      return;
    }

    if (Math.abs(e.deltaY) >= 40) {
      if (now - lastWheelStepAt >= 55) {
        host.cycleInventory(e.deltaY > 0 ? 1 : -1);
        lastWheelStepAt = now;
      }
      wheelAccum = 0;
      return;
    }

    wheelAccum += e.deltaY;
    if (Math.abs(wheelAccum) >= 45) {
      if (now - lastWheelStepAt >= 55) {
        host.cycleInventory(wheelAccum > 0 ? 1 : -1);
        lastWheelStepAt = now;
      }
      wheelAccum = 0;
    }
  };

  const onMouseDown = (e: MouseEvent) => {
    const { st, player } = host;
    if (host.getIsPaused() || st.endingMode !== 'none' || st.jumpscareActive || st.wakeUpActive || host.getEditor()?.active) {
      return;
    }
    host.audio.unlockAndStartAmbient(false);
    if (e.button === 1) {
      e.preventDefault();
      host.cycleInventory(1);
      return;
    }
    if (e.button === 2) {
      player.setMouseButtonVisual('rmb', true);
      if (!player.isHiding) host.updateCrosshairRaycast(true);
      if (!player.isHiding && st.crosshairItem && (st.crosshairItem.type === 'door' || st.crosshairItem.type === 'basement_door')) {
        host.triggerInteract();
        host.emitHud();
        return;
      }
      if (st.hasFlashlightMod && st.selectedItemId === 'flashlight_mod') {
        host.installFlashlightUpgrade();
        host.emitHud();
        return;
      }
      if (st.hasMap && st.selectedItemId === 'hospital_map') {
        host.callbacks.onToggleMap?.();
        host.emitHud();
        return;
      }
      st.manualZoom = true;
      host.emitHud();
      return;
    }
    if (e.button === 0) player.setMouseButtonVisual('lmb', true);

    const performPrimaryLmbAction = () => {
      if (st.lockerTransition || player.isHiding) {
        host.emitHud();
        return;
      }
      host.updateCrosshairRaycast(true);
      if (host.canStrikeDoctorNow()) {
        host.triggerFightBack();
      } else if (st.crosshairItem && st.crosshairItem.type !== 'locker') {
        host.triggerInteract();
      } else if (
        st.selectedItemId === 'weapon' ||
        st.selectedItemId === 'broken_axe' ||
        st.selectedItemId === 'crowbar' ||
        st.selectedItemId === 'hammer'
      ) {
        player.swingTimer = 0.42;
        host.audio.playSwingWhoosh(st.selectedItemId === 'crowbar');
        host.emitNoise(0.72, 11.5);
      }
    };

    const activeDom = host.getActiveCanvas();
    const wasPointerLocked = Boolean(activeDom && document.pointerLockElement === activeDom);
    if (e.button === 0) {
      performPrimaryLmbAction();
    }
    if (host.getSettings().uiPreset === 'pc' && !wasPointerLocked && activeDom) {
      try {
        const lockPromise = activeDom.requestPointerLock() as unknown as Promise<void> | undefined;
        if (lockPromise && typeof lockPromise.catch === 'function') {
          lockPromise.catch(() => {});
        }
      } catch {
        // fallback drag
      }
    }
    player.isDraggingLook = true;
    player.lastDragX = e.clientX;
    player.lastDragY = e.clientY;
    host.emitHud();
  };

  const onMouseUp = (e: MouseEvent) => {
    const { st, player } = host;
    if (host.getEditor()?.active) {
      player.isDraggingLook = false;
      player.setMouseButtonVisual('lmb', false);
      player.setMouseButtonVisual('rmb', false);
      return;
    }
    if (e.button === 0) {
      player.setMouseButtonVisual('lmb', false);
      host.emitHud();
    }
    if (e.button === 2) {
      player.setMouseButtonVisual('rmb', false);
      if (st.manualZoom) st.manualZoom = false;
      host.emitHud();
    }
    player.isDraggingLook = false;
  };

  const onMouseMove = (e: MouseEvent) => {
    const { st, player } = host;
    if (host.getIsPaused() || st.endingMode !== 'none' || st.jumpscareActive || st.wakeUpActive || host.getEditor()?.active) {
      return;
    }
    const zoomScale = st.manualZoom ? Math.max(0.28, 1 / st.zoomLevel) : 1;
    const turnMult = host.potionManager.getTurnRateMultiplier();
    const activeDom = host.getActiveCanvas();
    if (activeDom && document.pointerLockElement === activeDom) {
      player.applyLookDelta(e.movementX, e.movementY, host.getSettings(), st.eyeVisionActive, zoomScale, turnMult);
      host.addLookDelta(e.movementX, e.movementY);
    } else if (player.isDraggingLook) {
      const dx = e.clientX - player.lastDragX;
      const dy = e.clientY - player.lastDragY;
      player.lastDragX = e.clientX;
      player.lastDragY = e.clientY;
      player.applyLookDelta(dx * 1.25, dy * 1.15, host.getSettings(), st.eyeVisionActive, zoomScale, turnMult);
      host.addLookDelta(dx * 1.25, dy * 1.15);
    }
  };

  const onContextMenu = (e: MouseEvent) => e.preventDefault();
  const onPointerLockChange = () => {
    const activeDom = host.getActiveCanvas();
    host.player.pointerLocked = Boolean(activeDom && document.pointerLockElement === activeDom);
    host.emitHud();
  };
  const onVisibilityChange = () => {
    if (document.hidden) {
      host.player.resetMovementInputs();
      host.st.manualZoom = false;
      host.emitHud();
    }
    host.framePacer.resetClock();
    host.onResetPerfClock();
  };
  const onWindowBlur = () => {
    host.player.resetMovementInputs();
    host.st.manualZoom = false;
    host.emitHud();
  };
  const onResize = () => {
    if (host.getIsDisposed()) return;
    const { width, height } = host.getContainerSize();
    const s = host.getSettings();
    const isHigh = s.shaderQuality === 'high';
    const pixelRatio = Math.min(window.devicePixelRatio || 1, host.getIsSoftwareGl() ? 1.0 : isHigh ? 1.15 : 1.0);
    host.onResizeRenderer(width, height, pixelRatio, s.effectScale);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('resize', onResize);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    onMouseDown,
    onContextMenu,
    detach: () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
