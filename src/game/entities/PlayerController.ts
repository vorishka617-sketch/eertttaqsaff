import * as THREE from 'three';
import type { GameSettings, TouchInputState } from '../../types/game';
import {
  CROUCH_EYE_HEIGHT,
  EYE_HEIGHT,
  getFloorHeightAt,
  HospitalLayout,
} from '../map/HospitalLayout';
import type { CollisionSystem } from '../map/CollisionSystem';
import type { Locker3D } from '../world/HospitalGeometryBuilder';

export class PlayerController {
  public x = 0;
  public y = EYE_HEIGHT;
  public z = 0;
  public floorY = 0;
  public yaw = 0;
  public pitch = 0;
  public flashYaw = 0;
  public flashPitch = 0;

  public crouchFactor = 0;
  public isCrouching = false;
  public crouchToggled = false;
  public headBobPhase = 0;
  public swingTimer = 0;

  public battery = 100;
  public flashlightOn = true;
  public flashlightUpgraded = false;
  public stamina = 100;
  public staminaExhausted = false;
  public noiseLevel = 0;
  public noiseImpulse = 0;
  public stepDistAccum = 0;

  public isHiding = false;
  public hidingLocker: Locker3D | null = null;
  public lockerYawOffset = 0;
  public lockerPitchOffset = 0;

