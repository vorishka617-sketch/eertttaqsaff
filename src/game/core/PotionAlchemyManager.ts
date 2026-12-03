import type { PotionColor, PotionEffectType, PotionHudStatus } from '../../types/game';

export const POTION_PAIR_WINDOW_SECONDS = 7.0;

const EFFECT_META: Record<PotionEffectType, { label: string; hint: string; duration: number }> = {
  none: { label: '', hint: '', duration: 0 },
  invisibility_nv: {
    label: 'Невидимость + Ночное зрение',
    hint: 'Враг не замечает в темноте и под светом',
    duration: 14.0,
  },
  speed: {
    label: 'Ускорение',
    hint: 'Быстрый бег и сниженный расход выносливости',
    duration: 14.0,
  },
  dizziness: {
    label: 'Головокружение и замедление',
    hint: 'Одиночное Чёрное зелье: шаг замедлен, сознание мутнеет',
    duration: 11.0,
  },
  disorientation: {
    label: 'Тяжёлая дезориентация',
    hint: 'Одиночное Синее зелье: тяжёлое нарушение координации',
    duration: 13.0,
  },
};

export interface PotionDrinkOutcome {
  kind: 'primed' | 'combo' | 'solo';
  effect: PotionEffectType;
  title: string;
  subtitle: string;
  isCombo: boolean;
}

export class PotionAlchemyManager {
  public primerColor: PotionColor | null = null;
  public primerRemaining = 0;

  public activeEffect: PotionEffectType = 'none';
  public effectRemaining = 0;
  public effectDuration = 0;

  public reset(): void {
    this.primerColor = null;
    this.primerRemaining = 0;
    this.activeEffect = 'none';
    this.effectRemaining = 0;
    this.effectDuration = 0;
  }

  private activateEffect(effect: PotionEffectType): void {
    const meta = EFFECT_META[effect];
    this.activeEffect = effect;
    this.effectDuration = meta.duration;
    this.effectRemaining = meta.duration;
    this.primerColor = null;
    this.primerRemaining = 0;
  }

  public drink(color: PotionColor): PotionDrinkOutcome {
    if (this.primerColor && this.primerRemaining > 0) {
      // Check pairing combos:
      // Black -> Blue = Invisibility + Night Vision
      if (this.primerColor === 'black' && color === 'blue') {
        this.activateEffect('invisibility_nv');
        return {
          kind: 'combo',
          effect: 'invisibility_nv',
          title: 'Чёрное + Синее: Невидимость + Ночное зрение!',
          subtitle: '14 сек — врач не видит вас на дистанции, темнота отступает',
          isCombo: true,
        };
      }
      // Blue -> Black = Speed Boost
      if (this.primerColor === 'blue' && color === 'black') {
        this.activateEffect('speed');
        return {
          kind: 'combo',
          effect: 'speed',
          title: 'Синее + Чёрное: Сверхскорость!',
          subtitle: '14 сек — ускорение рывка и слабый расход выносливости',
          isCombo: true,
        };
      }
      // Same-color duplicate immediately resolves into solo toxicity
      const soloEffect: PotionEffectType = color === 'blue' ? 'disorientation' : 'dizziness';
      this.activateEffect(soloEffect);
      return {
        kind: 'solo',
        effect: soloEffect,
        title: EFFECT_META[soloEffect].label,
        subtitle: EFFECT_META[soloEffect].hint,
        isCombo: false,
      };
    }

    // First potion starts the 7-second pairing window
    this.primerColor = color;
    this.primerRemaining = POTION_PAIR_WINDOW_SECONDS;
    if (color === 'black') {
      return {
        kind: 'primed',
        effect: this.activeEffect,
        title: 'Выпито Чёрное зелье (7с)',
        subtitle: 'Выпейте Синее за 7с для Невидимости + Ночного зрения!',
        isCombo: false,
      };
    }
    return {
      kind: 'primed',
      effect: this.activeEffect,
      title: 'Выпито Синее зелье (7с)',
      subtitle: 'Выпейте Чёрное за 7с для Ускорения!',
      isCombo: false,
    };
  }

