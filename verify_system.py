#!/usr/bin/env python3
"""
System verification script for Deadbolt: The Asylum Shift.
Validates:
  1. Max 500 lines per .ts, .tsx, and .rs file in src/ and src-tauri/src/
  2. Relative TS/TSX import resolution and Rust module declarations
  3. SignalBus completeness: every key in GameSignalMap is emitted AND subscribed
  4. Zero leftover wgpu / wgsl / HorrorWebGpu / rustWgpu references
  5. Bevy 0.15 + Rapier3D, Swept-OBB physics grab, abilities, quest nodes, wake-up, FPS/V-Sync, and smooth flashlight fade wiring
  6. Structural invariants for HUD/input, 3D flashlight orientation, raycast fallback, and Doctor AI
  7. TypeScript typecheck (`tsc --noEmit`) & headless behavioral regression tests via `npx tsx`
"""

from __future__ import annotations

import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC_DIR = ROOT / "src"
RUST_SRC_DIR = ROOT / "src-tauri" / "src"
MAX_LINES = 500

TS_IMPORT_RE = re.compile(
    r"""(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]"""
)
RUST_MOD_RE = re.compile(r"""^\s*(?:pub\s+)?mod\s+([A-Za-z0-9_]+)\s*;""", re.MULTILINE)
SIGNAL_MAP_RE = re.compile(r"""export\s+interface\s+GameSignalMap\s*\{([\s\S]*?)\n\}""")
SIGNAL_KEY_RE = re.compile(r"""^\s*'([^']+)'\s*:""", re.MULTILINE)
FORBIDDEN_WGPU_RE = re.compile(r"""\b(?:wgpu|wgsl|rustWgpu|gpu_wgpu|HorrorWebGpu|HorrorWgsl)\b""", re.IGNORECASE)

REQUIRED_GAMEPLAY_TOKENS: list[tuple[str, str]] = [
    ("Physical grab trigger", "triggerGrabOrDrop"),
    ("Physical stow trigger", "triggerStowCarried"),
    ("Core interact trigger", "triggerInteract"),
    ("Melee strike trigger", "triggerFightBack"),
    ("Door lock toggle", "toggleDoorLock"),
    ("Flashlight toggle", "toggleFlashlight"),
    ("Smooth flashlight fade controller", "FlashlightFadeController"),
    ("Eye vision toggle", "toggleEyeVision"),
    ("Zoom toggle", "toggleZoom"),
    ("Wire cutters item", "wire_cutters"),
    ("Bolt cutters item", "bolt_cutters"),
    ("Hammer item", "hammer"),
    ("Screwdriver item", "screwdriver"),
    ("Electrical panel node", "electrical_panel"),
    ("Chained barrier node", "chained_barrier"),
    ("Nailed crate node", "nailed_crate"),
    ("Vent grate node", "vent_grate"),
    ("Patient wake-up state", "wakeUpActive"),
    ("FPS pacing setting", "targetFps"),
    ("V-Sync setting", "vsync"),
    ("Carried item HUD field", "carriedItem"),
    ("Hand reach HUD field", "handReachActive"),
    ("Bevy frame pacing bridge", "rustBevySetFramePacing"),
]


def resolve_ts_import(source_file: Path, spec: str) -> bool:
    base = (source_file.parent / spec).resolve()
    candidates = [
        base,
        Path(f"{base}.ts"),
        Path(f"{base}.tsx"),
        Path(f"{base}.d.ts"),
        Path(f"{base}.json"),
        Path(f"{base}.css"),
        base / "index.ts",
        base / "index.tsx",
    ]
    return any(p.is_file() for p in candidates)


def resolve_rust_mod(source_file: Path, mod_name: str) -> bool:
    if source_file.name in ("lib.rs", "main.rs", "mod.rs"):
        parent = source_file.parent
    else:
        parent = source_file.parent / source_file.stem
    return (parent / f"{mod_name}.rs").is_file() or (parent / mod_name / "mod.rs").is_file()


def check_line_limits(files: list[Path]) -> list[str]:
    errors: list[str] = []
    for path in files:
        line_count = len(path.read_text(encoding="utf-8").splitlines())
        if line_count > MAX_LINES:
            rel = path.relative_to(ROOT)
            errors.append(f"Line limit exceeded ({line_count} > {MAX_LINES}): {rel}")
    return errors


def check_imports_and_mods(ts_files: list[Path], rs_files: list[Path]) -> list[str]:
    errors: list[str] = []
    for path in ts_files:
        text = path.read_text(encoding="utf-8")
        for match in TS_IMPORT_RE.finditer(text):
            spec = match.group(1)
            if not resolve_ts_import(path, spec):
                rel = path.relative_to(ROOT)
                errors.append(f"Unresolved TS/TSX import '{spec}' in {rel}")
    for path in rs_files:
        text = path.read_text(encoding="utf-8")
        for match in RUST_MOD_RE.finditer(text):
            mod_name = match.group(1)
            if not resolve_rust_mod(path, mod_name):
                rel = path.relative_to(ROOT)
                errors.append(f"Unresolved Rust mod '{mod_name}' in {rel}")
    return errors