  public keysDown = new Set<string>();
  public touchInput: TouchInputState = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    crouch: false,
  };
  public isDraggingLook = false;
  public lastDragX = 0;
  public lastDragY = 0;
  public pointerLocked = false;
  public lmbHeld = false;
  public rmbHeld = false;
  public lmbPulseTimer = 0;
  public rmbPulseTimer = 0;
  public interactPulseTimer = 0;
  private readonly collisionOut = { x: 0, z: 0 };

  constructor(
    private layout: HospitalLayout,
    private collision: CollisionSystem,
  ) {
    this.reset();
  }

  public reset(): void {
    this.x = this.layout.playerSpawn.x;
    this.z = this.layout.playerSpawn.z;
    this.floorY = getFloorHeightAt(this.x, this.z);
    this.y = this.floorY + EYE_HEIGHT;
    this.yaw = this.layout.playerSpawn.yaw ?? -Math.PI / 2;
    this.pitch = 0;
    this.flashYaw = this.yaw;
    this.flashPitch = 0;

    this.crouchFactor = 0;
    this.isCrouching = false;
    this.crouchToggled = false;
    this.headBobPhase = 0;
    this.swingTimer = 0;

    this.battery = 100;
    this.flashlightOn = true;
    this.flashlightUpgraded = false;
    this.stamina = 100;
    this.staminaExhausted = false;
    this.noiseLevel = 0;
    this.noiseImpulse = 0;
    this.stepDistAccum = 0;

    this.isHiding = false;
    this.hidingLocker = null;
    this.lockerYawOffset = 0;
    this.lockerPitchOffset = 0;

    this.resetMovementInputs();
  }

  /**
   * Clears all held keyboard, touch, and mouse-drag inputs cleanly so camera & movement
   * can NEVER get stuck after fighting Г. Морозов Алексеевич, exiting lockers, or pausing.
   */
  public resetMovementInputs(): void {
    this.keysDown.clear();
    this.touchInput.moveX = 0;
    this.touchInput.moveY = 0;
    this.touchInput.sprint = false;
    this.touchInput.crouch = false;
    this.isDraggingLook = false;
    this.lmbHeld = false;
    this.rmbHeld = false;
    this.lmbPulseTimer = 0;
    this.rmbPulseTimer = 0;
    this.interactPulseTimer = 0;
  }

  public setMouseButtonVisual(btn: 'lmb' | 'rmb', down: boolean): void {
    if (btn === 'lmb') {
      this.lmbHeld = down;
      if (down) this.lmbPulseTimer = 0.16;
    } else {
      this.rmbHeld = down;
      if (down) this.rmbPulseTimer = 0.16;
    }
  }

  public triggerInteractPulse(): void {
    this.interactPulseTimer = 0.18;
  }

  public updateInputPulses(dt: number): boolean {
    const hadAny =
      this.lmbPulseTimer > 0 || this.rmbPulseTimer > 0 || this.interactPulseTimer > 0;
    if (!hadAny) return false;
    const wasActive =
      this.lmbPulseTimer > 0 || this.rmbPulseTimer > 0 || this.interactPulseTimer > 0;
    this.lmbPulseTimer = Math.max(0, this.lmbPulseTimer - dt);
    this.rmbPulseTimer = Math.max(0, this.rmbPulseTimer - dt);
    this.interactPulseTimer = Math.max(0, this.interactPulseTimer - dt);
    const isNowActive =
      this.lmbPulseTimer > 0 || this.rmbPulseTimer > 0 || this.interactPulseTimer > 0;
    return wasActive && !isNowActive;
  }

  public toggleCrouch(): void {
    this.crouchToggled = !this.crouchToggled;
    this.isCrouching = this.crouchToggled || this.touchInput.crouch;
  }

  public addNoiseImpulse(level: number): void {
    this.noiseImpulse = Math.max(this.noiseImpulse, Math.min(1, Math.max(0, level)));
    this.noiseLevel = Math.max(this.noiseLevel, this.noiseImpulse);
  }

  public getInputVisualState(): {
    w: boolean;
    a: boolean;
    s: boolean;
    d: boolean;
    sprint: boolean;
    crouch: boolean;
    lmb: boolean;
    rmb: boolean;
    interactE: boolean;
  } {
    const crouch = this.crouchToggled || this.isCrouching || this.touchInput.crouch;
    const sprint =
      !crouch &&
      (this.touchInput.sprint || this.keysDown.has('Space'));
    return {
      w: this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp'),
      a: this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft'),
      s: this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown'),
      d: this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight'),
      sprint,
      crouch,
      lmb: this.lmbHeld || this.lmbPulseTimer > 0,
      rmb: this.rmbHeld || this.rmbPulseTimer > 0,
      interactE: this.keysDown.has('KeyE') || this.interactPulseTimer > 0,
    };
  }

  public applyLookDelta(
    dx: number,
    dy: number,
    settings: GameSettings,
    eyeVisionActive: boolean,
    zoomScale = 1,
    turnMult = 1,
  ): void {
    if (eyeVisionActive) return;
    // Clamp extreme single-frame pointer jump deltas (fixes camera snap bug on pointer lock / strike)
    const clampedDx = Math.max(-140, Math.min(140, dx));
    const clampedDy = Math.max(-140, Math.min(140, dy));
    const sens = 0.0023 * settings.lookSensitivity * zoomScale * turnMult;

    if (this.isHiding) {
      this.lockerYawOffset = Math.max(-0.72, Math.min(0.72, this.lockerYawOffset - clampedDx * sens));
      this.lockerPitchOffset = Math.max(-0.42, Math.min(0.42, this.lockerPitchOffset - clampedDy * sens));
    } else {
      this.yaw -= clampedDx * sens;
      this.pitch = Math.max(-1.28, Math.min(1.28, this.pitch - clampedDy * sens));
    }
  }

  public updateBattery(dt: number, difficulty: 'normal' | 'nightmare', onEmpty: () => void): void {
    if (this.flashlightOn) {
      const baseDrain = difficulty === 'nightmare' ? 1.1 : 0.72;
      const drain = this.flashlightUpgraded ? baseDrain * 0.48 : baseDrain;
      this.battery = Math.max(0, this.battery - drain * dt);
      if (this.battery <= 0) {
        this.flashlightOn = false;
        onEmpty();
      }
    } else if (this.battery < 100) {
      // 60% slower auto-recharge when flashlight is off
      const rechargeRate = this.flashlightUpgraded ? 4.4 : 2.2;
      this.battery = Math.min(100, this.battery + rechargeRate * dt);
    }
  }

  public updateLocomotion(
    dt: number,
    timeAccum: number,
    camera: THREE.PerspectiveCamera,
    dangerScale: number,
    doorShakeImpulse: number,
    manualZoom: boolean,
    onStep: (sprint: boolean, crouch: boolean) => void,
    mods?: {
      speedMult?: number;
      staminaDrainMult?: number;
      rollOffset?: number;
      pitchOffset?: number;
    },
  ): { isMoving: boolean; canSprint: boolean } {
    if (this.isHiding && this.hidingLocker) {
      const l = this.hidingLocker;
      const hideDepth = 0.08 * (l.scaleZ ?? 1);
      const targetX = l.worldPos.x - Math.sin(l.facingAngle) * hideDepth;
      const targetZ = l.worldPos.z - Math.cos(l.facingAngle) * hideDepth;
      this.x = THREE.MathUtils.damp(this.x, targetX, 20, dt);
      this.z = THREE.MathUtils.damp(this.z, targetZ, 20, dt);
      this.floorY = getFloorHeightAt(this.x, this.z);
      this.y = THREE.MathUtils.damp(this.y, this.floorY + 1.6, 20, dt);

      const baseYaw = l.facingAngle + Math.PI;
      camera.position.set(this.x, this.y, this.z);
      camera.rotation.set(
        this.lockerPitchOffset + (mods?.pitchOffset ?? 0),
        baseYaw + this.lockerYawOffset,
        mods?.rollOffset ?? 0,
        'YXZ',
      );

      this.stamina = Math.min(100, this.stamina + 25 * dt);
      this.noiseLevel = 0;
      return { isMoving: false, canSprint: false };
    }

    let moveForward = -this.touchInput.moveY;
    let moveRight = this.touchInput.moveX;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) moveForward += 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) moveForward -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) moveRight += 1;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) moveRight -= 1;

    const mag = Math.hypot(moveForward, moveRight);
    if (mag > 1) {
      moveForward /= mag;
      moveRight /= mag;
    }

    let wantCrouch = this.touchInput.crouch || this.crouchToggled;
    if (!wantCrouch && this.isCrouching) {
      // Prevent standing up if player torso is currently inside a crouch-only vent opening
      const blockedStanding = this.collision.isCircleBlocked(this.x, this.z, 0.3, {
        ignoreClosedDoors: true,
        allowCrouchPass: false,
      });
      if (blockedStanding) {
        wantCrouch = true;
        this.crouchToggled = true;
      }
    }
    this.isCrouching = wantCrouch;
    this.crouchFactor = THREE.MathUtils.damp(this.crouchFactor, this.isCrouching ? 1 : 0, 12, dt);

    const wantSprint =
      !this.isCrouching &&
      (this.touchInput.sprint || this.keysDown.has('Space'));
    const isMoving = mag > 0.08;
    const canSprint = wantSprint && isMoving && !this.staminaExhausted && this.stamina > 2;

    if (canSprint) {
      const drainRate = 25 * (mods?.staminaDrainMult ?? 1);
      this.stamina = Math.max(0, this.stamina - drainRate * dt);
      if (this.stamina <= 0.5) this.staminaExhausted = true;
    } else {
      this.stamina = Math.min(100, this.stamina + 16 * dt);
      if (this.stamina > 24) this.staminaExhausted = false;
    }

    const baseWalkSpeed = (this.isCrouching ? 2.05 : canSprint ? 5.6 : 3.35) * (mods?.speedMult ?? 1);
    const speed = baseWalkSpeed * Math.min(1, mag);

    if (isMoving) {
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const vx = (-sinY * moveForward + cosY * moveRight) * speed;
      const vz = (-cosY * moveForward - sinY * moveRight) * speed;

      const resolved = this.collision.resolveCircleCollision(
        this.x + vx * dt,
        this.z + vz * dt,
        0.34,
        { exemptLockerId: null, allowCrouchPass: this.isCrouching },
        this.collisionOut,
      );
      const moved = Math.hypot(resolved.x - this.x, resolved.z - this.z);
      this.x = resolved.x;
      this.z = resolved.z;

      this.headBobPhase += moved * (this.isCrouching ? 1.8 : canSprint ? 2.6 : 2.1);
      this.stepDistAccum += moved;
      if (this.stepDistAccum >= (this.isCrouching ? 2.2 : canSprint ? 1.65 : 1.85)) {
        this.stepDistAccum = 0;
        onStep(canSprint, this.isCrouching);
      }
      const moveNoise = this.isCrouching ? 0.06 : canSprint ? 0.92 : 0.34;
      this.noiseImpulse = Math.max(0, this.noiseImpulse - dt * 1.45);
      this.noiseLevel = Math.min(1, Math.max(moveNoise, this.noiseImpulse));
    } else {
      this.noiseImpulse = Math.max(0, this.noiseImpulse - dt * 1.45);
      this.noiseLevel = Math.max(this.noiseImpulse, this.noiseLevel - dt * 3);
    }

    // Smooth -3.4m staircase height interpolation
    const targetFloorY = getFloorHeightAt(this.x, this.z);
    this.floorY = THREE.MathUtils.damp(this.floorY, targetFloorY, 16, dt);

    const bobAmp = this.isCrouching ? 0.018 : canSprint ? 0.065 : 0.038;
    const bobY = isMoving ? Math.sin(this.headBobPhase) * bobAmp : 0;
    const shakeScale =
      dangerScale * dangerScale * 0.015 +
      doorShakeImpulse * 0.024 +
      (manualZoom ? 0.0028 : 0.0012);
    const softPitch = (Math.sin(timeAccum * 7.3) * 0.55 + Math.sin(timeAccum * 13.7) * 0.45) * shakeScale;
    const softYaw = (Math.cos(timeAccum * 6.1) * 0.6 + Math.sin(timeAccum * 11.3) * 0.4) * shakeScale;
    const softRoll = Math.sin(timeAccum * 5.2) * (shakeScale * 0.85);

    const crouchEye = THREE.MathUtils.lerp(EYE_HEIGHT, CROUCH_EYE_HEIGHT, this.crouchFactor);
    this.y = this.floorY + crouchEye + bobY;
    camera.position.set(this.x, this.y, this.z);
    camera.rotation.set(
      this.pitch + softPitch + (mods?.pitchOffset ?? 0),
      this.yaw + softYaw,
      softRoll + (mods?.rollOffset ?? 0),
      'YXZ',
    );

    return { isMoving, canSprint };
  }
}
