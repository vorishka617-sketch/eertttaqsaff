import { Canvas } from 'skia-canvas';
import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'src/assets/textures');

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2D(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Tileable periodic 2D value noise (period = periodCells) so textures wrap seamlessly!
 */
function tileNoise2D(u, v, periodCells, seed) {
  const fx = u * periodCells;
  const fy = v * periodCells;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);

  const ix0 = ((x0 % periodCells) + periodCells) % periodCells;
  const iy0 = ((y0 % periodCells) + periodCells) % periodCells;
  const ix1 = (ix0 + 1) % periodCells;
  const iy1 = (iy0 + 1) % periodCells;

  const v00 = hash2D(ix0, iy0, seed);
  const v10 = hash2D(ix1, iy0, seed);
  const v01 = hash2D(ix0, iy1, seed);
  const v11 = hash2D(ix1, iy1, seed);

  const a = v00 + (v10 - v00) * sx;
  const b = v01 + (v11 - v01) * sx;
  return a + (b - a) * sy;
}

function tileFbm(u, v, baseFreq, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += amp * tileNoise2D(u, v, freq, seed + o * 101);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

// 4x4 Bayer ordered dither matrix normalized [-0.5, 0.5]
const BAYER_4 = [
  [-0.46875, 0.03125, -0.34375, 0.15625],
  [0.28125, -0.21875, 0.40625, -0.09375],
  [-0.28125, 0.21875, -0.40625, 0.09375],
  [0.46875, -0.03125, 0.34375, -0.15625],
];

function applyRetroQuantizeDither(ctx, width, height, { ditherStrength = 8, levels = 28, preserveAlpha = false } = {}) {
  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;
  const step = 255 / Math.max(4, levels);

  for (let y = 0; y < height; y++) {
    const row = BAYER_4[y & 3];
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (preserveAlpha && data[idx + 3] < 8) continue;
      const b = row[x & 3] * ditherStrength;
      for (let c = 0; c < 3; c++) {
        const v = Math.max(0, Math.min(255, data[idx + c] + b));
        data[idx + c] = Math.max(0, Math.min(255, Math.round(v / step) * step));
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

async function saveCanvas(filename, canvas) {
  const buf = await canvas.toBuffer('png');
  await fs.writeFile(path.join(OUT_DIR, filename), buf);
  console.log(`Generated ${filename} (${canvas.width}x${canvas.height}, ${buf.length} bytes)`);
}

async function generateUpperFloor() {
  const W = 512;
  const H = 512;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const rng = makeRng(199701);

  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    const ty = Math.floor(v * 4);
    const localY = (v * 4) - ty;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const tx = Math.floor(u * 4);
      const localX = (u * 4) - tx;
      const idx = (y * W + x) * 4;

      const isGrout = localX < 0.025 || localX > 0.975 || localY < 0.025 || localY > 0.975;
      const n1 = tileFbm(u, v, 8, 4, 11);
      const n2 = tileFbm(u, v, 32, 2, 29);
      const grime = Math.max(0, tileFbm(u, v, 4, 3, 47) - 0.56) * 1.4;
      const tileSeed = hash2D(tx, ty, 83);
      const alt = (tx + ty) % 2 === 0;

      if (isGrout) {
        const g = 18 + n2 * 10;
        d[idx] = g;
        d[idx + 1] = g + 2;
        d[idx + 2] = g;
        d[idx + 3] = 255;
      } else {
        const base = (alt ? 46 : 58) + (tileSeed - 0.5) * 10;
        const speck = n2 > 0.62 ? 12 : n2 < 0.34 ? -10 : 0;
        const val = base + (n1 - 0.5) * 20 + speck - grime * 28;
        d[idx] = Math.max(12, Math.min(255, val + 2));
        d[idx + 1] = Math.max(12, Math.min(255, val + 6));
        d[idx + 2] = Math.max(12, Math.min(255, val + 1));
        d[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle cracks & scratches on tiles
  ctx.strokeStyle = 'rgba(12, 14, 12, 0.58)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    let cx = rng() * W;
    let cy = rng() * H;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      cx += (rng() - 0.5) * 26;
      cy += (rng() - 0.5) * 26;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 7, levels: 32 });
  await saveCanvas('retro_floor_upper.png', canvas);
}

async function generateUpperWall() {
  const W = 512;
  const H = 512;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const rng = makeRng(199702);

  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;

      const plaster = tileFbm(u, v, 8, 4, 211);
      const streaks = tileFbm(u, v * 0.25, 12, 3, 257);
      const micro = tileFbm(u, v, 32, 2, 307);
      const leak = Math.max(0, streaks - 0.58) * (1 - v * 0.45);

      let r = 0;
      let g = 0;
      let b = 0;

      if (y < 252) {
        // Aged sage/cream hospital plaster
        const shade = 78 + (plaster - 0.5) * 26 + (micro - 0.5) * 14 - leak * 46;
        r = shade + 2;
        g = shade + 8;
        b = shade + 1;
      } else if (y < 268) {
        // Dado rail trim
        const rail = y < 256 || y > 264 ? 22 : 42 + (micro - 0.5) * 10;
        r = rail + 4;
        g = rail + 2;
        b = rail - 2;
      } else if (y < 488) {
        // Vertical institutional ceramic/wood panels (8 columns)
        const colPos = (u * 8) % 1;
        const seam = colPos < 0.045 || colPos > 0.955;
        const panelTone = 38 + (plaster - 0.5) * 16 + (micro - 0.5) * 10 - leak * 24;
        if (seam) {
          r = 16;
          g = 21;
          b = 18;
        } else {
          r = panelTone - 4;
          g = panelTone + 10;
          b = panelTone + 3;
        }
      } else {
        // Dark institutional baseboard
        const base = y < 492 ? 32 : 20 + (micro - 0.5) * 8;
        r = base;
        g = base + 3;
        b = base + 1;
      }

      d[idx] = Math.max(8, Math.min(255, r));
      d[idx + 1] = Math.max(8, Math.min(255, g));
      d[idx + 2] = Math.max(8, Math.min(255, b));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Fine hairline plaster cracks in upper half
  ctx.strokeStyle = 'rgba(18, 22, 18, 0.55)';
  ctx.lineWidth = 1.15;
  for (let i = 0; i < 8; i++) {
    let cx = rng() * W;
    let cy = 18 + rng() * 195;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rng() - 0.5) * 24;
      cy += 8 + rng() * 16;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 7, levels: 32 });
  await saveCanvas('retro_wall_upper.png', canvas);
}

async function generateCeiling() {
  const W = 256;
  const H = 256;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let y = 0; y < H; y++) {
    const v = y / H;
    const ly = (v * 2) % 1;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const lx = (u * 2) % 1;
      const idx = (y * W + x) * 4;
      const frame = lx < 0.035 || lx > 0.965 || ly < 0.035 || ly > 0.965;
      const n = tileFbm(u, v, 8, 4, 401);
      const damp = Math.max(0, tileFbm(u, v, 4, 3, 419) - 0.55) * 1.4;
      const stipple = hash2D(x >> 1, y >> 1, 433) > 0.82 ? -8 : 0;

      const val = frame ? 18 : 38 + (n - 0.5) * 18 - damp * 26 + stipple;
      d[idx] = Math.max(10, Math.min(255, val));
      d[idx + 1] = Math.max(10, Math.min(255, val + 3));
      d[idx + 2] = Math.max(10, Math.min(255, val + 1));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 7, levels: 28 });
  await saveCanvas('retro_ceiling.png', canvas);
}

