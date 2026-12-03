import * as THREE from 'three';
import type { PbrSlotKey, SurfaceMaterialConfig } from '../../../types/editor';
import type { GameSettings } from '../../../types/game';
import type { FlashlightFogUniforms } from '../../FogMaterials';
import type { HorrorPostProcessPipeline } from '../../HorrorPostProcess';
import type { HospitalLayout } from '../../map/HospitalLayout';
import type { OffscreenRenderClient } from '../../render/OffscreenRenderClient';
import type { DecodedPbrWorkerAssetPayload } from '../../render/RenderProtocol';
import type { ComputeWorkerPool, ShaderLutTextures } from '../../workers/ComputeWorkerPool';
import type {
  Cabinet3D,
  ChainedBarrier3D,
  Door3D,
  ElectricalPanel3D,
  HospitalGeometryResult,
  NailedCrate3D,
  VentGrate3D,
} from '../../world/HospitalGeometryBuilder';
import {
  buildThreeTextureFromRgba,
  listStoredPbrAssets,
  type StoredPbrAssetRecord,
} from '../../world/PbrTextureAssetStore';
import type { PvsBakeInputs, SceneCuller } from '../../world/SceneCuller';
import { TextureManager } from '../../world/TextureManager';
import type { InteractableItem } from '../../../types/game';
import type { EngineCombinedState } from './EngineTypes';

export interface WorkerSyncContext {
  st: EngineCombinedState;
  layout: HospitalLayout;
  settings: () => GameSettings;
  culler: SceneCuller;
  workerPool: ComputeWorkerPool;
  pbrAssetsById: Map<string, StoredPbrAssetRecord>;
  pbrTexturesById: Map<string, Partial<Record<PbrSlotKey, THREE.Texture>>>;
  sentWorkerPbrKeys: Set<string>;
  getIsDisposed: () => boolean;
  getIsOffscreenActive: () => boolean;
  getEditorActive: () => boolean;
  getRenderer: () => THREE.WebGLRenderer | null;
  getWorldGeom: () => HospitalGeometryResult | null;
  getFogUniforms: () => FlashlightFogUniforms;
  getPostProcess: () => HorrorPostProcessPipeline | null;
  getOffscreenClient: () => OffscreenRenderClient | null;
  setLutTextures: (luts: ShaderLutTextures) => void;
  getSimDoors: () => Map<string, Door3D>;
  getSimCabinets: () => Map<string, Cabinet3D>;
  getSimElectricalPanels: () => Map<string, ElectricalPanel3D>;
  getSimChainedBarriers: () => Map<string, ChainedBarrier3D>;
  getSimNailedCrates: () => Map<string, NailedCrate3D>;
  getSimVentGrates: () => Map<string, VentGrate3D>;
  interactables: InteractableItem[];
}

export function ensureMainThreadTextureSlot(
  ctx: WorkerSyncContext,
  assetId: string,
  slot: PbrSlotKey,
  aniso: number,
): THREE.Texture | undefined {
  let entry = ctx.pbrTexturesById.get(assetId);
  if (entry?.[slot]) return entry[slot];
  const rec = ctx.pbrAssetsById.get(assetId);
  if (!rec) return undefined;
  if (!entry) {
    entry = {};
    ctx.pbrTexturesById.set(assetId, entry);
  }
  const pixels = new Uint8ClampedArray(rec.rgbaBuffer);
  const tex = buildThreeTextureFromRgba(pixels, rec.width, rec.height, slot, aniso);
  entry[slot] = tex;
  return tex;
}

