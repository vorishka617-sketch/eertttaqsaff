import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  acesHorrorCurveChannel,
  distributionGGX,
  evaluateCookTorranceDirect,
  integrateVolumetricFlashlightBeam,
  linearToSrgbChannel,
  unpackRgbaToDepth,
} from './HorrorLightingMath';

test('single HDR -> ACES -> sRGB preserves deep blacks without double-gamma milky lift', () => {
  const darkLinear = 0.012;
  const singlePassSrgb = linearToSrgbChannel(acesHorrorCurveChannel(darkLinear));
  // Previously double ACES + double sRGB lifted 0.012 to > 0.21 milky gray.
  assert.ok(
    singlePassSrgb < 0.08,
    `Expected dark sRGB < 0.08, got ${singlePassSrgb.toFixed(4)}`,
  );

  // Double sRGB check to prove the regression would fail this invariant
  const doublePassBroken = linearToSrgbChannel(
    acesHorrorCurveChannel(linearToSrgbChannel(acesHorrorCurveChannel(darkLinear))),
  );
  assert.ok(
    doublePassBroken > singlePassSrgb * 2.5,
    `Regression guard: double pass (${doublePassBroken.toFixed(4)}) lifts shadows into milky veil`,
  );
});

test('Cook-Torrance GGX delivers sharp specular glints on glossy/clearcoat vs matte', () => {
  const N = { x: 0, y: 1, z: 0 };
  const V = { x: 0, y: 0.7071, z: 0.7071 };
  const L = { x: 0, y: 0.7071, z: -0.7071 }; // Perfect mirror half-vector aligned with N
  const albedo = { x: 0.35, y: 0.4, z: 0.38 };

  const matte = evaluateCookTorranceDirect({
    N,
    V,
    L,
    albedo,
    roughness: 0.92,
    metalness: 0.0,
    clearcoat: 0.0,
  });
  const glossyWet = evaluateCookTorranceDirect({
    N,
    V,
    L,
    albedo,
    roughness: 0.25,
    metalness: 0.1,
    clearcoat: 0.55,
  });

  assert.ok(
    glossyWet.specular.x > matte.specular.x * 8,
    `Glossy clearcoat specular (${glossyWet.specular.x.toFixed(3)}) must dominate matte (${matte.specular.x.toFixed(3)})`,
  );
  assert.ok(distributionGGX(1.0, 0.06) > distributionGGX(0.5, 0.06) * 10);
});

test('strict directional diffuse drops cleanly to zero behind grazing horizon', () => {
  const N = { x: 0, y: 0, z: 1 };
  const V = { x: 0, y: 0, z: 1 };
  const Lback = { x: 0, y: 0.1, z: -0.995 };
  const res = evaluateCookTorranceDirect({
    N,
    V,
    L: Lback,
    albedo: { x: 0.7, y: 0.7, z: 0.7 },
    roughness: 0.5,
    metalness: 0.0,
    clearcoat: 0.2,
  });
  assert.equal(res.diffuse.x, 0);
  assert.equal(res.specular.x, 0);
});

test('analytic 3D volumetric flashlight scattering respects cone bounds & wall depth stop', () => {
  const inside = integrateVolumetricFlashlightBeam({
    camPos: { x: 0, y: 1.6, z: 0 },
    worldPos: { x: 0.2, y: 1.6, z: -8 },
    flashOrigin: { x: 0.14, y: 1.52, z: -0.1 },
    flashDir: { x: 0, y: 0, z: -1 },
    flashRange: 32,
    cosInner: Math.cos(0.24),
    cosOuter: Math.cos(0.58),
    flashPower: 1.0,
    fogDensity: 0.055,
  });
  const nearWall = integrateVolumetricFlashlightBeam({
    camPos: { x: 0, y: 1.6, z: 0 },
    worldPos: { x: 0.2, y: 1.6, z: -1.2 },
    flashOrigin: { x: 0.14, y: 1.52, z: -0.1 },
    flashDir: { x: 0, y: 0, z: -1 },
    flashRange: 32,
    cosInner: Math.cos(0.24),
    cosOuter: Math.cos(0.58),
    flashPower: 1.0,
    fogDensity: 0.055,
  });
  const offBeam = integrateVolumetricFlashlightBeam({
    camPos: { x: 0, y: 1.6, z: 0 },
    worldPos: { x: 8, y: 1.6, z: 0 },
    flashOrigin: { x: 0.14, y: 1.52, z: -0.1 },
    flashDir: { x: 0, y: 0, z: -1 },
    flashRange: 32,
    cosInner: Math.cos(0.24),
    cosOuter: Math.cos(0.58),
    flashPower: 1.0,
    fogDensity: 0.055,
  });

  assert.ok(inside > 0.02 && inside < 0.42, `Expected subtle volumetric shaft, got ${inside}`);
  assert.ok(inside > nearWall, 'Longer ray through cone accumulates more air scattering than close wall');
  assert.equal(offBeam, 0, 'Fragments outside flashlight cone should receive zero cone air scatter');
});

test('RGBA depth unpack matches Three.js standard normalized depth packing', () => {
  const depth = 0.6125;
  const packedA = Math.floor(depth * 256) / 256;
  const rem1 = (depth - packedA) * 256;
  const packedB = Math.floor(rem1 * 256) / 256;
  const unpacked = unpackRgbaToDepth(0, 0, packedB, packedA);
  assert.ok(Math.abs(unpacked - depth) < 1e-4);
});

test('desktop Bevy 0.15 PBR volumetric lighting and Rapier3D runtime modules exist and stay balanced', () => {
  const lightingRs = fs.readFileSync(
    path.resolve(process.cwd(), 'src-tauri/src/bevy_runtime/lighting.rs'),
    'utf8',
  );
  assert.ok(lightingRs.includes('Tonemapping::AcesFitted'), 'Bevy ACES Fitted tonemapping configured');
  assert.ok(lightingRs.includes('VolumetricFog'), 'Bevy VolumetricFog configured');
  assert.ok(lightingRs.includes('VolumetricLight'), 'Bevy VolumetricLight configured');
  assert.ok(lightingRs.includes('Bloom::NATURAL'), 'Bevy Bloom::NATURAL configured');

  let depth = 0;
  for (const ch of lightingRs) {
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    assert.ok(depth >= 0, 'lighting.rs has unmatched closing brace');
  }
  assert.equal(depth, 0, 'lighting.rs has unclosed curly brace');
});
