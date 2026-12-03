import * as THREE from 'three';
import type { DifficultyMode, DoctorAIState, InteractableItem } from '../../types/game';
import { type AiNoiseConfig, DEFAULT_AI_NOISE_CONFIG } from '../../types/editor';
import { getFloorHeightAt, HospitalLayout } from '../map/HospitalLayout';
import type { CollisionSystem } from '../map/CollisionSystem';
import type { Pathfinder } from '../map/Pathfinder';
import type { SignalBus } from '../signals/SignalBus';
import type { Door3D, Locker3D } from '../world/HospitalGeometryBuilder';
import { stepDoctorNavigation } from './doctor/DoctorPathfinding';
import { evaluateDoctorSenses } from './doctor/DoctorSenses';
import type { DoctorRig3D } from './DoctorModel3D';

export interface DoctorContext {
  playerX: number;
  playerY: number;
  playerZ: number;
  cameraForward: THREE.Vector3;
  isHiding: boolean;
  hidingLocker: Locker3D | null;
  isCrouching: boolean;
  flashlightOn: boolean;
  battery: number;
  eyeVisionActive: boolean;
  playerInvisible?: boolean;
  playerWaking?: boolean;
  hospitalLightsOn: boolean;
  basementUnlocked: boolean;
  difficulty: DifficultyMode;
  doors: Map<string, Door3D>;
  interactableById: Map<string, InteractableItem>;
  onOpenUnlockedDoor: (door: Door3D, item: InteractableItem) => void;
  onTriggerJumpscare: () => void;
  onDoorBreachStep: (door: Door3D, playerDist: number) => void;
  onDoorBreachComplete: (door: Door3D, item: InteractableItem) => void;
}

export class DoctorAI {
  public x = 0;
  public y = 0;
  public z = 0;
  public yaw = 0;
  public speed = 0;
  public state: DoctorAIState = 'PATROL';
  public hasLOS = false;
  public bearing = 0;

  public targetX = 0;
  public targetZ = 0;
  public waypointX = 0;
  public waypointZ = 0;
  private patrolIndex = 0;
  public stateTimer = 0;
  public pathTimer = 0;
  public respawnTimer = 0;
  public lightEnragedTimer = 0;
  public enrageSpeechCooldown = 0;
  public enrageSpeechTimer = 0;
  public enragedSpeech: string | null = null;
  public targetLocker: Locker3D | null = null;
  public breachingDoor: Door3D | null = null;
  public lightsRestoreTimer = 0;

  public noiseConfig: AiNoiseConfig = { ...DEFAULT_AI_NOISE_CONFIG };
  public stuckTimer = 0;
  private searchOriginX = 0;
  private searchOriginZ = 0;
  private searchRepathTimer = 0;

  private knockbackVx = 0;
  private knockbackVz = 0;
  private fallVelY = 0;
  private fallHeightOffset = 0;
  private noiseCooldown = 0;
  private readonly collisionOut = { x: 0, z: 0 };
  private readonly pathOut = { x: 0, z: 0 };

  constructor(
    private layout: HospitalLayout,
    private collision: CollisionSystem,
    private pathfinder: Pathfinder,
    private signals: SignalBus,
  ) {
    this.reset();
  }

  public reset(): void {
    this.x = this.layout.doctorSpawn.x;
    this.z = this.layout.doctorSpawn.z;
    this.y = getFloorHeightAt(this.x, this.z);
    this.yaw = this.layout.doctorSpawn.yaw ?? -Math.PI / 2;
    this.speed = 0;
    this.state = 'PATROL';
    this.hasLOS = false;
    this.bearing = 0;
    this.patrolIndex = 0;
    this.targetX = this.layout.patrolPoints[0].x;
    this.targetZ = this.layout.patrolPoints[0].z;
    this.waypointX = this.targetX;
    this.waypointZ = this.targetZ;
    this.stateTimer = 0;
    this.pathTimer = 0;
    this.respawnTimer = 0;
    this.lightEnragedTimer = 0;
    this.enrageSpeechCooldown = 0;
    this.enrageSpeechTimer = 0;
    this.enragedSpeech = null;
    this.targetLocker = null;
    this.breachingDoor = null;
    this.lightsRestoreTimer = 0;
    this.stuckTimer = 0;
    this.searchOriginX = this.targetX;
    this.searchOriginZ = this.targetZ;
    this.searchRepathTimer = 0;
    this.knockbackVx = 0;
    this.knockbackVz = 0;
    this.fallVelY = 0;
    this.fallHeightOffset = 0;
    this.noiseCooldown = 0;
  }

