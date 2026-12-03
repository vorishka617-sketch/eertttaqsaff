import * as THREE from 'three';
import type { InventoryItemId } from '../../../types/game';
import {
  buildBoltCuttersModel,
  buildDieselCanisterModel,
  buildFlashlightModModel,
  buildGenBatteryModel,
  buildHospitalMapModel,
  buildKeyModel,
  buildWireCuttersModel,
} from './ItemCuttersAndGear';
import {
  createSharedItemPalette,
  ITEM_PHYSICAL_SPECS,
  type ItemPhysicalSpec,
  type SharedItemPalette,
} from './ItemSpecRegistry';
import {
  buildCrowbarModel,
  buildFireAxeModel,
  buildHammerModel,
  buildScrewdriverModel,
} from './ItemToolsGeometry';

export interface DetailedItemAssembly {
  group: THREE.Group;
  spec: ItemPhysicalSpec;
}

const VIEWMODEL_LOCAL_OFFSETS: Record<
  InventoryItemId,
  { pos: [number, number, number]; rot: [number, number, number]; scale?: number }
> = {
  weapon: { pos: [0, 0.05, 0], rot: [-0.34, 0.14, 0.1] },
  broken_axe: { pos: [0, 0.02, 0], rot: [-0.36, 0.18, 0.14] },
  crowbar: { pos: [0, 0.02, 0], rot: [-0.42, 0.16, 0.12] },
  hammer: { pos: [0, 0.02, 0], rot: [-0.38, 0.14, 0.1] },
  screwdriver: { pos: [0, 0.01, 0], rot: [-0.68, 0.24, -0.15] },
  wire_cutters: { pos: [0, 0.02, 0], rot: [-0.62, 0.18, 0.1] },
  bolt_cutters: { pos: [-0.04, 0.03, 0], rot: [-0.55, 0.2, 0.08] },
  diesel: { pos: [-0.04, -0.02, 0], rot: [0.05, -0.22, 0] },
  gen_battery: { pos: [-0.05, -0.01, 0], rot: [0.06, -0.18, 0] },
  flashlight_mod: { pos: [0, 0.01, 0], rot: [-Math.PI / 2 + 0.18, -0.14, 0] },
  hospital_map: { pos: [-0.07, 0.02, 0], rot: [-0.62, -0.22, 0.08] },
  master_key: { pos: [0, 0, 0], rot: [-0.46, 0.32, -0.2] },
  basement_key: { pos: [0, 0, 0], rot: [-0.46, 0.32, -0.2] },
  safe_key: { pos: [0, 0, 0], rot: [-0.46, 0.32, -0.2] },
};

export function createDetailedItemMesh(
  id: InventoryItemId,
  palette: SharedItemPalette,
  mode: 'world' | 'viewmodel' | 'carried',
): THREE.Group {
  let core: THREE.Group;
  switch (id) {
    case 'weapon':
      core = buildFireAxeModel(palette, false);
      break;
    case 'broken_axe':
      core = buildFireAxeModel(palette, true);
      break;
    case 'crowbar':
      core = buildCrowbarModel(palette);
      break;
    case 'hammer':
      core = buildHammerModel(palette);
      break;
    case 'screwdriver':
      core = buildScrewdriverModel(palette);
      break;
    case 'wire_cutters':
      core = buildWireCuttersModel(palette);
      break;
    case 'bolt_cutters':
      core = buildBoltCuttersModel(palette);
      break;
    case 'diesel':
      core = buildDieselCanisterModel(palette);
      break;
    case 'gen_battery':
      core = buildGenBatteryModel(palette);
      break;
    case 'flashlight_mod':
      core = buildFlashlightModModel(palette);
      break;
    case 'hospital_map':
      core = buildHospitalMapModel(palette);
      break;
    case 'master_key':
      core = buildKeyModel(palette, 'master');
      break;
    case 'basement_key':
      core = buildKeyModel(palette, 'basement');
      break;
    case 'safe_key':
      core = buildKeyModel(palette, 'safe');
      break;
  }

  const wrapper = new THREE.Group();
  wrapper.add(core);

  if (mode === 'viewmodel') {
    const off = VIEWMODEL_LOCAL_OFFSETS[id];
    core.position.set(off.pos[0], off.pos[1], off.pos[2]);
    core.rotation.set(off.rot[0], off.rot[1], off.rot[2]);
    if (off.scale) core.scale.multiplyScalar(off.scale);
  } else if (mode === 'world') {
    // Lay tools cleanly horizontally when resting on world tables/floors
    if (
      id === 'weapon' ||
      id === 'broken_axe' ||
      id === 'crowbar' ||
      id === 'hammer' ||
      id === 'screwdriver' ||
      id === 'wire_cutters' ||
      id === 'bolt_cutters'
    ) {
      core.rotation.set(Math.PI / 2, 0.25, 0);
    } else if (id === 'hospital_map') {
      core.rotation.set(-Math.PI / 2, 0, 0.15);
    }
  }

  wrapper.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      const worldShadows = mode !== 'viewmodel';
      child.castShadow = worldShadows;
      child.receiveShadow = worldShadows;
    }
  });

  return wrapper;
}

export class SharedItemModelFactory {
  public readonly palette: SharedItemPalette;

  constructor() {
    this.palette = createSharedItemPalette();
  }

  public build(id: InventoryItemId, mode: 'world' | 'viewmodel' | 'carried'): DetailedItemAssembly {
    return {
      group: createDetailedItemMesh(id, this.palette, mode),
      spec: ITEM_PHYSICAL_SPECS[id],
    };
  }

  public dispose(): void {
    for (let i = 0; i < this.palette.disposables.length; i++) {
      this.palette.disposables[i].dispose();
    }
  }
}
