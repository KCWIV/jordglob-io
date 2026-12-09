/**
 * jordglob.io — Ultra-Lightweight 3D Biome Voxel Globe
 * Performance optimizations:
 * - Pre-baked 12x12 pixel-art block sprites (1 drawImage per voxel, zero strokeRect)
 * - Zero per-frame object allocations & early back-face culling before sorting
 * - Crisp 1x pixel-art canvas (4x fewer pixels than Retina, sharper blocky look)
 * - Adaptive frame rate: 60fps during drag/sparks, 30fps gentle idle spin
 * - Automatically pauses completely when browser tab is hidden
 */

function createBlockSprite(top, side, dark, speckle, overhang = false) {
  const c = document.createElement('canvas');
  c.width = 12;
  c.height = 12;
  const g = c.getContext('2d');

  // Outer crisp dark border baked in
  g.fillStyle = 'rgba(0,0,0,0.32)';
  g.fillRect(0, 0, 12, 12);

  // Main block body
  g.fillStyle = side;
  g.fillRect(1, 1, 10, 10);

  // Subtle pixel texture speckles
  g.fillStyle = speckle;
  g.fillRect(3, 6, 2, 2);
  g.fillRect(8, 7, 2, 1);
  g.fillRect(5, 8, 1, 2);

  // Top cap
  g.fillStyle = top;
  g.fillRect(1, 1, 10, 4);

  // Classic Minecraft-style jagged grass/snow overhang pixels
  if (overhang) {
    g.fillRect(2, 5, 2, 1);
    g.fillRect(6, 5, 3, 1);
    g.fillRect(10, 5, 1, 1);
  }

  // Bottom shade
  g.fillStyle = dark;
  g.fillRect(1, 9, 10, 2);

  return c;
}

function createCloudSprite() {
  const c = document.createElement('canvas');
  c.width = 12;
  c.height = 12;
  const g = c.getContext('2d');
  g.fillStyle = '#e2e8f0';
  g.fillRect(0, 0, 12, 12);
  g.fillStyle = '#ffffff';
  g.fillRect(1, 1, 10, 8);
  g.fillStyle = '#cbd5e1';
  g.fillRect(1, 9, 10, 2);
  return c;
}

const SPRITES = {
  grass:      createBlockSprite('#65cc41', '#8b5e34', '#5c3c1e', '#734b28', true),
  ocean:      createBlockSprite('#38bdf8', '#2563eb', '#1e40af', '#60a5fa', false),
  sand:       createBlockSprite('#fef08a', '#eab308', '#a16207', '#ca8a04', false),
  snow:       createBlockSprite('#ffffff', '#e2e8f0', '#94a3b8', '#f1f5f9', true),
  spruce:     createBlockSprite('#f8fafc', '#166534', '#14532d', '#15803d', true),
  ice:        createBlockSprite('#bae6fd', '#38bdf8', '#0369a1', '#7dd3fc', false),
  netherrack: createBlockSprite('#b91c1c', '#7f1d1d', '#450a0a', '#991b1b', false),
  lava:       createBlockSprite('#fde047', '#ea580c', '#9a3412', '#fb923c', false),
  glowstone:  createBlockSprite('#fef9c3', '#eab308', '#854d0e', '#fde047', false),
  beacon:     createBlockSprite('#fef9c3', '#facc15', '#a16207', '#fde047', false),
  cloud:      createCloudSprite()
};

