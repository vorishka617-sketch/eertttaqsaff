import type {
  BedStyle,
  CabinetStyle,
  DecorStyle,
  SceneColliderSpec,
  SceneObjectKind,
  SceneTriggerSpec,
  SceneVariantSpec,
} from '../../../types/editor';

export interface TypeDefaultMeta {
  kind: SceneObjectKind;
  label: string;
  sublabel?: string;
  collider: SceneColliderSpec;
  trigger: SceneTriggerSpec;
  variant?: SceneVariantSpec;
}

export interface VariantDefaultMeta {
  label: string;
  collider: SceneColliderSpec;
  trigger: SceneTriggerSpec;
}

export const r3 = (v: number): number => Math.round(v * 1000) / 1000;

export function localToWorldXZ(
  originX: number,
  originZ: number,
  yaw: number,
  lx: number,
  lz: number,
): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {
    x: r3(originX + lx * c + lz * s),
    z: r3(originZ - lx * s + lz * c),
  };
}

export function getBedVariantMeta(style?: BedStyle): VariantDefaultMeta {
  switch (style) {
    case 'bunk':
      return {
        label: 'Двухъярусная койка',
        collider: { enabled: true, autoSync: true, halfW: 1.02, halfD: 0.56, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 2.04, sizeY: 2.25, sizeZ: 1.14, offsetX: 0, offsetY: 1.12, offsetZ: 0 },
      };
    case 'iron':
      return {
        label: 'Железная койка',
        collider: { enabled: true, autoSync: true, halfW: 0.98, halfD: 0.52, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.96, sizeY: 1.35, sizeZ: 1.04, offsetX: 0, offsetY: 0.68, offsetZ: 0 },
      };
    case 'gurney':
      return {
        label: 'Больничная каталка',
        collider: { enabled: true, autoSync: true, halfW: 1.04, halfD: 0.44, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 2.08, sizeY: 1.15, sizeZ: 0.9, offsetX: 0, offsetY: 0.58, offsetZ: 0 },
      };
    case 'restraint':
      return {
        label: 'Койка с ремнями',
        collider: { enabled: true, autoSync: true, halfW: 1.0, halfD: 0.56, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 2.0, sizeY: 1.25, sizeZ: 1.12, offsetX: 0, offsetY: 0.62, offsetZ: 0 },
      };
    case 'standard':
    default:
      return {
        label: 'Больничная койка',
        collider: { enabled: true, autoSync: true, halfW: 0.98, halfD: 0.56, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.96, sizeY: 1.75, sizeZ: 1.12, offsetX: 0, offsetY: 0.85, offsetZ: 0 },
      };
  }
}

export function getCabinetVariantMeta(style?: CabinetStyle): VariantDefaultMeta {
  switch (style) {
    case 'drawer':
      return {
        label: 'Выдвижная тумбочка',
        collider: { enabled: true, autoSync: true, halfW: 0.42, halfD: 0.34, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.84, sizeY: 1.3, sizeZ: 0.92, offsetX: 0, offsetY: 0.65, offsetZ: 0.14 },
      };
    case 'tall':
      return {
        label: 'Высокий предметный шкаф',
        collider: { enabled: true, autoSync: true, halfW: 0.54, halfD: 0.34, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.08, sizeY: 2.1, sizeZ: 0.94, offsetX: 0, offsetY: 1.05, offsetZ: 0.14 },
      };
    case 'wall_med':
      return {
        label: 'Настенная аптечка',
        collider: { enabled: false, autoSync: true, halfW: 0.36, halfD: 0.18, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.78, sizeY: 0.95, sizeZ: 0.72, offsetX: 0, offsetY: 0.42, offsetZ: 0.16 },
      };
    case 'double_door':
      return {
        label: 'Двустворчатый шкаф',
        collider: { enabled: true, autoSync: true, halfW: 0.66, halfD: 0.34, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.32, sizeY: 1.96, sizeZ: 0.98, offsetX: 0, offsetY: 0.98, offsetZ: 0.16 },
      };
    case 'chest_drawer':
      return {
        label: 'Деревянный комод',
        collider: { enabled: true, autoSync: true, halfW: 0.54, halfD: 0.35, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.08, sizeY: 1.32, sizeZ: 0.96, offsetX: 0, offsetY: 0.66, offsetZ: 0.16 },
      };
    case 'pedestal':
      return {
        label: 'Тумба-стойка',
        collider: { enabled: true, autoSync: true, halfW: 0.32, halfD: 0.32, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.76, sizeY: 1.24, sizeZ: 0.84, offsetX: 0, offsetY: 0.62, offsetZ: 0.14 },
      };
    case 'hinged':
    default:
      return {
        label: 'Деревянный шкафчик',
        collider: { enabled: true, autoSync: true, halfW: 0.44, halfD: 0.34, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.84, sizeY: 1.5, sizeZ: 0.92, offsetX: 0, offsetY: 0.75, offsetZ: 0.14 },
      };
  }
}

export function getDecorVariantMeta(style?: DecorStyle): VariantDefaultMeta {
  switch (style) {
    case 'potted_cactus':
      return {
        label: 'Кактус в кашпо',
        collider: { enabled: true, autoSync: true, halfW: 0.24, halfD: 0.24, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.58, sizeY: 1.05, sizeZ: 0.58, offsetX: 0, offsetY: 0.52, offsetZ: 0 },
      };
    case 'iv_stand':
      return {
        label: 'Стойка капельницы',
        collider: { enabled: true, autoSync: true, halfW: 0.28, halfD: 0.28, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.66, sizeY: 1.95, sizeZ: 0.66, offsetX: 0, offsetY: 0.98, offsetZ: 0 },
      };
    case 'ecg_monitor':
      return {
        label: 'Монитор ЭКГ',
        collider: { enabled: true, autoSync: true, halfW: 0.34, halfD: 0.32, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.76, sizeY: 1.55, sizeZ: 0.76, offsetX: 0, offsetY: 0.78, offsetZ: 0 },
      };
    case 'med_cart':
      return {
        label: 'Мед. тележка',
        collider: { enabled: true, autoSync: true, halfW: 0.46, halfD: 0.32, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.96, sizeY: 1.05, sizeZ: 0.72, offsetX: 0, offsetY: 0.52, offsetZ: 0 },
      };
    case 'chair':
      return {
        label: 'Больничный стул',
        collider: { enabled: true, autoSync: true, halfW: 0.28, halfD: 0.28, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.62, sizeY: 0.98, sizeZ: 0.62, offsetX: 0, offsetY: 0.49, offsetZ: 0 },
      };
    case 'desk_lamp':
      return {
        label: 'Настольная лампа',
        collider: { enabled: false, autoSync: true, halfW: 0.18, halfD: 0.18, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.48, sizeY: 0.65, sizeZ: 0.48, offsetX: 0, offsetY: 0.32, offsetZ: 0 },
      };
    case 'clutter_boxes':
      return {
        label: 'Архивные коробки',
        collider: { enabled: true, autoSync: true, halfW: 0.44, halfD: 0.36, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.92, sizeY: 0.92, sizeZ: 0.78, offsetX: 0, offsetY: 0.46, offsetZ: 0 },
      };
    case 'potted_ficus':
    default:
      return {
        label: 'Фикус в горшке',
        collider: { enabled: true, autoSync: true, halfW: 0.28, halfD: 0.28, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.68, sizeY: 1.45, sizeZ: 0.68, offsetX: 0, offsetY: 0.72, offsetZ: 0 },
      };
  }
}