  public update(dt: number): PotionDrinkOutcome | null {
    if (this.effectRemaining > 0) {
      this.effectRemaining = Math.max(0, this.effectRemaining - dt);
      if (this.effectRemaining <= 0) {
        this.activeEffect = 'none';
        this.effectDuration = 0;
      }
    }

    if (this.primerColor !== null) {
      this.primerRemaining = Math.max(0, this.primerRemaining - dt);
      if (this.primerRemaining <= 0) {
        const failedColor = this.primerColor;
        const soloEffect: PotionEffectType = failedColor === 'blue' ? 'disorientation' : 'dizziness';
        this.activateEffect(soloEffect);
        return {
          kind: 'solo',
          effect: soloEffect,
          title: EFFECT_META[soloEffect].label,
          subtitle: EFFECT_META[soloEffect].hint,
          isCombo: false,
        };
      }
    }

    return null;
  }

  public isPlayerInvisible(): boolean {
    return this.activeEffect === 'invisibility_nv' && this.effectRemaining > 0;
  }

  public getMoveSpeedMultiplier(): number {
    if (this.activeEffect === 'speed') return 1.42;
    if (this.activeEffect === 'dizziness') return 0.68;
    if (this.activeEffect === 'disorientation') return 0.78;
    return 1.0;
  }

  public getStaminaDrainMultiplier(): number {
    if (this.activeEffect === 'speed') return 0.4;
    return 1.0;
  }

  public getTurnRateMultiplier(): number {
    if (this.activeEffect === 'disorientation') return 0.55;
    if (this.activeEffect === 'dizziness') return 0.85;
    return 1.0;
  }

  public getCameraOffsets(elapsedTime: number): {
    rollRad: number;
    pitchRad: number;
    fovDelta: number;
  } {
    if (this.activeEffect === 'none' || this.effectRemaining <= 0) {
      return { rollRad: 0, pitchRad: 0, fovDelta: 0 };
    }
    const fadeIn = Math.min(1, (this.effectDuration - this.effectRemaining) * 2.2);
    const fadeOut = Math.min(1, this.effectRemaining * 1.4);
    const env = Math.max(0, Math.min(1, fadeIn * fadeOut));

    if (this.activeEffect === 'speed') {
      return {
        rollRad: 0,
        pitchRad: 0,
        fovDelta: 6.5 * env,
      };
    }
    if (this.activeEffect === 'dizziness') {
      return {
        rollRad: Math.sin(elapsedTime * 1.65) * 0.055 * env,
        pitchRad: Math.cos(elapsedTime * 1.25) * 0.025 * env,
        fovDelta: Math.sin(elapsedTime * 1.1) * 2.5 * env,
      };
    }
    if (this.activeEffect === 'disorientation') {
      return {
        rollRad: (Math.sin(elapsedTime * 2.4) * 0.105 + Math.cos(elapsedTime * 3.7) * 0.035) * env,
        pitchRad: Math.sin(elapsedTime * 1.9 + 1.1) * 0.055 * env,
        fovDelta: Math.sin(elapsedTime * 2.2) * 5.2 * env,
      };
    }
    return { rollRad: 0, pitchRad: 0, fovDelta: 2.0 * env };
  }

  public getPostProcessMode(): { mode: number; strength: number } {
    if (this.activeEffect === 'none' || this.effectRemaining <= 0) {
      return { mode: 0, strength: 0 };
    }
    const fadeIn = Math.min(1, (this.effectDuration - this.effectRemaining) * 2.4);
    const fadeOut = Math.min(1, this.effectRemaining * 1.5);
    const strength = Math.max(0, Math.min(1, fadeIn * fadeOut));
    switch (this.activeEffect) {
      case 'invisibility_nv':
        return { mode: 1, strength };
      case 'speed':
        return { mode: 2, strength };
      case 'dizziness':
        return { mode: 3, strength };
      case 'disorientation':
        return { mode: 4, strength };
      default:
        return { mode: 0, strength: 0 };
    }
  }

  public getHudStatus(): PotionHudStatus {
    const meta = EFFECT_META[this.activeEffect];
    return {
      activeEffect: this.activeEffect,
      effectLabel: meta.label,
      effectHint: meta.hint,
      remainingSeconds: Math.ceil(this.effectRemaining * 10) / 10,
      durationSeconds: this.effectDuration,
      primerColor: this.primerColor,
      primerRemainingSeconds: Math.ceil(this.primerRemaining * 10) / 10,
    };
  }
}
