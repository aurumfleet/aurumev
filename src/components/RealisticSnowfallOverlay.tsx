"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, Wind } from "lucide-react";
import { WinterWindAudioEngine } from "@/lib/winter-wind-audio";

const WIND_MUTE_STORAGE_KEY = "aurum_wind_sound_muted";

interface SnowParticle {
  x: number;
  y: number;
  z: number; // Depth: 0.18 (far mist) -> 1.0 (macro foreground)
  radius: number;
  vy: number;
  vxBias: number;
  flutterAmp: number;
  flutterFreq: number;
  phase: number;
  opacity: number;
  stretchBias: number;
  kind: "dust" | "clump" | "bokeh";
}

interface SpindriftStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  life: number;
  maxLife: number;
}

interface WindMistRibbon {
  x: number;
  y: number;
  width: number;
  height: number;
  speedMult: number;
  alpha: number;
  phase: number;
}

interface IceSparkle {
  x: number;
  life: number;
  maxLife: number;
  size: number;
}

interface SpriteBank {
  farDust: HTMLCanvasElement;
  softClump: HTMLCanvasElement;
  nearBokeh: HTMLCanvasElement;
  iceGlint: HTMLCanvasElement;
}

interface TrackedWindNode {
  el: HTMLElement;
  weight: number;
}

function createRealisticSprites(): SpriteBank {
  // 1. Tiny dense wind-blown snow grain
  const farDust = document.createElement("canvas");
  farDust.width = 16;
  farDust.height = 16;
  const fCtx = farDust.getContext("2d");
  if (fCtx) {
    const g = fCtx.createRadialGradient(8, 8, 0.5, 8, 8, 7.5);
    g.addColorStop(0, "rgba(255, 255, 255, 0.96)");
    g.addColorStop(0.55, "rgba(216, 236, 255, 0.52)");
    g.addColorStop(1, "rgba(180, 214, 246, 0)");
    fCtx.fillStyle = g;
    fCtx.beginPath();
    fCtx.arc(8, 8, 7.5, 0, Math.PI * 2);
    fCtx.fill();
  }

  // 2. Irregular organic snow clump (off-center stacked soft lobes — natural crystalline cluster)
  const softClump = document.createElement("canvas");
  softClump.width = 36;
  softClump.height = 36;
  const sCtx = softClump.getContext("2d");
  if (sCtx) {
    const lobes = [
      { cx: 17, cy: 17, r: 9.5, a: 0.9 },
      { cx: 21, cy: 15.5, r: 7.5, a: 0.78 },
      { cx: 15, cy: 20.5, r: 7.2, a: 0.72 },
      { cx: 20, cy: 21, r: 6.5, a: 0.68 },
    ];
    for (const lobe of lobes) {
      const grad = sCtx.createRadialGradient(
        lobe.cx,
        lobe.cy,
        0.8,
        lobe.cx,
        lobe.cy,
        lobe.r
      );
      grad.addColorStop(0, `rgba(255, 255, 255, ${lobe.a})`);
      grad.addColorStop(0.5, "rgba(224, 239, 255, 0.6)");
      grad.addColorStop(0.84, "rgba(154, 198, 242, 0.24)");
      grad.addColorStop(1, "rgba(154, 198, 242, 0)");
      sCtx.fillStyle = grad;
      sCtx.beginPath();
      sCtx.arc(lobe.cx, lobe.cy, lobe.r, 0, Math.PI * 2);
      sCtx.fill();
    }
  }

  // 3. Macro out-of-focus foreground lens bokeh flake (soft optical depth blur)
  const nearBokeh = document.createElement("canvas");
  nearBokeh.width = 48;
  nearBokeh.height = 48;
  const nCtx = nearBokeh.getContext("2d");
  if (nCtx) {
    const g = nCtx.createRadialGradient(24, 24, 2, 24, 24, 22);
    g.addColorStop(0, "rgba(255, 255, 255, 0.62)");
    g.addColorStop(0.38, "rgba(232, 244, 255, 0.42)");
    g.addColorStop(0.72, "rgba(170, 212, 248, 0.18)");
    g.addColorStop(1, "rgba(170, 212, 248, 0)");
    nCtx.fillStyle = g;
    nCtx.beginPath();
    nCtx.arc(24, 24, 22, 0, Math.PI * 2);
    nCtx.fill();
  }

  // 4. Micro ice glint
  const iceGlint = document.createElement("canvas");
  iceGlint.width = 20;
  iceGlint.height = 20;
  const gCtx = iceGlint.getContext("2d");
  if (gCtx) {
    gCtx.translate(10, 10);
    const glow = gCtx.createRadialGradient(0, 0, 0.4, 0, 0, 9);
    glow.addColorStop(0, "rgba(255, 255, 255, 1)");
    glow.addColorStop(0.45, "rgba(186, 230, 255, 0.65)");
    glow.addColorStop(1, "rgba(186, 230, 255, 0)");
    gCtx.fillStyle = glow;
    gCtx.beginPath();
    gCtx.arc(0, 0, 9, 0, Math.PI * 2);
    gCtx.fill();
  }

  return { farDust, softClump, nearBokeh, iceGlint };
}

