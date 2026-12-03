import * as THREE from 'three';
import type { GameSettings, InteractableItem } from '../../../types/game';
import type { DebugSceneEditor } from '../../editor/DebugSceneEditor';
import type { DoctorRig3D } from '../../entities/DoctorModel3D';
import type { HeldViewmodels } from '../../entities/HeldViewmodels';
import type { PlayerController } from '../../entities/PlayerController';
import type { FlashlightFogUniforms } from '../../FogMaterials';
import type { HorrorPostProcessPipeline } from '../../HorrorPostProcess';
import type { HospitalLayout } from '../../map/HospitalLayout';
import type { PhysicalGrabSystem } from '../../physics/PhysicalGrabSystem';
import type { OffscreenRenderClient } from '../../render/OffscreenRenderClient';
import {
  encodeDoctorState,
  F_BOUNCE_COLOR,
  F_BOUNCE_INTENSITY,
  F_BOUNCE_X,
  F_BOUNCE_Y,
  F_BOUNCE_Z,
  F_BRIGHTNESS,
  F_CAM_FOV,
  F_CAM_RX,
  F_CAM_RY,
  F_CAM_RZ,
  F_CAM_X,
  F_CAM_Y,
  F_CAM_Z,
  F_DANGER,
  F_DOC_FLAGS,
  F_DOC_SPEED,
  F_DOC_STATE,
  F_DOC_X,
  F_DOC_Y,
  F_DOC_YAW,
  F_DOC_Z,
  F_DT,
  F_ELECTRO_FLASH,
  F_EXIT_DOOR_ANGLE,
  F_FLASH_ANGLE,
  F_FLASH_COLOR,
  F_FLASH_DIST,
  F_FLASH_DX,
  F_FLASH_DY,
  F_FLASH_DZ,
  F_FLASH_FOG_POWER,
  F_FLASH_INTENSITY,
  F_FLASH_LENS_GLOW,
  F_FLASH_X,
  F_FLASH_Y,
  F_FLASH_Z,
  F_FOG_DENSITY,
  F_FORCE_RAYCAST,
  F_HALLUCINATION,
  F_JUMPSCARE,
  F_MAIN_SPARK_OVERRIDE,
  F_NIGHTMARE_BLOOD,
  F_PLAYER_X,
  F_PLAYER_Y,
  F_PLAYER_Z,
  F_POTION_MODE,
  F_POTION_STRENGTH,
  F_SHADER_HIGH,
  F_THREAT_DIR,
  F_TIME,
  F_VHS,
  F_VM_BOB_PHASE,
  F_VM_CARRY_PUSHBACK,
  F_VM_CARRYING,
  F_VM_FLAGS,
  F_VM_LOOK_DX,
  F_VM_LOOK_DY,
  F_VM_REACH,
  F_VM_SWING,
  F_VM_USE,
  F_VM_VISIBLE,
  F_VM_WAKE_UP,
  F_WORLD_FLAGS,
  F_ZOOM_AMT,
} from '../../render/RenderProtocol';
import { syncHorrorShaderGlobals, type PooledLampInput } from '../../shaders/HorrorShaderEngine';
import type { ShaderLutTextures } from '../../workers/ComputeWorkerPool';
import type { HospitalGeometryResult } from '../../world/HospitalGeometryBuilder';
import type { SceneCuller } from '../../world/SceneCuller';
import type { PotionAlchemyManager } from '../PotionAlchemyManager';
import type { EngineCombinedState } from './EngineTypes';

const TEMP_FWD = new THREE.Vector3();

