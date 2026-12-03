import * as THREE from 'three';
import type { InventoryItemId } from '../../../types/game';
import { ITEM_PHYSICAL_SPECS } from '../items/ItemSpecRegistry';
import type { ArticulatedArmSide, PlayerArmRig } from './PlayerArmRig';

export interface HandAnimInputs {
  dt: number;
  timeAccum: number;
  headBobPhase: number;
  isMoving: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  swingProgress: number;
  useProgress: number;
  reachProgress: number; // 0..1 reach extension toward pickup
  flashlightOn: boolean;
  flashlightGlow: number;
  activeId: InventoryItemId | null;
  carryingPhysics: boolean;
  carryPushback: number; // 0..1 when pressed against wall/door
  wakeUpProgress: number; // 1 = awake, <1 = waking on bed
}

function curlFingers(arm: ArticulatedArmSide, curl: number, thumbCurl: number): void {
  for (let i = 0; i < arm.fingers.length; i++) {
    const f = arm.fingers[i];
    const amt = i === 0 ? thumbCurl : curl + i * 0.04;
    f.root.rotation.x = -amt;
    f.tip.rotation.x = -amt * 1.15;
  }
}

export class PlayerHandAnimator {
  private swayX = 0;
  private swayY = 0;
  private equipTimer = 0;
  private sprintBlend = 0;
  private crouchBlend = 0;
  private reachBlend = 0;
  private carryBlend = 0;
  private leftFlashBlend = 1;

  public triggerEquip(): void {
    this.equipTimer = 0.28;
  }