export function syncSurfaceMaterialsToMainWorld(
  ctx: WorkerSyncContext,
  configs?: Record<string, SurfaceMaterialConfig>,
): void {
  const wg = ctx.getWorldGeom();
  if (!wg) return;
  const activeConfigs =
    configs ??
    ((ctx.layout.sceneLayout.surfaceMaterials ?? {}) as Record<string, SurfaceMaterialConfig>);
  const renderer = ctx.getRenderer();
  const aniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  for (const cfg of Object.values(activeConfigs)) {
    if (!cfg) continue;
    if (cfg.albedoAssetId) ensureMainThreadTextureSlot(ctx, cfg.albedoAssetId, 'albedo', aniso);
    if (cfg.roughnessAssetId)
      ensureMainThreadTextureSlot(ctx, cfg.roughnessAssetId, 'roughness', aniso);
    if (cfg.metalnessAssetId)
      ensureMainThreadTextureSlot(ctx, cfg.metalnessAssetId, 'metalness', aniso);
    if (cfg.normalAssetId) ensureMainThreadTextureSlot(ctx, cfg.normalAssetId, 'normal', aniso);
  }
  wg.applySurfaceMaterials(activeConfigs, ctx.pbrTexturesById, aniso);
}

export function syncSurfaceMaterialsToWorker(
  ctx: WorkerSyncContext,
  configs?: Record<string, SurfaceMaterialConfig>,
): void {
  const client = ctx.getOffscreenClient();
  if (!client) return;
  const activeConfigs =
    configs ??
    ((ctx.layout.sceneLayout.surfaceMaterials ?? {}) as Record<string, SurfaceMaterialConfig>);

  const assets: DecodedPbrWorkerAssetPayload[] = [];
  const transfers: Transferable[] = [];
  const considerAsset = (assetId: string | null | undefined, slot: PbrSlotKey) => {
    if (!assetId) return;
    const cacheKey = `${assetId}:${slot}`;
    if (ctx.sentWorkerPbrKeys.has(cacheKey)) return;
    const rec = ctx.pbrAssetsById.get(assetId);
    if (!rec) return;
    ctx.sentWorkerPbrKeys.add(cacheKey);
    const copy = new Uint8Array(rec.rgbaBuffer).slice();
    assets.push({ assetId, slot, width: rec.width, height: rec.height, pixels: copy });
    transfers.push(copy.buffer);
  };

  for (const cfg of Object.values(activeConfigs)) {
    if (!cfg) continue;
    considerAsset(cfg.albedoAssetId, 'albedo');
    considerAsset(cfg.roughnessAssetId, 'roughness');
    considerAsset(cfg.metalnessAssetId, 'metalness');
    considerAsset(cfg.normalAssetId, 'normal');
  }

  client.sendCommand(
    { type: 'setSurfaceMaterials', surfaceMaterials: activeConfigs, assets },
    transfers.length > 0 ? transfers : undefined,
  );
}

export async function loadPbrAssetsFromDb(ctx: WorkerSyncContext): Promise<void> {
  const records = await listStoredPbrAssets();
  if (ctx.getIsDisposed()) return;
  for (let i = 0; i < records.length; i++) {
    ctx.pbrAssetsById.set(records[i].assetId, records[i]);
  }
  if (ctx.getWorldGeom() && !ctx.getIsOffscreenActive()) {
    syncSurfaceMaterialsToMainWorld(ctx);
  }
  if (ctx.getOffscreenClient() && !ctx.getEditorActive()) {
    syncSurfaceMaterialsToWorker(ctx);
  }
}

export function schedulePvsBake(ctx: WorkerSyncContext, inputs: PvsBakeInputs): void {
  if (!ctx.workerPool?.isMultiThreaded || ctx.getIsDisposed()) return;
  void ctx.workerPool
    .bakePvsParallel(inputs.generation, inputs.grid, inputs.carved, inputs.boxes, inputs.boxCount)
    .then((bake) => {
      if (!bake || ctx.getIsDisposed()) return;
      const client = ctx.getOffscreenClient();
      if (ctx.getIsOffscreenActive() && client) {
        const bitCopy = new Uint32Array(bake.bitset);
        client.sendCommand(
          {
            type: 'applyPvs',
            generation: bake.generation,
            wordsPerCell: bake.wordsPerCell,
            boxCount: bake.boxCount,
            bitset: bitCopy,
          },
          [bitCopy.buffer],
        );
      } else {
        ctx.culler.applyPvsBake(bake);
      }
    })
    .catch(() => {
      // Fallback DDA culling remains active
    });
}

