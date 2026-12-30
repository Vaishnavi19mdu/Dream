import * as THREE from 'three';

/**
 * Deterministic PRNG for procedural building placement and facade textures
 * so the skyline remains identical across reloads.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export type FacadeVariant = 'glass' | 'artdeco' | 'residential' | 'warehouse';

export interface BuildingTextureSet {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates rich, architecturally articulated NYC facade texture sets
 * (albedo, warm golden-hour interior emissive, specular roughness mask, and
 * pilaster/spandrel/recess bump map so grazing sunlight carves real surface depth).
 */
export function createFacadeTextureSet(
  variant: FacadeVariant,
  seed: number
): BuildingTextureSet {
  const rand = createSeededRandom(seed);
  const width = 512;
  const height = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const aCtx = albedoCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = width;
  emissiveCanvas.height = height;
  const eCtx = emissiveCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base masonry / curtain-wall structural tone
  if (variant === 'glass') {
    aCtx.fillStyle = '#334556';
    rCtx.fillStyle = '#686868';
    bCtx.fillStyle = '#a4a4a4';
  } else if (variant === 'artdeco') {
    aCtx.fillStyle = '#a89782';
    rCtx.fillStyle = '#dcdcdc';
    bCtx.fillStyle = '#cbcbcb';
  } else if (variant === 'warehouse') {
    aCtx.fillStyle = '#845240';
    rCtx.fillStyle = '#e4e4e4';
    bCtx.fillStyle = '#c8c8c8';
  } else {
    aCtx.fillStyle = '#927360';
    rCtx.fillStyle = '#dcdcdc';
    bCtx.fillStyle = '#c4c4c4';
  }
  aCtx.fillRect(0, 0, width, height);
  rCtx.fillRect(0, 0, width, height);
  bCtx.fillRect(0, 0, width, height);

  // Subtle horizontal brick/masonry coursing texture on non-glass facades
  if (variant === 'warehouse' || variant === 'residential' || variant === 'artdeco') {
    for (let y = 0; y < height; y += 6) {
      const shade = 0.04 + rand() * 0.06;
      aCtx.fillStyle = rand() < 0.5 ? `rgba(28, 18, 14, ${shade})` : `rgba(224, 204, 182, ${shade * 0.7})`;
      aCtx.fillRect(0, y, width, 2);
      bCtx.fillStyle = 'rgba(110, 110, 110, 0.25)';
      bCtx.fillRect(0, y, width, 1);
    }
  }

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, width, height);

  // Subtle vertical weathering & masonry color streaks so facades never look flat
  const streakCount = variant === 'glass' ? 28 : 48;
  for (let s = 0; s < streakCount; s++) {
    const sx = rand() * width;
    const sw = 4 + rand() * 18;
    const alpha = 0.03 + rand() * 0.06;
    aCtx.fillStyle = rand() < 0.5 ? `rgba(18, 20, 26, ${alpha})` : `rgba(218, 196, 168, ${alpha})`;
    aCtx.fillRect(sx, 0, sw, height);
  }

  const cols =
    variant === 'glass' ? 16 : variant === 'artdeco' ? 10 : variant === 'warehouse' ? 8 : 12;
  const rows =
    variant === 'glass' ? 44 : variant === 'artdeco' ? 32 : variant === 'warehouse' ? 18 : 28;
  const cellW = width / cols;
  const cellH = height / rows;
  const padX =
    variant === 'glass' ? 2.4 : variant === 'artdeco' ? 7.5 : variant === 'warehouse' ? 9.5 : 6.0;
  const padY =
    variant === 'glass' ? 4.2 : variant === 'artdeco' ? 6.0 : variant === 'warehouse' ? 8.5 : 5.8;

  // Vertical structural pilasters / stone piers between window bays
  for (let c = 0; c <= cols; c++) {
    const px = c * cellW;
    const isMajorPier =
      variant === 'artdeco' ? c % 2 === 0 : variant === 'warehouse' ? c % 2 === 0 : c % 4 === 0;
    const pierW = isMajorPier ? (variant === 'glass' ? 5.5 : 10.5) : variant === 'glass' ? 2.6 : 5.0;
    aCtx.fillStyle = isMajorPier
      ? variant === 'glass'
        ? '#3f4f61'
        : variant === 'artdeco'
          ? '#ab977f'
          : variant === 'warehouse'
            ? '#845946'
            : '#8d715f'
      : 'rgba(20, 20, 24, 0.24)';
    aCtx.fillRect(px - pierW * 0.5, 0, pierW, height);

    bCtx.fillStyle = isMajorPier ? '#f2f2f2' : '#d2d2d2';
    bCtx.fillRect(px - pierW * 0.5, 0, pierW, height);
  }

  for (let r = 0; r < rows; r++) {
    const ry = r * cellH;
    const isGround = r >= rows - 2;
    const isMechFloor =
      (variant === 'glass' && r > 2 && r % 14 === 0) ||
      (variant === 'artdeco' && r > 2 && r % 12 === 0);
    const isBeltCourse =
      r > 0 &&
      ((variant === 'artdeco' && r % 8 === 0) ||
        (variant === 'residential' && r % 7 === 0) ||
        (variant === 'warehouse' && r % 6 === 0));
    const isTopCornice = r === 0 && variant !== 'glass';

    // Horizontal office/suite lighting coherence (looks far more realistic than random confetti)
    const floorLitBias = isGround
      ? 0.34
      : isMechFloor
        ? 0.0
        : variant === 'glass'
          ? 0.09 + (r % 5 === 0 ? 0.16 : rand() * 0.14)
          : 0.07 + rand() * 0.11;

    // Subtle warm sunlit horizontal spandrel & lintel band
    if (isBeltCourse || isTopCornice) {
      const bandH = isTopCornice ? 12 : 7;
      aCtx.fillStyle = variant === 'artdeco' ? '#b8a388' : '#55443a';
      aCtx.fillRect(0, ry - 2, width, bandH);
      bCtx.fillStyle = '#ffffff';
      bCtx.fillRect(0, ry - 2, width, bandH);
      rCtx.fillStyle = '#ececec';
      rCtx.fillRect(0, ry - 2, width, bandH);
    }

    // Track lit suite streaks so adjacent windows occasionally illuminate together like real offices
    let suiteLit = false;

    for (let c = 0; c < cols; c++) {
      const x = c * cellW + padX;
      const y = ry + padY;
      const w = cellW - padX * 2;
      const h = cellH - padY * 2;

      if (isMechFloor) {
        aCtx.fillStyle = '#20262e';
        aCtx.fillRect(x, y, w, h);
        rCtx.fillStyle = '#b4b4b4';
        rCtx.fillRect(x, y, w, h);
        bCtx.fillStyle = '#505050';
        bCtx.fillRect(x, y, w, h);
        // Fine louver slats
        aCtx.fillStyle = 'rgba(110, 120, 132, 0.32)';
        for (let lv = y + 2; lv < y + h - 1; lv += 3) {
          aCtx.fillRect(x, lv, w, 1);
        }
        continue;
      }

      // Recessed window opening in bump map + deep outer frame shadow
      bCtx.fillStyle = '#242424';
      bCtx.fillRect(x, y, w, h);

      // Dark outer perimeter frame inset giving authentic recessed depth
      aCtx.fillStyle = 'rgba(14, 16, 22, 0.62)';
      aCtx.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);

      // Pronounced stone lintel & window sill relief
      bCtx.fillStyle = '#f5f5f5';
      bCtx.fillRect(x - 2.2, y + h, w + 4.4, 3.0);
      bCtx.fillRect(x - 1.8, y - 2.4, w + 3.6, 2.2);
      aCtx.fillStyle = variant === 'glass' ? 'rgba(182, 194, 206, 0.42)' : 'rgba(218, 206, 188, 0.64)';
      aCtx.fillRect(x - 2.0, y + h, w + 4.0, 2.6);
      if (variant !== 'glass') {
        aCtx.fillStyle = 'rgba(202, 188, 170, 0.45)';
        aCtx.fillRect(x - 1.6, y - 2.2, w + 3.2, 1.8);
      }

      // Glass tint variation with subtle sunset-sky reflection shift toward upper floors
      const heightFactor = 1.0 - r / rows;
      const shade = rand();
      if (variant === 'glass') {
        const red = Math.floor(46 + shade * 32 + heightFactor * 26);
        const green = Math.floor(58 + shade * 32 + heightFactor * 16);
        const blue = Math.floor(74 + shade * 36 + heightFactor * 14);
        aCtx.fillStyle = `rgb(${red},${green},${blue})`;
        const rVal = 16 + Math.floor(shade * 20);
        rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      } else {
        const red = Math.floor(40 + shade * 24 + heightFactor * 18);
        const green = Math.floor(42 + shade * 24 + heightFactor * 12);
        const blue = Math.floor(52 + shade * 28 + heightFactor * 10);
        aCtx.fillStyle = `rgb(${red},${green},${blue})`;
        const rVal = 28 + Math.floor(shade * 24);
        rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      }

      if (variant === 'warehouse' && !isGround) {
        // Arched industrial loft window silhouette
        const archR = w * 0.5;
        aCtx.beginPath();
        aCtx.moveTo(x, y + h);
        aCtx.lineTo(x, y + archR * 0.65);
        aCtx.quadraticCurveTo(x + archR, y - archR * 0.35, x + w, y + archR * 0.65);
        aCtx.lineTo(x + w, y + h);
        aCtx.closePath();
        aCtx.fill();
        rCtx.fillRect(x, y + 2, w, h - 2);
      } else {
        aCtx.fillRect(x, y, w, h);
        rCtx.fillRect(x, y, w, h);
      }

      // Fine interior mullion division lines for crisp close-up realism
      aCtx.fillStyle = 'rgba(20, 24, 30, 0.35)';
      if (variant === 'warehouse' || variant === 'residential') {
        aCtx.fillRect(x + w * 0.5 - 0.5, y, 1.0, h);
        aCtx.fillRect(x, y + h * 0.5 - 0.5, w, 1.0);
      } else {
        aCtx.fillRect(x + w * 0.5 - 0.4, y, 0.8, h);
      }

      // Realistic coherent window illumination (clusters of warm interior amber & soft cream-white)
      if (variant === 'glass') {
        if (rand() < 0.24) suiteLit = rand() < floorLitBias;
      } else {
        suiteLit = rand() < floorLitBias;
      }

      if (suiteLit) {
        const isWarm = rand() < 0.64;
        const dim = 0.42 + rand() * 0.4;
        const lr = Math.floor((isWarm ? 234 : 210) * dim);
        const lg = Math.floor((isWarm ? 204 : 212) * dim);
        const lb = Math.floor((isWarm ? 156 : 218) * dim);
        eCtx.fillStyle = `rgb(${lr},${lg},${lb})`;
        // Slightly inset lit pane so window mullions stay visible over glowing interiors
        eCtx.fillRect(x + 1, y + 1.2, w - 2, h - 2.4);
      }
    }

    // Subtle horizontal shadow groove under each spandrel
    aCtx.fillStyle = 'rgba(14, 16, 22, 0.28)';
    aCtx.fillRect(0, ry + cellH - 1.5, width, 1.8);
  }

  // Subtle darker base weathering along street level
  const baseGrad = aCtx.createLinearGradient(0, height * 0.88, 0, height);
  baseGrad.addColorStop(0, 'rgba(16, 16, 20, 0)');
  baseGrad.addColorStop(1, 'rgba(14, 14, 18, 0.42)');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, height * 0.88, width, height * 0.12);

  const configure = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };

  const albedo = configure(albedoCanvas, true);
  const emissive = configure(emissiveCanvas, true);
  const roughness = configure(roughCanvas, false);
  const bump = configure(bumpCanvas, false);

  return {
    albedo,
    emissive,
    roughness,
    bump,
    dispose: () => {
      albedo.dispose();
      emissive.dispose();
      roughness.dispose();
      bump.dispose();
    },
  };
}

