import type { SceneObjectRecord } from '../../types/editor';
import type { AudioEngine } from '../audio/AudioEngine';
import type { DoctorAI } from '../entities/DoctorAI';

interface CreakingFloorPatch {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  halfW: number;
  halfD: number;
  isTriggeredByPlayer: boolean;
  creakNoiseLevel: number;
  creakCooldown: number;
  cooldownTimer: number;
}

/**
 * Manages CreakingFloor ("Скрипучий пол") acoustic traps.
 * Strictly reacts ONLY to player movement (`isTriggeredByPlayer === true`);
 * DoctorAI never triggers creaking floors to prevent patrol/search loops.
 */
export class CreakingFloorManager {
  private patches: CreakingFloorPatch[] = [];

  public syncFromLayout(objects: SceneObjectRecord[]): void {
    const prevTimers = new Map<string, number>();
    for (let i = 0; i < this.patches.length; i++) {
      prevTimers.set(this.patches[i].id, this.patches[i].cooldownTimer);
    }

    this.patches.length = 0;
    for (let i = 0; i < objects.length; i++) {
      const rec = objects[i];
      if (rec.type !== 'creaking_floor') continue;
      const sx = Math.max(0.25, rec.scale?.x ?? 1);
      const sz = Math.max(0.25, rec.scale?.z ?? 1);
      const halfW = (rec.trigger?.sizeX ?? 1.75) * 0.5 * (rec.trigger?.autoSync ? sx : 1);
      const halfD = (rec.trigger?.sizeZ ?? 1.75) * 0.5 * (rec.trigger?.autoSync ? sz : 1);

      this.patches.push({
        id: rec.id,
        x: rec.x,
        y: rec.y ?? 0,
        z: rec.z,
        yaw: rec.yaw || 0,
        halfW: Math.max(0.45, halfW),
        halfD: Math.max(0.45, halfD),
        isTriggeredByPlayer: rec.variant?.isTriggeredByPlayer ?? true,
        creakNoiseLevel: rec.variant?.creakNoiseLevel ?? 92,
        creakCooldown: rec.variant?.creakCooldown ?? 3.5,
        cooldownTimer: prevTimers.get(rec.id) ?? 0,
      });
    }
  }

  public resetCooldowns(): void {
    for (let i = 0; i < this.patches.length; i++) {
      this.patches[i].cooldownTimer = 0;
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerFloorY: number,
    playerZ: number,
    isMoving: boolean,
    isHiding: boolean,
    audio: AudioEngine,
    doctor: DoctorAI,
    onCreakTriggered: (hudNoiseImpulse: number, x: number, z: number) => void,
  ): void {
    for (let i = 0; i < this.patches.length; i++) {
      const p = this.patches[i];
      if (p.cooldownTimer > 0) {
        p.cooldownTimer = Math.max(0, p.cooldownTimer - dt);
      }
      if (isHiding || !isMoving || !p.isTriggeredByPlayer || p.cooldownTimer > 0) {
        continue;
      }
      if (Math.abs(playerFloorY - p.y) > 1.35) {
        continue;
      }

      const dx = playerX - p.x;
      const dz = playerZ - p.z;
      const cos = Math.cos(p.yaw);
      const sin = Math.sin(p.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;

      if (Math.abs(lx) <= p.halfW && Math.abs(lz) <= p.halfD) {
        p.cooldownTimer = Math.max(0.6, p.creakCooldown);
        audio.playFloorCreak(1.0);
        const impulse = Math.max(0.45, Math.min(1.0, p.creakNoiseLevel / 100));
        onCreakTriggered(impulse, p.x, p.z);
        doctor.alertToNoise(p.x, p.z, 36, p.y, true, p.creakNoiseLevel);
      }
    }
  }
}
