import * as THREE from 'three';
import type { InventoryItemId } from '../../../types/game';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';

export type HandGripStyle =
  | 'tool_right'
  | 'two_hand_heavy'
  | 'key_pinch'
  | 'canister_handle'
  | 'battery_hold'
  | 'optics_hold'
  | 'map_hold';

export interface ItemPhysicalSpec {
  id: InventoryItemId;
  label: string;
  weightKg: number;
  halfExtents: [number, number, number];
  holdDistance: number;
  gripStyle: HandGripStyle;
  twoHanded: boolean;
  restitution: number;
  impactNoiseRange: number;
}

export const ITEM_PHYSICAL_SPECS: Record<InventoryItemId, ItemPhysicalSpec> = {
  weapon: {
    id: 'weapon',
    label: 'Пожарный топор',
    weightKg: 3.1,
    halfExtents: [0.08, 0.28, 0.14],
    holdDistance: 0.68,
    gripStyle: 'two_hand_heavy',
    twoHanded: true,
    restitution: 0.24,
    impactNoiseRange: 9.5,
  },
  broken_axe: {
    id: 'broken_axe',
    label: 'Сломанный топор',
    weightKg: 2.0,
    halfExtents: [0.07, 0.17, 0.12],
    holdDistance: 0.64,
    gripStyle: 'tool_right',
    twoHanded: false,
    restitution: 0.26,
    impactNoiseRange: 8.2,
  },
  crowbar: {
    id: 'crowbar',
    label: 'Стальной лом',
    weightKg: 2.6,
    halfExtents: [0.06, 0.24, 0.08],
    holdDistance: 0.65,
    gripStyle: 'tool_right',
    twoHanded: false,
    restitution: 0.34,
    impactNoiseRange: 9.2,
  },
  hammer: {
    id: 'hammer',
    label: 'Молоток',
    weightKg: 1.4,
    halfExtents: [0.08, 0.21, 0.05],
    holdDistance: 0.62,
    gripStyle: 'tool_right',
    twoHanded: false,
    restitution: 0.32,
    impactNoiseRange: 8.4,
  },
  screwdriver: {
    id: 'screwdriver',
    label: 'Отвёртка',
    weightKg: 0.35,
    halfExtents: [0.035, 0.16, 0.035],
    holdDistance: 0.56,
    gripStyle: 'tool_right',
    twoHanded: false,
    restitution: 0.3,
    impactNoiseRange: 4.5,
  },
  wire_cutters: {
    id: 'wire_cutters',
    label: 'Кусачки',
    weightKg: 0.55,
    halfExtents: [0.06, 0.13, 0.035],
    holdDistance: 0.58,
    gripStyle: 'tool_right',
    twoHanded: false,
    restitution: 0.3,
    impactNoiseRange: 5.5,
  },
  bolt_cutters: {
    id: 'bolt_cutters',
    label: 'Болторез',
    weightKg: 3.6,
    halfExtents: [0.11, 0.26, 0.05],
    holdDistance: 0.7,
    gripStyle: 'two_hand_heavy',
    twoHanded: true,
    restitution: 0.25,
    impactNoiseRange: 9.8,
  },
  diesel: {
    id: 'diesel',
    label: 'Канистра дизеля',
    weightKg: 4.8,
    halfExtents: [0.09, 0.12, 0.07],
    holdDistance: 0.72,
    gripStyle: 'canister_handle',
    twoHanded: true,
    restitution: 0.18,
    impactNoiseRange: 9.0,
  },
  gen_battery: {
    id: 'gen_battery',
    label: 'Аккумулятор 12В',
    weightKg: 5.2,
    halfExtents: [0.1, 0.09, 0.075],
    holdDistance: 0.72,
    gripStyle: 'battery_hold',
    twoHanded: true,
    restitution: 0.14,
    impactNoiseRange: 9.4,
  },
  flashlight_mod: {
    id: 'flashlight_mod',
    label: 'Оптика МК-II',
    weightKg: 0.65,
    halfExtents: [0.055, 0.095, 0.055],
    holdDistance: 0.58,
    gripStyle: 'optics_hold',
    twoHanded: false,
    restitution: 0.24,
    impactNoiseRange: 5.8,
  },
  hospital_map: {
    id: 'hospital_map',
    label: 'Карта корпуса',
    weightKg: 0.2,
    halfExtents: [0.11, 0.085, 0.025],
    holdDistance: 0.54,
    gripStyle: 'map_hold',
    twoHanded: true,
    restitution: 0.1,
    impactNoiseRange: 2.2,
  },
  master_key: {
    id: 'master_key',
    label: 'Мастер-ключ',
    weightKg: 0.18,
    halfExtents: [0.045, 0.03, 0.095],
    holdDistance: 0.52,
    gripStyle: 'key_pinch',
    twoHanded: false,
    restitution: 0.42,
    impactNoiseRange: 5.0,
  },
  basement_key: {
    id: 'basement_key',
    label: 'Ключ от подвала',
    weightKg: 0.16,
    halfExtents: [0.042, 0.03, 0.09],
    holdDistance: 0.52,
    gripStyle: 'key_pinch',
    twoHanded: false,
    restitution: 0.42,
    impactNoiseRange: 4.8,
  },
  safe_key: {
    id: 'safe_key',
    label: 'Ключ от сейфа',
    weightKg: 0.14,
    halfExtents: [0.038, 0.028, 0.085],
    holdDistance: 0.52,
    gripStyle: 'key_pinch',
    twoHanded: false,
    restitution: 0.42,
    impactNoiseRange: 4.5,
  },
};