  public startBlackoutCountdown(difficulty: DifficultyMode): void {
    this.lightsRestoreTimer = difficulty === 'nightmare' ? 44 : 60;
  }

  public alertToNoise(
    x: number,
    z: number,
    radius: number,
    sourceFloorY = 0,
    forcePriority = false,
    noiseLevel = 80,
  ): void {
    if (
      this.state === 'DEAD_RESPAWN' ||
      this.state === 'REVIVING' ||
      this.state === 'JUMPSCARE' ||
      this.state === 'OPEN_LOCKER' ||
      this.state === 'RESTORE_LIGHTS'
    ) {
      return;
    }

    const dist = Math.hypot(x - this.x, z - this.z);
    const canHearGlobal =
      this.noiseConfig.globalNoiseHearing &&
      (forcePriority || noiseLevel >= this.noiseConfig.sprintAlertThreshold);

    if (!canHearGlobal) {
      const vertDiff = Math.abs(sourceFloorY - this.y);
      const effectiveRadius = vertDiff > 2.2 ? radius * 0.72 : radius;
      if (dist > effectiveRadius) return;
    }

    if (this.state === 'CHASE') {
      if (forcePriority || dist < 14) {
        this.stateTimer = Math.max(this.stateTimer, 7.0);
        if (!this.hasLOS) {
          this.targetX = x;
          this.targetZ = z;
          this.pathTimer = 0;
        }
      }
      return;
    }

    const curTargetDist = Math.hypot(this.targetX - this.x, this.targetZ - this.z);
    if (forcePriority || this.noiseCooldown <= 0 || dist < curTargetDist) {
      const prev = this.state;
      this.state = 'INVESTIGATE';
      if (prev !== 'INVESTIGATE') {
        this.signals.emit('doctor:state_changed', { from: prev, to: 'INVESTIGATE' });
      }
      this.targetX = x;
      this.targetZ = z;
      this.stateTimer = forcePriority ? 8.5 : 6.5;
      this.pathTimer = 0;
      this.noiseCooldown = 0.28;
    }
  }

  public strikeDown(
    droppedBasementKey: boolean,
    hitFromX?: number,
    hitFromZ?: number,
  ): void {
    const impactX = this.x;
    const impactY = this.y;
    const impactZ = this.z;

    let dirX = -Math.sin(this.yaw);
    let dirZ = -Math.cos(this.yaw);
    if (hitFromX !== undefined && hitFromZ !== undefined) {
      const dx = this.x - hitFromX;
      const dz = this.z - hitFromZ;
      const len = Math.hypot(dx, dz);
      if (len > 0.05) {
        dirX = dx / len;
        dirZ = dz / len;
      }
    }

    const prev = this.state;
    this.state = 'DEAD_RESPAWN';
    this.signals.emit('doctor:state_changed', { from: prev, to: 'DEAD_RESPAWN' });
    this.respawnTimer = 20.0;
    this.speed = 0;
    this.breachingDoor = null;
    this.lightEnragedTimer = 0;
    this.enragedSpeech = null;
    this.yaw = Math.atan2(-dirX, -dirZ);
    this.knockbackVx = dirX * 9.5;
    this.knockbackVz = dirZ * 9.5;
    this.fallVelY = 3.2;
    this.fallHeightOffset = 0.05;

    this.signals.emit('doctor:striked', {
      x: impactX,
      y: impactY,
      z: impactZ,
      droppedBasementKey,
    });
  }

  private transitionState(next: DoctorAIState): void {
    if (this.state !== next) {
      const prev = this.state;
      this.state = next;
      this.signals.emit('doctor:state_changed', { from: prev, to: next });
    }
  }