async function generateBasementFloor() {
  const W = 512;
  const H = 512;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const rng = makeRng(199704);
  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let y = 0; y < H; y++) {
    const v = y / H;
    const ly = (v * 2) % 1;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const lx = (u * 2) % 1;
      const idx = (y * W + x) * 4;
      const seam = lx < 0.018 || lx > 0.982 || ly < 0.018 || ly > 0.982;

      const conc = tileFbm(u, v, 8, 4, 503);
      const grit = tileFbm(u, v, 32, 2, 521);
      const mossMask = Math.max(0, tileFbm(u, v, 6, 4, 541) - 0.52) * 2.2;
      const puddle = Math.max(0, tileFbm(u, v, 3, 3, 563) - 0.6) * 2.1;

      let r = 38 + (conc - 0.5) * 24 + (grit - 0.5) * 14;
      let g = 43 + (conc - 0.5) * 24 + (grit - 0.5) * 14;
      let b = 39 + (conc - 0.5) * 22 + (grit - 0.5) * 12;

      if (mossMask > 0) {
        const m = Math.min(1, mossMask);
        r = r * (1 - m) + 34 * m;
        g = g * (1 - m) + (66 + (grit - 0.5) * 20) * m;
        b = b * (1 - m) + 28 * m;
      }
      if (puddle > 0) {
        const p = Math.min(0.65, puddle);
        r *= 1 - p * 0.5;
        g *= 1 - p * 0.42;
        b *= 1 - p * 0.35;
      }
      if (seam) {
        r *= 0.42;
        g *= 0.46;
        b *= 0.42;
      }

      d[idx] = Math.max(8, Math.min(255, r));
      d[idx + 1] = Math.max(8, Math.min(255, g));
      d[idx + 2] = Math.max(8, Math.min(255, b));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  ctx.strokeStyle = 'rgba(10, 14, 11, 0.65)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 8; i++) {
    let cx = rng() * W;
    let cy = rng() * H;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rng() - 0.5) * 38;
      cy += (rng() - 0.5) * 38;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 8, levels: 30 });
  await saveCanvas('retro_floor_basement.png', canvas);
}

