interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  rotation: number;
  vRot: number;
  shape: 'circle' | 'spark' | 'confetti';
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

const COLORS = [
  '#6366f1', // indigo
  '#a855f7', // violet
  '#10b981', // emerald
  '#f59e0b', // amber
  '#f43f5e', // rose
  '#38bdf8', // sky
];

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let rafId: number | null = null;
const particles: Particle[] = [];
const shockwaves: Shockwave[] = [];

function ensureCanvas(): CanvasRenderingContext2D | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.style.position = 'fixed';
    canvas.style.inset = '0';
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '9999';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  return ctx;
}

function animate() {
  if (!ctx || !canvas) {
    rafId = null;
    return;
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  ctx.clearRect(0, 0, w, h);

  // Update & draw expanding shockwave rings
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.radius += (sw.maxRadius - sw.radius) * 0.22;
    sw.alpha -= 0.055;
    if (sw.alpha <= 0.01) {
      shockwaves.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = sw.alpha;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Update & draw firework particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.94;
    p.vy = p.vy * 0.94 + 0.16; // gentle gravity
    p.rotation += p.vRot;
    p.alpha -= p.decay;

    if (p.alpha <= 0.02) {
      particles.splice(i, 1);
      continue;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;

    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'spark') {
      ctx.beginPath();
      ctx.roundRect(-p.size * 1.8, -p.size * 0.45, p.size * 3.6, p.size * 0.9, p.size);
      ctx.fill();
    } else {
      ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
    }
    ctx.restore();
  }

  if (particles.length > 0 || shockwaves.length > 0) {
    rafId = window.requestAnimationFrame(animate);
  } else {
    ctx.clearRect(0, 0, w, h);
    rafId = null;
  }
}

export function launchFirework(x: number, y: number): void {
  if (!ensureCanvas()) return;

  shockwaves.push({
    x,
    y,
    radius: 6,
    maxRadius: 46,
    alpha: 0.7,
    color: '#6366f1',
  });

  const count = 32;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
    const speed = 2.6 + Math.random() * 5.2;
    const shapeRoll = Math.random();
    const shape: Particle['shape'] =
      shapeRoll < 0.45 ? 'spark' : shapeRoll < 0.8 ? 'circle' : 'confetti';

    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.4, // slight upward pop
      size: 2.2 + Math.random() * 2.4,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      alpha: 1,
      decay: 0.018 + Math.random() * 0.015,
      rotation: angle,
      vRot: (Math.random() - 0.5) * 0.24,
      shape,
    });
  }

  if (rafId === null) {
    rafId = window.requestAnimationFrame(animate);
  }
}
