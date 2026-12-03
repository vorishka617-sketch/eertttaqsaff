export interface DesktopRuntimeInfo {
  productName: string;
  version: string;
  os: string;
  arch: string;
}

interface TauriInternals {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

function getTauriInternals(): TauriInternals | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { __TAURI_INTERNALS__?: TauriInternals };
  return win.__TAURI_INTERNALS__ ?? null;
}

export function isTauriRuntime(): boolean {
  return getTauriInternals() !== null;
}

export async function tauriInvoke<T = unknown>(
  cmd: string,
  args?: Record<string, unknown>,
): Promise<T | null> {
  const internals = getTauriInternals();
  if (!internals) return null;
  try {
    return await internals.invoke<T>(cmd, args);
  } catch {
    return null;
  }
}

export async function minimizeDesktopWindow(): Promise<void> {
  if (!isTauriRuntime()) return;
  const res = await tauriInvoke('window_minimize');
  if (res === null) {
    await tauriInvoke('plugin:window|minimize');
  }
}

export async function toggleMaximizeDesktopWindow(): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  const res = await tauriInvoke<boolean>('window_toggle_maximize');
  if (typeof res === 'boolean') return res;
  await tauriInvoke('plugin:window|toggle_maximize');
  return isDesktopWindowMaximized();
}

export async function isDesktopWindowMaximized(): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  const res = await tauriInvoke<boolean>('window_is_maximized');
  if (typeof res === 'boolean') return res;
  const pluginRes = await tauriInvoke<boolean>('plugin:window|is_maximized');
  return Boolean(pluginRes);
}

export async function startDesktopWindowDrag(): Promise<void> {
  if (!isTauriRuntime()) return;
  await tauriInvoke('plugin:window|start_dragging');
}

export async function isFullscreenDesktop(): Promise<boolean> {
  if (isTauriRuntime()) {
    const res = await tauriInvoke<boolean>('window_is_fullscreen');
    if (typeof res === 'boolean') return res;
    const pluginRes = await tauriInvoke<boolean>('plugin:window|is_fullscreen');
    return Boolean(pluginRes);
  }
  return typeof document !== 'undefined' && Boolean(document.fullscreenElement);
}

export async function setFullscreenDesktop(fullscreen: boolean): Promise<boolean> {
  if (isTauriRuntime()) {
    const res = await tauriInvoke<boolean>('window_set_fullscreen', { fullscreen });
    if (typeof res === 'boolean') return res;
    await tauriInvoke('plugin:window|set_fullscreen', { value: fullscreen });
    return fullscreen;
  }
  if (typeof document !== 'undefined') {
    try {
      if (fullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        return true;
      }
      if (!fullscreen && document.fullscreenElement) {
        await document.exitFullscreen();
        return false;
      }
    } catch {
      return Boolean(document.fullscreenElement);
    }
    return Boolean(document.fullscreenElement);
  }
  return false;
}

export async function toggleFullscreenDesktop(): Promise<boolean> {
  const current = await isFullscreenDesktop();
  return setFullscreenDesktop(!current);
}

export async function closeDesktopWindow(): Promise<void> {
  if (!isTauriRuntime()) return;
  const res = await tauriInvoke('window_close');
  if (res === null) {
    await tauriInvoke('plugin:window|close');
  }
}

export async function exitDesktopApp(): Promise<void> {
  if (!isTauriRuntime()) return;
  const res = await tauriInvoke('exit_app');
  if (res === null) {
    await closeDesktopWindow();
  }
}

export async function getDesktopRuntimeInfo(): Promise<DesktopRuntimeInfo | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<DesktopRuntimeInfo>('get_runtime_info');
}

export interface RustAudioDeviceReport {
  initialized: boolean;
  deviceName: string;
  sampleRate: number;
  backend: string;
}

export interface RustLightGridResult {
  width: number;
  height: number;
  cellCount: number;
  averageLuminance: number;
  maxLuminance: number;
  elapsedMs: number;
  samplePreview: number[];
}

export interface RustNoiseBakeResult {
  size: number;
  bytesLen: number;
  elapsedMs: number;
  meanLuma: number;
}

export interface RustBevyStatusReport {
  available: boolean;
  engine: string;
  physicsBackend: string;
  vsync: boolean;
  targetFps: number;
  activeGrabId: string | null;
  trackedBodies: number;
}

export interface RustBevyFramePacingReport {
  vsync: boolean;
  targetFps: number;
}

