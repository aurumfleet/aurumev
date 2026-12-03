"use client";

import type { ReactNode } from "react";
import { useRef } from "react";
import styles from "@/app/rider-onboarding/onboarding.module.css";

interface LiquidGlassCardProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  tilt?: boolean;
  maxTiltDeg?: number;
  ariaLabel?: string;
  as?: "div" | "section";
}

/**
 * Water Liquid Glass card with cursor-tracking edge refraction spotlight,
 * internal optical caustic sheen, and optional subtle 3D physical tilt.
 */
export function LiquidGlassCard({
  children,
  className = "",
  innerClassName = "",
  tilt = false,
  maxTiltDeg = 2.5,
  ariaLabel,
  as = "div",
}: LiquidGlassCardProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") return;
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty("--mx", `${x.toFixed(1)}px`);
    el.style.setProperty("--my", `${y.toFixed(1)}px`);
    el.style.setProperty("--spot-opacity", "1");

    if (tilt) {
      const nx = x / rect.width - 0.5;
      const ny = y / rect.height - 0.5;
      const rx = (-ny * maxTiltDeg * 2).toFixed(2);
      const ry = (nx * maxTiltDeg * 2).toFixed(2);
      el.style.setProperty(
        "--tilt-transform",
        `perspective(1200px) rotateX(${rx}deg) rotateY(${ry}deg) translate3d(0, -2px, 0)`
      );
    }
  }

  function handlePointerLeave() {
    const el = frameRef.current;
    if (!el) return;
    el.style.setProperty("--spot-opacity", "0");
    if (tilt) {
      el.style.setProperty(
        "--tilt-transform",
        "perspective(1200px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)"
      );
    }
  }

  const Tag = as;

  return (
    <Tag
      ref={frameRef}
      aria-label={ariaLabel}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`${styles.crystalFrame} ${tilt ? styles.interactiveTiltFrame : ""} ${className}`}
    >
      <div className={`${styles.glassPanel} ${innerClassName}`}>{children}</div>
    </Tag>
  );
}
