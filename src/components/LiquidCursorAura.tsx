"use client";

import { useEffect, useRef } from "react";
import styles from "@/app/rider-onboarding/onboarding.module.css";

/**
 * Spring-interpolated liquid optical aura & click-ripple that tracks the cursor
 * across the matte black canvas underneath the transparent Water Liquid Glass cards.
 */
export function LiquidCursorAura() {
  const glowRef = useRef<HTMLDivElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);
  const rippleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (reduced || coarse) return;

    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.35;
    let glowX = targetX;
    let glowY = targetY;
    let haloX = targetX;
    let haloY = targetY;
    let rafId = 0;
    let visible = false;

    const handleMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        if (glowRef.current) glowRef.current.style.opacity = "1";
        if (haloRef.current) haloRef.current.style.opacity = "1";
      }
    };

    const handleDown = (e: MouseEvent) => {
      const ripple = rippleRef.current;
      if (!ripple) return;
      ripple.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%) scale(0.25)`;
      ripple.classList.remove(styles.cursorRippleActive);
      // Force reflow so rapid clicks replay cleanly
      void ripple.offsetWidth;
      ripple.classList.add(styles.cursorRippleActive);
    };

    const tick = () => {
      glowX += (targetX - glowX) * 0.16;
      glowY += (targetY - glowY) * 0.16;
      haloX += (targetX - haloX) * 0.08;
      haloY += (targetY - haloY) * 0.08;

      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${glowX}px, ${glowY}px, 0) translate(-50%, -50%)`;
      }
      if (haloRef.current) {
        haloRef.current.style.transform = `translate3d(${haloX}px, ${haloY}px, 0) translate(-50%, -50%)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", handleMove, { passive: true });
    window.addEventListener("mousedown", handleDown, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mousedown", handleDown);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div aria-hidden="true" className={styles.cursorStage}>
      <div ref={haloRef} className={styles.cursorHalo} />
      <div ref={glowRef} className={styles.cursorCore} />
      <div ref={rippleRef} className={styles.cursorRipple} />
    </div>
  );
}