export async function rustBevySetFramePacing(params: {
  vsync: boolean;
  targetFps: number;
}): Promise<RustBevyFramePacingReport | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<RustBevyFramePacingReport>('rust_bevy_set_frame_pacing', params);
}

export async function rustAudioInit(): Promise<RustAudioDeviceReport | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<RustAudioDeviceReport>('rust_audio_init');
}

export async function rustAudioPlaySfx(
  kind: string,
  volume = 0.75,
  pan = 0,
): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  const res = await tauriInvoke<boolean>('rust_audio_play_sfx', { kind, volume, pan });
  return Boolean(res);
}

export async function rustAudioSetAmbience(params: {
  active: boolean;
  masterVol: number;
  ambientVol: number;
  doctorProximity: number;
}): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  const res = await tauriInvoke<boolean>('rust_audio_set_ambience', params);
  return Boolean(res);
}

export async function rustAudioStopAll(): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  const res = await tauriInvoke<boolean>('rust_audio_stop_all');
  return Boolean(res);
}

export async function rustComputeLightGrid(params: {
  width: number;
  height: number;
  camPos: [number, number, number];
  camDir: [number, number, number];
  flashlightOn: boolean;
}): Promise<RustLightGridResult | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<RustLightGridResult>('rust_compute_light_grid', params);
}

export async function rustBakeNoiseTexture(params: {
  size: number;
  seed: number;
  contrast: number;
}): Promise<RustNoiseBakeResult | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<RustNoiseBakeResult>('rust_bake_noise_texture', params);
}

export async function rustBevyGetStatus(): Promise<RustBevyStatusReport | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<RustBevyStatusReport>('rust_bevy_get_status');
}

export interface RustBevyPhysicsStepResult {
  resolvedPos: [number, number, number];
  velocity: [number, number, number];
  collided: boolean;
  pushback: number;
}

export interface RustShaderLutBakeResult {
  size: number;
  blueNoiseRgba: number[];
  volumetricMistRgba: number[];
  elapsedMs: number;
}

export interface RustPvsBakeResult {
  generation: number;
  wordsPerCell: number;
  boxCount: number;
  bitset: number[];
  elapsedMs: number;
}

export interface RustPathSolveResult {
  queryId: number;
  found: boolean;
  nextX: number;
  nextZ: number;
  pathLen: number;
  elapsedMs: number;
}

export interface RustPbrTextureMapsResult {
  size: number;
  albedoRgba: number[];
  normalRgba: number[];
  roughnessRgba: number[];
  elapsedMs: number;
}

export async function rustBevyGrabItem(input: {
  id: string;
  halfExtents: [number, number, number];
  weightKg: number;
  restitution: number;
  startPos: [number, number, number];
}): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  const res = await tauriInvoke<boolean>('rust_bevy_grab_item', { input });
  return Boolean(res);
}

export async function rustBevyReleaseItem(): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  const res = await tauriInvoke<boolean>('rust_bevy_release_item');
  return Boolean(res);
}

export async function rustBevyStepPhysics(input: {
  dt: number;
  targetAnchor: [number, number, number];
  wallObstacles: Array<[number, number, number, number]>;
}): Promise<RustBevyPhysicsStepResult | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<RustBevyPhysicsStepResult>('rust_bevy_step_physics', { input });
}

export async function rustBakeShaderLuts(size = 128): Promise<RustShaderLutBakeResult | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<RustShaderLutBakeResult>('rust_bake_shader_luts', { size });
}

export async function rustBakePvsBitset(params: {
  generation: number;
  cols: number;
  rows: number;
  cellSize: number;
  grid: number[];
  carved: number[];
  boxes: number[];
}): Promise<RustPvsBakeResult | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<RustPvsBakeResult>('rust_bake_pvs_bitset', params);
}

export async function rustSolvePath(params: {
  queryId: number;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  cols: number;
  rows: number;
  cellSize: number;
  basementUnlocked: boolean;
  basementDoorCol: number;
  basementDoorRow: number;
  grid: number[];
  carvedPassable: number[];
}): Promise<RustPathSolveResult | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<RustPathSolveResult>('rust_solve_path', params);
}

export async function rustGeneratePbrTextureMaps(params: {
  size: number;
  seed: number;
  surfaceKind: 'plaster' | 'tile' | 'metal' | 'wood';
}): Promise<RustPbrTextureMapsResult | null> {
  if (!isTauriRuntime()) return null;
  return tauriInvoke<RustPbrTextureMapsResult>('rust_generate_pbr_texture_maps', params);
}