/**
 * Generates a subtle granite/concrete seawall texture for bridge abutments and embankments.
 */
export function createStoneTexture(seed = 77): THREE.CanvasTexture {
  const rand = createSeededRandom(seed);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5a5249';
  ctx.fillRect(0, 0, size, size);

  const courses = 8;
  const ch = size / courses;
  for (let r = 0; r < courses; r++) {
    const offset = (r % 2) * 24;
    const cols = 4;
    const cw = size / cols;
    for (let c = -1; c <= cols; c++) {
      const tone = 78 + Math.floor(rand() * 28);
      const warm = Math.floor(rand() * 14);
      ctx.fillStyle = `rgb(${tone + warm},${tone + Math.floor(warm * 0.55)},${tone - 6})`;
      ctx.fillRect(c * cw + offset + 1, r * ch + 1, cw - 2, ch - 2);
    }
  }

  // Slight dark waterline weathering gradient
  const grad = ctx.createLinearGradient(0, size * 0.55, 0, size);
  grad.addColorStop(0, 'rgba(18, 24, 28, 0)');
  grad.addColorStop(1, 'rgba(12, 20, 26, 0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, size * 0.55, size, size * 0.45);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an urban city block ground texture with weathered dark slate asphalt avenues,
 * warm stone sidewalks, crosswalk ticks, subtle inner courtyards, and soft streetlamp pools
 * so elevated rooftop views feel like a real dense NYC street grid rather than a flat brown slab.
 */
export function createCityGridTexture(seed = 505): THREE.CanvasTexture {
  const rand = createSeededRandom(seed);
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Weathered mid-slate asphalt avenue bed (raised concrete city blocks sit cleanly on top)
  ctx.fillStyle = '#3f454e';
  ctx.fillRect(0, 0, size, size);

  const blocks = 4;
  const step = size / blocks;
  const roadW = 28;

  // Fine asphalt grain
  for (let i = 0; i < 650; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const tone = 52 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgba(${tone},${tone + 2},${tone + 5},0.35)`;
    ctx.fillRect(gx, gy, 3, 3);
  }

  for (let gy = 0; gy < blocks; gy++) {
    for (let gx = 0; gx < blocks; gx++) {
      const bx = gx * step + roadW * 0.5;
      const by = gy * step + roadW * 0.5;
      const bw = step - roadW;
      const bh = step - roadW;

      // Subtle asphalt wear rim along curbs
      ctx.fillStyle = 'rgba(30, 34, 40, 0.45)';
      ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);

      // Warm concrete/granite sidewalk footprint beneath raised 3D block slabs
      const swTone = 108 + Math.floor(rand() * 18);
      ctx.fillStyle = `rgb(${swTone + 4},${swTone + 2},${swTone})`;
      ctx.fillRect(bx, by, bw, bh);

      // Inner alley/courtyard service paving
      const inset = 9;
      const inner = 78 + Math.floor(rand() * 18);
      ctx.fillStyle = `rgb(${inner + 3},${inner + 2},${inner + 4})`;
      ctx.fillRect(bx + inset, by + inset, bw - inset * 2, bh - inset * 2);

      // Occasional landscaped courtyard patch
      if (rand() < 0.28) {
        ctx.fillStyle = 'rgba(64, 90, 64, 0.72)';
        ctx.fillRect(bx + inset + 5, by + inset + 5, bw - inset * 2 - 10, bh - inset * 2 - 10);
      }

      // Warm corner streetlamp pool
      if (rand() < 0.45) {
        const g = ctx.createRadialGradient(bx + 1, by + 1, 1, bx + 1, by + 1, 15);
        g.addColorStop(0, 'rgba(232, 192, 138, 0.28)');
        g.addColorStop(1, 'rgba(232, 192, 138, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx + 1, by + 1, 15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Crisp avenue lane dividers & crosswalk stripes
  ctx.strokeStyle = 'rgba(210, 206, 196, 0.32)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([8, 10]);
  for (let i = 0; i < blocks; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(220, 216, 206, 0.30)';
  for (let i = 0; i < blocks; i++) {
    const p = i * step;
    for (let j = 0; j < blocks; j++) {
      const q = j * step;
      for (let s = -9; s <= 9; s += 4.5) {
        ctx.fillRect(p + s - 1, q + 13, 2.2, 7);
        ctx.fillRect(p + 13, q + s - 1, 7, 2.2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a realistic zebra-striped crosswalk texture blended over dark weathered asphalt
 * so street crossings receive scene shadows instead of glowing solid white from rooftop views.
 */
export function createCrosswalkTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(182, 178, 170, 0.72)';
  const stripes = 8;
  const step = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(i * step + 5, 8, step - 12, h - 16);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