def check_signals(ts_files: list[Path]) -> tuple[list[str], int]:
    signal_bus_path = SRC_DIR / "game" / "signals" / "SignalBus.ts"
    if not signal_bus_path.is_file():
        return [f"Missing SignalBus definition at {signal_bus_path.relative_to(ROOT)}"], 0

    bus_text = signal_bus_path.read_text(encoding="utf-8")
    m = SIGNAL_MAP_RE.search(bus_text)
    if not m:
        return ["Could not parse GameSignalMap in SignalBus.ts"], 0

    signals = SIGNAL_KEY_RE.findall(m.group(1))
    all_ts_text = "\n".join(p.read_text(encoding="utf-8") for p in ts_files)
    errors: list[str] = []

    for sig in signals:
        emit_re = re.compile(rf"\.emit\(\s*['\"]{re.escape(sig)}['\"]")
        on_re = re.compile(rf"\.on\(\s*['\"]{re.escape(sig)}['\"]")
        if not emit_re.search(all_ts_text):
            errors.append(f"Signal '{sig}' is never emitted via .emit('{sig}', ...)")
        if not on_re.search(all_ts_text):
            errors.append(f"Signal '{sig}' is never subscribed via .on('{sig}', ...)")
    return errors, len(signals)


def check_no_wgpu_leftovers(all_files: list[Path]) -> list[str]:
    errors: list[str] = []
    for path in all_files:
        text = path.read_text(encoding="utf-8", errors="ignore")
        for match in FORBIDDEN_WGPU_RE.finditer(text):
            rel = path.relative_to(ROOT)
            errors.append(f"Forbidden wgpu/wgsl token '{match.group(0)}' in {rel}")
    return errors


def check_bevy_and_abilities(ts_files: list[Path], rs_files: list[Path]) -> list[str]:
    errors: list[str] = []
    cargo_toml = ROOT / "src-tauri" / "Cargo.toml"
    cargo_text = cargo_toml.read_text(encoding="utf-8") if cargo_toml.is_file() else ""
    for dep in ("bevy =", "bevy_rapier3d ="):
        if dep not in cargo_text:
            errors.append(f"Missing Rust dependency '{dep}' in src-tauri/Cargo.toml")

    rust_text = "\n".join(p.read_text(encoding="utf-8") for p in rs_files)
    for cmd in (
        "rust_bevy_get_status",
        "rust_bevy_set_frame_pacing",
        "rust_bevy_grab_item",
        "rust_bevy_release_item",
        "rust_bevy_step_physics",
        "FlashlightFadeEnvelope",
    ):
        if cmd not in rust_text:
            errors.append(f"Missing Rust Bevy symbol '{cmd}' in src-tauri/src/")

    ts_text = "\n".join(p.read_text(encoding="utf-8") for p in ts_files)
    for label, token in REQUIRED_GAMEPLAY_TOKENS:
        if token not in ts_text:
            errors.append(f"Missing wired token for {label}: '{token}'")
    return errors


def check_critical_regressions() -> list[str]:
    errors: list[str] = []
    arm_rig = (SRC_DIR / "game" / "entities" / "hands" / "PlayerArmRig.ts").read_text(encoding="utf-8")
    if "bodyGeo.rotateX(-Math.PI / 2)" not in arm_rig or "headGeo.rotateX(-Math.PI / 2)" not in arm_rig:
        errors.append("PlayerArmRig flashlight geometry must use rotateX(-Math.PI / 2) so bezel faces forward (-Z)")

    touch_ui = (SRC_DIR / "components" / "TouchControls.tsx").read_text(encoding="utf-8")
    if "z-15" not in touch_ui:
        errors.append("TouchControls look-drag overlay must sit at z-15 below z-20 HUD buttons")

    input_h = (SRC_DIR / "game" / "core" / "engine" / "EngineInputHandlers.ts").read_text(encoding="utf-8")
    if "pendingUnlockedLmb" in input_h:
        errors.append("EngineInputHandlers must not defer unlocked LMB clicks behind pendingUnlockedLmb")
    if "performPrimaryLmbAction()" not in input_h or "requestPointerLock" not in input_h:
        errors.append("EngineInputHandlers must execute performPrimaryLmbAction() immediately and request pointer lock on LMB")
    if "e.code === 'F2'" not in input_h or "e.code === 'KeyR'" not in input_h:
        errors.append("EngineInputHandlers must bind F2 (editor toggle) and KeyR (door close/lock)")

    ray = (SRC_DIR / "game" / "core" / "interaction" / "CrosshairRaycast.ts").read_text(encoding="utf-8")
    obb_ray = (SRC_DIR / "game" / "core" / "interaction" / "CrosshairObbRaycaster.ts").read_text(encoding="utf-8")
    if "findSynchronousObbRayHit" not in ray or "intersectRayObb" not in obb_ray:
        errors.append("CrosshairRaycast must use synchronous OBB raycasting from CrosshairObbRaycaster")

    doors_h = (SRC_DIR / "game" / "core" / "interaction" / "DoorLockerHandlers.ts").read_text(encoding="utf-8")
    if "pushPlayerClearOfDoorway" not in doors_h or "item.type !== 'basement_door'" not in doors_h:
        errors.append("DoorLockerHandlers must slam-close/push-clear and support basement_door in toggleDoorLock")

    ed_pick = (SRC_DIR / "game" / "editor" / "debug" / "EditorInputAndPick.ts").read_text(encoding="utf-8")
    if "isPickableEditorMesh" not in ed_pick or "{ capture: true }" not in ed_pick:
        errors.append("EditorInputAndPick must filter invisible hitboxes with isPickableEditorMesh and capture pointerdown")

    main_r = (SRC_DIR / "game" / "core" / "engine" / "EngineMainRenderer.ts").read_text(encoding="utf-8")
    if "heldViewmodels?.root.parent?.remove(params.heldViewmodels.root)" not in main_r:
        errors.append("EngineMainRenderer dispose must detach heldViewmodels.root from shared camera")

    post_p = (SRC_DIR / "game" / "HorrorPostProcess.ts").read_text(encoding="utf-8")
    if "curEditorBright" not in post_p or "params.editorBright" not in post_p:
        errors.append("HorrorPostProcess must support editorBright bypass for clear Debug Editor visibility")

    doc_nav = (SRC_DIR / "game" / "entities" / "doctor" / "DoctorPathfinding.ts").read_text(encoding="utf-8")
    if "if (nav.state !== 'CHASE')" not in doc_nav:
        errors.append("DoctorPathfinding must not abort CHASE when near locked basement door")

    return errors