export interface RenderLoopHost {
  st: EngineCombinedState;
  settings: GameSettings;
  layout: HospitalLayout;
  player: PlayerController;
  culler: SceneCuller;
  physicalGrab: PhysicalGrabSystem;
  potionManager: PotionAlchemyManager;
  camera: THREE.PerspectiveCamera;
  flashlight: THREE.SpotLight;
  playerBounceLight: THREE.PointLight;
  fogUniforms: FlashlightFogUniforms;
  interactableById: Map<string, InteractableItem>;
  getEditor: () => DebugSceneEditor | null;
  getWorldGeom: () => HospitalGeometryResult | null;
  getScene: () => THREE.Scene | null;
  getAmbientLight: () => THREE.AmbientLight | null;
  getHemiLight: () => THREE.HemisphereLight | null;
  getPostProcess: () => HorrorPostProcessPipeline | null;
  getDoctorRig: () => DoctorRig3D;
  getHeldViewmodels: () => HeldViewmodels;
  getLutTextures: () => ShaderLutTextures | null;
  getOffscreenClient: () => OffscreenRenderClient | null;
  getIsOffscreenActive: () => boolean;
  getIsSoftwareGl: () => boolean;
  getLastActiveLamps: () => PooledLampInput[];
  getHeadlessFlags: () => { speed: number; state: string; lightEnraged: boolean };
  getLookDeltas: () => { dx: number; dy: number };
  getVmMotionFlags: () => { isMoving: boolean; isSprinting: boolean };
  getMainPrewarmStage: () => number;
  stepMainPrewarm: (isHigh: boolean) => void;
  recordMainPerfFrame: (frameMs: number) => void;
}