function createSnowParticle(
  width: number,
  height: number,
  randomY: boolean
): SnowParticle {
  const zRoll = Math.random();
  const z = 0.2 + zRoll * 0.8;
  const kind: SnowParticle["kind"] =
    z < 0.48 ? "dust" : z < 0.88 ? "clump" : "bokeh";

  const radius =
    kind === "dust"
      ? 1.0 + Math.random() * 1.1
      : kind === "clump"
        ? 1.8 + Math.random() * 2.1
        : 4.5 + Math.random() * 4.0;

  return {
    x: Math.random() * (width + 180) - 90,
    y: randomY ? Math.random() * height : -24 - Math.random() * 70,
    z,
    radius,
    vy: 34 + z * 88 + Math.random() * 26,
    vxBias: (Math.random() - 0.5) * 24,
    flutterAmp: 12 + (1 - z) * 18 + Math.random() * 26,
    flutterFreq: 1.2 + Math.random() * 2.0,
    phase: Math.random() * Math.PI * 2,
    opacity:
      kind === "dust"
        ? 0.38 + Math.random() * 0.34
        : kind === "clump"
          ? 0.54 + Math.random() * 0.36
          : 0.26 + Math.random() * 0.24,
    stretchBias: 0.9 + Math.random() * 0.5,
    kind,
  };
}

