import * as THREE from 'three';

export interface WallSignAtlasInput {
  text: string;
  subtext?: string;
  bgColor: string;
  textColor: string;
}

export interface HorrorAtmosphereMasks {
  redHaloTex: THREE.Texture;
  warmGlowTex: THREE.Texture;
  sparkSpriteTex: THREE.Texture;
  beamMaskTex: THREE.Texture;
  fallbackTex: THREE.Texture;
  dispose: () => void;
}

export function createCanvas2D(width: number, height: number): {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
} {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return { canvas, ctx: canvas.getContext('2d')! };
  }
  const canvas = new OffscreenCanvas(width, height);
  return { canvas, ctx: canvas.getContext('2d')! };
}

function wrapCanvasTexture(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  repeatWrap = true,
  anisotropy = 4,
  isData = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
  tex.colorSpace = isData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = repeatWrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatWrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.max(1, Math.min(8, anisotropy));
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function createFallbackCanvasTexture(
  rgba: [number, number, number, number] = [180, 180, 180, 255],
  isData = false,
  repeatWrap = true,
  anisotropy = 4,
): THREE.Texture {
  const { canvas, ctx } = createCanvas2D(4, 4);
  ctx.fillStyle = `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${(rgba[3] / 255).toFixed(3)})`;
  ctx.fillRect(0, 0, 4, 4);
  const tex = new THREE.Texture(canvas as unknown as HTMLCanvasElement);
  tex.colorSpace = isData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = repeatWrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatWrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.max(1, Math.min(8, anisotropy));
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

export function createFallbackDataTexture(
  rgba: [number, number, number, number] = [180, 180, 180, 255],
  isData = false,
): THREE.DataTexture {
  const buf = new Uint8Array(4 * 4 * 4);
  for (let i = 0; i < 16; i++) {
    buf[i * 4] = rgba[0];
    buf[i * 4 + 1] = rgba[1];
    buf[i * 4 + 2] = rgba[2];
    buf[i * 4 + 3] = rgba[3];
  }
  const tex = new THREE.DataTexture(buf, 4, 4, THREE.RGBAFormat);
  tex.colorSpace = isData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createHorrorAtmosphereMasks(): HorrorAtmosphereMasks {
  const fallbackTex = createFallbackDataTexture([255, 255, 255, 255]);
  try {
    const { canvas: redC, ctx: redCtx } = createCanvas2D(128, 128);
    const redGrad = redCtx.createRadialGradient(64, 64, 3, 64, 64, 64);
    redGrad.addColorStop(0, 'rgba(255, 210, 210, 0.98)');
    redGrad.addColorStop(0.24, 'rgba(232, 42, 42, 0.78)');
    redGrad.addColorStop(0.62, 'rgba(138, 24, 24, 0.24)');
    redGrad.addColorStop(1, 'rgba(90, 12, 12, 0)');
    redCtx.fillStyle = redGrad;
    redCtx.fillRect(0, 0, 128, 128);
    const redHaloTex = wrapCanvasTexture(redC, false, 1);
    redHaloTex.generateMipmaps = false;
    redHaloTex.minFilter = THREE.LinearFilter;

    const { canvas: warmC, ctx: warmCtx } = createCanvas2D(128, 128);
    const warmGrad = warmCtx.createRadialGradient(64, 64, 2, 64, 64, 64);
    warmGrad.addColorStop(0, 'rgba(255, 248, 232, 1.0)');
    warmGrad.addColorStop(0.32, 'rgba(255, 224, 178, 0.55)');
    warmGrad.addColorStop(0.7, 'rgba(180, 200, 195, 0.14)');
    warmGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    warmCtx.fillStyle = warmGrad;
    warmCtx.fillRect(0, 0, 128, 128);
    const warmGlowTex = wrapCanvasTexture(warmC, false, 1);
    warmGlowTex.generateMipmaps = false;
    warmGlowTex.minFilter = THREE.LinearFilter;

    const { canvas: sparkC, ctx: sparkCtx } = createCanvas2D(64, 64);
    const sGrad = sparkCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
    sGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    sGrad.addColorStop(0.22, 'rgba(165, 235, 255, 0.92)');
    sGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.35)');
    sGrad.addColorStop(1, 'rgba(14, 116, 144, 0)');
    sparkCtx.fillStyle = sGrad;
    sparkCtx.fillRect(0, 0, 64, 64);
    sparkCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    sparkCtx.lineWidth = 2;
    sparkCtx.beginPath();
    sparkCtx.moveTo(8, 32);
    sparkCtx.lineTo(56, 32);
    sparkCtx.moveTo(32, 8);
    sparkCtx.lineTo(32, 56);
    sparkCtx.stroke();
    const sparkSpriteTex = wrapCanvasTexture(sparkC, false, 1);
    sparkSpriteTex.generateMipmaps = false;
    sparkSpriteTex.minFilter = THREE.LinearFilter;

    const { canvas: beamC, ctx: beamCtx } = createCanvas2D(128, 128);
    const bGrad = beamCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
    bGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    bGrad.addColorStop(0.45, 'rgba(242, 248, 246, 0.82)');
    bGrad.addColorStop(0.78, 'rgba(188, 205, 200, 0.32)');
    bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    beamCtx.fillStyle = bGrad;
    beamCtx.fillRect(0, 0, 128, 128);
    const beamMaskTex = wrapCanvasTexture(beamC, false, 1);
    beamMaskTex.generateMipmaps = false;
    beamMaskTex.minFilter = THREE.LinearFilter;

    return {
      redHaloTex,
      warmGlowTex,
      sparkSpriteTex,
      beamMaskTex,
      fallbackTex,
      dispose: () => {
        redHaloTex.dispose();
        warmGlowTex.dispose();
        sparkSpriteTex.dispose();
        beamMaskTex.dispose();
        fallbackTex.dispose();
      },
    };
  } catch {
    return {
      redHaloTex: fallbackTex,
      warmGlowTex: fallbackTex,
      sparkSpriteTex: fallbackTex,
      beamMaskTex: fallbackTex,
      fallbackTex,
      dispose: () => fallbackTex.dispose(),
    };
  }
}

function drawWallSignCell(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  offsetY: number,
  text: string,
  subtext: string | undefined,
  bgColor: string,
  textColor: string,
): void {
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, offsetY, 512, 128);

  ctx.strokeStyle = textColor;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, offsetY + 8, 496, 112);
  ctx.globalAlpha = 1.0;

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Manrope", sans-serif';
  ctx.fillText(text, 256, offsetY + (subtext ? 48 : 64));

  if (subtext) {
    ctx.globalAlpha = 0.85;
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.fillText(subtext, 256, offsetY + 92);
    ctx.globalAlpha = 1.0;
  }
}

export function createWallSignAtlasTexture(signs: WallSignAtlasInput[]): THREE.CanvasTexture {
  const count = Math.max(1, signs.length);
  const { canvas, ctx } = createCanvas2D(512, count * 128);

  for (let i = 0; i < signs.length; i++) {
    const s = signs[i];
    drawWallSignCell(ctx, i * 128, s.text, s.subtext, s.bgColor, s.textColor);
  }

  const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