export function renderFrameStep(
  host: RenderLoopHost,
  dt: number,
  timeAccum: number,
  danger = 0,
  doctorPan = 0,
): void {
  const { st } = host;
  const editor = host.getEditor();
  const isEditorBright = Boolean(editor?.active && editor.brightLight);
  const vhsPower = isEditorBright
    ? 0
    : st.jumpscareActive
      ? 0.95
      : st.eyeVisionActive
        ? 0.72
        : danger * 0.58 + (st.doorShakeImpulse > 0 ? 0.35 : 0);

  const brightnessVal = isEditorBright ? Math.max(host.settings.brightness, 3.6) : host.settings.brightness;
  const isHigh = host.settings.shaderQuality === 'high';
  const flashPowerVal = isEditorBright ? 0 : host.fogUniforms.uFlashDirPower.value.w;
  const ppPotion = isEditorBright ? { mode: 0, strength: 0 } : host.potionManager.getPostProcessMode();

  const client = host.getOffscreenClient();
  if (host.getIsOffscreenActive() && client && !editor?.active) {
    const b = client.frameScratch;
    host.camera.getWorldDirection(TEMP_FWD);
    const doctorRig = host.getDoctorRig();
    const hFlags = host.getHeadlessFlags();
    const vmMotion = host.getVmMotionFlags();
    const lookDeltas = host.getLookDeltas();
    const carried = host.physicalGrab.getCarried();
    const wakeFrac = st.wakeUpActive ? Math.max(0, Math.min(1, 1 - st.wakeUpTimer / Math.max(0.5, st.wakeUpDuration))) : 1;

    b[F_CAM_X] = host.camera.position.x;
    b[F_CAM_Y] = host.camera.position.y;
    b[F_CAM_Z] = host.camera.position.z;
    b[F_CAM_RX] = host.camera.rotation.x;
    b[F_CAM_RY] = host.camera.rotation.y;
    b[F_CAM_RZ] = host.camera.rotation.z;
    b[F_CAM_FOV] = host.camera.fov;

    b[F_FLASH_X] = host.flashlight.position.x;
    b[F_FLASH_Y] = host.flashlight.position.y;
    b[F_FLASH_Z] = host.flashlight.position.z;
    b[F_FLASH_DX] = TEMP_FWD.x;
    b[F_FLASH_DY] = TEMP_FWD.y;
    b[F_FLASH_DZ] = TEMP_FWD.z;
    b[F_FLASH_INTENSITY] = host.flashlight.intensity;
    b[F_FLASH_DIST] = host.flashlight.distance;
    b[F_FLASH_ANGLE] = host.flashlight.angle;
    b[F_FLASH_COLOR] = host.flashlight.color.getHex();
    b[F_FLASH_FOG_POWER] = flashPowerVal;
    b[F_FLASH_LENS_GLOW] = st.flashLensGlow;

    b[F_BOUNCE_X] = host.playerBounceLight.position.x;
    b[F_BOUNCE_Y] = host.playerBounceLight.position.y;
    b[F_BOUNCE_Z] = host.playerBounceLight.position.z;
    b[F_BOUNCE_INTENSITY] = host.playerBounceLight.intensity;
    b[F_BOUNCE_COLOR] = host.playerBounceLight.color.getHex();

    b[F_DOC_X] = doctorRig.root.position.x;
    b[F_DOC_Y] = doctorRig.root.position.y;
    b[F_DOC_Z] = doctorRig.root.position.z;
    b[F_DOC_YAW] = doctorRig.root.rotation.y;
    b[F_DOC_SPEED] = hFlags.speed;
    b[F_DOC_STATE] = encodeDoctorState(hFlags.state);
    b[F_DOC_FLAGS] = (hFlags.lightEnraged ? 1 : 0) | (doctorRig.root.visible ? 2 : 0);

    b[F_VM_VISIBLE] = host.getHeldViewmodels().root.visible ? 1 : 0;
    b[F_VM_BOB_PHASE] = host.player.headBobPhase;
    b[F_VM_FLAGS] =
      (vmMotion.isMoving ? 1 : 0) | (vmMotion.isSprinting ? 2 : 0) | (host.player.isCrouching ? 4 : 0);
    b[F_VM_LOOK_DX] = lookDeltas.dx;
    b[F_VM_LOOK_DY] = lookDeltas.dy;
    b[F_VM_SWING] = Math.min(1, Math.max(0, host.player.swingTimer / 0.42));
    b[F_VM_USE] = Math.min(1, Math.max(0, st.viewmodelUseTimer / 0.36));
    b[F_VM_REACH] = host.physicalGrab.getReachProgress();
    b[F_VM_CARRYING] = carried ? 1 : 0;
    b[F_VM_CARRY_PUSHBACK] = carried?.obstaclePushback ?? 0;
    b[F_VM_WAKE_UP] = wakeFrac;

    b[F_TIME] = timeAccum;
    b[F_DT] = dt;
    b[F_BRIGHTNESS] = brightnessVal;
    b[F_DANGER] = isEditorBright ? 0 : danger;
    b[F_JUMPSCARE] = isEditorBright ? 0 : st.jumpscareActive || st.endingMode === 'death_saw' ? 1 : 0;
    b[F_ELECTRO_FLASH] = isEditorBright ? 0 : st.electrocuteFlash ? 1 : 0;
    b[F_THREAT_DIR] = isEditorBright ? 0 : doctorPan;
    b[F_VHS] = vhsPower;
    b[F_ZOOM_AMT] = isEditorBright ? 0 : st.manualZoom ? 1 : 0;
    b[F_HALLUCINATION] = isEditorBright ? 0 : st.eyeVisionActive ? 1 : 0;
    b[F_NIGHTMARE_BLOOD] = isEditorBright ? 0 : host.settings.difficulty === 'nightmare' ? 1 : 0;

    b[F_WORLD_FLAGS] =
      (st.hospitalLightsOn ? 1 : 0) |
      (st.eyeVisionActive ? 2 : 0) |
      (st.powerCut ? 4 : 0) |
      (st.generatorFueled ? 8 : 0) |
      (st.basementKeyDropped ? 16 : 0) |
      (st.exitDoorOpening ? 32 : 0) |
      (isEditorBright ? 64 : 0);
    b[F_EXIT_DOOR_ANGLE] = st.exitDoorAngle;
    b[F_FOG_DENSITY] = host.settings.fogDensity;
    b[F_PLAYER_X] = host.player.x;
    b[F_PLAYER_Y] = host.player.y;
    b[F_PLAYER_Z] = host.player.z;
    b[F_FORCE_RAYCAST] = st.forceNextWorkerRaycast ? 1 : 0;
    st.forceNextWorkerRaycast = false;
    b[F_SHADER_HIGH] = isHigh ? 1 : 0;
    b[F_MAIN_SPARK_OVERRIDE] = st.mainSparkOverride;
    b[F_POTION_MODE] = ppPotion.mode;
    b[F_POTION_STRENGTH] = ppPotion.strength;

    client.postFrame();
    return;
  }

  const postProcess = host.getPostProcess();
  const worldGeom = host.getWorldGeom();
  const ambientLight = host.getAmbientLight();
  const hemiLight = host.getHemiLight();
  const scene = host.getScene();
  if (!postProcess || !worldGeom || !ambientLight || !hemiLight || !scene) return;

  const renderStartMs = performance.now();
  const exposureVal =
    (1.02 + Math.max(0, brightnessVal - 2.0) * 0.11) *
    (st.eyeVisionActive
      ? 1.45
      : ppPotion.mode > 0.5 && ppPotion.mode < 1.5 && ppPotion.strength > 0.02
        ? 1.0 + 0.95 * ppPotion.strength
        : 1.0);
  const doctorRig = host.getDoctorRig();
  syncHorrorShaderGlobals(host.fogUniforms, {
    time: timeAccum,
    qualityLevel: isHigh ? 1 : 0,
    editorBright: isEditorBright,
    outputSrgb: host.getIsSoftwareGl(),
    exposure: exposureVal,
    flashlight: host.flashlight,
    flashPower: flashPowerVal,
    bounceLight: host.playerBounceLight,
    doctorHeadlamp: doctorRig?.headlamp,
    doctorIntensity: doctorRig?.headlamp?.intensity,
    ambientColorHex: ambientLight.color.getHex(),
    ambientIntensity: ambientLight.intensity,
    hemiSkyHex: hemiLight.color.getHex(),
    hemiGroundHex: hemiLight.groundColor.getHex(),
    hemiIntensity: hemiLight.intensity,
    fogColorHex: (scene.fog as THREE.FogExp2).color.getHex(),
    fogDensity: (scene.fog as THREE.FogExp2).density,
    lamps: host.getLastActiveLamps(),
    mistTex: host.getLutTextures()?.volumetricMistTex,
  });
  postProcess.updateUniforms({
    time: timeAccum,
    brightness: brightnessVal,
    danger: isEditorBright ? 0 : danger,
    jumpscare: isEditorBright ? 0 : st.jumpscareActive || st.endingMode === 'death_saw' ? 1 : 0,
    electroFlash: isEditorBright ? 0 : st.electrocuteFlash ? 1 : 0,
    threatDir: isEditorBright ? 0 : doctorPan,
    vhsIntensity: vhsPower,
    zoomAmount: isEditorBright ? 0 : st.manualZoom ? 1 : 0,
    hallucination: isEditorBright ? 0 : st.eyeVisionActive ? 1 : 0,
    nightmareBlood: isEditorBright ? 0 : host.settings.difficulty === 'nightmare' ? 1 : 0,
    highQuality: isHigh,
    editorBright: isEditorBright,
    flashPower: flashPowerVal,
    flashColorHex: host.flashlight.color.getHex(),
    potionMode: ppPotion.mode,
    potionStrength: ppPotion.strength,
  });
  host.culler.update(host.camera, host.layout, worldGeom, host.interactableById, {
    playerY: host.player.y,
    playerZ: host.player.z,
    isNoclipFlyover: Boolean(editor?.active),
    basementKeyDropped: st.basementKeyDropped,
  });
  if (host.getMainPrewarmStage() < 2) {
    host.stepMainPrewarm(isHigh);
  }
  postProcess.render(isHigh);
  host.recordMainPerfFrame(performance.now() - renderStartMs);
}
