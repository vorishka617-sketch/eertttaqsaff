import * as THREE from 'three';
import { type FlashlightFogUniforms } from '../FogMaterials';
import { HorrorSurfaceMaterial } from '../shaders/HorrorShaderEngine';
import type { PotionColor } from '../../types/game';

export interface PotionLiquidUniformRef {
  uTime: { value: number };
}

export interface PotionFlaskBuildResult {
  group: THREE.Group;
  flaskGroup: THREE.Group;
  liquidUniforms: PotionLiquidUniformRef;
  hitMesh?: THREE.Mesh;
}

const POTION_LIQUID_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const POTION_LIQUID_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorDeep;
  uniform vec3 uColorBright;
  uniform vec3 uColorRim;
  uniform float uIsBlack;
  uniform float uOutputSrgb;
  uniform float uExposure;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  vec3 acesPotionCurve(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.2);

    float angle = atan(vLocalPos.z, vLocalPos.x);
    float swirlA = sin(vLocalPos.y * 28.0 - uTime * 3.4 + angle * 3.0);
    float swirlB = cos(vLocalPos.y * 19.0 + uTime * 2.1 - angle * 2.0);
    float swirl = 0.5 + 0.5 * (swirlA * 0.6 + swirlB * 0.4);

    // Rising luminescence micro-bubbles
    float bubbleWave = smoothstep(0.74, 0.99, sin(angle * 7.0 + uTime * 1.9) * cos(vLocalPos.y * 46.0 - uTime * 5.2));

    vec3 col = mix(uColorDeep, uColorBright, swirl * 0.72);
    if (uIsBlack > 0.5) {
      // Abyssal obsidian vortex with eerie violet/indigo caustic threads
      col += uColorRim * pow(swirl, 2.6) * 0.55;
      col += uColorRim * fresnel * 0.9;
    } else {
      // Bioluminescent electric azure vortex
      col += uColorRim * (swirl * 0.45 + bubbleWave * 0.65);
      col += uColorRim * fresnel * 1.15;
    }

    float meniscus = smoothstep(0.09, 0.145, vLocalPos.y);
    col += uColorRim * meniscus * 0.35;

    if (uOutputSrgb > 0.5) {
      col = acesPotionCurve(max(vec3(0.0), col) * max(0.25, uExposure));
      gl_FragColor = vec4(col, 0.92);
      #include <colorspace_fragment>
    } else {
      gl_FragColor = vec4(max(vec3(0.0), col), 0.92);
    }
  }
