import type { GameSettings, InteractableItem } from '../../../types/game';
import { rustBevyGrabItem, rustBevyReleaseItem } from '../../../utils/tauriBridge';
import type { AudioEngine } from '../../audio/AudioEngine';
import { ITEM_PHYSICAL_SPECS } from '../../entities/items/ItemSpecRegistry';
import type { PhysicalGrabSystem } from '../../physics/PhysicalGrabSystem';
import type { OffscreenRenderClient } from '../../render/OffscreenRenderClient';
import type { SignalBus } from '../../signals/SignalBus';
import type { HospitalGeometryResult } from '../../world/HospitalGeometryBuilder';
import { PerfMetricsStore } from '../PerfMetricsStore';
import type { EngineCombinedState } from './EngineTypes';

export interface SignalBindingDeps {
  signals: SignalBus;
  st: EngineCombinedState;
  audio: AudioEngine;
  settings: () => GameSettings;
  physicalGrab: PhysicalGrabSystem;
  interactableById: Map<string, InteractableItem>;
  getWorldGeom: () => HospitalGeometryResult | null;
  getOffscreenClient: () => OffscreenRenderClient | null;
  setStatus: (msg: string, seconds?: number) => void;
  vibrate: (pattern: number | number[]) => void;
}

export function bindEngineSignals(deps: SignalBindingDeps): void {
  const { signals, st, audio, settings, physicalGrab, interactableById, setStatus, vibrate } = deps;

  signals.on('status:message', ({ text }) => setStatus(text, 3.6));
  signals.on('doctor:enraged', ({ speech }) => {
    setStatus(speech, 3.4);
    audio.playChaseSting();
  });
  signals.on('doctor:state_changed', ({ to }) => {
    if (to === 'CHASE') audio.playChaseSting();
  });
  signals.on('doctor:respawned', () => {
    audio.playDoctorRespawn();
  });
  signals.on('doctor:restore_lights', ({ restored }) => {
    if (!restored) {
      setStatus('Главврач направляется к генератору восстанавливать освещение!', 2.6);
    }
  });

  signals.on('doctor:striked', ({ x, y, z, droppedBasementKey }) => {
    vibrate([65, 30, 90]);
    if (droppedBasementKey && !st.basementKeyDropped && !st.hasBasementKey) {
      st.basementKeyDropped = true;
      const keyItem = interactableById.get('item_basement_key');
      if (keyItem) {
        keyItem.x = x;
        keyItem.y = y;
        keyItem.z = z;
        keyItem.collected = false;
      }
      const keyMesh = deps.getWorldGeom()?.interactableMeshes.get('item_basement_key');
      if (keyMesh) {
        keyMesh.position.set(x, y, z);
        keyMesh.visible = true;
      }
      deps.getOffscreenClient()?.sendCommand({
        type: 'itemVisible',
        id: 'item_basement_key',
        visible: true,
        x,
        y,
        z,
      });
      setStatus(
        'Топор сломался! Заберите выпавший Ключ от подвала и разбейте витрину в Морге.',
        4.2,
      );
    } else {
      setStatus('Врач оглушён на 20с', 2.4);
    }
  });

  signals.on('lights:toggled', ({ lightsOn, byDoctor }) => {
    st.hospitalLightsOn = lightsOn;
    const wg = deps.getWorldGeom();
    if (wg?.generator) {
      wg.generator.lightsLedMat.color.setHex(lightsOn ? 0x4ade80 : 0xef4444);
      wg.generator.lightsLedMat.emissive.setHex(lightsOn ? 0x22c55e : 0x991b1b);
    }
    deps.getOffscreenClient()?.sendCommand({
      type: 'generatorState',
      dieselVisible: st.dieselInstalled,
      batteryVisible: st.genBatteryInstalled,
      fueled: st.generatorFueled,
      powerCut: st.powerCut,
      panelBypassed: st.electricalPanelBypassed,
      lightsOn: st.hospitalLightsOn,
    });
    if (byDoctor) audio.playGeneratorSwitch(false);
  });

  signals.on('axe:broken', () => vibrate(90));
  signals.on('glass:shattered', () => vibrate([40, 20, 75]));
  signals.on('basement:unlocked', () => vibrate(45));
  signals.on('safe:opened', () => vibrate(45));
  signals.on('generator:fueled', ({ ready }) => {
    if (ready) vibrate([35, 25, 55]);
  });
  signals.on('power:cut', ({ cut }) => {
    if (cut) vibrate([50, 30, 80]);
  });
  signals.on('door:locked', () => vibrate(20));
  signals.on('door:breached', () => {
    st.doorShakeImpulse = Math.max(st.doorShakeImpulse, 0.45);
    vibrate([50, 25, 65]);
  });
  signals.on('cabinet:opened', () => vibrate(15));
  signals.on('locker:changed', ({ hiding }) => {
    if (hiding) audio.playFlashlightClick();
  });
  signals.on('ending:started', ({ mode }) => {
    if (mode === 'death') vibrate([90, 40, 140]);
  });
  signals.on('ending:finished', ({ outcome }) => {
    void rustBevyReleaseItem();
    PerfMetricsStore.update({ prewarmed: outcome === 'ESCAPED' });
  });

  // Physical hand grab / stow / drop / collision bindings (Web Audio + Tauri Bevy Rapier3D)
  signals.on('item:grabbed', ({ id, itemType }) => {
    audio.playGrabSound();
    vibrate(22);
    const spec = ITEM_PHYSICAL_SPECS[itemType];
    const carried = physicalGrab.getCarried();
    const pos = carried?.position;
    void rustBevyGrabItem({
      id,
      halfExtents: spec.halfExtents,
      weightKg: spec.weightKg,
      restitution: spec.restitution,
      startPos: pos ? [pos.x, pos.y, pos.z] : [0, 1.2, 0],
    });
  });

  signals.on('item:stowed', () => {
    audio.playStowSound();
    vibrate(18);
    void rustBevyReleaseItem();
  });

  signals.on('item:dropped', ({ impactSpeed }) => {
    const intensity = Math.min(1, Math.max(0.2, impactSpeed / 5));
    audio.playItemImpactSound(intensity, true);
    if (settings().vibration) vibrate(Math.round(16 + intensity * 24));
    void rustBevyReleaseItem();
  });

  signals.on('item:collided', ({ strength }) => {
    audio.playItemImpactSound(strength, false);
    if (settings().vibration && strength > 0.35) vibrate(Math.round(12 + strength * 22));
  });
}
