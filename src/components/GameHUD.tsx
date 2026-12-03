import React, { useMemo } from 'react';
import type { HudSnapshot, InventoryItemId, UiPreset } from '../types/game';
import { HudBottomDock } from './hud/HudBottomDock';
import { HudCenterReticle } from './hud/HudCenterReticle';
import { DEFAULT_SLOT_INDICES } from './hud/HudItemIcons';
import { HudOverlaysAndAlerts } from './hud/HudOverlaysAndAlerts';
import { HudTopBar } from './hud/HudTopBar';

interface GameHUDProps {
  hud: HudSnapshot;
  uiPreset: UiPreset;
  onPause: () => void;
  onOpenMap: () => void;
  onSelectNavTarget: (id: string | null) => void;
  onSelectItem: (id: InventoryItemId | null) => void;
  onSelectSlot: (index: number) => void;
  onScrollInventory: (dir: 1 | -1) => void;
  onToggleEyeVision: () => void;
  onToggleDoorLock: () => void;
  onToggleFlashlight: () => void;
  onToggleZoom: () => void;
  onFightBack: () => void;
  onInteract: () => void;
  onGrabOrDrop: () => void;
  onStowCarried: () => void;
  onOpenDebugEditor?: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = React.memo(
  ({
    hud,
    uiPreset,
    onPause,
    onOpenMap,
    onSelectNavTarget,
    onSelectItem,
    onSelectSlot,
    onScrollInventory,
    onToggleEyeVision,
    onToggleDoorLock,
    onToggleFlashlight,
    onToggleZoom,
    onFightBack,
    onInteract,
    onGrabOrDrop,
    onStowCarried,
    onOpenDebugEditor,
  }) => {
    const isMobilePreset = uiPreset === 'mobile';
    const lowBattery = hud.battery <= 20;
    const edgeAlpha = hud.jumpscareActive
      ? 0.78
      : Math.max(0, Math.min(0.65, (hud.dangerLevel - 0.16) * 0.78));
    const selectedSlot = hud.inventory[hud.selectedSlotIndex] ?? null;
    const selectedItem =
      selectedSlot ?? hud.inventory.find((s) => s.id === hud.selectedItemId) ?? null;
    const slotCount = Math.max(5, hud.inventory.length);
    const slotIndices = useMemo(
      () => (slotCount === 5 ? DEFAULT_SLOT_INDICES : Array.from({ length: slotCount }, (_, i) => i)),
      [slotCount],
    );
    void onSelectItem;

    const showRadar =
      !hud.eyeVisionActive &&
      !hud.jumpscareActive &&
      !hud.electrocuteFlash &&
      hud.endingMode === 'none' &&
      hud.doctorState !== 'DEAD_RESPAWN' &&
      hud.doctorDistance < 30;
    const radarIntensity = showRadar ? Math.max(0.25, 1 - hud.doctorDistance / 30) : 0;
    const leftActive = hud.doctorBearing < -0.22;
    const rightActive = hud.doctorBearing > 0.22;
    const centerActive = Math.abs(hud.doctorBearing) <= 0.36;

    const vhsPower = hud.jumpscareActive
      ? 0.85
      : hud.eyeVisionActive
        ? 0.48
        : hud.doorBreachSeconds > 0 || hud.doctorLightEnraged
          ? Math.max(0.38, hud.dangerLevel * 0.7)
          : Math.max(0, (hud.dangerLevel - 0.22) * 0.72);
    const vhsLeftWeight = hud.doctorBearing < 0 ? 1 : Math.max(0.22, 1 - hud.doctorBearing * 0.85);
    const vhsRightWeight = hud.doctorBearing > 0 ? 1 : Math.max(0.22, 1 + hud.doctorBearing * 0.85);

    const floorShort =
      hud.floorLevel === 'basement'
        ? 'Подвал -3.4м'
        : hud.floorLevel === 'stairs'
          ? 'Лестница'
          : '1 этаж';

    const wasdTone: 'emerald' | 'amber' | 'sky' = hud.inputKeys.crouch
      ? 'sky'
      : hud.inputKeys.sprint
        ? 'amber'
        : 'emerald';

    const noiseBars = Math.min(4, Math.ceil(hud.noiseLevel * 4));
    const noiseLabel = hud.isHiding
      ? 'В шкафу'
      : hud.noiseLevel > 0.65
        ? 'Шумно!'
        : hud.noiseLevel > 0.15
          ? 'Шаги'
          : hud.inputKeys.crouch
            ? 'Тихо'
            : 'Покой';

    const eyeProgressPct = hud.eyeVisionActive
      ? Math.max(0, Math.min(100, (hud.eyeVisionSeconds / 6.5) * 100))
      : 0;

    return (
      <>
        <HudOverlaysAndAlerts
          hud={hud}
          edgeAlpha={edgeAlpha}
          vhsPower={vhsPower}
          vhsLeftWeight={vhsLeftWeight}
          vhsRightWeight={vhsRightWeight}
        />
        <HudTopBar
          hud={hud}
          isMobilePreset={isMobilePreset}
          lowBattery={lowBattery}
          floorShort={floorShort}
          showRadar={showRadar}
          radarIntensity={radarIntensity}
          leftActive={leftActive}
          rightActive={rightActive}
          centerActive={centerActive}
          onPause={onPause}
          onOpenMap={onOpenMap}
          onSelectNavTarget={onSelectNavTarget}
          onToggleEyeVision={onToggleEyeVision}
          onOpenDebugEditor={onOpenDebugEditor}
        />
        <HudCenterReticle
          hud={hud}
          isMobilePreset={isMobilePreset}
          onFightBack={onFightBack}
          onInteract={onInteract}
          onToggleDoorLock={onToggleDoorLock}
          onOpenMap={onOpenMap}
          onGrabOrDrop={onGrabOrDrop}
          onStowCarried={onStowCarried}
        />
        <HudBottomDock
          hud={hud}
          isMobilePreset={isMobilePreset}
          lowBattery={lowBattery}
          selectedItem={selectedItem}
          slotIndices={slotIndices}
          wasdTone={wasdTone}
          noiseBars={noiseBars}
          noiseLabel={noiseLabel}
          eyeProgressPct={eyeProgressPct}
          onSelectSlot={onSelectSlot}
          onScrollInventory={onScrollInventory}
          onToggleEyeVision={onToggleEyeVision}
          onToggleFlashlight={onToggleFlashlight}
          onToggleZoom={onToggleZoom}
          onFightBack={onFightBack}
        />
      </>
    );
  },
);
