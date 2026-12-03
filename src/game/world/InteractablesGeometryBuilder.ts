import type { SceneObjectRecord } from '../../types/editor';
import type { InteractableItem } from '../../types/game';
import { type InteractablesBuildContext } from './interactables/InteractablesTypes';
import {
  buildDoorInteractable,
  buildLockerInteractable,
} from './interactables/LockerAndDoorBuilder';
import { buildQuestNodeInteractable } from './interactables/QuestNodesBuilder';
import { buildToolOrPickupInteractable } from './interactables/ToolsAndPickupsBuilder';

export {
  applyDoorPadlockPose,
  createInteractablesSharedGeos,
  enableGroupMeshShadows,
  getInteractablesItemPalette,
  type ChainedBarrier3D,
  type Door3D,
  type ElectricalPanel3D,
  type ExitDoorRefs,
  type InteractablesBuildContext,
  type InteractablesBuildMaterials,
  type InteractablesSharedGeos,
  type Locker3D,
  type NailedCrate3D,
  type VentGrate3D,
} from './interactables/InteractablesTypes';

export function spawnInteractableObject(
  item: InteractableItem,
  rec: SceneObjectRecord,
  ctx: InteractablesBuildContext,
): void {
  if (item.type === 'locker') {
    buildLockerInteractable(item, rec, ctx);
    return;
  }
  if (item.type === 'door' || item.type === 'basement_door') {
    buildDoorInteractable(item, rec, ctx);
    return;
  }
  if (buildToolOrPickupInteractable(item, rec, ctx)) {
    return;
  }
  buildQuestNodeInteractable(item, rec, ctx);
}