  public update(rig: PlayerArmRig, p: HandAnimInputs): void {
    const dt = Math.min(0.05, Math.max(0.0001, p.dt));
    if (this.equipTimer > 0) this.equipTimer = Math.max(0, this.equipTimer - dt);

    const targetSwayX = Math.max(-0.045, Math.min(0.045, -p.lookDeltaX * 0.0011));
    const targetSwayY = Math.max(-0.04, Math.min(0.04, p.lookDeltaY * 0.001));
    this.swayX = THREE.MathUtils.damp(this.swayX, targetSwayX, 12, dt);
    this.swayY = THREE.MathUtils.damp(this.swayY, targetSwayY, 12, dt);

    this.sprintBlend = THREE.MathUtils.damp(
      this.sprintBlend,
      p.isMoving && p.isSprinting ? 1 : 0,
      10,
      dt,
    );
    this.crouchBlend = THREE.MathUtils.damp(this.crouchBlend, p.isCrouching ? 1 : 0, 10, dt);
    this.reachBlend = THREE.MathUtils.damp(
      this.reachBlend,
      p.reachProgress > 0 ? Math.sin(p.reachProgress * Math.PI) : 0,
      18,
      dt,
    );
    this.carryBlend = THREE.MathUtils.damp(this.carryBlend, p.carryingPhysics ? 1 : 0, 14, dt);

    const spec = p.activeId ? ITEM_PHYSICAL_SPECS[p.activeId] : null;
    const isTwoHanded = Boolean(spec?.twoHanded);
    const glow = Math.max(0, Math.min(1, p.flashlightGlow));
    const showLeftFlash =
      (p.flashlightOn || glow > 0.015) && !isTwoHanded && !p.carryingPhysics && p.wakeUpProgress > 0.82;
    this.leftFlashBlend = THREE.MathUtils.damp(this.leftFlashBlend, showLeftFlash ? 1 : 0, showLeftFlash ? 11 : 6.2, dt);
    rig.flashlightProp.visible = this.leftFlashBlend > 0.05;
    rig.flashlightLensMat.emissiveIntensity = glow * 2.25;
    rig.flashlightLensMat.emissive.setHex(glow > 0.55 ? 0xfde68a : 0xff9b4a);

    const bobMult = p.isMoving ? (p.isSprinting ? 1.7 : p.isCrouching ? 0.65 : 1.0) : 0;
    const bobX = p.isMoving ? Math.cos(p.headBobPhase * 0.5) * 0.015 * bobMult : 0;
    const bobY = p.isMoving ? -Math.abs(Math.sin(p.headBobPhase)) * 0.018 * bobMult : 0;
    const breathY = Math.sin(p.timeAccum * 2.1) * 0.004;

    // ── RIGHT ARM & HAND (Idle, Tool, Swing, Use, Reach, Physical Carry) ──
    const equipFrac = this.equipTimer / 0.28;
    const rightHasItem = p.activeId !== null || p.carryingPhysics;
    const rightVisibleIdle = p.wakeUpProgress > 0.35;

    let rx = 0.24 + bobX + this.swayX;
    let ry = -0.25 + bobY + breathY + this.swayY - equipFrac * equipFrac * 0.18 - this.crouchBlend * 0.03;
    let rz = -0.02 + this.sprintBlend * 0.04;
    let rPitch = rightHasItem ? 0.12 : -0.18;
    let rYaw = rightHasItem ? 0.1 : 0.22;
    let rRoll = 0.06;
    let rElbow = rightHasItem ? 0.36 : 0.24;
    let rWristX = 0.08;
    let rWristZ = 0;

    if (!rightVisibleIdle) {
      // Lower arms offscreen during first blink on bed, lift gently during stand-up
      ry -= (1 - p.wakeUpProgress) * 0.22;
      rPitch += (1 - p.wakeUpProgress) * 0.45;
    }

    if (p.swingProgress > 0) {
      const t = 1 - p.swingProgress;
      const isPry = p.activeId === 'crowbar' || p.activeId === 'hammer';
      if (isPry) {
        const th = Math.sin(t * Math.PI);
        rx -= 0.08 * th;
        rz -= 0.16 * th;
        rPitch += 0.55 * th;
        rElbow += 0.4 * th;
        rWristX -= 0.65 * th;
      } else if (t < 0.28) {
        const w = Math.sin((t / 0.28) * (Math.PI / 2));
        ry += 0.1 * w;
        rz += 0.06 * w;
        rPitch += 0.45 * w;
        rRoll -= 0.3 * w;
      } else {
        const c = Math.sin(((t - 0.28) / 0.72) * Math.PI);
        rx -= 0.12 * c;
        ry -= 0.08 * c;
        rz -= 0.18 * c;
        rPitch -= 0.95 * c;
        rYaw += 0.32 * c;
        rRoll += 0.42 * c;
      }
    } else if (p.useProgress > 0) {
      const t = 1 - p.useProgress;
      const th = Math.sin(t * Math.PI);
      rz -= 0.15 * th;
      rPitch += 0.18 * th;
      if (p.activeId === 'screwdriver') {
        rWristZ = Math.sin(t * Math.PI * 4.0) * 0.85;
      } else if (
        p.activeId === 'master_key' ||
        p.activeId === 'basement_key' ||
        p.activeId === 'safe_key'
      ) {
        rWristZ = 1.2 * Math.sin(Math.max(0, t - 0.2) * Math.PI * 1.25);
      } else {
        rWristX -= 0.25 * th;
      }
    }

    // Physical Reach & Carry blend overrides
    if (this.reachBlend > 0.01) {
      rx = THREE.MathUtils.lerp(rx, 0.11, this.reachBlend);
      ry = THREE.MathUtils.lerp(ry, -0.14, this.reachBlend);
      rz = THREE.MathUtils.lerp(rz, -0.24, this.reachBlend);
      rPitch = THREE.MathUtils.lerp(rPitch, 0.18, this.reachBlend);
      rElbow = THREE.MathUtils.lerp(rElbow, 0.08, this.reachBlend);
    }
    if (this.carryBlend > 0.01) {
      const recoil = p.carryPushback * 0.14;
      rx = THREE.MathUtils.lerp(rx, 0.16, this.carryBlend);
      ry = THREE.MathUtils.lerp(ry, -0.21, this.carryBlend);
      rz = THREE.MathUtils.lerp(rz, -0.15 + recoil, this.carryBlend);
      rPitch = THREE.MathUtils.lerp(rPitch, 0.14 - p.carryPushback * 0.22, this.carryBlend);
      rElbow = THREE.MathUtils.lerp(rElbow, 0.28 + p.carryPushback * 0.35, this.carryBlend);
    }

    rig.right.shoulder.position.set(rx, ry, rz);
    rig.right.upperArm.rotation.set(
      rPitch + this.sprintBlend * -0.18 - equipFrac * 0.35,
      rYaw + this.sprintBlend * 0.2,
      rRoll + equipFrac * 0.35,
    );
    rig.right.forearm.rotation.set(rElbow, 0, 0);
    rig.right.wrist.rotation.set(rWristX, 0, rWristZ);

    const rightCurl = p.carryingPhysics
      ? 0.92
      : this.reachBlend > 0.25
        ? 0.22
        : rightHasItem
          ? spec?.gripStyle === 'key_pinch'
            ? 0.65
            : 1.05
          : 0.32;
    curlFingers(rig.right, rightCurl, rightHasItem || p.carryingPhysics ? 0.72 : 0.25);

    // ── LEFT ARM & HAND (Flashlight aimed along -Z / Two-handed support / Empty balance) ──
    const supportTwoHand = isTwoHanded || p.carryingPhysics;
    const fBlend = supportTwoHand ? 0 : this.leftFlashBlend;
    const lx = supportTwoHand ? -0.15 - bobX * 0.6 : THREE.MathUtils.lerp(-0.25, -0.21, fBlend) - bobX * 0.7;
    const lyBase = supportTwoHand ? -0.22 : THREE.MathUtils.lerp(-0.37, -0.19, fBlend);
    const ly = lyBase - bobY * 0.8 + breathY * 0.8 + this.swayY * 0.8 - this.crouchBlend * 0.03;
    const lz = supportTwoHand
      ? -0.12 + (p.carryingPhysics ? p.carryPushback * 0.12 : 0)
      : THREE.MathUtils.lerp(-0.02, -0.05, fBlend);

    const lPitch = supportTwoHand ? 0.08 : THREE.MathUtils.lerp(-0.28, -0.22, fBlend);
    const lYaw = supportTwoHand ? -0.34 : THREE.MathUtils.lerp(-0.14, -0.07, fBlend);
    const lElbow = supportTwoHand ? 0.34 : THREE.MathUtils.lerp(0.28, 0.24, fBlend);
    const lWristX = supportTwoHand ? -0.08 : THREE.MathUtils.lerp(0.0, -0.02, fBlend);

    rig.left.shoulder.position.set(lx + this.swayX * 0.8, ly, lz);
    rig.left.upperArm.rotation.set(lPitch, lYaw, this.sprintBlend * -0.14);
    rig.left.forearm.rotation.set(lElbow, 0, 0);
    rig.left.wrist.rotation.set(lWristX, 0, 0);
    curlFingers(rig.left, fBlend > 0.25 || supportTwoHand ? 0.98 : 0.35, fBlend > 0.25 ? 0.68 : 0.28);
  }
}
