import * as THREE from 'three';
import type { DoctorAIState } from '../../../types/game';
import type { Pathfinder } from '../../map/Pathfinder';
import type { SignalBus } from '../../signals/SignalBus';
import type { DoctorContext } from '../DoctorAI';

const _toDoc = new THREE.Vector3();

export interface DoctorSensesHost {
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: DoctorAIState;
  hasLOS: boolean;
  targetX: number;
  targetZ: number;
  stateTimer: number;
  lightEnragedTimer: number;
  enrageSpeechCooldown: number;
  enrageSpeechTimer: number;
  enragedSpeech: string | null;
}

export function evaluateDoctorSenses(
  host: DoctorSensesHost,
  ctx: DoctorContext,
  pathfinder: Pathfinder,
  signals: SignalBus,
): { dist: number; invis: boolean } {
  const isNightmare = ctx.difficulty === 'nightmare';
  const dist = Math.hypot(ctx.playerX - host.x, ctx.playerZ - host.z);
  const vertDiff = Math.abs(ctx.playerY - 1.6 - host.y);

  const verticalVisible = vertDiff < 2.3;
  const invis = Boolean(ctx.playerInvisible) || Boolean(ctx.playerWaking);
  host.hasLOS =
    !ctx.isHiding &&
    !ctx.playerWaking &&
    verticalVisible &&
    (!invis || dist < 0.75) &&
    dist < (ctx.flashlightOn ? 22 : ctx.hospitalLightsOn ? 10 : 4.5) &&
    pathfinder.hasLineOfSight(host.x, host.z, ctx.playerX, ctx.playerZ);

  if (
    !ctx.isHiding &&
    !invis &&
    !ctx.playerWaking &&
    !ctx.eyeVisionActive &&
    ctx.flashlightOn &&
    ctx.battery > 0 &&
    dist < 16.5 &&
    host.hasLOS
  ) {
    _toDoc.set(host.x - ctx.playerX, 0, host.z - ctx.playerZ);
    const horizLen = Math.hypot(_toDoc.x, _toDoc.z);
    if (horizLen > 0.1) {
      _toDoc.x /= horizLen;
      _toDoc.z /= horizLen;
      const beamDot = ctx.cameraForward.x * _toDoc.x + ctx.cameraForward.z * _toDoc.z;
      if (beamDot >= 0.89) {
        const wasEnraged = host.lightEnragedTimer > 0;
        const prevState = host.state;
        host.lightEnragedTimer = 3.2;
        host.state = 'CHASE';
        if (prevState !== 'CHASE') {
          signals.emit('doctor:state_changed', { from: prevState, to: 'CHASE' });
        }
        host.targetX = ctx.playerX;
        host.targetZ = ctx.playerZ;
        host.stateTimer = Math.max(host.stateTimer, 7.0);
        if (!wasEnraged && host.enrageSpeechCooldown <= 0) {
          host.enragedSpeech = 'Пациент!, быстрее идём в палату...';
          host.enrageSpeechTimer = 2.4;
          host.enrageSpeechCooldown = 14.0;
          signals.emit('doctor:enraged', { speech: host.enragedSpeech });
        }
      }
    }
  }

  if (!ctx.isHiding && host.hasLOS) {
    const toPlayerYaw = Math.atan2(ctx.playerX - host.x, ctx.playerZ - host.z);
    let angleDiff = Math.abs(toPlayerYaw - host.yaw);
    while (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;

    let spottedBySight = false;
    const crouchStealth = ctx.isCrouching && !ctx.flashlightOn && host.lightEnragedTimer <= 0;

    if (crouchStealth) {
      if (!ctx.hospitalLightsOn) {
        spottedBySight = dist <= (isNightmare ? 1.0 : 0.78);
      } else {
        const crouchRange = isNightmare ? 5.6 : 4.4;
        spottedBySight = (dist < crouchRange && angleDiff < 0.85) || dist < 1.35;
      }
    } else {
      const sightRange = ctx.flashlightOn
        ? isNightmare ? 20 : 17
        : ctx.hospitalLightsOn
          ? isNightmare ? 9.5 : 7.2
          : isNightmare ? 4.2 : 3.1;
      spottedBySight = (dist < sightRange && angleDiff < 1.1) || dist < 2.2;
    }

    if (spottedBySight) {
      if (host.state !== 'CHASE') {
        signals.emit('doctor:state_changed', { from: host.state, to: 'CHASE' });
      }
      host.state = 'CHASE';
      host.targetX = ctx.playerX;
      host.targetZ = ctx.playerZ;
      host.stateTimer = 6.5;
    }
  }

  return { dist, invis };
}