  public update(dt: number, timeAccum: number, rig: DoctorRig3D, ctx: DoctorContext): void {
    const isNightmare = ctx.difficulty === 'nightmare';

    if (this.state === 'DEAD_RESPAWN') {
      this.respawnTimer -= dt;
      this.hasLOS = false;
      this.speed = 0;

      const pdx = this.x - ctx.playerX;
      const pdz = this.z - ctx.playerZ;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist < 0.92 && pDist > 0.02 && Math.abs(ctx.playerY - 1.6 - this.y) < 1.5) {
        const pushForce = (0.92 - pDist) * 14.0;
        this.knockbackVx += (pdx / pDist) * pushForce * dt;
        this.knockbackVz += (pdz / pDist) * pushForce * dt;
      }

      if (Math.abs(this.knockbackVx) > 0.03 || Math.abs(this.knockbackVz) > 0.03) {
        const resolved = this.collision.resolveCircleCollision(
          this.x + this.knockbackVx * dt,
          this.z + this.knockbackVz * dt,
          0.44,
          { ignoreClosedDoors: false, skipStaticProps: false },
          this.collisionOut,
        );
        this.x = resolved.x;
        this.z = resolved.z;
        const damp = Math.exp(-5.8 * dt);
        this.knockbackVx *= damp;
        this.knockbackVz *= damp;
      }

      this.fallVelY -= 16.5 * dt;
      this.fallHeightOffset += this.fallVelY * dt;
      if (this.fallHeightOffset <= 0) {
        this.fallHeightOffset = 0;
        this.fallVelY = this.fallVelY < -1.4 ? -this.fallVelY * 0.32 : 0;
      }

      this.y = THREE.MathUtils.damp(this.y, getFloorHeightAt(this.x, this.z), 18, dt);
      rig.root.position.set(this.x, this.y + this.fallHeightOffset, this.z);
      rig.root.rotation.y = this.yaw;
      rig.updateAnimation(dt, timeAccum, 0, 'DEAD_RESPAWN', false);

      if (this.respawnTimer <= 0) {
        this.transitionState('REVIVING');
        this.stateTimer = 0.85;
        this.knockbackVx = 0;
        this.knockbackVz = 0;
        this.fallVelY = 0;
        this.fallHeightOffset = 0;
      }
      return;
    }

    if (this.state === 'REVIVING') {
      this.hasLOS = false;
      this.speed = 0;
      this.stateTimer -= dt;
      this.y = getFloorHeightAt(this.x, this.z);
      rig.root.position.set(this.x, this.y, this.z);
      rig.root.rotation.y = this.yaw;
      rig.updateAnimation(dt, timeAccum, 0, 'REVIVING', false);

      if (this.stateTimer <= 0) {
        let nearestIdx = 0;
        let nearestDist = Infinity;
        for (let i = 0; i < this.layout.patrolPoints.length; i++) {
          const pt = this.layout.patrolPoints[i];
          const d = Math.hypot(pt.x - this.x, pt.z - this.z);
          if (d < nearestDist) {
            nearestDist = d;
            nearestIdx = i;
          }
        }
        this.patrolIndex = nearestIdx;
        this.transitionState('PATROL');
        this.targetX = this.layout.patrolPoints[nearestIdx].x;
        this.targetZ = this.layout.patrolPoints[nearestIdx].z;
        this.pathTimer = 0;
        this.signals.emit('doctor:respawned', { x: this.x, y: this.y, z: this.z });
      }
      return;
    }

    if (this.state === 'JUMPSCARE') {
      rig.updateAnimation(dt, timeAccum, 0, 'JUMPSCARE', false);
      return;
    }

    if (this.noiseCooldown > 0) this.noiseCooldown = Math.max(0, this.noiseCooldown - dt);
    if (this.lightEnragedTimer > 0) this.lightEnragedTimer = Math.max(0, this.lightEnragedTimer - dt);
    if (this.enrageSpeechCooldown > 0) this.enrageSpeechCooldown = Math.max(0, this.enrageSpeechCooldown - dt);
    if (this.enrageSpeechTimer > 0) {
      this.enrageSpeechTimer = Math.max(0, this.enrageSpeechTimer - dt);
      if (this.enrageSpeechTimer <= 0) this.enragedSpeech = null;
    }