BEHAVIORAL_TEST_TS = r"""
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FlashlightFadeController } from './src/game/lighting/FlashlightFadeController.ts';
import { createPlayerArmRig } from './src/game/entities/hands/PlayerArmRig.ts';
import { PlayerHandAnimator } from './src/game/entities/hands/PlayerHandAnimator.ts';
import { HospitalLayout } from './src/game/map/HospitalLayout.ts';
import { CollisionSystem } from './src/game/map/CollisionSystem.ts';
import { Pathfinder } from './src/game/map/Pathfinder.ts';
import { DoctorAI } from './src/game/entities/DoctorAI.ts';
import { SignalBus } from './src/game/signals/SignalBus.ts';
import { findFallbackRayHit, updateCrosshairRaycast } from './src/game/core/interaction/CrosshairRaycast.ts';
import { toggleDoorLock } from './src/game/core/interaction/DoorLockerHandlers.ts';
import { attachEngineInputHandlers } from './src/game/core/engine/EngineInputHandlers.ts';
import { disposeMainThreadRendererState } from './src/game/core/engine/EngineMainRenderer.ts';
import { EngineEditorFacade } from './src/game/core/engine/EngineEditorFacade.ts';
import { isPickableEditorMesh } from './src/game/editor/debug/EditorInputAndPick.ts';
import { createHorrorPostProcess } from './src/game/HorrorPostProcess.ts';
import type { InteractionContext } from './src/game/core/interaction/InteractionTypes.ts';
import { createInitialEngineState } from './src/game/core/engine/EngineTypes.ts';

// 1. FlashlightFadeController smooth ramp, gentle low-battery breath, and decay
const fade = new FlashlightFadeController();
fade.reset(false);
const offFrame = fade.step({ dt: 0.016, timeAccum: 0.1, flashlightOn: false, battery: 100, upgraded: false, eyeVisionActive: false });
assert.equal(offFrame.spotIntensity, 0, 'off flashlight should start at 0 intensity');

const frame1 = fade.step({ dt: 0.016, timeAccum: 0.12, flashlightOn: true, battery: 100, upgraded: false, eyeVisionActive: false });
assert.ok(frame1.spotIntensity > 0 && frame1.spotIntensity < 15, `first frame should ramp smoothly, got ${frame1.spotIntensity}`);

let warmed = frame1;
for (let i = 0; i < 40; i++) {
  warmed = fade.step({ dt: 0.016, timeAccum: 0.2 + i * 0.016, flashlightOn: true, battery: 100, upgraded: false, eyeVisionActive: false });
}
assert.ok(warmed.spotIntensity > 40, `should reach nominal brightness after ~0.64s, got ${warmed.spotIntensity}`);

const decay1 = fade.step({ dt: 0.05, timeAccum: 1.0, flashlightOn: false, battery: 100, upgraded: false, eyeVisionActive: false });
assert.ok(decay1.spotIntensity > 10 && decay1.spotIntensity < warmed.spotIntensity, `fade-out should decay gradually, got ${decay1.spotIntensity}`);

const lowBat = new FlashlightFadeController();
lowBat.reset(true);
for (let i = 0; i < 60; i++) {
  const lf = lowBat.step({ dt: 0.02, timeAccum: i * 0.02, flashlightOn: true, battery: 8, upgraded: false, eyeVisionActive: false });
  assert.ok(lf.activeLevel >= 0.5, `low-battery fade should stay smooth >= 0.5, got ${lf.activeLevel}`);
}

// 2. 3D Flashlight orientation + left arm pose aimed toward -Z (not up into ceiling)
const rig = createPlayerArmRig();
const handAnim = new PlayerHandAnimator();
for (let i = 0; i < 40; i++) {
  handAnim.update(rig, {
    dt: 0.016, timeAccum: i * 0.016, headBobPhase: 0, isMoving: false, isSprinting: false,
    isCrouching: false, lookDeltaX: 0, lookDeltaY: 0, swingProgress: 0, useProgress: 0,
    reachProgress: 0, flashlightOn: true, flashlightGlow: 1, activeId: null,
    carryingPhysics: false, carryPushback: 0, wakeUpProgress: 1,
  });
}
const rootGroup = new THREE.Group();
rootGroup.add(rig.left.shoulder, rig.right.shoulder);
rootGroup.updateMatrixWorld(true);
const netPitch = rig.left.upperArm.rotation.x + rig.left.forearm.rotation.x + rig.left.wrist.rotation.x;
assert.ok(Math.abs(netPitch) < 0.12, `left arm pitch should aim near horizontal (-Z), got ${netPitch}`);
const bodyGeo = (rig.flashlightProp.children[0] as THREE.Mesh).geometry;
const lensGeo = (rig.flashlightProp.children[3] as THREE.Mesh).geometry;
bodyGeo.computeBoundingBox();
lensGeo.computeBoundingBox();
assert.ok(lensGeo.boundingBox!.max.z < 0 && lensGeo.boundingBox!.min.z <= bodyGeo.boundingBox!.min.z,
  'flashlight lens must sit at negative Z front end of body');

// 3. Crosshair OBB raycast hits electrical panel, front/back/open doors, wall decor/cabinet, & offscreen mode synchronously
const layout = new HospitalLayout();
const collision = new CollisionSystem(layout);
const pathfinder = new Pathfinder(layout, collision);
const interactables = layout.createInitialInteractables();
const simDoors = new Map<string, any>();
for (const it of interactables) {
  if (it.type === 'door' || it.type === 'basement_door') {
    const yawD = it.facingAngle ?? 0;
    simDoors.set(it.id, {
      id: it.id,
      col: Math.floor(it.x / 4),
      row: Math.floor(it.z / 4),
      facingAngle: yawD,
      worldPos: new THREE.Vector3(it.x, it.y ?? 0, it.z),
      isOpen: Boolean(it.isOpen),
      isLocked: Boolean(it.isLocked),
      isBasementEntry: it.type === 'basement_door',
      lockTimer: 0,
      breachProgress: 0,
      breachRequired: 4,
      nextBashSoundAt: 0,
      bashShake: 0,
      currentAngle: it.isOpen ? Math.PI * 0.48 : 0,
      targetAngle: it.isOpen ? Math.PI * 0.48 : 0,
      padlockSwingVel: 0,
      lockLedMat: { color: new THREE.Color(), emissive: new THREE.Color() },
    });
  }
}

const panel = interactables.find((it) => it.type === 'electrical_panel');
assert.ok(panel, 'layout must include electrical_panel');
const panelYaw = panel!.facingAngle ?? 0;
const panelOrigin = new THREE.Vector3(panel!.x + Math.sin(panelYaw) * 1.4, 1.32, panel!.z + Math.cos(panelYaw) * 1.4);
const panelDir = new THREE.Vector3(-Math.sin(panelYaw), 0, -Math.cos(panelYaw)).normalize();
const stubState = createInitialEngineState({ targetFps: 60, vsync: true } as any);
const rayCam = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 100);
const rayCtx: InteractionContext = {
  state: stubState,
  layout,
  collision,
  camera: rayCam,
  player: { x: 0, y: 1.6, z: 0, isHiding: false } as any,
  doctor: {} as any,
  audio: { playDoorToggle: () => {}, playDoorLockToggle: () => {}, playLockedRattle: () => {} } as any,
  signals: new SignalBus(),
  physicalGrab: { getDroppedBodies: () => [] } as any,
  interactables,
  interactableById: new Map(interactables.map((i) => [i.id, i])),
  raycaster: new THREE.Raycaster(),
  rayCandidates: [],
  rayHits: [],
  worldGeom: null,
  offscreenClient: null,
  isOffscreenActive: true,
  editorActive: false,
  tempCollisionOut: { x: 0, z: 0 },
  getSimDoors: () => simDoors,
  getSimCabinets: () => new Map(),
  getSimPanels: () => new Map(),
  getSimBarriers: () => new Map(),
  getSimCrates: () => new Map(),
  getSimVents: () => new Map(),
  setStatus: () => {},
  emitNoise: () => {},
  emitHud: () => {},
};
const panelHit = findFallbackRayHit(rayCtx, panelOrigin, panelDir);
assert.equal(panelHit?.id, panel!.id, `expected OBB raycast to hit ${panel!.id}, got ${panelHit?.id}`);

// Door hit from BOTH front and back, and even when OPEN
const stdDoorItem = interactables.find((it) => it.type === 'door')!;
const stdDoorYaw = stdDoorItem.facingAngle ?? 0;
const frontOrigin = new THREE.Vector3(stdDoorItem.x + Math.sin(stdDoorYaw) * 1.2, 1.35, stdDoorItem.z + Math.cos(stdDoorYaw) * 1.2);
const frontDir = new THREE.Vector3(-Math.sin(stdDoorYaw), 0, -Math.cos(stdDoorYaw)).normalize();
assert.equal(findFallbackRayHit(rayCtx, frontOrigin, frontDir)?.id, stdDoorItem.id, 'door must hit from front side');

const backOrigin = new THREE.Vector3(stdDoorItem.x - Math.sin(stdDoorYaw) * 1.2, 1.35, stdDoorItem.z - Math.cos(stdDoorYaw) * 1.2);
const backDir = new THREE.Vector3(Math.sin(stdDoorYaw), 0, Math.cos(stdDoorYaw)).normalize();
assert.equal(findFallbackRayHit(rayCtx, backOrigin, backDir)?.id, stdDoorItem.id, 'door must hit from back side');

const simStdDoor = simDoors.get(stdDoorItem.id)!;
simStdDoor.isOpen = true;
simStdDoor.currentAngle = Math.PI * 0.48;
assert.equal(findFallbackRayHit(rayCtx, frontOrigin, frontDir)?.id, stdDoorItem.id, 'open door must still hit via doorway threshold/leaf OBB');

// Synchronous updateCrosshairRaycast works even in Offscreen active mode
rayCam.position.copy(frontOrigin);
rayCam.lookAt(stdDoorItem.x, 1.35, stdDoorItem.z);
rayCam.updateMatrixWorld(true);
stubState.raycastAccum = 0;
updateCrosshairRaycast(rayCtx, true);
assert.equal(stubState.crosshairItem?.id, stdDoorItem.id, 'offscreen mode must resolve crosshairItem synchronously');
assert.equal(stubState.crosshairTarget?.isDoorOpen, true, 'open door crosshairTarget must expose isDoorOpen=true');

// Dropped body takes precedence at closer distance
const fakeDroppedItem = { id: 'dropped_test', type: 'hammer', label: 'Молоток', x: 99, z: 99 } as any;
const droppedPos = frontOrigin.clone().addScaledVector(frontDir, 0.7);
(rayCtx.physicalGrab as any).getDroppedBodies = () => [
  { item: fakeDroppedItem, position: droppedPos, spec: { halfExtents: [0.15, 0.1, 0.15] } },
];
assert.equal(findFallbackRayHit(rayCtx, frontOrigin, frontDir)?.id, 'dropped_test', 'dropped physical body must hit cleanly');
(rayCtx.physicalGrab as any).getDroppedBodies = () => [];

// 4. R Slam-Close & Lock on open door + basement_door support
let lockSignals = 0;
let lastStatus = '';
rayCtx.signals.on('door:locked', () => { lockSignals++; });
rayCtx.setStatus = (msg: string) => { lastStatus = msg; };
rayCtx.player.x = stdDoorItem.x;
rayCtx.player.z = stdDoorItem.z;
toggleDoorLock(rayCtx);
assert.equal(simStdDoor.isOpen, false, 'R on open door must slam-close immediately');
assert.equal(simStdDoor.isLocked, true, 'R on open door must immediately lock');
assert.equal(simStdDoor.targetAngle, 0, 'R on open door must reset targetAngle to 0');
assert.equal(simStdDoor.lockTimer, 12, 'R lock must start 12s lock timer');
assert.equal(lockSignals, 1, 'R slam-lock must emit door:locked');
assert.ok(Math.hypot(rayCtx.player.x - stdDoorItem.x, rayCtx.player.z - stdDoorItem.z) >= 0.45,
  'player standing inside open doorway must be pushed clear when slamming shut');

const basementDoorItem = interactables.find((it) => it.type === 'basement_door')!;
const simBasement = simDoors.get(basementDoorItem.id)!;
const bYaw = basementDoorItem.facingAngle ?? 0;
rayCam.position.set(basementDoorItem.x + Math.sin(bYaw) * 1.2, 1.35, basementDoorItem.z + Math.cos(bYaw) * 1.2);
rayCam.lookAt(basementDoorItem.x, 1.35, basementDoorItem.z);
rayCam.updateMatrixWorld(true);
stubState.basementUnlocked = false;
toggleDoorLock(rayCtx);
assert.ok(lastStatus.includes('Ключом от подвала'), 'locked pre-key basement door must refuse R lock with prompt');
stubState.basementUnlocked = true;
simBasement.isOpen = true;
simBasement.currentAngle = Math.PI * 0.48;
toggleDoorLock(rayCtx);
assert.equal(simBasement.isOpen, false, 'R on unlocked open basement door must slam-close');
assert.equal(simBasement.isLocked, true, 'R on unlocked open basement door must lock');

// 5. Input handler regression: unlocked LMB interacts immediately + requests pointer lock, F2 works even when paused
const gAny = globalThis as any;
const prevWin = gAny.window;
const prevDoc = gAny.document;
const prevHtmlEl = gAny.HTMLElement;
const winListeners = new Map<string, Set<Function>>();
const docListeners = new Map<string, Set<Function>>();
gAny.HTMLElement = class FakeHTMLElement {};
gAny.window = {
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 1,
  addEventListener: (ev: string, fn: Function) => {
    if (!winListeners.has(ev)) winListeners.set(ev, new Set());
    winListeners.get(ev)!.add(fn);
  },
  removeEventListener: (ev: string, fn: Function) => {
    winListeners.get(ev)?.delete(fn);
  },
};
gAny.document = {
  pointerLockElement: null,
  hidden: false,
  activeElement: null,
  body: {},
  addEventListener: (ev: string, fn: Function) => {
    if (!docListeners.has(ev)) docListeners.set(ev, new Set());
    docListeners.get(ev)!.add(fn);
  },
  removeEventListener: (ev: string, fn: Function) => {
    docListeners.get(ev)?.delete(fn);
  },
};
let pointerLockCalls = 0;
let interactCalls = 0;
let doorLockCalls = 0;
let editorToggleCalls = 0;
let pausedMock = false;
const fakeCanvas = { requestPointerLock: () => { pointerLockCalls++; return Promise.resolve(); } } as any;
const inputState = createInitialEngineState({ targetFps: 60, vsync: true } as any);
inputState.wakeUpActive = false;
inputState.crosshairItem = stdDoorItem;
const bundle = attachEngineInputHandlers({
  st: inputState,
  player: { keysDown: new Set(), setMouseButtonVisual: () => {}, isHiding: false, toggleCrouch: () => {}, triggerInteractPulse: () => {}, isDraggingLook: false, lastDragX: 0, lastDragY: 0, pointerLocked: false, resetMovementInputs: () => {}, applyLookDelta: () => {} } as any,
  audio: { unlockAndStartAmbient: () => {}, playSwingWhoosh: () => {} } as any,
  potionManager: { getTurnRateMultiplier: () => 1 } as any,
  framePacer: { resetClock: () => {} } as any,
  callbacks: {},
  getSettings: () => ({ uiPreset: 'pc', shaderQuality: 'low', effectScale: 1 } as any),
  getIsPaused: () => pausedMock,
  getIsDisposed: () => false,
  getEditor: () => null,
  getActiveCanvas: () => fakeCanvas,
  getContainerSize: () => ({ width: 1280, height: 720 }),
  getIsSoftwareGl: () => false,
  onResizeRenderer: () => {},
  toggleDebugEditor: () => { editorToggleCalls++; },
  toggleFlashlight: () => {},
  triggerInteract: () => { interactCalls++; },
  triggerGrabOrDrop: () => {},
  triggerStowCarried: () => {},
  toggleDoorLock: () => { doorLockCalls++; },
  toggleEyeVision: () => {},
  toggleZoom: () => {},
  selectInventorySlot: () => {},
  cycleInventory: () => {},
  installFlashlightUpgrade: () => {},
  updateCrosshairRaycast: () => {},
  canStrikeDoctorNow: () => false,
  triggerFightBack: () => {},
  addLookDelta: () => {},
  onResetPerfClock: () => {},
  emitNoise: () => {},
  emitHud: () => {},
});
bundle.onMouseDown({ button: 0, clientX: 100, clientY: 100 } as MouseEvent);
assert.equal(interactCalls, 1, 'unlocked LMB in PC preset must immediately interact');
assert.equal(pointerLockCalls, 1, 'unlocked LMB in PC preset must request pointer lock');
pausedMock = true;
for (const fn of winListeners.get('keydown') ?? []) {
  fn({ code: 'F2', repeat: false, target: null, preventDefault: () => {} });
}
assert.equal(editorToggleCalls, 1, 'F2 must toggle Debug Editor even when paused');
pausedMock = false;
for (const fn of winListeners.get('keydown') ?? []) {
  fn({ code: 'KeyR', repeat: false, target: null, preventDefault: () => {} });
}
assert.equal(doorLockCalls, 1, 'KeyR must trigger toggleDoorLock');
bundle.detach();
gAny.window = prevWin;
gAny.document = prevDoc;
gAny.HTMLElement = prevHtmlEl;

// 6. Debug Editor regression checks: hitbox pick filter, heldViewmodels cleanup, lighting/postprocess bypass
const hitProxyMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
hitProxyMesh.userData.isTriggerHit = true;
assert.equal(isPickableEditorMesh(hitProxyMesh), false, 'trigger hitbox must never be pickable in editor');
const invisMatMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
assert.equal(isPickableEditorMesh(invisMatMesh), false, 'invisible material mesh must not steal editor clicks');
const visibleMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
assert.equal(isPickableEditorMesh(visibleMesh), true, 'visible mesh must remain pickable in editor');

const sharedCam = new THREE.PerspectiveCamera();
const vmRoot = new THREE.Group();
vmRoot.userData.isHeldViewmodelRoot = true;
sharedCam.add(vmRoot);
assert.equal(sharedCam.children.length, 1);
disposeMainThreadRendererState({
  container: {} as any,
  playCanvas: null,
  renderer: null,
  scene: null,
  postProcess: null,
  worldGeom: null,
  textures: null,
  heldViewmodels: { root: vmRoot, setPerformanceMode: () => {}, setActive: () => {}, update: () => {}, dispose: () => {} } as any,
  physicalGrab: { setScene: () => {} } as any,
  onMouseDown: () => {},
  onContextMenu: () => {},
  onMainContextLost: () => {},
  onMainContextRestored: () => {},
});
assert.equal(sharedCam.children.length, 0, 'disposeMainThreadRendererState must detach heldViewmodels.root from shared camera');

const mockScene = new THREE.Scene();
mockScene.fog = new THREE.FogExp2(0x070d0c, 0.08);
const mockAmb = new THREE.AmbientLight(0x2a3b35, 0.21);
const mockHemi = new THREE.HemisphereLight(0x456056, 0x101514, 0.29);
const mockFlash = new THREE.SpotLight();
const mockBounce = new THREE.PointLight();
const lightCullState = { blackedOut: false, needsSync: false };
const fogUni = { uFlashDirPower: { value: new THREE.Vector4(0, 0, -1, 1) } } as any;
const facade = new EngineEditorFacade({
  st: stubState,
  layout,
  collision,
  pathfinder,
  player: {} as any,
  doctor: { noiseConfig: {} } as any,
  audio: {} as any,
  culler: {} as any,
  creakingFloors: { syncFromLayout: () => {} } as any,
  interactables,
  interactableById: new Map(),
  pbrAssetsById: new Map(),
  tempCollisionOut: { x: 0, z: 0 },
  lightCullState,
  callbacks: {},
  getSettings: () => ({ difficulty: 'standard', fogDensity: 0.085, shaderQuality: 'high' } as any),
  getContainer: () => ({} as any),
  getPlayCanvas: () => null,
  getActiveCanvas: () => null,
  getCamera: () => sharedCam,
  getFlashlight: () => mockFlash,
  getPlayerBounceLight: () => mockBounce,
  getScene: () => mockScene,
  getRenderer: () => ({ shadowMap: { enabled: true, autoUpdate: true, type: THREE.PCFSoftShadowMap } } as any),
  getWorldGeom: () => ({ ceilingLampVisuals: [], pooledLights: [], shadowRig: null } as any),
  getAmbientLight: () => mockAmb,
  getHemiLight: () => mockHemi,
  getFogUniforms: () => fogUni,
  getDoctorRig: () => ({ root: new THREE.Group() } as any),
  getIsOffscreenActive: () => false,
  getIsSoftwareGl: () => false,
  getOffscreenClient: () => null,
  getWorkerSyncCtx: () => ({} as any),
  createPlayCanvas: () => ({} as any),
  initMainThreadRenderer: () => {},
  disposeMainThreadRenderer: () => {},
  setHeadlessRigs: () => {},
  setWorldSim: () => {},
  onHeadlessAnimUpdate: () => {},
  resetGame: () => {},
  emitHud: () => {},
});
facade.applyEditorLighting();
assert.equal(facade.editorBrightApplied, true);
assert.ok(mockAmb.intensity >= 1.5 && mockHemi.intensity >= 1.2, 'editor lighting must brighten scene clearly');
facade.restoreGameplayLighting();
assert.equal(facade.editorBrightApplied, false);
assert.equal(lightCullState.needsSync, true, 'restoring gameplay lighting must mark lightCullState.needsSync');
assert.ok(mockAmb.intensity < 0.3 && (mockScene.fog as THREE.FogExp2).density === 0.085, 'gameplay lighting/fog must restore cleanly');

const swMockRenderer = { toneMappingExposure: 1, render: () => {}, setSize: () => {} } as any;
const pp = createHorrorPostProcess(swMockRenderer, mockScene, sharedCam, true);
pp.updateUniforms({
  time: 0, brightness: 1.5, danger: 0, jumpscare: 0, electroFlash: 0, threatDir: 0,
  vhsIntensity: 0, zoomAmount: 0, hallucination: 0, nightmareBlood: 0, highQuality: false, editorBright: true,
});
assert.ok(swMockRenderer.toneMappingExposure > 0, 'postProcess updateUniforms with editorBright must succeed');

// 7. Doctor AI reacts to sight, flashlight glare, noise, and preserves CHASE near locked basement door
const signals = new SignalBus();
let stateChangedEvents = 0;
let enragedEvents = 0;
signals.on('doctor:state_changed', () => { stateChangedEvents++; });
signals.on('doctor:enraged', () => { enragedEvents++; });
const doctor = new DoctorAI(layout, collision, pathfinder, signals);
const stubRig = { root: new THREE.Group(), headlamp: { visible: false }, updateAnimation: () => {} } as any;
const baseCtx: any = {
  playerX: doctor.x + 2.5,
  playerY: 1.6,
  playerZ: doctor.z,
  cameraForward: new THREE.Vector3(-1, 0, 0),
  isHiding: false,
  hidingLocker: null,
  isCrouching: false,
  flashlightOn: true,
  battery: 100,
  eyeVisionActive: false,
  playerInvisible: false,
  playerWaking: false,
  hospitalLightsOn: true,
  basementUnlocked: false,
  difficulty: 'standard',
  doors: new Map(),
  interactableById: new Map(),
  onOpenUnlockedDoor: () => {},
  onTriggerJumpscare: () => {},
  onDoorBreachStep: () => {},
  onDoorBreachComplete: () => {},
};
const openPt = layout.patrolPoints[0];
doctor.x = openPt.x;
doctor.z = openPt.z;
doctor.yaw = Math.PI / 2;
baseCtx.playerX = openPt.x + 3.0;
baseCtx.playerZ = openPt.z;
doctor.update(0.016, 0.5, stubRig, baseCtx);
assert.equal(doctor.state, 'CHASE', 'Doctor must enter CHASE when seeing lit player in corridor');
assert.ok(doctor.lightEnragedTimer > 0 && enragedEvents >= 1, 'Doctor must become light-enraged when beamed');
assert.ok(stateChangedEvents >= 1, 'Doctor must emit doctor:state_changed');

const lockedBasementDoor: any = {
  id: 'basement_entry_test',
  worldPos: new THREE.Vector3(doctor.x + 0.5, 0, doctor.z),
  isOpen: false,
  isLocked: true,
  isBasementEntry: true,
  breachProgress: 0,
  breachRequired: 4,
  nextBashSoundAt: 0,
  bashShake: 0,
};
baseCtx.doors.set(lockedBasementDoor.id, lockedBasementDoor);
doctor.update(0.016, 0.6, stubRig, baseCtx);
assert.equal(doctor.state, 'CHASE', 'Locked basement door must never wipe active CHASE to PATROL');
console.log('[behavioral] All FlashlightFade, PlayerArmRig, OBB/Door/Input/Editor, and DoctorAI assertions passed.');
"""