export class VoxelGlobe {
  constructor(canvas, { onTap } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.onTap = onTap || (() => {});

    this.biome = 'overworld';
    this.voxels = [];
    this.visibleBuffer = [];
    this.particles = [];
    this.popups = [];

    this.rotY = 0.35;
    this.rotX = 0.28;
    this.velY = 0.009;
    this.dragging = false;
    this.dragDist = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.lastFrameTime = 0;
    this.rafId = null;

    this.width = 320;
    this.height = 320;

    this.buildBiome('overworld');
    this.bindEvents();
    this.resize();

    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.rafId) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
      } else if (!this.rafId) {
        this.lastFrameTime = performance.now();
        this.rafId = requestAnimationFrame((t) => this.loop(t));
      }
    });

    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  buildBiome(biome) {
    this.biome = biome;
    this.voxels = [];
    const R = 4.9;

    for (let x = -5; x <= 5; x++) {
      for (let y = -5; y <= 5; y++) {
        for (let z = -5; z <= 5; z++) {
          const dist = Math.sqrt(x * x + y * y + z * z);
          if (dist < R - 0.78 || dist > R + 0.38) continue;

          const lat = y / R;
          const lon = Math.atan2(z, x);
          const n =
            Math.sin(lon * 2.1 + 0.5) * Math.cos(lat * 2.2) +
            0.5 * Math.sin(lon * 3.8 - lat * 2.9);

          let sprite;
          if (biome === 'nether') {
            sprite = n > 0.22 ? SPRITES.lava : n < -0.35 ? SPRITES.glowstone : SPRITES.netherrack;
          } else if (biome === 'snow') {
            if (n > 0.14) {
              sprite = n > 0.58 && Math.abs(lat) < 0.55 ? SPRITES.spruce : SPRITES.snow;
            } else {
              sprite = SPRITES.ice;
            }
          } else {
            if (Math.abs(lat) > 0.78) {
              sprite = SPRITES.snow;
            } else if (n > 0.12) {
              sprite = n > 0.62 && Math.abs(lat) < 0.35 ? SPRITES.sand : SPRITES.grass;
            } else {
              sprite = SPRITES.ocean;
            }
          }

          const isBeacon = x === 2 && y === -3 && z === 3;
          if (isBeacon) sprite = SPRITES.beacon;

          this.voxels.push({ x, y, z, px: 0, py: 0, pz: 0, sprite, isBeacon, isCloud: false });
        }
      }
    }

    if (biome !== 'nether') {
      const clouds = [
        [6.4, -1.5, 0], [6.4, -1.5, 1],
        [-6.2, 2.0, -1], [-6.2, 2.0, 0],
        [1.0, -6.2, 2], [2.0, -6.2, 2]
      ];
      clouds.forEach(([cx, cy, cz]) => {
        this.voxels.push({
          x: cx, y: cy, z: cz,
          px: 0, py: 0, pz: 0,
          sprite: SPRITES.cloud,
          isBeacon: false,
          isCloud: true
        });
      });
    }

    this.visibleBuffer = new Array(this.voxels.length);
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.dragDist = 0;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.dragDist += Math.hypot(dx, dy);
      this.rotY += dx * 0.012;
      this.rotX = Math.max(-1.05, Math.min(1.05, this.rotX + dy * 0.012));
      this.velY = Math.max(-0.08, Math.min(0.08, dx * 0.004));
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });

    this.canvas.addEventListener('pointerup', (e) => {
      this.dragging = false;
      if (this.dragDist < 10) {
        const rect = this.canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        this.spawnBurst(px, py);
        this.velY = (Math.random() > 0.5 ? 1 : -1) * 0.036;
        this.onTap();
      }
    });
  }

  spawnBurst(x, y, isLevelUp = false) {
    const palette =
      this.biome === 'nether'
        ? ['#fb923c', '#ef4444', '#fde047', '#991b1b']
        : this.biome === 'snow'
          ? ['#ffffff', '#7dd3fc', '#bae6fd', '#38bdf8']
          : ['#65cc41', '#8b5e34', '#38bdf8', '#facc15', '#80ff20'];

    const count = isLevelUp ? 16 : 9;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * (isLevelUp ? 8 : 5.5),
        vy: -2 - Math.random() * (isLevelUp ? 5.5 : 3.8),
        size: 6 + ((i * 2) % 5),
        color: palette[i % palette.length],
        life: 1
      });
    }

    this.popups.push({
      x,
      y: y - 10,
      text: isLevelUp ? 'LEVEL UP!' : '+1 XP',
      color: isLevelUp ? '#fef08a' : '#80ff20',
      life: 1
    });
  }

  celebrateCenter() {
    this.spawnBurst(this.width / 2, this.height / 2, true);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width) return;
    // Crisp 1x pixel-art resolution (4x faster than Retina, sharper voxel look)
    this.width = Math.round(rect.width);
    this.height = Math.round(rect.height);
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx.imageSmoothingEnabled = false;
  }

  draw(dtScale) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    if (!w || !h) return;

    if (!this.dragging) {
      this.rotY += this.velY * dtScale;
      this.velY += (0.0085 - this.velY) * Math.min(1, 0.05 * dtScale);
    }

    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = Math.min(w, h) * 0.068;
    const cosY = Math.cos(this.rotY);
    const sinY = Math.sin(this.rotY);
    const cosX = Math.cos(this.rotX);
    const sinX = Math.sin(this.rotX);

    // Zero-allocation transform + early back-face culling
    let visCount = 0;
    const voxels = this.voxels;
    const vis = this.visibleBuffer;

    for (let i = 0; i < voxels.length; i++) {
      const v = voxels[i];
      const x1 = v.x * cosY - v.z * sinY;
      const z1 = v.x * sinY + v.z * cosY;
      const y2 = v.y * cosX - z1 * sinX;
      const z2 = v.y * sinX + z1 * cosX;

      if (!v.isCloud && z2 < -2.2) continue;
      v.px = x1;
      v.py = y2;
      v.pz = z2;
      vis[visCount++] = v;
    }

    // Fast in-place insertion sort on only the visible subset (~110 items)
    for (let i = 1; i < visCount; i++) {
      const key = vis[i];
      const kz = key.pz;
      let j = i - 1;
      while (j >= 0 && vis[j].pz > kz) {
        vis[j + 1] = vis[j];
        j--;
      }
      vis[j + 1] = key;
    }

    // Single drawImage call per visible voxel!
    for (let i = 0; i < visCount; i++) {
      const p = vis[i];
      const persp = 18 / (18 - p.pz * 0.72);
      const sz = Math.round(scale * (p.isCloud ? 0.85 : 1.14) * persp);
      const half = sz >> 1;
      const sx = Math.round(cx + p.px * scale * persp) - half;
      const sy = Math.round(cy + p.py * scale * persp) - half;

      ctx.drawImage(p.sprite, sx, sy, sz, sz);

      if (p.isBeacon && p.pz > 0) {
        ctx.fillStyle = '#fffbeb';
        ctx.fillRect(sx + half - 2, sy - 5, 4, 5);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(sx + half - 1, sy - 7, 2, 3);
      }
    }

    // Block burst particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dtScale;
      pt.y += pt.vy * dtScale;
      pt.vy += 0.25 * dtScale;
      pt.life -= 0.028 * dtScale;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = pt.life;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x | 0, pt.y | 0, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating "+1 XP" pixel popups
    if (this.popups.length > 0) {
      ctx.font = 'bold 13px Silkscreen, monospace';
      ctx.textAlign = 'center';
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y -= 1.15 * dtScale;
        pop.life -= 0.024 * dtScale;
        if (pop.life <= 0) {
          this.popups.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = pop.life;
        ctx.fillStyle = '#0f172a';
        ctx.fillText(pop.text, (pop.x + 2) | 0, (pop.y + 2) | 0);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x | 0, pop.y | 0);
      }
      ctx.globalAlpha = 1;
    }
  }

  loop(now) {
    this.rafId = requestAnimationFrame((t) => this.loop(t));

    const isActive = this.dragging || this.particles.length > 0 || this.popups.length > 0;
    const minInterval = isActive ? 16 : 33; // 60fps interactive, 30fps gentle idle
    const elapsed = now - this.lastFrameTime;

    if (elapsed < minInterval) return;
    this.lastFrameTime = now;

    // Normalize physics step to 60fps units (clamped to avoid huge jumps)
    const dtScale = Math.min(elapsed / 16.67, 2.5);
    this.draw(dtScale);
  }
}