export async function bakeLutsAsync(ctx: WorkerSyncContext): Promise<void> {
  if (!ctx.workerPool || ctx.getIsDisposed()) return;
  try {
    const luts = await TextureManager.getOrBakeShaderLuts(ctx.workerPool, 128);
    if (ctx.getIsDisposed()) return;
    ctx.setLutTextures(luts);

    const client = ctx.getOffscreenClient();
    if (client) {
      const blueCopy = new Uint8Array(luts.blueNoisePixels);
      const mistCopy = new Uint8Array(luts.volumetricMistPixels);
      client.sendCommand(
        {
          type: 'setLuts',
          size: luts.size,
          blueNoisePixels: blueCopy,
          volumetricMistPixels: mistCopy,
        },
        [blueCopy.buffer, mistCopy.buffer],
      );
    }

    const fogU = ctx.getFogUniforms();
    fogU.uMistTex.value = luts.volumetricMistTex;
    fogU.uHasMistTex.value = 1;
    ctx.getPostProcess()?.setLutTextures(luts.blueNoiseTex, luts.volumetricMistTex);
  } catch {
    // Inline GLSL fallback noise continues working if LUT bake fails
  }
}

export function syncWorkerDiscreteState(ctx: WorkerSyncContext): void {
  const client = ctx.getOffscreenClient();
  if (!client) return;
  const { st } = ctx;
  client.sendCommand({ type: 'activeSlot', itemId: st.selectedItemId });
  client.sendCommand({ type: 'morgueGlassBroken', broken: st.morgueGlassBroken });
  client.sendCommand({ type: 'safeOpened', opened: st.safeOpened });
  client.sendCommand({
    type: 'generatorState',
    dieselVisible: st.dieselInstalled,
    batteryVisible: st.genBatteryInstalled,
    fueled: st.generatorFueled,
    powerCut: st.powerCut,
    panelBypassed: st.electricalPanelBypassed,
    lightsOn: st.hospitalLightsOn,
  });
  client.sendCommand({ type: 'planksRemaining', remaining: st.planksRemaining });

  for (const d of ctx.getSimDoors().values()) {
    client.sendCommand({
      type: 'doorState',
      id: d.id,
      isOpen: d.isOpen,
      isLocked: d.isLocked,
      lockTimer: d.lockTimer,
      breachProgress: d.breachProgress,
      targetAngle: d.targetAngle,
      bashShake: d.bashShake,
    });
  }

  for (const it of ctx.interactables) {
    if (it.type === 'cabinet') {
      const cab = ctx.getSimCabinets().get(it.id);
      client.sendCommand({
        type: 'cabinetState',
        id: it.id,
        isOpen: Boolean(it.isOpen),
        targetOpen: cab?.targetOpen ?? (it.isOpen ? 1 : 0),
        lootType: it.lootType,
      });
    } else if (it.type === 'electrical_panel') {
      const ep = ctx.getSimElectricalPanels().get(it.id);
      client.sendCommand({
        type: 'electricalPanelState',
        id: it.id,
        isOpen: Boolean(it.isOpen),
        isCut: Boolean(it.collected || ep?.isCut),
        targetOpen: ep?.targetOpen ?? (it.isOpen ? 1 : 0),
      });
    } else if (it.type === 'chained_barrier') {
      const cb = ctx.getSimChainedBarriers().get(it.id);
      client.sendCommand({
        type: 'chainedBarrierState',
        id: it.id,
        isUnlocked: Boolean(it.isOpen || cb?.isUnlocked),
        targetAngle: cb?.targetAngle ?? (it.isOpen ? Math.PI * 0.52 : 0),
      });
    } else if (it.type === 'nailed_crate') {
      const nc = ctx.getSimNailedCrates().get(it.id);
      client.sendCommand({
        type: 'nailedCrateState',
        id: it.id,
        isBroken: Boolean(it.isOpen || nc?.isBroken),
        lootCollected: Boolean(it.collected),
      });
    } else if (it.type === 'vent_grate') {
      const vg = ctx.getSimVentGrates().get(it.id);
      client.sendCommand({
        type: 'ventGrateState',
        id: it.id,
        isOpen: Boolean(it.isOpen || vg?.isOpen),
        targetAngle: vg?.targetAngle ?? (it.isOpen ? Math.PI * 0.62 : 0),
      });
    }
  }
}