export interface SharedItemPalette {
  enamelRed: HorrorSurfaceMaterial;
  forgedSteel: HorrorSurfaceMaterial;
  darkSteel: HorrorSurfaceMaterial;
  rubberGrip: HorrorSurfaceMaterial;
  ashWood: HorrorSurfaceMaterial;
  brass: HorrorSurfaceMaterial;
  copper: HorrorSurfaceMaterial;
  amberAcetate: HorrorSurfaceMaterial;
  insulatedCyan: HorrorSurfaceMaterial;
  batteryCase: HorrorSurfaceMaterial;
  lensGlow: HorrorSurfaceMaterial;
  disposables: { dispose: () => void }[];
}

export function createSharedItemPalette(): SharedItemPalette {
  const enamelRed = new HorrorSurfaceMaterial({
    color: 0xb91c1c,
    roughness: 0.36,
    metalness: 0.38,
  });
  const forgedSteel = new HorrorSurfaceMaterial({
    color: 0xdbe2ea,
    roughness: 0.2,
    metalness: 0.92,
  });
  const darkSteel = new HorrorSurfaceMaterial({
    color: 0x3b424c,
    roughness: 0.38,
    metalness: 0.84,
  });
  const rubberGrip = new HorrorSurfaceMaterial({
    color: 0x18191d,
    roughness: 0.86,
    metalness: 0.08,
  });
  const ashWood = new HorrorSurfaceMaterial({
    color: 0x8b5224,
    roughness: 0.74,
    metalness: 0.04,
  });
  const brass = new HorrorSurfaceMaterial({
    color: 0xf59e0b,
    emissive: 0x451a03,
    emissiveIntensity: 0.35,
    roughness: 0.24,
    metalness: 0.88,
  });
  const copper = new HorrorSurfaceMaterial({
    color: 0xd97746,
    roughness: 0.28,
    metalness: 0.86,
  });
  const amberAcetate = new HorrorSurfaceMaterial({
    color: 0xf59e0b,
    roughness: 0.28,
    metalness: 0.06,
  });
  const insulatedCyan = new HorrorSurfaceMaterial({
    color: 0x0ea5e9,
    roughness: 0.56,
    metalness: 0.08,
  });
  const batteryCase = new HorrorSurfaceMaterial({
    color: 0x22262b,
    roughness: 0.64,
    metalness: 0.16,
  });
  const lensGlow = new HorrorSurfaceMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.45,
    roughness: 0.15,
    metalness: 0.1,
  });

  const disposables: { dispose: () => void }[] = [
    enamelRed,
    forgedSteel,
    darkSteel,
    rubberGrip,
    ashWood,
    brass,
    copper,
    amberAcetate,
    insulatedCyan,
    batteryCase,
    lensGlow,
  ];

  return {
    enamelRed,
    forgedSteel,
    darkSteel,
    rubberGrip,
    ashWood,
    brass,
    copper,
    amberAcetate,
    insulatedCyan,
    batteryCase,
    lensGlow,
    disposables,
  };
}

export function registerGeometryList(
  palette: SharedItemPalette,
  geos: THREE.BufferGeometry[],
): void {
  for (let i = 0; i < geos.length; i++) {
    palette.disposables.push(geos[i]);
  }
}
