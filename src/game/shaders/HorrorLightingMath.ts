export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export function clamp(x: number, minVal: number, maxVal: number): number {
  return x < minVal ? minVal : x > maxVal ? maxVal : x;
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = Math.abs(edge1 - edge0) > 1e-6 ? edge1 - edge0 : 1e-6;
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

export function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function add3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function mulScalar3(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function len3(v: Vec3): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

export function normalize3(v: Vec3): Vec3 {
  const l = len3(v);
  if (l <= 1e-6) return { x: 0, y: 1, z: 0 };
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

/**
 * Filmic ACES curve (Narkowicz fit) tuned to preserve deep horror shadows without lifting blacks.
 */
export function acesHorrorCurveChannel(x: number): number {
  const v = Math.max(0, x);
  const a = 2.51;
  const b = 0.03;
  const c = 2.43;
  const d = 0.59;
  const e = 0.14;
  return clamp((v * (a * v + b)) / (v * (c * v + d) + e), 0, 1);
}

export function linearToSrgbChannel(lin: number): number {
  const c = clamp(lin, 0, 1);
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/**
 * GGX Normal Distribution Function (Trowbridge-Reitz).
 */
export function distributionGGX(nDotH: number, alpha: number): number {
  const a = Math.max(0.035, alpha);
  const a2 = a * a;
  const nh = clamp(nDotH, 0, 1);
  const denom = nh * nh * (a2 - 1) + 1;
  return a2 / (Math.PI * Math.max(1e-5, denom * denom));
}

/**
 * Height-correlated Smith GGX Visibility term V = G / (4 * NdotL * NdotV).
 */
export function visibilitySmithGGX(nDotL: number, nDotV: number, alpha: number): number {
  const a = Math.max(0.035, alpha);
  const a2 = a * a;
  const nl = Math.max(1e-4, nDotL);
  const nv = Math.max(1e-4, nDotV);
  const ggxV = nl * Math.sqrt(nv * nv * (1 - a2) + a2);
  const ggxL = nv * Math.sqrt(nl * nl * (1 - a2) + a2);
  return 0.5 / Math.max(1e-5, ggxV + ggxL);
}

export function fresnelSchlick3(cosTheta: number, f0: Vec3): Vec3 {
  const m = Math.pow(clamp(1 - cosTheta, 0, 1), 5);
  return {
    x: f0.x + (1 - f0.x) * m,
    y: f0.y + (1 - f0.y) * m,
    z: f0.z + (1 - f0.z) * m,
  };
}

/**
 * Evaluates physically grounded Cook-Torrance GGX specular + clearcoat grazing sheen + crisp diffuse.
 */
export function evaluateCookTorranceDirect(params: {
  N: Vec3;
  V: Vec3;
  L: Vec3;
  albedo: Vec3;
  roughness: number;
  metalness: number;
  clearcoat: number;
}): { diffuse: Vec3; specular: Vec3 } {
  const nDotL = Math.max(0, dot3(params.N, params.L));
  if (nDotL <= 0) {
    return {
      diffuse: { x: 0, y: 0, z: 0 },
      specular: { x: 0, y: 0, z: 0 },
    };
  }

  const nDotV = Math.max(1e-4, dot3(params.N, params.V));
  const H = normalize3(add3(params.L, params.V));
  const nDotH = Math.max(0, dot3(params.N, H));
  const vDotH = Math.max(0, dot3(params.V, H));

  const rough = clamp(params.roughness, 0.06, 0.98);
  const metal = clamp(params.metalness, 0, 1);
  const cc = clamp(params.clearcoat, 0, 1);

  const alpha = Math.max(0.045, rough * rough);
  const f0: Vec3 = {
    x: mix(0.04, params.albedo.x, metal),
    y: mix(0.04, params.albedo.y, metal),
    z: mix(0.04, params.albedo.z, metal),
  };

  const D = distributionGGX(nDotH, alpha);
  const Vis = visibilitySmithGGX(nDotL, nDotV, alpha);
  const F = fresnelSchlick3(vDotH, f0);

  let specX = D * Vis * F.x * nDotL * Math.PI;
  let specY = D * Vis * F.y * nDotL * Math.PI;
  let specZ = D * Vis * F.z * nDotL * Math.PI;

  if (cc > 0.01) {
    const ccAlpha = mix(0.035, 0.16, rough * 0.45);
    const Dcc = distributionGGX(nDotH, ccAlpha);
    const Vcc = visibilitySmithGGX(nDotL, nDotV, ccAlpha);
    const fcc = 0.04 + (1 - 0.04) * Math.pow(clamp(1 - vDotH, 0, 1), 5);
    const ccTerm = Dcc * Vcc * fcc * cc * nDotL * Math.PI;
    specX += ccTerm;
    specY += ccTerm;
    specZ += ccTerm;
  }

  const kd = 1 - metal * 0.92;
  const diffuse: Vec3 = {
    x: params.albedo.x * kd * (1 - F.x * 0.45) * nDotL,
    y: params.albedo.y * kd * (1 - F.y * 0.45) * nDotL,
    z: params.albedo.z * kd * (1 - F.z * 0.45) * nDotL,
  };

  return {
    diffuse,
    specular: { x: specX, y: specY, z: specZ },
  };
}

/**
 * Henyey-Greenstein forward scattering phase function for dusty horror corridor air.
 */
export function phaseHenyeyGreenstein(cosTheta: number, g = 0.55): number {
  const g2 = g * g;
  const denom = Math.max(0.05, 1 + g2 - 2 * g * cosTheta);
  return (1 - g2) / (4 * Math.PI * Math.pow(denom, 1.5));
}

/**
 * Analytic 4-tap stratified volumetric flashlight air-scattering integral along camera -> surface ray.
 * Stops cleanly at geometry depth `camDist` so walls & doors never bleed fog light behind them.
 */
export function integrateVolumetricFlashlightBeam(params: {
  camPos: Vec3;
  worldPos: Vec3;
  flashOrigin: Vec3;
  flashDir: Vec3;
  flashRange: number;
  cosInner: number;
  cosOuter: number;
  flashPower: number;
  fogDensity: number;
}): number {
  if (params.flashPower <= 0.005 || params.fogDensity <= 0.001) return 0;

  const toFrag = sub3(params.worldPos, params.camPos);
  const camDist = len3(toFrag);
  if (camDist <= 0.05) return 0;
  const rd = mulScalar3(toFrag, 1 / camDist);
  const marchDist = Math.min(camDist, params.flashRange * 0.85);
  const stepLen = marchDist * 0.25;

  let accum = 0;
  for (let i = 0; i < 4; i++) {
    const tSample = (i + 0.5) * stepLen;
    const p = add3(params.camPos, mulScalar3(rd, tSample));
    const fromFlash = sub3(p, params.flashOrigin);
    const dFlash = len3(fromFlash);
    if (dFlash > params.flashRange || dFlash < 0.08) continue;

    const dirFlash = mulScalar3(fromFlash, 1 / dFlash);
    const cosAng = dot3(dirFlash, params.flashDir);
    if (cosAng <= params.cosOuter) continue;

    const coneMask = smoothstep(params.cosOuter, params.cosInner, cosAng);
    const distAtten = 1 / (1 + 0.14 * dFlash + 0.025 * dFlash * dFlash);
    const hg = phaseHenyeyGreenstein(dot3(rd, dirFlash), 0.52);
    accum += coneMask * distAtten * hg;
  }

  const scatterCoeff = clamp(params.fogDensity * 1.45, 0.015, 0.24);
  return clamp(accum * stepLen * scatterCoeff * params.flashPower, 0, 0.42);
}

/**
 * Unpacks Three.js 32-bit RGBA depth packing (`unpackRGBAToDepth`).
 */
export function unpackRgbaToDepth(r: number, g: number, b: number, a: number): number {
  return r / (256 * 256 * 256) + g / (256 * 256) + b / 256 + a;
}
