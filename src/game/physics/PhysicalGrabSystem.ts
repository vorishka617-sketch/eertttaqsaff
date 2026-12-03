import * as THREE from 'three';
import type { InteractableItem, InventoryItemId } from '../../types/game';
import {
  ITEM_PHYSICAL_SPECS,
  type ItemPhysicalSpec,
} from '../entities/items/ItemSpecRegistry';
import { SharedItemModelFactory } from '../entities/items/ItemFactory';
import type { CollisionSystem } from '../map/CollisionSystem';
import { getFloorHeightAt } from '../map/HospitalLayout';
import type { SignalBus } from '../signals/SignalBus';
import { resolveSweptObbPosition } from './SweptObbPhysics';

export interface CarriedPhysicalBody {
  item: InteractableItem;
  itemType: InventoryItemId;
  spec: ItemPhysicalSpec;
  mesh: THREE.Group | null;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  quaternion: THREE.Quaternion;
  isBlocked: boolean;
  obstaclePushback: number; // 0..1 recoil factor for player arms
}

export interface DroppedPhysicalBody {
  item: InteractableItem;
  itemType: InventoryItemId;
  spec: ItemPhysicalSpec;
  mesh: THREE.Group | null;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  angularVel: THREE.Vector3;
  quaternion: THREE.Quaternion;
  settled: boolean;
  impactEmitted: boolean;
}

export interface GrabSystemStepEvents {
  impactNoiseLevel: number;
  impactNoiseRange: number;
  impactX: number;
  impactZ: number;
  collidedStrength: number;
}

const TEMP_FWD = new THREE.Vector3();
const TEMP_RIGHT = new THREE.Vector3();
const TEMP_UP = new THREE.Vector3();
const TEMP_TARGET = new THREE.Vector3();
const TEMP_DESIRED_QUAT = new THREE.Quaternion();
const TEMP_EULER = new THREE.Euler(0, 0, 0, 'YXZ');

export class PhysicalGrabSystem {
  private readonly factory = new SharedItemModelFactory();
  private carried: CarriedPhysicalBody | null = null;
  private droppedBodies: DroppedPhysicalBody[] = [];
  private reachTimer = 0;
  private readonly reachDuration = 0.22;
  private impactCooldown = 0;

  constructor(
    private scene: THREE.Scene | null,
    private readonly collision: CollisionSystem,
    private readonly signals: SignalBus,
  ) {}

  public setScene(scene: THREE.Scene | null): void {
    this.scene = scene;
  }

  public getCarried(): CarriedPhysicalBody | null {
    return this.carried;
  }

  public getDroppedBodies(): readonly DroppedPhysicalBody[] {
    return this.droppedBodies;
  }

  public getReachProgress(): number {
    return this.reachTimer > 0 ? this.reachTimer / this.reachDuration : 0;
  }

  public triggerReachAnimation(): void {
    this.reachTimer = this.reachDuration;
  }

  public grabWorldItem(
    item: InteractableItem,
    startWorldPos: THREE.Vector3,
    cameraQuat: THREE.Quaternion,
  ): boolean {
    if (this.carried) return false;
    const itemType = item.type as InventoryItemId;
    const spec = ITEM_PHYSICAL_SPECS[itemType];
    if (!spec) return false;

    let group: THREE.Group | null = null;
    if (this.scene) {
      group = this.factory.build(itemType, 'carried').group;
      group.position.copy(startWorldPos);
      group.quaternion.copy(cameraQuat);
      this.scene.add(group);
    }

    this.carried = {
      item,
      itemType,
      spec,
      mesh: group,
      position: startWorldPos.clone(),
      velocity: new THREE.Vector3(),
      quaternion: cameraQuat.clone(),
      isBlocked: false,
      obstaclePushback: 0,
    };
    this.reachTimer = this.reachDuration;
    this.signals.emit('item:grabbed', {
      id: item.id,
      itemType,
      label: item.label,
    });
    return true;
  }

  public stowCarried(): CarriedPhysicalBody | null {
    if (!this.carried) return null;
    const prev = this.carried;
    if (prev.mesh) this.scene?.remove(prev.mesh);
    this.carried = null;
    this.reachTimer = 0.16;
    this.signals.emit('item:stowed', {
      id: prev.item.id,
      itemType: prev.itemType,
      label: prev.item.label,
    });
    return prev;
  }

