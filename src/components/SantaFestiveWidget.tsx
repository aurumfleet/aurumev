"use client";

import { createElement, useEffect, useRef, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

const SANTA_LOTTIE_SRC = "/animations/santa-claus.lottie";
const DOTLOTTIE_SCRIPT_URL =
  "https://cdn.jsdelivr.net/npm/@dotlottie/player-component@v1.3.0/dist/dotlottie-player.js";

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  phaseSpeed: number;
  alpha: number;
}

function createFlake(width: number, height: number, spawnAtTop: boolean): Snowflake {
  const depth = Math.random();
  return {
    x: Math.random() * width,
    y: spawnAtTop ? -8 - Math.random() * 60 : Math.random() * height,
    r: 1.2 + depth * 2.6,
    vy: 34 + depth * 56,
    vx: (Math.random() - 0.5) * 14,
    phase: Math.random() * Math.PI * 2,
    phaseSpeed: 0.8 + Math.random() * 1.4,
    alpha: 0.35 + depth * 0.5,
  };
}

function TopSnowfallCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const flakeCount = width < 640 ? 55 : 95;
    const flakes: Snowflake[] = Array.from({ length: flakeCount }, () =>
      createFlake(width, height, false)
    );

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      rafId = 0;
      if (document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.phase += f.phaseSpeed * dt;
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(f.phase) * 14) * dt;

        if (f.y > height + 10) {
          flakes[i] = createFlake(width, height, true);
          continue;
        }
        if (f.x < -12) f.x = width + 10;
        else if (f.x > width + 12) f.x = -10;

        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.45);
        grad.addColorStop(0, `rgba(255, 255, 255, ${f.alpha.toFixed(2)})`);
        grad.addColorStop(0.55, `rgba(241, 245, 249, ${(f.alpha * 0.6).toFixed(2)})`);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 1.45, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!rafId && !document.hidden) {
        last = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", wake, { passive: true });
    wake();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 h-full w-full"
    />
  );
}

export function SantaFestiveWidget() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;
    setMounted(true);
  }, []);

  if (!mounted || pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <>
      <Script src={DOTLOTTIE_SCRIPT_URL} strategy="afterInteractive" />

      {/* Gentle Snowfall from Top */}
      <TopSnowfallCanvas />

      {/* Bottom-Left Santa Claus dotLottie Animation */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-16 left-2 z-30 md:bottom-2 md:left-4"
      >
        <div className="pointer-events-none relative aspect-square w-28 sm:w-36 md:w-44">
          {createElement("dotlottie-player", {
            src: SANTA_LOTTIE_SRC,
            background: "transparent",
            speed: "1",
            loop: "",
            autoplay: "",
            style: {
              width: "100%",
              height: "100%",
              display: "block",
              background: "transparent",
              pointerEvents: "none",
            },
          })}
        </div>
      </div>
    </>
  );
}
