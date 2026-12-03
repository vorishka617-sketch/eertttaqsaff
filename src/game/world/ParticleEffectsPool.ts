import * as THREE from 'three';
import { ObjectPool } from '../core/ObjectPool';
import { TextureManager } from './TextureManager';

interface PooledSparkParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  baseScale: number;
  gravity: number;
}

/**
 * Zero-allocation pooled sprite particle bursts for 380V main-door electrical arcs,
 * axe/glass impacts, and generator sparks using TextureManager cached masks.
 */
export class ParticleEffectsPool {
  public readonly root = new THREE.Group();
  private readonly pool: ObjectPool<PooledSparkParticle>;
  private readonly activeList: PooledSparkParticle[] = [];
  private readonly allParticles: PooledSparkParticle[] = [];
  private electricArcCooldown = 0;

  constructor(maxParticles = 48) {
    const masks = TextureManager.getAtmosphereMasks();
    this.root.name = 'particle_effects_pool';

    this.pool = new ObjectPool<PooledSparkParticle>(
      () => {
        const mat = new THREE.SpriteMaterial({
          map: masks.sparkSpriteTex,
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.visible = false;
        this.root.add(sprite);
        const item: PooledSparkParticle = {
          sprite,
          mat,
          vx: 0,
          vy: 0,
          vz: 0,
          age: 0,
          life: 0.4,
          baseScale: 0.14,
          gravity: -4.2,
        };
        this.allParticles.push(item);
        return item;
      },
      {
        initialSize: Math.min(18, maxParticles),
        maxCapacity: maxParticles,
        reset: (p) => {
          p.sprite.visible = false;
          p.age = 0;
        },
      },
    );
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 6,
    speed = 2.4,
    life = 0.42,
    scale = 0.16,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.pool.acquire();
      if (!p) break;
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.8;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.sprite.position.set(x, y, z);
      p.vx = Math.cos(angle) * spd;
      p.vy = 0.4 + Math.random() * spd * 0.75;
      p.vz = Math.sin(angle) * spd;
      p.age = 0;
      p.life = life * (0.75 + Math.random() * 0.45);
      p.baseScale = scale * (0.8 + Math.random() * 0.5);
      p.gravity = -4.6;
      p.mat.color.setHex(colorHex);
      p.mat.opacity = 0.95;
      p.sprite.scale.setScalar(p.baseScale);
      p.sprite.visible = true;
      this.activeList.push(p);
    }
  }

  public update(
    dt: number,
    electricAnchor: THREE.Object3D | null,
    electricActive: boolean,
  ): void {
    if (electricActive && electricAnchor && electricAnchor.visible) {
      this.electricArcCooldown -= dt;
      if (this.electricArcCooldown <= 0) {
        this.electricArcCooldown = 0.18 + Math.random() * 0.24;
        const pos = electricAnchor.position;
        this.spawnBurst(
          pos.x + (Math.random() - 0.5) * 1.4,
          pos.y + 0.65 + Math.random() * 1.35,
          pos.z - 0.28,
          0x7dd3fc,
          3,
          1.45,
          0.32,
          0.14,
        );
      }
    }

    for (let i = this.activeList.length - 1; i >= 0; i--) {
      const p = this.activeList[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.pool.release(p);
        this.activeList[i] = this.activeList[this.activeList.length - 1];
        this.activeList.pop();
        continue;
      }
      const frac = p.age / p.life;
      p.vy += p.gravity * dt;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.mat.opacity = (1 - frac) * (1 - frac);
      p.sprite.scale.setScalar(p.baseScale * (1 - frac * 0.45));
    }
  }

  public clearAll(): void {
    this.activeList.length = 0;
    this.pool.releaseAll();
  }

  public getStats() {
    return this.pool.getStats();
  }

  public dispose(): void {
    this.clearAll();
    for (let i = 0; i < this.allParticles.length; i++) {
      this.allParticles[i].mat.dispose();
    }
    this.allParticles.length = 0;
  }
}