    if (!ctx.hospitalLightsOn) {
      this.lightsRestoreTimer = Math.max(0, this.lightsRestoreTimer - dt);
      if (this.lightsRestoreTimer <= 0 && this.state !== 'CHASE' && this.state !== 'OPEN_LOCKER') {
        if (this.state !== 'RESTORE_LIGHTS') {
          this.transitionState('RESTORE_LIGHTS');
          this.signals.emit('doctor:restore_lights', { restored: false });
          this.targetX = this.layout.generatorSpot.x;
          this.targetZ = this.layout.generatorSpot.z - 1.5;
          this.pathTimer = 0;
        }
      }
    }

    const { dist, invis } = evaluateDoctorSenses(this, ctx, this.pathfinder, this.signals);
    rig.headlamp.visible = dist < 26 && !ctx.eyeVisionActive;

    if (this.state === 'OPEN_LOCKER' && this.targetLocker) {
      const l = this.targetLocker;
      const frontDist = 1.18 * (l.scaleZ ?? 1);
      const frontX = l.worldPos.x + Math.sin(l.facingAngle) * frontDist;
      const frontZ = l.worldPos.z + Math.cos(l.facingAngle) * frontDist;
      if (Math.hypot(frontX - this.x, frontZ - this.z) < 0.78) {
        l.targetDoorAngle = -1.95;
        this.yaw = l.facingAngle + Math.PI;
        rig.root.rotation.y = this.yaw;
        ctx.onTriggerJumpscare();
        return;
      }
    } else if (this.state === 'RESTORE_LIGHTS') {
      if (Math.hypot(this.targetX - this.x, this.targetZ - this.z) < 1.45) {
        this.transitionState('PATROL');
        this.targetX = this.layout.patrolPoints[this.patrolIndex].x;
        this.targetZ = this.layout.patrolPoints[this.patrolIndex].z;
        this.signals.emit('doctor:restore_lights', { restored: true });
        this.signals.emit('lights:toggled', { lightsOn: true, byDoctor: true });
      }
    } else if (this.state === 'CHASE') {
      this.stateTimer -= dt;
      if (invis && dist >= 0.75) {
        this.transitionState('SEARCH');
        this.stateTimer = 3.5;
        this.searchOriginX = this.x;
        this.searchOriginZ = this.z;
        this.searchRepathTimer = 0;
      } else {
        const hiddenInDarkCrouch =
          ctx.isCrouching &&
          !ctx.flashlightOn &&
          this.lightEnragedTimer <= 0 &&
          dist >= (ctx.hospitalLightsOn ? 4.4 : 1.0);

        if (this.hasLOS && !ctx.isHiding && !hiddenInDarkCrouch) {
          this.targetX = ctx.playerX;
          this.targetZ = ctx.playerZ;
        }
        if (
          this.stateTimer <= 0 ||
          (!this.hasLOS && Math.hypot(this.targetX - this.x, this.targetZ - this.z) < 0.9)
        ) {
          this.transitionState('SEARCH');
          this.stateTimer = 5.0;
          this.searchOriginX = this.targetX;
          this.searchOriginZ = this.targetZ;
          this.searchRepathTimer = 0;
        }
      }
    } else if (this.state === 'INVESTIGATE') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0 || Math.hypot(this.targetX - this.x, this.targetZ - this.z) < 1.1) {
        this.transitionState('SEARCH');
        this.stateTimer = 4.5;
        this.searchOriginX = this.targetX;
        this.searchOriginZ = this.targetZ;
        this.searchRepathTimer = 0;
      }
    } else if (this.state === 'SEARCH') {
      this.stateTimer -= dt;
      this.searchRepathTimer -= dt;
      if (this.searchRepathTimer <= 0) {
        this.searchRepathTimer = 1.25;
        const angle = Math.random() * Math.PI * 2;
        const rad = 1.0 + Math.random() * 2.5;
        const candX = this.searchOriginX + Math.cos(angle) * rad;
        const candZ = this.searchOriginZ + Math.sin(angle) * rad;
        if (!this.collision.isCircleBlocked(candX, candZ, 0.45, { ignoreClosedDoors: true, skipStaticProps: false })) {
          this.targetX = candX;
          this.targetZ = candZ;
          this.pathTimer = 0;
        }
      }
      if (this.stateTimer <= 0) {
        this.transitionState('PATROL');
        this.patrolIndex =
          (this.patrolIndex + 1 + Math.floor(Math.random() * 3)) % this.layout.patrolPoints.length;
        this.targetX = this.layout.patrolPoints[this.patrolIndex].x;
        this.targetZ = this.layout.patrolPoints[this.patrolIndex].z;
      }
    } else {
      const dToTgt = Math.hypot(this.targetX - this.x, this.targetZ - this.z);
      if (dToTgt < 1.25) {
        if (Math.random() < 0.4 && this.noiseConfig.patrolInspectRadius > 0.5) {
          const a = Math.random() * Math.PI * 2;
          const r = 0.8 + Math.random() * (this.noiseConfig.patrolInspectRadius - 0.8);
          const px = this.layout.patrolPoints[this.patrolIndex].x + Math.cos(a) * r;
          const pz = this.layout.patrolPoints[this.patrolIndex].z + Math.sin(a) * r;
          if (!this.collision.isCircleBlocked(px, pz, 0.45, { ignoreClosedDoors: true, skipStaticProps: false })) {
            this.targetX = px;
            this.targetZ = pz;
            this.pathTimer = 0;
          } else {
            this.patrolIndex = (this.patrolIndex + 1) % this.layout.patrolPoints.length;
            this.targetX = this.layout.patrolPoints[this.patrolIndex].x;
            this.targetZ = this.layout.patrolPoints[this.patrolIndex].z;
          }
        } else {
          this.patrolIndex = (this.patrolIndex + 1) % this.layout.patrolPoints.length;
          this.targetX = this.layout.patrolPoints[this.patrolIndex].x;
          this.targetZ = this.layout.patrolPoints[this.patrolIndex].z;
        }
      }
    }

    const isLightEnraged = this.lightEnragedTimer > 0;
    let speed = 0;
    if (this.state === 'CHASE' || this.state === 'OPEN_LOCKER') {
      speed = isLightEnraged ? (isNightmare ? 6.35 : 5.65) : isNightmare ? 5.05 : 4.45;
    } else if (this.state === 'RESTORE_LIGHTS') {
      speed = isNightmare ? 4.35 : 3.75;
    } else if (this.state === 'INVESTIGATE') {
      speed = isNightmare ? 3.5 : 3.0;
    } else if (this.state === 'SEARCH') {
      speed = isNightmare ? 2.35 : 1.95;
    } else if (this.state === 'PATROL') {
      speed = isNightmare ? 2.5 : 2.15;
    }
    this.speed = speed;

    if (speed > 0) {
      const navRes = stepDoctorNavigation(
        this,
        dt,
        speed,
        this.noiseConfig,
        this.layout,
        this.collision,
        this.pathfinder,
        this.collisionOut,
        this.pathOut,
        ctx,
      );
      if (navRes.breaching) {
        rig.root.position.set(this.x, this.y, this.z);
        rig.root.rotation.y = this.yaw;
        rig.updateAnimation(dt, timeAccum, 0, 'BREACH', isLightEnraged);
        return;
      }
    } else {
      this.breachingDoor = null;
    }

    this.y = THREE.MathUtils.damp(this.y, getFloorHeightAt(this.x, this.z), 14, dt);
    rig.root.position.set(this.x, this.y, this.z);
    rig.root.rotation.y = this.yaw;
    rig.updateAnimation(dt, timeAccum, this.speed, this.state, isLightEnraged);

    const real3DDist = Math.hypot(ctx.playerX - this.x, ctx.playerZ - this.z);
    if (!ctx.isHiding && !ctx.playerWaking && real3DDist < 1.18 && Math.abs(ctx.playerY - 1.6 - this.y) < 1.8) {
      ctx.onTriggerJumpscare();
    }
  }
}