async function generateBasementWall() {
  const W = 512;
  const H = 512;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let y = 0; y < H; y++) {
    const v = y / H;
    const course = Math.floor(v * 4);
    const cy = (v * 4) % 1;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const shiftedU = (u + (course % 2) * 0.25) % 1;
      const cx = (shiftedU * 2) % 1;
      const idx = (y * W + x) * 4;

      const hSeam = cy < 0.032 || cy > 0.968;
      const vSeam = cx < 0.016 || cx > 0.984;
      const seam = hSeam || vSeam;

      const conc = tileFbm(u, v, 8, 4, 601);
      const grit = tileFbm(u, v, 32, 2, 619);
      const streak = Math.max(0, tileFbm(u, v * 0.25, 10, 3, 641) - 0.55);
      // Organic creeping moss rising from floor (v near 1)
      const moss = Math.max(0, tileFbm(u, v, 6, 4, 661) + (v - 0.52) * 0.65 - 0.64) * 2.4;

      let r = 48 - v * 14 + (conc - 0.5) * 22 + (grit - 0.5) * 14 - streak * 32;
      let g = 55 - v * 12 + (conc - 0.5) * 24 + (grit - 0.5) * 14 - streak * 26;
      let b = 49 - v * 14 + (conc - 0.5) * 20 + (grit - 0.5) * 12 - streak * 28;

      if (moss > 0) {
        const m = Math.min(1, moss);
        r = r * (1 - m) + 36 * m;
        g = g * (1 - m) + (70 + (grit - 0.5) * 16) * m;
        b = b * (1 - m) + 28 * m;
      }
      if (seam) {
        r *= 0.45;
        g *= 0.48;
        b *= 0.45;
      }

      d[idx] = Math.max(8, Math.min(255, r));
      d[idx + 1] = Math.max(8, Math.min(255, g));
      d[idx + 2] = Math.max(8, Math.min(255, b));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 8, levels: 30 });
  await saveCanvas('retro_wall_basement.png', canvas);
}

async function generateLocker() {
  const W = 256;
  const H = 256;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const brush = tileNoise2D(u * 4, v * 0.5, 16, 701);
      const rust = Math.max(0, tileFbm(u, v, 6, 3, 719) - 0.62) * 2.2;

      let r = 52 + (brush - 0.5) * 16;
      let g = 64 + (brush - 0.5) * 16;
      let b = 59 + (brush - 0.5) * 14;
      if (rust > 0) {
        const m = Math.min(0.85, rust);
        r = r * (1 - m) + 98 * m;
        g = g * (1 - m) + 46 * m;
        b = b * (1 - m) + 26 * m;
      }
      d[idx] = r;
      d[idx + 1] = g;
      d[idx + 2] = b;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = '#1b221f';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);
  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 7, levels: 28 });
  await saveCanvas('retro_locker.png', canvas);
}

async function generateWoodCabinet() {
  const W = 256;
  const H = 256;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const warp = tileFbm(u, v, 4, 2, 809) * 0.08;
      const ring = Math.sin((u + warp) * 75) * 0.5 + 0.5;
      const fine = tileNoise2D(u * 2, v * 0.25, 24, 823);

      const shade = ring * 18 + (fine - 0.5) * 14;
      d[idx] = Math.max(16, Math.min(255, 86 + shade));
      d[idx + 1] = Math.max(12, Math.min(255, 54 + shade * 0.68));
      d[idx + 2] = Math.max(8, Math.min(255, 30 + shade * 0.42));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = '#241309';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.strokeStyle = 'rgba(176, 124, 78, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 7, levels: 28 });
  await saveCanvas('retro_wood_cabinet.png', canvas);
}