def run_typecheck_and_behavior_tests() -> list[str]:
    errors: list[str] = []
    npx = shutil.which("npx")
    if not npx:
        return ["'npx' binary not found in PATH"]

    tsc_res = subprocess.run(
        [npx, "tsc", "--noEmit"],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    if tsc_res.returncode != 0:
        errors.append("TypeScript typecheck (npx tsc --noEmit) failed:\n" + (tsc_res.stdout or tsc_res.stderr).strip())

    tsx_res = subprocess.run(
        [npx, "tsx", "-e", BEHAVIORAL_TEST_TS],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    if tsx_res.returncode != 0:
        errors.append("Behavioral regression tests failed:\n" + (tsx_res.stdout + "\n" + tsx_res.stderr).strip())
    elif tsx_res.stdout.strip():
        print(tsx_res.stdout.strip())

    return errors


def main() -> int:
    ts_files = sorted(list(SRC_DIR.rglob("*.ts")) + list(SRC_DIR.rglob("*.tsx")))
    rs_files = sorted(RUST_SRC_DIR.rglob("*.rs"))
    all_code = ts_files + rs_files

    line_errors = check_line_limits(all_code)
    import_errors = check_imports_and_mods(ts_files, rs_files)
    signal_errors, signal_count = check_signals(ts_files)
    wgpu_errors = check_no_wgpu_leftovers(all_code + [ROOT / "src-tauri" / "Cargo.toml"])
    ability_errors = check_bevy_and_abilities(ts_files, rs_files)
    regression_errors = check_critical_regressions()
    runtime_errors = run_typecheck_and_behavior_tests()

    all_errors = (
        line_errors
        + import_errors
        + signal_errors
        + wgpu_errors
        + ability_errors
        + regression_errors
        + runtime_errors
    )

    print(
        f"[verify_system] Checked {len(ts_files)} TS/TSX files, {len(rs_files)} Rust files, "
        f"{signal_count} GameSignalMap signals (max lines <= {MAX_LINES})."
    )
    if all_errors:
        print(f"[verify_system] FAILED with {len(all_errors)} issue(s):")
        for err in all_errors:
            print(f"  - {err}")
        return 1

    print(
        "[verify_system] PASSED: 0 errors. Line limits, imports, signals, Bevy/Rapier3D, "
        "tsc --noEmit, and behavioral regression tests all verified."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