  public releaseCarried(throwForward?: THREE.Vector3): DroppedPhysicalBody | null {
    if (!this.carried) return null;
    const cur = this.carried;
    this.carried = null;

    const dropVel = cur.velocity.clone().multiplyScalar(0.55);
    if (throwForward) {
      dropVel.addScaledVector(throwForward, 2.8);
    }

    const body: DroppedPhysicalBody = {
      item: cur.item,
      itemType: cur.itemType,
      spec: cur.spec,
      mesh: cur.mesh,
      position: cur.position.clone(),
      velocity: dropVel,
      angularVel: new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, 1.4),
      quaternion: cur.quaternion.clone(),
      settled: false,
      impactEmitted: false,
    };
    cur.item.collected = false;
    this.droppedBodies.push(body);
    return body;
  }

  public dropInventoryItem(
    item: InteractableItem,
    origin: THREE.Vector3,
    forward: THREE.Vector3,
  ): DroppedPhysicalBody {
    const itemType = item.type as InventoryItemId;
    const spec = ITEM_PHYSICAL_SPECS[itemType];
    const spawnPos = origin.clone().addScaledVector(forward, 0.55);
    const resolved = resolveSweptObbPosition(spawnPos, new THREE.Quaternion(), spec.halfExtents, this.collision);
    let group: THREE.Group | null = null;
    if (this.scene) {
      group = this.factory.build(itemType, 'carried').group;
      group.position.copy(resolved.position);
      this.scene.add(group);
    }

    item.collected = false;
    item.x = resolved.position.x;
    item.y = getFloorHeightAt(resolved.position.x, resolved.position.z);
    item.z = resolved.position.z;

    const body: DroppedPhysicalBody = {
      item,
      itemType,
      spec,
      mesh: group,
      position: resolved.position,
      velocity: forward.clone().multiplyScalar(2.4),
      angularVel: new THREE.Vector3(1.5, 2.2, -1.2),
      quaternion: new THREE.Quaternion(),
      settled: false,
      impactEmitted: false,
    };
    this.droppedBodies.push(body);
    return body;
  }

  public removeDroppedByItemId(id: string): void {
    for (let i = this.droppedBodies.length - 1; i >= 0; i--) {
      if (this.droppedBodies[i].item.id === id) {
        const mesh = this.droppedBodies[i].mesh;
        if (mesh) this.scene?.remove(mesh);
        this.droppedBodies.splice(i, 1);
      }
    }
  }

  public step(
    dt: number,
    camera: THREE.PerspectiveCamera,
    syncWorldItemMesh?: (item: InteractableItem, pos: THREE.Vector3, quat: THREE.Quaternion) => void,
  ): GrabSystemStepEvents {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    if (this.reachTimer > 0) this.reachTimer = Math.max(0, this.reachTimer - clampedDt);
    if (this.impactCooldown > 0) this.impactCooldown = Math.max(0, this.impactCooldown - clampedDt);

    const events: GrabSystemStepEvents = {
      impactNoiseLevel: 0,
      impactNoiseRange: 0,
      impactX: 0,
      impactZ: 0,
      collidedStrength: 0,
    };

    // 1. Step physically carried object with spring-damper + swept-OBB collision
    if (this.carried) {
      const c = this.carried;
      TEMP_FWD.set(0, 0, -1).applyQuaternion(camera.quaternion);
      TEMP_RIGHT.set(1, 0, 0).applyQuaternion(camera.quaternion);
      TEMP_UP.set(0, 1, 0).applyQuaternion(camera.quaternion);

      const holdDist = c.spec.holdDistance;
      TEMP_TARGET.copy(camera.position)
        .addScaledVector(TEMP_FWD, holdDist)
        .addScaledVector(TEMP_RIGHT, 0.13)
        .addScaledVector(TEMP_UP, -0.14);

      TEMP_EULER.setFromQuaternion(camera.quaternion, 'YXZ');
      TEMP_EULER.x -= 0.28;
      TEMP_EULER.y += 0.16;
      TEMP_DESIRED_QUAT.setFromEuler(TEMP_EULER);

      // Spring-damper attraction toward desired hold anchor
      const stiffness = Math.max(85, 165 - c.spec.weightKg * 12);
      const damping = 18;
      const dx = TEMP_TARGET.x - c.position.x;
      const dy = TEMP_TARGET.y - c.position.y;
      const dz = TEMP_TARGET.z - c.position.z;

      c.velocity.x += (dx * stiffness - c.velocity.x * damping) * clampedDt;
      c.velocity.y += (dy * stiffness - c.velocity.y * damping) * clampedDt;
      c.velocity.z += (dz * stiffness - c.velocity.z * damping) * clampedDt;

      const proposed = c.position.clone().addScaledVector(c.velocity, clampedDt);
      const hit = resolveSweptObbPosition(proposed, c.quaternion, c.spec.halfExtents, this.collision);
      c.position.copy(hit.position);
      c.quaternion.slerp(TEMP_DESIRED_QUAT, Math.min(1, clampedDt * 14));

      c.isBlocked = hit.collided || c.position.distanceTo(TEMP_TARGET) > 0.12;
      c.obstaclePushback = THREE.MathUtils.damp(
        c.obstaclePushback,
        hit.collided ? Math.min(1, hit.penetrationDepth * 6 + 0.35) : 0,
        14,
        clampedDt,
      );

      if (hit.collided) {
        const vn = c.velocity.dot(hit.normal);
        if (vn < 0) {
          c.velocity.addScaledVector(hit.normal, -(1 + c.spec.restitution) * vn);
        }
        const impactSpeed = Math.abs(vn);
        if (impactSpeed > 0.75 && this.impactCooldown <= 0) {
          this.impactCooldown = 0.22;
          const strength = Math.min(1, impactSpeed / 4.0);
          events.collidedStrength = strength;
          events.impactNoiseLevel = 0.22 * strength;
          events.impactNoiseRange = c.spec.impactNoiseRange * 0.55;
          events.impactX = c.position.x;
          events.impactZ = c.position.z;
          this.signals.emit('item:collided', {
            id: c.item.id,
            itemType: c.itemType,
            strength,
            x: c.position.x,
            y: c.position.y,
            z: c.position.z,
          });
        }
      }

      if (c.mesh) {
        c.mesh.position.copy(c.position);
        c.mesh.quaternion.copy(c.quaternion);
      }
      c.item.x = c.position.x;
      c.item.y = c.position.y;
      c.item.z = c.position.z;
    }

    // 2. Step dropped free-falling / sliding world bodies
    for (let i = this.droppedBodies.length - 1; i >= 0; i--) {
      const b = this.droppedBodies[i];
      if (b.settled) continue;

      b.velocity.y -= 9.81 * clampedDt;
      const proposed = b.position.clone().addScaledVector(b.velocity, clampedDt);
      const hit = resolveSweptObbPosition(proposed, b.quaternion, b.spec.halfExtents, this.collision);
      b.position.copy(hit.position);

      const dq = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(b.angularVel.x * clampedDt, b.angularVel.y * clampedDt, b.angularVel.z * clampedDt),
      );
      b.quaternion.multiply(dq).normalize();

      if (hit.collided) {
        const vn = b.velocity.dot(hit.normal);
        if (vn < 0) {
          const speed = Math.abs(vn);
          b.velocity.addScaledVector(hit.normal, -(1 + b.spec.restitution) * vn);
          b.velocity.multiplyScalar(0.76);
          b.angularVel.multiplyScalar(0.55);

          if (speed > 1.1 && !b.impactEmitted) {
            b.impactEmitted = true;
            events.impactNoiseLevel = Math.max(events.impactNoiseLevel, 0.45);
            events.impactNoiseRange = Math.max(events.impactNoiseRange, b.spec.impactNoiseRange);
            events.impactX = b.position.x;
            events.impactZ = b.position.z;
            this.signals.emit('item:dropped', {
              id: b.item.id,
              itemType: b.itemType,
              x: b.position.x,
              y: b.position.y,
              z: b.position.z,
              impactSpeed: speed,
            });
          }
        }
        if (hit.normal.y > 0.7 && b.velocity.lengthSq() < 0.04) {
          b.velocity.set(0, 0, 0);
          b.angularVel.set(0, 0, 0);
          b.settled = true;
        }
      }

      if (b.mesh) {
        b.mesh.position.copy(b.position);
        b.mesh.quaternion.copy(b.quaternion);
      }
      b.item.x = b.position.x;
      b.item.y = getFloorHeightAt(b.position.x, b.position.z);
      b.item.z = b.position.z;
      syncWorldItemMesh?.(b.item, b.position, b.quaternion);
    }

    return events;
  }

  public reset(): void {
    if (this.carried) {
      if (this.carried.mesh) this.scene?.remove(this.carried.mesh);
      this.carried = null;
    }
    for (let i = 0; i < this.droppedBodies.length; i++) {
      const m = this.droppedBodies[i].mesh;
      if (m) this.scene?.remove(m);
    }
    this.droppedBodies.length = 0;
    this.reachTimer = 0;
  }

  public dispose(): void {
    this.reset();
    this.factory.dispose();
  }
}
