/**
 * jordglob.io — Interactive 3D Biome Voxel Globe
 * Supports Overworld, Nether, and Snowy Tundra biomes, drag-to-spin physics,
 * tap-to-mine block particles, and floating "+1 XP" popups.
 */

export class VoxelGlobe {
  constructor(canvas, { onTap } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onTap = onTap || (() => {});

    this.biome = 'overworld';
    this.voxels = [];
    this.particles = [];
    this.popups = [];

    this.rotY = 0.35;
    this.rotX = 0.28;
    this.velY = 0.0075;
    this.dragging = false;
    this.dragDist = 0;
    this.lastX = 0;
    this.lastY = 0;

    this.buildBiome('overworld');
    this.bindEvents();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.animate();
  }

  buildBiome(biome) {
    this.biome = biome;
    this.voxels = [];
    const R = 5.4;

    for (let x = -5; x <= 5; x++) {
      for (let y = -5; y <= 5; y++) {
        for (let z = -5; z <= 5; z++) {
          const dist = Math.sqrt(x * x + y * y + z * z);
          if (dist < R - 0.9 || dist > R + 0.42) continue;

          const lat = y / R;
          const lon = Math.atan2(z, x);
          const n =
            Math.sin(lon * 2.1 + 0.5) * Math.cos(lat * 2.2) +
            0.5 * Math.sin(lon * 3.8 - lat * 2.9);

          let top, side, dark;

          if (biome === 'nether') {
            if (n > 0.22) {
              top = '#fb923c'; side = '#ea580c'; dark = '#9a3412'; // lava
            } else if (n < -0.35) {
              top = '#fde047'; side = '#ca8a04'; dark = '#713f12'; // glowstone
            } else {
              top = '#991b1b'; side = '#7f1d1d'; dark = '#450a0a'; // netherrack
            }
          } else if (biome === 'snow') {
            if (n > 0.14) {
              if (n > 0.58 && Math.abs(lat) < 0.55) {
                top = '#e2e8f0'; side = '#166534'; dark = '#14532d'; // snowy spruce
              } else {
                top = '#ffffff'; side = '#e2e8f0'; dark = '#94a3b8'; // snow block
              }
            } else {
              top = '#7dd3fc'; side = '#38bdf8'; dark = '#0369a1'; // packed ice
            }
          } else {
            // Overworld: grass-topped dirt, azure water, sandy beach, polar snow
            if (Math.abs(lat) > 0.78) {
              top = '#ffffff'; side = '#e2e8f0'; dark = '#94a3b8';
            } else if (n > 0.12) {
              if (n > 0.62 && Math.abs(lat) < 0.35) {
                top = '#fde68a'; side = '#eab308'; dark = '#a16207';
              } else {
                top = '#65cc41'; side = '#8b5e34'; dark = '#5c3c1e';
              }
            } else {
              top = '#38bdf8'; side = '#2563eb'; dark = '#1e40af';
            }
          }

          // Golden Stockholm beacon voxel
          const isBeacon = x === 2 && y === -3 && z === 4;
          if (isBeacon) {
            top = '#fef08a';
            side = '#facc15';
            dark = '#a16207';
          }

          this.voxels.push({ x, y, z, top, side, dark, isBeacon, isCloud: false });
        }
      }
    }

    // Orbiting blocky pixel clouds (Overworld & Snow)
    if (biome !== 'nether') {
      const clouds = [
        [7.1, -1.6, 0], [7.1, -1.6, 1], [7.1, -1.6, 2],
        [-6.8, 2.2, -2], [-6.8, 2.2, -1],
        [1.0, -6.9, 2], [2.0, -6.9, 2]
      ];
      clouds.forEach(([cx, cy, cz]) => {
        this.voxels.push({
          x: cx, y: cy, z: cz,
          top: '#ffffff', side: '#f1f5f9', dark: '#cbd5e1',
          isBeacon: false, isCloud: true
        });
      });
    }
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
      // Treat gentle clicks / short taps as mining a spark!
      if (this.dragDist < 10) {
        const rect = this.canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        this.spawnBurst(px, py);
        this.velY = (Math.random() > 0.5 ? 1 : -1) * 0.032;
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

    const count = isLevelUp ? 22 : 12;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * (isLevelUp ? 9 : 6),
        vy: -2 - Math.random() * (isLevelUp ? 6 : 4.2),
        size: 6 + Math.random() * 6,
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
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.spawnBurst(w / 2, h / 2, true);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;

    if (!this.dragging) {
      this.rotY += this.velY;
      // Gently ease back toward steady idle rotation
      this.velY += (0.007 - this.velY) * 0.04;
    }

    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const scale = Math.min(w, h) * 0.062;
    const cosY = Math.cos(this.rotY);
    const sinY = Math.sin(this.rotY);
    const cosX = Math.cos(this.rotX);
    const sinX = Math.sin(this.rotX);

    const projected = this.voxels.map((v) => {
      const x1 = v.x * cosY - v.z * sinY;
      const z1 = v.x * sinY + v.z * cosY;
      const y2 = v.y * cosX - z1 * sinX;
      const z2 = v.y * sinX + z1 * cosX;
      return { ...v, px: x1, py: y2, pz: z2 };
    });

    projected.sort((a, b) => a.pz - b.pz);

    for (const p of projected) {
      if (!p.isCloud && p.pz < -3.6) continue;
      const persp = 18 / (18 - p.pz * 0.72);
      const sx = Math.round(cx + p.px * scale * persp);
      const sy = Math.round(cy + p.py * scale * persp);
      const sz = Math.round(scale * (p.isCloud ? 0.84 : 1.08) * persp);

      ctx.fillStyle = p.side;
      ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);

      ctx.fillStyle = p.top;
      ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, Math.max(3, sz * 0.34));

      ctx.fillStyle = p.dark;
      ctx.fillRect(sx - sz / 2, sy + sz * 0.24, sz, Math.max(2, sz * 0.26));

      ctx.strokeStyle = p.isCloud ? 'rgba(148,163,184,0.28)' : 'rgba(0,0,0,0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - sz / 2, sy - sz / 2, sz, sz);

      // Tiny animated torch flicker on Stockholm voxel
      if (p.isBeacon && p.pz > 0) {
        const flicker = Math.sin(Date.now() * 0.015) * 1.5;
        ctx.fillStyle = '#fffbeb';
        ctx.fillRect(sx - 2, sy - sz / 2 - 6 + flicker * 0.4, 4, 6);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(sx - 1, sy - sz / 2 - 8 + flicker * 0.6, 2, 3);
      }
    }

    // Block burst particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.24;
      pt.life -= 0.025;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = pt.life;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.strokeRect(pt.x, pt.y, pt.size, pt.size);
      ctx.globalAlpha = 1;
    }

    // Floating "+1 XP" pixel popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 1.1;
      pop.life -= 0.022;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = pop.life;
      ctx.font = 'bold 13px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(pop.text, pop.x + 2, pop.y + 2);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.globalAlpha = 1;
    }
  }

  animate() {
    this.draw();
    requestAnimationFrame(() => this.animate());
  }
}