async function generateDrawerFront() {
  const W = 256;
  const H = 256;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const warp = tileFbm(u, v, 4, 2, 857) * 0.08;
      const ring = Math.sin((v + warp) * 65) * 0.5 + 0.5;
      const shade = ring * 16;
      d[idx] = Math.max(18, Math.min(255, 98 + shade));
      d[idx + 1] = Math.max(12, Math.min(255, 62 + shade * 0.68));
      d[idx + 2] = Math.max(8, Math.min(255, 34 + shade * 0.42));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  ctx.strokeStyle = '#261409';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.strokeStyle = 'rgba(195, 142, 92, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, W - 32, H - 32);

  // Brass inventory card plate at top-center
  ctx.fillStyle = '#3c2e16';
  ctx.fillRect(88, 36, 80, 32);
  ctx.strokeStyle = '#d4a346';
  ctx.lineWidth = 3;
  ctx.strokeRect(88, 36, 80, 32);
  ctx.fillStyle = '#cfc5a7';
  ctx.fillRect(96, 43, 64, 18);

  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 7, levels: 28 });
  await saveCanvas('retro_drawer_front.png', canvas);
}

async function generateDoor() {
  const W = 256;
  const H = 512;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const wear = tileFbm(u, v, 6, 3, 907);
      const grime = Math.max(0, tileFbm(u, v, 5, 3, 919) - 0.54) * 1.4;
      const val = (wear - 0.5) * 18 - grime * 28;
      d[idx] = Math.max(10, Math.min(255, 58 + val));
      d[idx + 1] = Math.max(10, Math.min(255, 76 + val));
      d[idx + 2] = Math.max(10, Math.min(255, 68 + val));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  ctx.strokeStyle = '#1b2420';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  ctx.fillStyle = '#131d1c';
  ctx.fillRect(58, 50, 140, 170);
  ctx.strokeStyle = '#26332f';
  ctx.lineWidth = 6;
  ctx.strokeRect(58, 50, 140, 170);

  ctx.strokeStyle = '#536864';
  ctx.lineWidth = 1.6;
  for (let x = 68; x < 194; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, 54);
    ctx.lineTo(x, 216);
    ctx.stroke();
  }
  for (let y = 60; y < 216; y += 22) {
    ctx.beginPath();
    ctx.moveTo(62, y);
    ctx.lineTo(194, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#202b26';
  ctx.lineWidth = 5;
  ctx.strokeRect(36, 250, W - 72, 140);

  ctx.fillStyle = '#272f2c';
  ctx.fillRect(14, 412, W - 28, 86);
  ctx.strokeStyle = '#161b19';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 412, W - 28, 86);
  ctx.fillStyle = '#4e5c57';
  for (let rx = 26; rx <= W - 26; rx += 34) {
    ctx.beginPath();
    ctx.arc(rx, 424, 2.5, 0, Math.PI * 2);
    ctx.arc(rx, 486, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 7, levels: 28 });
  await saveCanvas('retro_door.png', canvas);
}

async function generatePlank() {
  const W = 256;
  const H = 64;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const rng = makeRng(199710);

  ctx.fillStyle = '#624227';
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 2) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(32, 18, 8, 0.36)' : 'rgba(134, 94, 56, 0.24)';
    ctx.fillRect(0, y, W, 2);
  }
  for (const kx of [64, 184]) {
    ctx.strokeStyle = 'rgba(26, 14, 6, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(kx, 32, 14, 6, 0.08, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#1e2022';
  for (const nx of [14, W - 14]) {
    for (const ny of [16, 48]) {
      ctx.beginPath();
      ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#1f1209';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 7, levels: 26 });
  await saveCanvas('retro_plank.png', canvas);
}

async function generateBloodDecal() {
  const W = 256;
  const H = 256;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let y = 0; y < H; y++) {
    const ny = (y - H / 2) / (H / 2);
    for (let x = 0; x < W; x++) {
      const nx = (x - W / 2) / (W / 2);
      const idx = (y * W + x) * 4;
      const dist = Math.hypot(nx, ny);
      const n = tileFbm(x / W, y / H, 5, 4, 977);
      const mask = Math.max(0, 1 - dist * 1.18 + (n - 0.5) * 0.72);
      const alpha = Math.min(242, Math.max(0, Math.pow(mask, 0.75) * 260));
      d[idx] = Math.round(74 + mask * 34);
      d[idx + 1] = 4;
      d[idx + 2] = 6;
      d[idx + 3] = Math.round(alpha);
    }
  }
  ctx.putImageData(img, 0, 0);
  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 5, levels: 24, preserveAlpha: true });
  await saveCanvas('retro_blood_decal.png', canvas);
}