`;

/**
 * Builds a handcrafted composite apothecary glass flask with an internal swirling GLSL liquid core,
 * cork stopper, brass neck collar, and label ribbon.
 */
export function buildPotionFlaskGroup(
  color: PotionColor,
  fogUniforms: FlashlightFogUniforms | null,
  disposables: { dispose: () => void }[],
  opts?: {
    scale?: number;
    withPedestal?: boolean;
    hitMaterial?: THREE.Material;
    interactableId?: string;
  },
): PotionFlaskBuildResult {
  const root = new THREE.Group();
  const isBlack = color === 'black';

  // Optional dark steel lab pedestal when placed standalone on floor
  if (opts?.withPedestal) {
    const baseGeo = new THREE.BoxGeometry(0.46, 0.72, 0.46);
    const topGeo = new THREE.BoxGeometry(0.52, 0.045, 0.52);
    const trayGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.025, 16);
    const standMat = new HorrorSurfaceMaterial({
      globals: fogUniforms ?? undefined,
      color: 0x262928,
      roughness: 0.72,
      metalness: 0.35,
    });
    const trayMat = new HorrorSurfaceMaterial({
      globals: fogUniforms ?? undefined,
      color: isBlack ? 0x3b2d4a : 0x164e63,
      roughness: 0.35,
      metalness: 0.6,
    });
    const base = new THREE.Mesh(baseGeo, standMat);
    base.position.set(0, 0.36, 0);
    base.castShadow = true;
    base.receiveShadow = true;

    const top = new THREE.Mesh(topGeo, standMat);
    top.position.set(0, 0.74, 0);
    top.castShadow = true;
    top.receiveShadow = true;

    const tray = new THREE.Mesh(trayGeo, trayMat);
    tray.position.set(0, 0.77, 0);
    tray.castShadow = true;
    tray.receiveShadow = true;

    root.add(base, top, tray);
    disposables.push(baseGeo, topGeo, trayGeo, standMat, trayMat);
  }

  const flaskGroup = new THREE.Group();
  if (opts?.withPedestal) {
    flaskGroup.position.set(0, 0.785, 0);
  }
  const s = opts?.scale ?? 1.0;
  flaskGroup.scale.set(s, s, s);

  // Outer round-bottomed Erlenmeyer/apothecary lathe profile
  const glassProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.085, 0.0),
    new THREE.Vector2(0.105, 0.04),
    new THREE.Vector2(0.108, 0.115),
    new THREE.Vector2(0.056, 0.185),
    new THREE.Vector2(0.033, 0.235),
    new THREE.Vector2(0.033, 0.295),
    new THREE.Vector2(0.043, 0.31),
    new THREE.Vector2(0.028, 0.31),
  ];
  const glassGeo = new THREE.LatheGeometry(glassProfile, 22);

  // Inner liquid fills 70% of vessel belly
  const liquidProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.012),
    new THREE.Vector2(0.076, 0.012),
    new THREE.Vector2(0.094, 0.048),
    new THREE.Vector2(0.095, 0.11),
    new THREE.Vector2(0.068, 0.155),
    new THREE.Vector2(0.001, 0.155),
  ];
  const liquidGeo = new THREE.LatheGeometry(liquidProfile, 20);

  const glassMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: isBlack ? 0x9ca3af : 0xbae6fd,
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.18,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const liquidUniforms = {
    uTime: { value: 0 },
    uColorDeep: {
      value: isBlack ? new THREE.Color(0x09070d) : new THREE.Color(0x083b6e),
    },
    uColorBright: {
      value: isBlack ? new THREE.Color(0x281a3d) : new THREE.Color(0x0ea5e9),
    },
    uColorRim: {
      value: isBlack ? new THREE.Color(0x9333ea) : new THREE.Color(0x67e8f9),
    },
    uIsBlack: { value: isBlack ? 1.0 : 0.0 },
    uOutputSrgb: fogUniforms?.uOutputSrgb ?? { value: 0 },
    uExposure: fogUniforms?.uExposure ?? { value: 1.0 },
  };

  const liquidMat = new THREE.ShaderMaterial({
    uniforms: liquidUniforms,
    vertexShader: POTION_LIQUID_VERT,
    fragmentShader: POTION_LIQUID_FRAG,
    transparent: true,
    toneMapped: false,
  });

  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
  liquidMesh.renderOrder = 1;

  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 2;

  // Brass neck collar & rim ring
  const collarGeo = new THREE.CylinderGeometry(0.039, 0.042, 0.024, 16);
  const collarMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: 0xd9a441,
    roughness: 0.28,
    metalness: 0.84,
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.set(0, 0.25, 0);

  // Ribbed cork stopper
  const corkGeo = new THREE.CylinderGeometry(0.026, 0.021, 0.056, 14);
  const corkMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: 0x7c5432,
    roughness: 0.9,
    metalness: 0.02,
  });
  const cork = new THREE.Mesh(corkGeo, corkMat);
  cork.position.set(0, 0.322, 0);

  // Parchment label belt around vessel belly
  const bandGeo = new THREE.CylinderGeometry(0.109, 0.109, 0.048, 20, 1, true);
  const bandMat = new HorrorSurfaceMaterial({
    globals: fogUniforms ?? undefined,
    color: isBlack ? 0x1c1917 : 0xe0f2fe,
    emissive: isBlack ? 0x4c1d95 : 0x0284c7,
    emissiveIntensity: 0.4,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.set(0, 0.082, 0);

  flaskGroup.add(liquidMesh, glassMesh, collar, cork, band);
  root.add(flaskGroup);

  disposables.push(
    glassGeo,
    liquidGeo,
    glassMat,
    liquidMat,
    collarGeo,
    collarMat,
    corkGeo,
    corkMat,
    bandGeo,
    bandMat,
  );

  let hitMesh: THREE.Mesh | undefined;
  if (opts?.hitMaterial && opts?.interactableId) {
    const hitGeo = new THREE.BoxGeometry(0.62, opts.withPedestal ? 1.28 : 0.45, 0.62);
    hitMesh = new THREE.Mesh(hitGeo, opts.hitMaterial);
    hitMesh.position.set(0, opts.withPedestal ? 0.64 : 0.2, 0);
    hitMesh.userData.interactableId = opts.interactableId;
    root.add(hitMesh);
    disposables.push(hitGeo);
  }

  return {
    group: root,
    flaskGroup,
    liquidUniforms: { uTime: liquidUniforms.uTime },
    hitMesh,
  };
}
