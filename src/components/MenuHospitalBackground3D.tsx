import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createDoctorModel3D } from '../game/entities/DoctorModel3D';
import { createFlashlightFogUniforms, type FlashlightFogUniforms } from '../game/FogMaterials';
import { createHorrorPostProcess } from '../game/HorrorPostProcess';
import {
  HorrorSurfaceMaterial,
  syncHorrorShaderGlobals,
} from '../game/shaders/HorrorShaderEngine';
import type { ShaderLutTextures } from '../game/workers/ComputeWorkerPool';
import { FramePacer } from '../game/core/FramePacer';
import { TextureManager } from '../game/world/TextureManager';
import { applyAspectBandBoxUVs } from '../game/world/MeshUvUtils';
import type { DifficultyMode, TargetFpsOption } from '../types/game';

interface MenuHospitalBackground3DProps {
  difficulty: DifficultyMode;
  targetFps: TargetFpsOption;
  vsync: boolean;
}

export const MenuHospitalBackground3D: React.FC<MenuHospitalBackground3DProps> = React.memo(
  ({ difficulty, targetFps, vsync }) => {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const difficultyRef = useRef<DifficultyMode>(difficulty);
    difficultyRef.current = difficulty;
    const pacerRef = useRef<FramePacer | null>(null);

    const dynamicSceneRef = useRef<{
      scene: THREE.Scene;
      ambient: THREE.AmbientLight;
      accentLampLight: THREE.PointLight;
      accentBulbMat: HorrorSurfaceMaterial;
      doctorRig: ReturnType<typeof createDoctorModel3D>;
    } | null>(null);

    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;

      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      const initDiff = difficultyRef.current;
      const isNightmare = initDiff === 'nightmare';
      const width = Math.max(320, host.clientWidth || window.innerWidth);
      const height = Math.max(240, host.clientHeight || window.innerHeight);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        powerPreference: 'high-performance',
        stencil: false,
      });
      const gl = renderer.getContext();
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      const glRendererName = debugInfo
        ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
        : '';
      const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(glRendererName);

      renderer.setPixelRatio(
        isSoftwareGl
          ? Math.min(window.devicePixelRatio || 1, 0.85)
          : Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5),
      );
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(isNightmare ? 0x070304 : 0x040706);
      scene.fog = new THREE.FogExp2(isNightmare ? 0x100406 : 0x060b0a, 0.055);

      const camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 45);
      camera.position.set(0.32, 1.52, 9.2);
      camera.lookAt(0.45, 1.44, -6);

      const fogUniforms = createFlashlightFogUniforms();
      fogUniforms.uQualityLevel.value = isMobile || isSoftwareGl ? 0 : 1;

      const disposables: { dispose: () => void }[] = [];
      const menuTextures = TextureManager.getMenuTextures(
        renderer.capabilities.getMaxAnisotropy(),
      );
      const floorMat = new HorrorSurfaceMaterial({
        globals: fogUniforms,
        map: menuTextures.floorMap,
        normalMap: menuTextures.floorNormalMap,
        roughnessMap: menuTextures.floorRoughnessMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughness: 0.42,
        metalness: 0.08,
        clearcoat: 0.48,
      });
      const wallMat = new HorrorSurfaceMaterial({
        globals: fogUniforms,
        map: menuTextures.wallMap,
        normalMap: menuTextures.wallNormalMap,
        roughnessMap: menuTextures.wallRoughnessMap,
        normalScale: new THREE.Vector2(1.3, 1.3),
        roughness: 0.72,
        metalness: 0.05,
        clearcoat: 0.22,
      });
      const ceilMat = new HorrorSurfaceMaterial({
        globals: fogUniforms,
        map: menuTextures.ceilingMap,
        normalMap: menuTextures.ceilingNormalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.88,
      });
      const doorMat = new HorrorSurfaceMaterial({
        globals: fogUniforms,
        map: menuTextures.doorMap,
        normalMap: menuTextures.doorNormalMap,
        roughnessMap: menuTextures.doorRoughnessMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughness: 0.48,
        metalness: 0.28,
        clearcoat: 0.34,
      });
      const frameMat = new HorrorSurfaceMaterial({
        globals: fogUniforms,
        color: 0x1c2220,
        roughness: 0.45,
        metalness: 0.55,
      });
      disposables.push(floorMat, wallMat, ceilMat, doorMat, frameMat);

      // Long Hospital Corridor (width 4.2m, height 3.3m, depth 34m)
      const floorGeo = new THREE.PlaneGeometry(4.2, 34);
      floorGeo.rotateX(-Math.PI / 2);
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.position.set(0, 0, -4);

      const ceilGeo = new THREE.PlaneGeometry(4.2, 34);
      ceilGeo.rotateX(Math.PI / 2);
      const ceil = new THREE.Mesh(ceilGeo, ceilMat);
      ceil.position.set(0, 3.3, -4);

      const wallGeo = new THREE.PlaneGeometry(34, 3.3);
      const leftWall = new THREE.Mesh(wallGeo, wallMat);
      leftWall.rotation.y = Math.PI / 2;
      leftWall.position.set(-2.1, 1.65, -4);

      const rightWall = new THREE.Mesh(wallGeo, wallMat);
      rightWall.rotation.y = -Math.PI / 2;
      rightWall.position.set(2.1, 1.65, -4);

      const endWallGeo = new THREE.PlaneGeometry(4.2, 3.3);
      const endWall = new THREE.Mesh(endWallGeo, wallMat);
      endWall.position.set(0, 1.65, -21);

      disposables.push(floorGeo, ceilGeo, wallGeo, endWallGeo);
      scene.add(floor, ceil, leftWall, rightWall, endWall);

      // Side Doors & Pipes lining the corridor
      const doorGeo = applyAspectBandBoxUVs(
        new THREE.BoxGeometry(0.12, 2.34, 1.35),
        'x',
        0.0,
        1.0,
        0.0,
        1.0,
        1.2,
      );
      const pipeGeo = new THREE.CylinderGeometry(0.055, 0.055, 32, 8);
      pipeGeo.rotateX(Math.PI / 2);
      disposables.push(doorGeo, pipeGeo);

      for (const dz of [4.2, -1.5, -7.2, -13.0]) {
        const dL = new THREE.Mesh(doorGeo, doorMat);
        dL.position.set(-2.05, 1.17, dz);
        const dR = new THREE.Mesh(doorGeo, doorMat);
        dR.position.set(2.05, 1.17, dz - 2.4);
        scene.add(dL, dR);
      }
      const pipe = new THREE.Mesh(pipeGeo, frameMat);
      pipe.position.set(-1.78, 2.95, -4);
      scene.add(pipe);

      // Ambient & Flickering Ceiling Lamps distributed along the whole corridor
      const ambient = new THREE.AmbientLight(isNightmare ? 0x2a1216 : 0x1e2c28, 0.28);
      scene.add(ambient);

      const lampSpecs = [
        { z: 6.2, color: 0xa7d6d1, speed: 7.4, baseInt: 11.5 },
        { z: 1.5, color: isNightmare ? 0xef4444 : 0xd9a75f, speed: 12.6, baseInt: 13.0 },
        { z: -4.2, color: 0xef4444, speed: 9.8, baseInt: 13.5 },
        { z: -10.5, color: 0x9eb8ae, speed: 15.2, baseInt: 11.5 },
        { z: -16.5, color: 0xdc2626, speed: 6.1, baseInt: 9.5 },
      ];

      const fixtureGeo = new THREE.BoxGeometry(0.68, 0.08, 0.2);
      const bulbGeo = new THREE.BoxGeometry(0.56, 0.04, 0.14);
      disposables.push(fixtureGeo, bulbGeo);

      const lamps: {
        light: THREE.PointLight;
        bulbMat: HorrorSurfaceMaterial;
        speed: number;
        baseInt: number;
        phase: number;
        spec: (typeof lampSpecs)[0];
      }[] = [];

      lampSpecs.forEach((spec, idx) => {
        const fixture = new THREE.Mesh(fixtureGeo, frameMat);
        fixture.position.set(0, 3.24, spec.z);
        const bulbMat = new HorrorSurfaceMaterial({
          globals: fogUniforms,
          color: spec.color,
          emissive: spec.color,
          emissiveIntensity: 1.8,
        });
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(0, 3.19, spec.z);
        const light = new THREE.PointLight(spec.color, spec.baseInt, 11.5, 1.6);
        light.position.set(0, 2.98, spec.z);
        disposables.push(bulbMat);
        scene.add(fixture, bulb, light);
        lamps.push({ light, bulbMat, speed: spec.speed, baseInt: spec.baseInt, phase: idx * 1.9, spec });
      });

      // Г. Морозов Алексеевич standing ominously in the flickering corridor shadows
      const doctorRig = createDoctorModel3D(initDiff, menuTextures.doctorSet, fogUniforms);
      doctorRig.root.position.set(0.75, 0, -2.6);
      doctorRig.root.rotation.y = -0.22;
      doctorRig.headlamp.intensity = 15;
      scene.add(doctorRig.root);

      const highQuality = !isMobile && !isSoftwareGl;
      const postProcess = createHorrorPostProcess(renderer, scene, camera, isSoftwareGl);
      postProcess.setSize(width, height);
      postProcess.setQuality(highQuality);
      postProcess.setEffectScale(isMobile ? 0.75 : 1.0);

      let disposed = false;
      let contextLost = false;
      let prewarmDone = false;
      let menuLuts: ShaderLutTextures | null = TextureManager.getCachedLutTextures();
      if (menuLuts) {
        fogUniforms.uMistTex.value = menuLuts.volumetricMistTex;
        fogUniforms.uHasMistTex.value = 1;
        postProcess.setLutTextures(menuLuts.blueNoiseTex, menuLuts.volumetricMistTex);
      } else {
        void TextureManager.getOrBakeShaderLuts(null, 128)
          .then((luts) => {
            if (disposed) return;
            menuLuts = luts;
            fogUniforms.uMistTex.value = luts.volumetricMistTex;
            fogUniforms.uHasMistTex.value = 1;
            postProcess.setLutTextures(luts.blueNoiseTex, luts.volumetricMistTex);
          })
          .catch(() => {});
      }

      dynamicSceneRef.current = {
        scene,
        ambient,
        accentLampLight: lamps[1].light,
        accentBulbMat: lamps[1].bulbMat,
        doctorRig,
      };

      const handleResize = () => {
        if (!host) return;
        const w = Math.max(320, host.clientWidth);
        const h = Math.max(240, host.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        postProcess.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      let accum = 0;
      const lookDir = new THREE.Vector3();

      const pacer = new FramePacer({
        targetFps,
        vsync,
        maxDeltaSeconds: 0.05,
      });
      pacerRef.current = pacer;

      const onVisibilityChange = () => {
        pacer.resetClock();
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      const onContextLost = (e: Event) => {
        e.preventDefault();
        contextLost = true;
      };
      const onContextRestored = () => {
        contextLost = false;
        prewarmDone = false;
        pacer.resetClock();
        postProcess.recreateAfterContextRestore();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      pacer.start((_now, dt) => {
        if (contextLost || document.hidden) {
          return;
        }
        accum += dt;

        // Flickering corridor bulbs
        for (const l of lamps) {
          const wave = Math.sin(accum * l.speed + l.phase) * Math.cos(accum * (l.speed * 0.43));
          const flicker = wave > 0.76 ? 0.14 : 0.65 + wave * 0.35;
          l.light.intensity = l.baseInt * flicker;
          l.bulbMat.emissiveIntensity = 1.9 * flicker;
        }

        // Subtle eerie camera breathing & Doctor idle motion
        camera.position.x = 0.25 + Math.sin(accum * 0.45) * 0.16;
        camera.position.y = 1.5 + Math.sin(accum * 0.72) * 0.035;
        camera.lookAt(0.52, 1.44, -4.0);
        camera.getWorldDirection(lookDir);

        const nightmareNow = difficultyRef.current === 'nightmare';
        const topLamps = lamps.slice(0, 4).map((l) => ({
          x: 0,
          y: 3.0,
          z: l.spec.z,
          range: 15.0,
          colorHex: l.spec.color,
          intensity: l.light.intensity,
        }));

        syncHorrorShaderGlobals(fogUniforms, {
          time: accum,
          qualityLevel: highQuality ? 1 : 0,
          outputSrgb: isSoftwareGl,
          exposure: 1.24,
          flashPower: 0.56,
          doctorHeadlamp: doctorRig.headlamp,
          ambientColorHex: nightmareNow ? 0x2c1418 : 0x1c2b26,
          ambientIntensity: 0.24,
          hemiSkyHex: nightmareNow ? 0x482026 : 0x2f4941,
          hemiGroundHex: 0x0b100e,
          hemiIntensity: 0.34,
          fogColorHex: nightmareNow ? 0x100406 : 0x060b0a,
          fogDensity: 0.044,
          lamps: topLamps,
        });

        doctorRig.updateAnimation(dt, accum, 0, 'PATROL', false);
        doctorRig.root.rotation.y = -0.24 + Math.sin(accum * 0.6) * 0.09;
        postProcess.updateUniforms({
          time: accum,
          brightness: 4.5,
          danger: nightmareNow ? 0.32 : 0.12,
          jumpscare: 0,
          electroFlash: 0,
          threatDir: 0,
          vhsIntensity: nightmareNow ? 0.16 : 0.08,
          zoomAmount: 0,
          hallucination: 0,
          nightmareBlood: nightmareNow ? 0.42 : 0,
          highQuality,
          flashPower: 0.48,
          flashColorHex: nightmareNow ? 0xdc9a92 : 0xc8e4dc,
        });
        if (!prewarmDone) {
          prewarmDone = postProcess.stepPrewarm(highQuality);
        }
        postProcess.render(highQuality);
      });

      return () => {
        disposed = true;
        dynamicSceneRef.current = null;
        pacer.stop();
        pacerRef.current = null;
        window.removeEventListener('resize', handleResize);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        postProcess.dispose();
        doctorRig.dispose();
        menuTextures.dispose();
        disposables.forEach((d) => d.dispose());
        scene.clear();
        renderer.renderLists.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        if (renderer.domElement.parentNode === host) {
          host.removeChild(renderer.domElement);
        }
      };
    }, []);

    useEffect(() => {
      pacerRef.current?.configure(targetFps, vsync);
    }, [targetFps, vsync]);

    useEffect(() => {
      const refs = dynamicSceneRef.current;
      if (!refs) return;
      const isNightmare = difficulty === 'nightmare';
      if (refs.scene.background instanceof THREE.Color) {
        refs.scene.background.setHex(isNightmare ? 0x070304 : 0x040706);
      }
      if (refs.scene.fog instanceof THREE.FogExp2) {
        refs.scene.fog.color.setHex(isNightmare ? 0x100406 : 0x060b0a);
      }
      refs.ambient.color.setHex(isNightmare ? 0x261114 : 0x182320);
      const accentHex = isNightmare ? 0xef4444 : 0xd9a75f;
      refs.accentLampLight.color.setHex(accentHex);
      refs.accentBulbMat.color.setHex(accentHex);
      refs.accentBulbMat.emissive.setHex(accentHex);
      refs.doctorRig.setDifficulty(difficulty);
    }, [difficulty]);

    return <div ref={hostRef} className="pointer-events-none fixed inset-0 z-0" />;
  },
);