async function generateHospitalMapTexture() {
  const W = 512;
  const H = 384;
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#15201c';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ПЛАН КОРПУСА Б', W / 2, 52);

  ctx.strokeStyle = '#6ee7b7';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 82, 126, 88);
  ctx.strokeRect(184, 82, 144, 88);
  ctx.strokeRect(350, 82, 126, 88);
  ctx.strokeRect(36, 204, 148, 96);
  ctx.strokeRect(204, 204, 148, 96);
  ctx.strokeRect(370, 204, 106, 140);

  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('407', 99, 134);
  ctx.fillText('ОХРАНА', 256, 134);
  ctx.fillText('ЛАБ', 413, 134);
  ctx.fillText('МОРГ', 110, 260);
  ctx.fillText('ХОЗБЛОК', 278, 260);
  ctx.fillText('ПОДВАЛ', 423, 282);

  applyRetroQuantizeDither(ctx, W, H, { ditherStrength: 5, levels: 32 });
  await saveCanvas('retro_hospital_map.png', canvas);
}

function buildNormalMapFromHeight(heightField, W, H, strength = 2.8) {
  const canvas = new Canvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const out = img.data;

  const sample = (x, y) => {
    const wx = ((x % W) + W) % W;
    const wy = ((y % H) + H) % H;
    return heightField[wy * W + wx];
  };

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hU = sample(x, y - 1);
      const hD = sample(x, y + 1);
      const nx = (hL - hR) * strength;
      const ny = (hU - hD) * strength;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * W + x) * 4;
      out[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

async function generateDoctorCoatTextures() {
  const W = 512;
  const H = 512;
  const rng = makeRng(199766);

  const albedoCanvas = new Canvas(W, H);
  const albedoCtx = albedoCanvas.getContext('2d');
  const albedoImg = albedoCtx.createImageData(W, H);
  const aData = albedoImg.data;

  const roughCanvas = new Canvas(W, H);
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(W, H);
  const rData = roughImg.data;

  const height = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;

      // Coarse linen weave + vertical coat folds
      const weaveX = Math.sin(x * 1.45) * 0.5 + 0.5;
      const weaveY = Math.sin(y * 1.45) * 0.5 + 0.5;
      const weave = (weaveX * 0.5 + weaveY * 0.5) * 0.14;
      const folds = Math.sin(u * Math.PI * 10 + tileFbm(u, v * 0.35, 6, 3, 1201) * 3.4) * 0.5 + 0.5;

      const grime = tileFbm(u, v, 7, 4, 1217);
      const mildew = Math.max(0, tileFbm(u, v, 5, 3, 1237) - 0.56) * 2.1;

      // Vertical wet arterial blood drips + splatters (strongest toward lower hem & chest)
      const bloodStreak = tileFbm(u * 1.3, v * 0.28, 12, 4, 1259);
      const bloodBlob = tileFbm(u, v, 9, 4, 1277);
      const bloodMask = Math.max(0, (bloodStreak * 0.62 + bloodBlob * 0.38) + v * 0.16 - 0.64) * 3.2;
      const wetBlood = Math.min(1, bloodMask);

      // Sweat / grease / surgical ichor sheen patches so flashlight glints unpredictably
      const greaseMask = Math.min(1, Math.max(0, tileFbm(u, v, 6, 3, 1291) - 0.54) * 2.5);

      let r = 46 + (grime - 0.5) * 24 + (folds - 0.5) * 18 - mildew * 18;
      let g = 52 + (grime - 0.5) * 22 + (folds - 0.5) * 18 - mildew * 10;
      let b = 45 + (grime - 0.5) * 20 + (folds - 0.5) * 16 - mildew * 20;

      // Darken along bottom hem and soot pockets
      const hemDark = Math.max(0, v - 0.72) * 1.25;
      r *= 1 - hemDark * 0.55;
      g *= 1 - hemDark * 0.55;
      b *= 1 - hemDark * 0.55;

      if (wetBlood > 0.02) {
        const core = Math.min(1, wetBlood * 1.25);
        r = r * (1 - core) + (82 + folds * 28) * core;
        g = g * (1 - core) + 6 * core;
        b = b * (1 - core) + 9 * core;
      }

      aData[idx] = Math.max(5, Math.min(255, r));
      aData[idx + 1] = Math.max(4, Math.min(255, g));
      aData[idx + 2] = Math.max(4, Math.min(255, b));
      aData[idx + 3] = 255;

      // Roughness: dry cloth ~235 (very dark in shadow), grease ~95, fresh wet blood ~36 (sharp flashlight glint!)
      const clothRough = 236 - greaseMask * 125;
      const finalRough = Math.max(28, Math.min(248, clothRough * (1 - wetBlood) + 34 * wetBlood));
      rData[idx] = finalRough;
      rData[idx + 1] = finalRough;
      rData[idx + 2] = finalRough;
      rData[idx + 3] = 255;

      height[y * W + x] = folds * 0.48 + weave + grime * 0.25 + wetBlood * 0.22;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // Surgical stitch seams + dark jagged tears on coat
  albedoCtx.strokeStyle = 'rgba(14, 10, 10, 0.85)';
  roughCtx.strokeStyle = 'rgb(165, 165, 165)';
  for (let s = 0; s < 5; s++) {
    const sx = 64 + s * 96 + (rng() - 0.5) * 16;
    albedoCtx.lineWidth = 2.4;
    albedoCtx.beginPath();
    albedoCtx.moveTo(sx, 24);
    albedoCtx.lineTo(sx + (rng() - 0.5) * 18, H - 24);
    albedoCtx.stroke();

    albedoCtx.lineWidth = 1.6;
    for (let sy = 36; sy < H - 30; sy += 22) {
      albedoCtx.beginPath();
      albedoCtx.moveTo(sx - 9, sy);
      albedoCtx.lineTo(sx + 9, sy + (rng() - 0.5) * 5);
      albedoCtx.stroke();
    }
  }

  // Glossy blood handprint / claw streaks so flashlight catches eerie red smears
  for (let i = 0; i < 10; i++) {
    const bx = 40 + rng() * (W - 80);
    const by = 40 + rng() * (H - 120);
    const len = 35 + rng() * 90;
    albedoCtx.strokeStyle = 'rgba(110, 8, 12, 0.82)';
    albedoCtx.lineWidth = 3 + rng() * 4;
    albedoCtx.beginPath();
    albedoCtx.moveTo(bx, by);
    albedoCtx.lineTo(bx + (rng() - 0.5) * 14, by + len);
    albedoCtx.stroke();

    roughCtx.strokeStyle = 'rgb(30, 30, 30)';
    roughCtx.lineWidth = 4 + rng() * 4;
    roughCtx.beginPath();
    roughCtx.moveTo(bx, by);
    roughCtx.lineTo(bx + (rng() - 0.5) * 14, by + len);
    roughCtx.stroke();
  }

  applyRetroQuantizeDither(albedoCtx, W, H, { ditherStrength: 6, levels: 32 });
  const normalCanvas = buildNormalMapFromHeight(height, W, H, 3.1);

  await saveCanvas('retro_doctor_coat.png', albedoCanvas);
  await saveCanvas('retro_doctor_coat_roughness.png', roughCanvas);
  await saveCanvas('retro_doctor_coat_normal.png', normalCanvas);
}

async function generateDoctorSkinTextures() {
  const W = 512;
  const H = 512;
  const rng = makeRng(199777);

  const albedoCanvas = new Canvas(W, H);
  const albedoCtx = albedoCanvas.getContext('2d');
  const albedoImg = albedoCtx.createImageData(W, H);
  const aData = albedoImg.data;

  const roughCanvas = new Canvas(W, H);
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(W, H);
  const rData = roughImg.data;

  const height = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;

      const mottle = tileFbm(u, v, 8, 4, 1409);
      const pores = tileFbm(u, v, 32, 2, 1423);
      const veinField = Math.abs(tileFbm(u, v, 10, 4, 1447) - 0.5);
      const vein = Math.max(0, 1 - veinField * 26);
      const bruise = Math.max(0, tileFbm(u, v, 5, 3, 1471) - 0.54) * 2.1;
      const sweat = Math.max(0, tileFbm(u, v, 6, 3, 1489) - 0.45) * 1.9;

      let r = 104 + (mottle - 0.5) * 32 + (pores - 0.5) * 12 - bruise * 38 - vein * 34;
      let g = 102 + (mottle - 0.5) * 30 + (pores - 0.5) * 12 - bruise * 46 - vein * 42;
      let b = 92 + (mottle - 0.5) * 26 + (pores - 0.5) * 10 - bruise * 30 - vein * 18;

      aData[idx] = Math.max(10, Math.min(255, r));
      aData[idx + 1] = Math.max(10, Math.min(255, g));
      aData[idx + 2] = Math.max(10, Math.min(255, b));
      aData[idx + 3] = 255;

      // Cold clammy sheen across skin (52..155) so cheekbones/scars glint in flashlight beam
      const roughVal = Math.max(44, Math.min(205, 168 - sweat * 98 - vein * 28));
      rData[idx] = roughVal;
      rData[idx + 1] = roughVal;
      rData[idx + 2] = roughVal;
      rData[idx + 3] = 255;

      height[y * W + x] = mottle * 0.5 + pores * 0.25 + vein * 0.25;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // Necrotic suture scars & metallic surgical staples
  for (let i = 0; i < 6; i++) {
    let x1 = 48 + rng() * (W - 96);
    let y1 = 48 + rng() * (H - 96);
    const angle = (rng() - 0.5) * 1.6;
    const len = 70 + rng() * 110;
    const x2 = x1 + Math.cos(angle) * len;
    const y2 = y1 + Math.sin(angle) * len;

    albedoCtx.strokeStyle = 'rgba(48, 4, 8, 0.88)';
    albedoCtx.lineWidth = 4.2;
    albedoCtx.beginPath();
    albedoCtx.moveTo(x1, y1);
    albedoCtx.lineTo(x2, y2);
    albedoCtx.stroke();

    roughCtx.strokeStyle = 'rgb(38, 38, 38)';
    roughCtx.lineWidth = 5;
    roughCtx.beginPath();
    roughCtx.moveTo(x1, y1);
    roughCtx.lineTo(x2, y2);
    roughCtx.stroke();

    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    const steps = 6;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      albedoCtx.strokeStyle = '#9ca3af';
      albedoCtx.lineWidth = 2;
      albedoCtx.beginPath();
      albedoCtx.moveTo(sx - nx * 7, sy - ny * 7);
      albedoCtx.lineTo(sx + nx * 7, sy + ny * 7);
      albedoCtx.stroke();

      roughCtx.strokeStyle = 'rgb(28, 28, 28)';
      roughCtx.lineWidth = 2.5;
      roughCtx.beginPath();
      roughCtx.moveTo(sx - nx * 7, sy - ny * 7);
      roughCtx.lineTo(sx + nx * 7, sy + ny * 7);
      roughCtx.stroke();
    }
  }

  applyRetroQuantizeDither(albedoCtx, W, H, { ditherStrength: 5, levels: 32 });
  const normalCanvas = buildNormalMapFromHeight(height, W, H, 2.5);

  await saveCanvas('retro_doctor_skin.png', albedoCanvas);
  await saveCanvas('retro_doctor_skin_roughness.png', roughCanvas);
  await saveCanvas('retro_doctor_skin_normal.png', normalCanvas);
}

