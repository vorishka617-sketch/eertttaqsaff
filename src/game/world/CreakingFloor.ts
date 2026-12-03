import * as THREE from 'three';
import type { SceneObjectRecord } from '../../types/editor';

export interface CreakTriggerEvent {
  id: string;
  x: number;
  y: number;
  z: number;
  noiseLevel: number;
  radius: number;
}

export class CreakingFloor {
  public id: string;
  public x: number;
  public y: number;
  public z: number;
  public yaw: number;
  public sizeX: number;
  public sizeZ: number;
  public isTriggeredByPlayer: boolean;
  public creakNoiseLevel: number;
  public creakCooldown: number;
  public cooldownTimer = 0;
  public mesh: THREE.Group | null = null;

  constructor(rec: SceneObjectRecord) {
    this.id = rec.id;
    this.x = rec.x;
    this.y = rec.y ?? 0;
    this.z = rec.z;
    this.yaw = rec.yaw ?? 0;
    this.sizeX = Math.max(0.6, (rec.scale?.x ?? 1) * (rec.trigger?.sizeX ?? 1.8));
    this.sizeZ = Math.max(0.6, (rec.scale?.z ?? 1) * (rec.trigger?.sizeZ ?? 1.8));
    this.isTriggeredByPlayer = rec.variant?.isTriggeredByPlayer ?? true;
    this.creakNoiseLevel = rec.variant?.creakNoiseLevel ?? 95;
    this.creakCooldown = rec.variant?.creakCooldown ?? 3.5;
  }

  public update(dt: number): void {
    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
    }
  }

  /**
   * Evaluates player footstep stepping on the creaking wooden floor.
   * GUARANTEED: Doctor footsteps NEVER trigger this floor (only player steps trigger it),
   * preventing infinite looping around creaking floor patches.
   */
  public checkPlayerStep(
    playerX: number,
    playerY: number,
    playerZ: number,
    isCrouching: boolean,
  ): CreakTriggerEvent | null {
    if (!this.isTriggeredByPlayer || this.cooldownTimer > 0) {
      return null;
    }

    // Check vertical distance (must be within ground level)
    const vertDiff = Math.abs(playerY - this.y);
    if (vertDiff > 1.8) return null;

    // Transform player world coords into local creaking floor space
    const dx = playerX - this.x;
    const dz = playerZ - this.z;
    const cosY = Math.cos(-this.yaw);
    const sinY = Math.sin(-this.yaw);
    const localX = cosY * dx - sinY * dz;
    const localZ = sinY * dx + cosY * dz;

    const halfX = this.sizeX * 0.5;
    const halfZ = this.sizeZ * 0.5;

    if (Math.abs(localX) <= halfX && Math.abs(localZ) <= halfZ) {
      this.cooldownTimer = this.creakCooldown;
      // Crouching reduces creak slightly but timber still groans under bodyweight
      const effectiveNoise = isCrouching ? Math.max(50, this.creakNoiseLevel * 0.6) : this.creakNoiseLevel;
      return {
        id: this.id,
        x: this.x,
        y: this.y,
        z: this.z,
        noiseLevel: effectiveNoise,
        radius: 26.0, // Heard across large radius in the quiet asylum
      };
    }

    return null;
  }
}