export function RealisticSnowfallOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<WinterWindAudioEngine | null>(null);
  const pillBarsRef = useRef<HTMLSpanElement>(null);
  const soundButtonRef = useRef<HTMLButtonElement>(null);
  const [soundActive, setSoundActive] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    setReducedMotion(prefersReducedMotion);
    const sprites = createRealisticSprites();

    if (!prefersReducedMotion && !audioRef.current) {
      audioRef.current = new WinterWindAudioEngine();
    }

    const isExplicitlyMuted = () => {
      try {
        return window.sessionStorage.getItem(WIND_MUTE_STORAGE_KEY) === "1";
      } catch {
        return false;
      }
    };

    // Browser autoplay policy requires first user gesture before resuming AudioContext
    const unlockOnFirstGesture = async (e: Event) => {
      if (prefersReducedMotion || !audioRef.current || isExplicitlyMuted()) return;
      if (
        soundButtonRef.current &&
        e.target instanceof Node &&
        soundButtonRef.current.contains(e.target)
      ) {
        return;
      }
      const ok = await audioRef.current.enable();
      if (ok) {
        setSoundActive(true);
        window.removeEventListener("pointerdown", unlockOnFirstGesture);
        window.removeEventListener("keydown", unlockOnFirstGesture);
      }
    };

    if (!prefersReducedMotion && !isExplicitlyMuted()) {
      window.addEventListener("pointerdown", unlockOnFirstGesture, { passive: true });
      window.addEventListener("keydown", unlockOnFirstGesture, { passive: true });
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const COL_STEP = 3;
    let cols = Math.max(12, Math.ceil(width / COL_STEP) + 1);
    let snowHeight = new Float32Array(cols);
    let iceCrust = new Float32Array(cols);
    let iceNoise = new Float32Array(cols);

    const generateOrganicProfile = () => {
      cols = Math.max(12, Math.ceil(width / COL_STEP) + 1);
      snowHeight = new Float32Array(cols);
      iceCrust = new Float32Array(cols);
      iceNoise = new Float32Array(cols);

      const p1 = Math.random() * 6;
      const p2 = Math.random() * 6;
      for (let i = 0; i < cols; i++) {
        const nx = i / Math.max(1, cols - 1);
        const macro =
          Math.pow(Math.abs(nx - 0.5) * 2, 1.35) * (width < 640 ? 7 : 12);
        const mid =
          Math.sin(nx * 14 + p1) * 2.8 + Math.cos(nx * 31 + p2) * 1.7;
        const micro = (Math.sin(i * 1.9) + Math.cos(i * 3.4)) * 0.75;
        const initial = Math.max(4, (width < 640 ? 7.5 : 10) + macro + mid + micro);
        snowHeight[i] = initial;
        iceCrust[i] = initial * (0.5 + Math.sin(nx * 23 + p1) * 0.09);
        iceNoise[i] = Math.random();
      }
    };

    const resize = () => {
      const prevSnow = snowHeight;
      const prevIce = iceCrust;
      const prevCols = cols;

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const newCols = Math.max(12, Math.ceil(width / COL_STEP) + 1);
      if (prevCols > 0 && newCols !== prevCols) {
        const nextSnow = new Float32Array(newCols);
        const nextIce = new Float32Array(newCols);
        const nextNoise = new Float32Array(newCols);
        for (let i = 0; i < newCols; i++) {
          const src = Math.min(prevCols - 1, Math.round((i / newCols) * (prevCols - 1)));
          nextSnow[i] = prevSnow[src];
          nextIce[i] = prevIce[src];
          nextNoise[i] = Math.random();
        }
        cols = newCols;
        snowHeight = nextSnow;
        iceCrust = nextIce;
        iceNoise = nextNoise;
      }
    };

    generateOrganicProfile();
    resize();

    const flakeCount = prefersReducedMotion
      ? 24
      : width < 640
        ? 135
        : width < 1024
          ? 195
          : 265;

    const particles: SnowParticle[] = Array.from({ length: flakeCount }, () =>
      createSnowParticle(width, height, true)
    );
    const spindrift: SpindriftStreak[] = [];
    const mistRibbons: WindMistRibbon[] = Array.from({ length: 6 }, (_, idx) => ({
      x: (idx / 6) * width,
      y: height * (0.14 + (idx / 6) * 0.76),
      width: 240 + Math.random() * 280,
      height: 36 + Math.random() * 44,
      speedMult: 0.8 + Math.random() * 0.6,
      alpha: 0,
      phase: Math.random() * Math.PI * 2,
    }));
    const sparkles: IceSparkle[] = [];

    // Wind-reactive DOM elements using independent CSS `translate` & `rotate` (never clobbers `transform` hover/3D)
    let windNodes: TrackedWindNode[] = [];
    const scanWindNodes = () => {
      if (prefersReducedMotion) return;
      const found: TrackedWindNode[] = [];
      const seen = new Set<HTMLElement>();

      const register = (selector: string, weight: number) => {
        document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
          if (seen.has(el)) return;
          if (el.closest('[role="dialog"]') || el.closest("form")) return;
          if (
            el.tagName === "INPUT" ||
            el.tagName === "TEXTAREA" ||
            el.tagName === "SELECT"
          ) {
            return;
          }
          seen.add(el);
          found.push({ el, weight });
        });
      };

      register("header > div", 0.55);
      register(
        ".aurum-card, .aurum-btn-premium-mango, .aurum-btn-premium-glass, .aurum-pill-mango, .aurum-pill-dark",
        1.0
      );
      register("main h1, .hero-perspective, #founders article", 0.65);
      register(".partner-perspective", 0.45);

      windNodes = found.slice(0, 65);
    };

    scanWindNodes();
    const rescanInterval = window.setInterval(scanWindNodes, 3500);

    let pointerX = -999;
    let pointerY = -999;
    let pointerVx = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (pointerX >= 0) {
        pointerVx = Math.max(-150, Math.min(150, (e.clientX - pointerX) * 2.4));
      }
      pointerX = e.clientX;
      pointerY = e.clientY;
    };

    const onPointerLeave = () => {
      pointerX = -999;
      pointerY = -999;
      pointerVx = 0;
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);

    const getMaxDriftCap = (colIdx: number): number => {
      const nx = colIdx / Math.max(1, cols - 1);
      const wave =
        Math.sin(nx * 11.3) * 3.8 +
        Math.cos(nx * 27.1) * 2.2 +
        Math.sin(nx * 47) * 1.3;
      const edgePile = 0.65 + 0.52 * Math.pow(Math.abs(nx - 0.5) * 2, 1.35);
      const baseCap = width < 640 ? 22 : 36;
      return Math.max(11, baseCap * edgePile + wave);
    };

    const depositSnow = (impactX: number, amount: number, windForce: number) => {
      const centerCol = Math.max(
        0,
        Math.min(cols - 1, Math.round(impactX / COL_STEP))
      );
      const dirShift = windForce > 60 ? 1 : windForce < -60 ? -1 : 0;
      const spread = [-3, -2, -1, 0, 1, 2, 3];
      const weights = [0.06, 0.14, 0.22, 0.34, 0.24, 0.15, 0.07];

      for (let k = 0; k < spread.length; k++) {
        const c = centerCol + spread[k] + dirShift;
        if (c < 0 || c >= cols) continue;
        const cap = getMaxDriftCap(c);
        const add = amount * weights[k];
        if (snowHeight[c] < cap) {
          snowHeight[c] = Math.min(cap, snowHeight[c] + add);
          const targetIce = snowHeight[c] * 0.56;
          if (iceCrust[c] < targetIce) {
            iceCrust[c] = Math.min(targetIce, iceCrust[c] + add * 0.48);
          }
        }
      }

      if (sparkles.length < 44 && Math.random() < 0.28) {
        sparkles.push({
          x: Math.max(6, Math.min(width - 6, impactX)),
          life: 0,
          maxLife: 0.7 + Math.random() * 1.1,
          size: 4 + Math.random() * 5,
        });
      }
    };

    const updateDriftsPhysics = (windX: number, gustStrength: number, dt: number) => {
      if (gustStrength > 0.4) {
        const windSign = windX >= 0 ? 1 : -1;
        const erosion = (gustStrength - 0.4) * 0.09 * dt * 60;
        const start = windSign > 0 ? cols - 2 : 1;
        const end = windSign > 0 ? 0 : cols - 1;
        for (let i = start; i !== end; i -= windSign) {
          const next = i + windSign;
          const cap = getMaxDriftCap(next);
          if (snowHeight[i] > 5 && snowHeight[next] < cap) {
            const moved = Math.min(erosion, snowHeight[i] * 0.05);
            snowHeight[i] -= moved;
            snowHeight[next] += moved * 0.96;
          }
        }

        // Whip powdery spindrift streaks directly off snowbank crests into the wind
        if (spindrift.length < 52 && Math.random() < gustStrength * 0.65) {
          const sx = Math.random() * width;
          const col = Math.min(cols - 1, Math.round(sx / COL_STEP));
          spindrift.push({
            x: sx,
            y: height - snowHeight[col] + 1,
            vx: windX * (0.9 + Math.random() * 0.7),
            vy: -18 - Math.random() * 32,
            len: 16 + Math.random() * 30 * gustStrength,
            alpha: 0.38 + Math.random() * 0.42,
            life: 0,
            maxLife: 0.35 + Math.random() * 0.45,
          });
        }
      }

      const maxSlope = 0.95;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < cols - 1; i++) {
          const diff = snowHeight[i] - snowHeight[i + 1];
          if (diff > maxSlope) {
            const t = (diff - maxSlope) * 0.22;
            snowHeight[i] -= t;
            snowHeight[i + 1] += t;
          } else if (diff < -maxSlope) {
            const t = (-diff - maxSlope) * 0.22;
            snowHeight[i + 1] -= t;
            snowHeight[i] += t;
          }
        }
      }
    };

    const drawRealisticIceAndSnow = (elapsed: number) => {
      if (cols < 3) return;

      const traceProfile = (arr: Float32Array) => {
        ctx.beginPath();
        ctx.moveTo(0, height);
        ctx.lineTo(0, height - arr[0]);
        for (let i = 0; i < cols - 1; i++) {
          const x0 = i * COL_STEP;
          const y0 = height - arr[i];
          const x1 = (i + 1) * COL_STEP;
          const y1 = height - arr[i + 1];
          ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
        }
        const endX = Math.max(width, (cols - 1) * COL_STEP);
        ctx.lineTo(endX, height - arr[cols - 1]);
        ctx.lineTo(endX, height);
        ctx.closePath();
      };

      const maxPeak = Math.max(16, ...snowHeight);

      // 1. Fresh Wind-Sculpted Snowbank with crisp cool glacial shadow
      ctx.save();
      ctx.shadowColor = "rgba(56, 108, 174, 0.42)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = -2;
      traceProfile(snowHeight);
      const snowGrad = ctx.createLinearGradient(0, height - maxPeak, 0, height);
      snowGrad.addColorStop(0, "rgba(255, 255, 255, 0.97)");
      snowGrad.addColorStop(0.45, "rgba(228, 241, 255, 0.95)");
      snowGrad.addColorStop(1, "rgba(176, 212, 244, 0.93)");
      ctx.fillStyle = snowGrad;
      ctx.fill();
      ctx.restore();

      // 2. Jagged Crystalline Glacial Ice Shelf at the bottom foundation
      ctx.save();
      traceProfile(iceCrust);
      const iceGrad = ctx.createLinearGradient(0, height - maxPeak * 0.65, 0, height);
      iceGrad.addColorStop(0, "rgba(170, 214, 248, 0.55)");
      iceGrad.addColorStop(0.48, "rgba(122, 182, 234, 0.76)");
      iceGrad.addColorStop(1, "rgba(84, 146, 206, 0.88)");
      ctx.fillStyle = iceGrad;
      ctx.fill();

      // Internal fractured crystal striations & frost grain
      ctx.clip();
      for (let i = 2; i < cols - 2; i += 5) {
        const x = i * COL_STEP;
        const h = iceCrust[i];
        if (h < 3.5) continue;
        const shimmer = 0.24 + 0.26 * Math.sin(elapsed * 1.3 + i * 0.4);
        ctx.strokeStyle = `rgba(255, 255, 255, ${shimmer.toFixed(2)})`;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(x - 3 + iceNoise[i] * 4, height - h + 1);
        ctx.lineTo(x + 2, height - h * 0.42);
        ctx.lineTo(x + 5, height);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Crisp icy crest highlight rim
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height - snowHeight[0]);
      for (let i = 0; i < cols - 1; i++) {
        const x0 = i * COL_STEP;
        const y0 = height - snowHeight[i];
        const x1 = (i + 1) * COL_STEP;
        const y1 = height - snowHeight[i + 1];
        ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
      }
      ctx.strokeStyle = "rgba(172, 216, 252, 0.9)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    };

    const drawWindMist = (
      elapsed: number,
      windX: number,
      gustStrength: number,
      dt: number
    ) => {
      if (gustStrength < 0.26) return;
      for (const m of mistRibbons) {
        m.x += (windX * 2.5 + 50) * m.speedMult * dt;
        m.y += Math.sin(elapsed * 1.4 + m.phase) * 9 * dt;
        if (windX >= 0 && m.x > width + m.width) m.x = -m.width;
        if (windX < 0 && m.x < -m.width) m.x = width + m.width;

        const targetAlpha = (gustStrength - 0.26) * 0.17;
        m.alpha += (targetAlpha - m.alpha) * 0.09;
        if (m.alpha < 0.01) continue;

        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(
          Math.atan2(18, Math.max(40, Math.abs(windX))) * (windX >= 0 ? 1 : -1)
        );
        const g = ctx.createLinearGradient(-m.width * 0.5, 0, m.width * 0.5, 0);
        g.addColorStop(0, "rgba(220, 238, 255, 0)");
        g.addColorStop(0.45, `rgba(232, 245, 255, ${m.alpha.toFixed(3)})`);
        g.addColorStop(1, "rgba(220, 238, 255, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, m.width * 0.5, m.height * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const applyWindFlowToPage = (
      elapsed: number,
      windX: number,
      gustStrength: number
    ) => {
      if (prefersReducedMotion || windNodes.length === 0) return;
      const dir = windX >= 0 ? 1 : -1;
      const clampedForce = Math.min(1, gustStrength);

      for (let i = 0; i < windNodes.length; i++) {
        const { el, weight } = windNodes[i];
        if (!el.isConnected) continue;

        // Keep hovered/focused interactive elements steady so clicking stays pin-sharp
        if (el.matches(":hover")) {
          el.style.translate = "0px 0px";
          el.style.rotate = "0deg";
          continue;
        }

        const rect = el.getBoundingClientRect();
        if (rect.bottom < -120 || rect.top > height + 120) continue;

        const wavePhase = elapsed * 3.0 - rect.left * 0.0025 - rect.top * 0.0012;
        const flutter =
          Math.sin(wavePhase) * 0.4 + Math.cos(wavePhase * 1.9) * 0.25;
        const pushPx =
          dir * (clampedForce * 7.5 + flutter * (2.0 + clampedForce * 3.6)) * weight;
        const liftPx =
          Math.sin(wavePhase * 1.45) * (1.4 + clampedForce * 2.6) * weight;
        const tiltDeg =
          dir * (clampedForce * 0.75 + flutter * 0.45) * weight;

        el.style.translate = `${pushPx.toFixed(2)}px ${liftPx.toFixed(2)}px`;
        el.style.rotate = `${tiltDeg.toFixed(2)}deg`;
      }
    };

    const clearWindTransforms = () => {
      for (const { el } of windNodes) {
        if (el.isConnected) {
          el.style.translate = "";
          el.style.rotate = "";
        }
      }
    };

    let lastTime = performance.now();
    let elapsed = 0;
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      pointerVx *= 0.92;

      // Strong Winter Blizzard Gust Cycle (smoothly swells into fast sweeping gusts + returns)
      const gustEnvelope = Math.pow(
        Math.max(0, Math.sin(elapsed * 0.52 - 0.3)),
        2.0
      );
      const secondaryBurst =
        Math.pow(Math.max(0, Math.cos(elapsed * 0.88)), 2.8) * 0.58;
      const gustStrength = Math.min(
        1,
        0.26 + gustEnvelope * 0.74 + secondaryBurst * 0.45
      );
      const windDirection = Math.sin(elapsed * 0.16) >= -0.35 ? 1 : -1;
      const windX =
        windDirection * (46 + gustStrength * 265) +
        Math.sin(elapsed * 2.2) * 32 * gustStrength;

      ctx.clearRect(0, 0, width, height);

      drawWindMist(elapsed, windX, gustStrength, dt);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const turb =
          Math.sin(elapsed * p.flutterFreq + p.phase) *
          p.flutterAmp *
          (0.85 + gustStrength * 0.75);

        let pointerPushX = 0;
        let pointerPushY = 0;
        if (pointerX >= 0 && p.z > 0.45) {
          const dx = p.x - pointerX;
          const dy = p.y - pointerY;
          const distSq = dx * dx + dy * dy;
          if (distSq < 19_600 && distSq > 4) {
            const d = Math.sqrt(distSq);
            const f = (1 - d / 140) * p.z;
            pointerPushX = (dx / d) * 70 * f + pointerVx * 0.35 * f;
            pointerPushY = -18 * f;
          }
        }

        const vx = windX * (0.48 + p.z * 0.88) + p.vxBias + turb + pointerPushX;
        const vy = p.vy + pointerPushY + gustStrength * 24 * p.z;

        p.x += vx * dt;
        p.y += vy * dt;

        if (p.x < -90) p.x = width + 80;
        if (p.x > width + 90) p.x = -80;

        const col = Math.max(0, Math.min(cols - 1, Math.round(p.x / COL_STEP)));
        const floorY = height - snowHeight[col];

        if (p.y + p.radius * 0.5 >= floorY) {
          depositSnow(p.x, 0.38 + p.z * 0.9, windX);
          particles[i] = createSnowParticle(width, height, false);
          continue;
        }

        const speed = Math.hypot(vx, vy);
        const angle = Math.atan2(vy, vx);
        const stretch =
          p.kind === "bokeh"
            ? 1 + Math.min(0.75, speed / 400)
            : 1 + Math.min(2.65, (speed / 185) * p.stretchBias);

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(angle);

        const baseDraw = p.radius * (p.kind === "bokeh" ? 2.5 : 2.35);
        const sprite =
          p.kind === "dust"
            ? sprites.farDust
            : p.kind === "clump"
              ? sprites.softClump
              : sprites.nearBokeh;

        ctx.drawImage(
          sprite,
          (-baseDraw * stretch) * 0.5,
          -baseDraw * 0.5,
          baseDraw * stretch,
          baseDraw
        );
        ctx.restore();
      }

      for (let i = spindrift.length - 1; i >= 0; i--) {
        const s = spindrift[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          spindrift.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 48 * dt;
        const alpha = Math.sin((s.life / s.maxLife) * Math.PI) * s.alpha;
        const angle = Math.atan2(s.vy, s.vx);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = "rgba(240, 248, 255, 0.92)";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - Math.cos(angle) * s.len, s.y - Math.sin(angle) * s.len);
        ctx.stroke();
        ctx.restore();
      }

      updateDriftsPhysics(windX, gustStrength, dt);
      drawRealisticIceAndSnow(elapsed);

      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparkles.splice(i, 1);
          continue;
        }
        const alpha = Math.sin((sp.life / sp.maxLife) * Math.PI) * 0.9;
        const col = Math.max(0, Math.min(cols - 1, Math.round(sp.x / COL_STEP)));
        const sy = height - snowHeight[col] + 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          sprites.iceGlint,
          sp.x - sp.size * 0.5,
          sy - sp.size * 0.5,
          sp.size,
          sp.size
        );
        ctx.restore();
      }

      applyWindFlowToPage(elapsed, windX, gustStrength);
      audioRef.current?.updateWind(gustStrength, windX, elapsed);

      if (pillBarsRef.current) {
        const intensityScale = (0.45 + gustStrength * 0.95).toFixed(2);
        pillBarsRef.current.style.setProperty("--wg", intensityScale);
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    if (prefersReducedMotion) {
      drawRealisticIceAndSnow(0);
    } else {
      rafId = window.requestAnimationFrame(frame);
    }

    return () => {
      window.clearInterval(rescanInterval);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", unlockOnFirstGesture);
      window.removeEventListener("keydown", unlockOnFirstGesture);
      document.removeEventListener("mouseleave", onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      clearWindTransforms();
      audioRef.current?.destroy();
      audioRef.current = null;
    };
  }, []);

  async function toggleWindSound() {
    if (reducedMotion) return;
    if (!audioRef.current) {
      audioRef.current = new WinterWindAudioEngine();
    }

    if (soundActive) {
      audioRef.current.disable();
      setSoundActive(false);
      try {
        window.sessionStorage.setItem(WIND_MUTE_STORAGE_KEY, "1");
      } catch {
        // Ignore storage error
      }
      return;
    }

    try {
      window.sessionStorage.removeItem(WIND_MUTE_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
    const ok = await audioRef.current.enable();
    setSoundActive(ok);
  }

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[38] overflow-hidden"
      >
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            boxShadow:
              "inset 0 0 80px rgba(186, 222, 255, 0.16), inset 0 -22px 46px rgba(140, 194, 245, 0.14)",
          }}
        />
        <canvas ref={canvasRef} className="pointer-events-none block h-full w-full" />
      </div>

      {!reducedMotion && (
        <div className="fixed bottom-24 left-4 z-40 md:bottom-7 md:left-7">
          <button
            ref={soundButtonRef}
            type="button"
            onClick={toggleWindSound}
            aria-pressed={soundActive}
            aria-label={
              soundActive ? "Mute winter wind sound effects" : "Enable winter wind sound effects"
            }
            title={soundActive ? "Mute Wind Sound" : "Play Winter Wind Sound"}
            className="group flex items-center gap-2 rounded-full border border-white/80 bg-[#0F131A]/80 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_12px_30px_rgba(0,0,0,0.28),inset_0_1px_1px_rgba(255,255,255,0.35)] backdrop-blur-2xl backdrop-saturate-150 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FCAA30]/80 active:scale-95"
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full ${
                soundActive
                  ? "bg-gradient-to-br from-[#38BDF8] to-[#0667F4] text-white shadow-[0_0_14px_rgba(56,189,248,0.5)]"
                  : "bg-white/10 text-[#CBD5E1]"
              }`}
            >
              {soundActive ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </span>

            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <Wind className="h-3.5 w-3.5 text-[#7DD3FC]" />
              <span>{soundActive ? "Blizzard Audio" : "Wind Sound"}</span>
            </span>

            {soundActive && (
              <span
                ref={pillBarsRef}
                aria-hidden="true"
                style={{ "--wg": "1" } as React.CSSProperties}
                className="flex h-3.5 items-end gap-0.5"
              >
                <span
                  className="w-0.5 rounded-full bg-[#7DD3FC] transition-transform duration-150"
                  style={{ height: "100%", transform: "scaleY(calc(0.45 * var(--wg)))" }}
                />
                <span
                  className="w-0.5 rounded-full bg-[#FCAA30] transition-transform duration-150"
                  style={{ height: "100%", transform: "scaleY(calc(0.82 * var(--wg)))" }}
                />
                <span
                  className="w-0.5 rounded-full bg-white transition-transform duration-150"
                  style={{ height: "100%", transform: "scaleY(calc(0.6 * var(--wg)))" }}
                />
              </span>
            )}
          </button>
        </div>
      )}
    </>
  );
}