function drawDeadboltIconCanvas(size) {
  const canvas = new Canvas(size, size);
  const ctx = canvas.getContext('2d');

  // Dark asylum steel vignette backdrop
  const bgGrad = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.08, size * 0.5, size * 0.5, size * 0.72);
  bgGrad.addColorStop(0, '#1c1114');
  bgGrad.addColorStop(0.58, '#0b0e0d');
  bgGrad.addColorStop(1, '#030404');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  const u = size / 64;

  // Outer rusted steel rim
  ctx.strokeStyle = '#3f4a46';
  ctx.lineWidth = Math.max(1.5, 3 * u);
  ctx.strokeRect(2.5 * u, 2.5 * u, size - 5 * u, size - 5 * u);

  // Heavy padlock shackle arch
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.max(2, 6 * u);
  ctx.beginPath();
  ctx.arc(32 * u, 24 * u, 13 * u, Math.PI, 0);
  ctx.lineTo(45 * u, 30 * u);
  ctx.moveTo(19 * u, 24 * u);
  ctx.lineTo(19 * u, 30 * u);
  ctx.stroke();

  // Padlock heavy iron body
  ctx.fillStyle = '#181c1b';
  ctx.fillRect(13 * u, 28 * u, 38 * u, 26 * u);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = Math.max(1.2, 2.2 * u);
  ctx.strokeRect(13 * u, 28 * u, 38 * u, 26 * u);

  // Horizontal deadbolt slide bar
  ctx.fillStyle = '#475569';
  ctx.fillRect(8 * u, 37 * u, 48 * u, 6 * u);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(46 * u, 37 * u, 10 * u, 6 * u);

  // Glowing crimson keyhole / staring eye core
  const glow = ctx.createRadialGradient(32 * u, 40 * u, 1 * u, 32 * u, 40 * u, 12 * u);
  glow.addColorStop(0, 'rgba(255, 64, 64, 0.95)');
  glow.addColorStop(0.45, 'rgba(220, 38, 38, 0.65)');
  glow.addColorStop(1, 'rgba(127, 29, 29, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(32 * u, 40 * u, 12 * u, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(32 * u, 39 * u, 4.3 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(29.5 * u, 40 * u);
  ctx.lineTo(34.5 * u, 40 * u);
  ctx.lineTo(35.8 * u, 50 * u);
  ctx.lineTo(28.2 * u, 50 * u);
  ctx.closePath();
  ctx.fill();

  // Slit pupil highlight
  ctx.fillStyle = '#090202';
  ctx.fillRect(31.2 * u, 36.2 * u, 1.6 * u, 5.6 * u);

  return canvas;
}

