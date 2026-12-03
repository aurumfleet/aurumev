"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import styles from "@/app/rider-onboarding/onboarding.module.css";
import { LiquidGlassCard } from "@/components/LiquidGlassCard";

const RIDER_HIGHLIGHTS = [
  {
    src: "/images/aurum-blinkit.jpg",
    alt: "Delivery rider operating an Aurum EV scooter",
    tag: "Quick Commerce",
    caption: "Blinkit Rider Fleet",
  },
  {
    src: "/images/aurum-zomato.jpg",
    alt: "Zomato partner riding an Aurum EV scooter",
    tag: "Food Delivery",
    caption: "Zomato Partner Routes",
  },
  {
    src: "/images/aurum-swiggy.jpg",
    alt: "Swiggy rider with an Aurum Fleet electric scooter",
    tag: "Hyperlocal EV",
    caption: "Swiggy Instamart",
  },
  {
    src: "/images/aurum-zepto.jpg",
    alt: "Zepto partner riding an Aurum EV scooter",
    tag: "Express Delivery",
    caption: "Zepto Hub Fleet",
  },
  {
    src: "/images/aurum-porter.jpg",
    alt: "Porter B2B rider operating an Aurum EV two-wheeler",
    tag: "B2B Logistics",
    caption: "Porter Cargo EV",
  },
];

const PARTNER_CHIPS = [
  { name: "Blinkit", logo: "/images/partners/blinkit.png", bg: "#F8DF38", contain: false },
  { name: "Zomato", logo: "/images/partners/zomato.png", bg: "#FFFFFF", contain: true },
  { name: "Swiggy", logo: "/images/partners/swiggy.webp", bg: "#FFFFFF", contain: true },
  { name: "Zepto", logo: "/images/partners/zepto.jpg", bg: "#FFFFFF", contain: false },
  { name: "Rapido", logo: "/images/partners/rapido.png", bg: "#F9C935", contain: true },
  { name: "Porter", logo: "/images/partners/porter.jpg", bg: "#0052FF", contain: false },
  { name: "bigbasket", logo: "/images/partners/bigbasket.jpg", bg: "#FFFFFF", contain: false },
  { name: "JioMart", logo: "/images/partners/jiomart.jpg", bg: "#FFFFFF", contain: true },
];

export function RiderOnboardingHero() {
  const [activeSlide, setActiveSlide] = useState(0);
  const frameRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % RIDER_HIGHLIGHTS.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, []);

  function handlePhotoMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch" || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    frameRef.current.style.setProperty("--mx", `${(e.clientX - rect.left).toFixed(1)}px`);
    frameRef.current.style.setProperty("--my", `${(e.clientY - rect.top).toFixed(1)}px`);
    frameRef.current.style.setProperty("--spot-opacity", "1");
    frameRef.current.style.setProperty(
      "--tilt-transform",
      `perspective(1100px) rotateX(${(-ny * 6).toFixed(2)}deg) rotateY(${(nx * 6).toFixed(2)}deg) translate3d(0, -3px, 0)`
    );
  }

  function handlePhotoLeave() {
    if (!frameRef.current) return;
    frameRef.current.style.setProperty("--spot-opacity", "0");
    frameRef.current.style.setProperty(
      "--tilt-transform",
      "perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)"
    );
  }

  const current = RIDER_HIGHLIGHTS[activeSlide];
  const marqueePartners = [...PARTNER_CHIPS, ...PARTNER_CHIPS];

  return (
    <LiquidGlassCard
      as="section"
      ariaLabel="Aurum EV Rider & Partner Network"
      className="mb-7 rounded-[33px]"
      innerClassName="rounded-[32px] p-5 sm:p-8"
    >
      <div className="grid min-w-0 items-center gap-6 lg:grid-cols-12 lg:gap-9">
          {/* Left: Aurum Palette Headline + Partner Ribbon */}
          <div className="min-w-0 lg:col-span-6">
            <div className={`${styles.glassAccentGold} inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FCD34D]`}>
              <Sparkles className="h-3.5 w-3.5 text-[#FCAA30]" />
              <span>Aurum Rider Onboarding</span>
            </div>

            <h1 className="mt-4 font-display text-3xl font-semibold leading-[1.06] tracking-[-0.04em] text-white sm:text-5xl">
              Ride Electric with{" "}
              <span className="bg-gradient-to-r from-white via-[#FDE68A] to-[#FCAA30] bg-clip-text text-transparent">
                AURUM EV.
              </span>
            </h1>

            <p className="mt-3 max-w-lg text-sm leading-6 text-[#CBD5E1] sm:text-base">
              Quick 4-step KYC &amp; onboarding for Delhi-NCR delivery partners.
            </p>

            {/* Animated Partner Marquee inside Water Liquid Glass Capsule */}
            <div className="mt-5">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#CBD5E1]">
                Delivery Partner Network
              </p>
              <div className={`${styles.glassSubPanel} relative overflow-hidden rounded-2xl py-2.5`}>
                <div className={styles.partnerTrack}>
                  {marqueePartners.map((p, idx) => (
                    <div
                      key={`${p.name}-${idx}`}
                      className={`${styles.btnCrystalGlass} flex shrink-0 items-center gap-2 rounded-xl px-2.5 py-1.5`}
                    >
                      <span
                        className="relative flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/25"
                        style={{ backgroundColor: p.bg }}
                      >
                        <Image
                          src={p.logo}
                          alt={idx < PARTNER_CHIPS.length ? `${p.name} logo` : ""}
                          width={24}
                          height={24}
                          className={`h-full w-full ${
                            p.contain ? "object-contain p-0.5" : "object-cover"
                          }`}
                        />
                      </span>
                      <span className="whitespace-nowrap text-xs font-semibold text-white">
                        {p.name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Cursor-Reactive 3D Water Glass Rider Card */}
          <div className="min-w-0 lg:col-span-6">
            <div
              ref={frameRef}
              onPointerMove={handlePhotoMove}
              onPointerLeave={handlePhotoLeave}
              className={`${styles.crystalFrame} ${styles.interactiveTiltFrame} relative rounded-[26px]`}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[24.5px] bg-[#0B0D12]">
                {RIDER_HIGHLIGHTS.map((item, idx) => (
                  <Image
                    key={item.src}
                    src={item.src}
                    alt={item.alt}
                    fill
                    priority={idx === 0}
                    sizes="(max-width: 1024px) 100vw, 520px"
                    className={`object-cover object-center transition-all duration-700 ease-out ${
                      idx === activeSlide
                        ? "scale-100 opacity-100"
                        : "pointer-events-none scale-105 opacity-0"
                    }`}
                  />
                ))}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-white/10"
                />

                <div className="absolute left-3.5 top-3.5 flex items-center gap-2 rounded-full border border-white/30 bg-black/55 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xl">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#FCAA30]" />
                  <span>{current.tag}</span>
                </div>

                <div className="absolute inset-x-3.5 bottom-3.5 flex items-center justify-between gap-3">
                  <div className="rounded-full border border-white/25 bg-black/45 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xl">
                    {current.caption}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {RIDER_HIGHLIGHTS.map((item, idx) => (
                      <button
                        key={item.src}
                        type="button"
                        aria-label={`View ${item.caption}`}
                        onClick={() => setActiveSlide(idx)}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          idx === activeSlide ? "w-6 bg-[#FCAA30]" : "w-2 bg-white/55 hover:bg-white"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
    </LiquidGlassCard>
  );
}
