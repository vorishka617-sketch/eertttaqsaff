import type { GameSettings } from '../../types/game';
import type { AudioAmbientController } from './AudioAmbientController';

export interface AudioFrameMutableState {
  lastHeartbeatTime: number;
  lastDoctorStepTime: number;
  lastParamUpdateTime: number;
  lastTinnitusTarget: number;
  lastPanTarget: number;
  lastFilterTarget: number;
  lastSawTarget: number;
  nextRandomEventTime: number;
}

export function stepAudioGameplayFrame(
  ctx: AudioContext,
  nodes: {
    tinnitusGain: GainNode | null;
    doctorPanner: StereoPannerNode | null;
    doctorFilter: BiquadFilterNode | null;
    doctorSawGain: GainNode | null;
  },
  ambientCtrl: AudioAmbientController,
  settings: GameSettings,
  isMenuMode: boolean,
  st: AudioFrameMutableState,
  params: {
    dangerLevel: number;
    doctorPan: number;
    doctorDistanceMeters: number;
    doctorSpeed: number;
    doctorHasLOS: boolean;
    doctorAlive: boolean;
    isHiding: boolean;
  },
  callbacks: {
    playDoctorSpatialStep: (distanceMeters: number, isSprinting: boolean) => void;
    playHeartbeat: (intensity: number) => void;
    playDistantAsylumSting: () => void;
  },
): void {
  const now = ctx.currentTime;

  if (now - st.lastParamUpdateTime >= 0.08) {
    st.lastParamUpdateTime = now;
    if (nodes.tinnitusGain) {
      const targetTinnitus = Math.max(0, params.dangerLevel - 0.48) * 0.075;
      if (Math.abs(targetTinnitus - st.lastTinnitusTarget) > 0.004) {
        st.lastTinnitusTarget = targetTinnitus;
        nodes.tinnitusGain.gain.setTargetAtTime(targetTinnitus, now, 0.12);
      }
    }

    if (nodes.doctorPanner && nodes.doctorFilter) {
      const targetPan = Math.max(-1, Math.min(1, params.doctorPan));
      if (Math.abs(targetPan - st.lastPanTarget) > 0.025) {
        st.lastPanTarget = targetPan;
        nodes.doctorPanner.pan.setTargetAtTime(targetPan, now, 0.05);
      }
      const targetFilter = params.doctorHasLOS ? 3200 : 640;
      if (targetFilter !== st.lastFilterTarget) {
        st.lastFilterTarget = targetFilter;
        nodes.doctorFilter.frequency.setTargetAtTime(targetFilter, now, 0.07);
      }
    }

    if (nodes.doctorSawGain) {
      let sawTarget = 0;
      if (params.doctorAlive && params.doctorDistanceMeters < 30) {
        const proximity = Math.max(0, 1 - params.doctorDistanceMeters / 30);
        sawTarget = proximity * proximity * (params.doctorSpeed > 3.6 ? 0.22 : 0.095);
      }
      if (Math.abs(sawTarget - st.lastSawTarget) > 0.004) {
        st.lastSawTarget = sawTarget;
        nodes.doctorSawGain.gain.setTargetAtTime(sawTarget, now, 0.08);
      }
    }

    ambientCtrl.syncRustAmbience(
      now,
      settings,
      isMenuMode,
      params.doctorAlive,
      params.doctorDistanceMeters,
    );
  }

  if (params.doctorAlive && params.doctorSpeed > 0.25 && params.doctorDistanceMeters < 27) {
    const stepInterval = params.doctorSpeed > 3.8 ? 0.29 : 0.56;
    if (now - st.lastDoctorStepTime >= stepInterval) {
      st.lastDoctorStepTime = now;
      callbacks.playDoctorSpatialStep(params.doctorDistanceMeters, params.doctorSpeed > 3.8);
    }
  }

  if (params.dangerLevel > 0.12) {
    const interval = Math.max(0.32, 1.05 - params.dangerLevel * 0.72);
    if (now - st.lastHeartbeatTime >= interval) {
      st.lastHeartbeatTime = now;
      callbacks.playHeartbeat(0.18 + params.dangerLevel * 0.45);
    }
  }

  if (now >= st.nextRandomEventTime) {
    st.nextRandomEventTime = now + 7 + Math.random() * 11;
    callbacks.playDistantAsylumSting();
  }
}