async function generateFaviconIco() {
  const sizes = [16, 32, 48, 64];
  const pngBuffers = [];
  for (const s of sizes) {
    const c = drawDeadboltIconCanvas(s);
    pngBuffers.push({ size: s, buf: await c.toBuffer('png') });
  }

  // Build standard multi-resolution ICO container with PNG payloads
  const headerSize = 6;
  const entrySize = 16;
  const dirSize = headerSize + entrySize * pngBuffers.length;
  const totalBytes = dirSize + pngBuffers.reduce((acc, p) => acc + p.buf.length, 0);
  const ico = Buffer.alloc(totalBytes);

  ico.writeUInt16LE(0, 0); // reserved
  ico.writeUInt16LE(1, 2); // type = 1 (ICO)
  ico.writeUInt16LE(pngBuffers.length, 4);

  let offset = dirSize;
  for (let i = 0; i < pngBuffers.length; i++) {
    const { size, buf } = pngBuffers[i];
    const ePos = headerSize + i * entrySize;
    ico.writeUInt8(size >= 256 ? 0 : size, ePos);
    ico.writeUInt8(size >= 256 ? 0 : size, ePos + 1);
    ico.writeUInt8(0, ePos + 2); // color palette
    ico.writeUInt8(0, ePos + 3); // reserved
    ico.writeUInt16LE(1, ePos + 4); // color planes
    ico.writeUInt16LE(32, ePos + 6); // bits per pixel
    ico.writeUInt32LE(buf.length, ePos + 8);
    ico.writeUInt32LE(offset, ePos + 12);
    buf.copy(ico, offset);
    offset += buf.length;
  }

  const publicDir = path.resolve(process.cwd(), 'public');
  await fs.mkdir(publicDir, { recursive: true });
  await fs.writeFile(path.join(publicDir, 'favicon.ico'), ico);
  console.log(`Generated public/favicon.ico (${sizes.join('/')}px, ${ico.length} bytes)`);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await Promise.all([
    generateUpperFloor(),
    generateUpperWall(),
    generateCeiling(),
    generateBasementFloor(),
    generateBasementWall(),
    generateLocker(),
    generateWoodCabinet(),
    generateDrawerFront(),
    generateDoor(),
    generatePlank(),
    generateBloodDecal(),
    generateHospitalMapTexture(),
    generateDoctorCoatTextures(),
    generateDoctorSkinTextures(),
    generateFaviconIco(),
  ]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
