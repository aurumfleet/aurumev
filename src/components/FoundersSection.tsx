"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { ArrowRight, Building2, MapPin, ShieldCheck } from "lucide-react";
import { RevealOnScroll } from "@/components/MotionPrimitives";
import styles from "./FoundersSection.module.css";

interface FounderProfile {
  initials: string;
  name: string;
  role: string;
  entity: string;
  location: string;
  photoSrc: string;
  photoAlt: string;
  summary: string;
  pillars: readonly string[];
  tone: "obsidian" | "chrome";
}

const FOUNDERS: readonly FounderProfile[] = [
  {
    initials: "PV",
    name: "Priyank Vashishtha",
    role: "Co-Founder & Director",
    entity: "Aurum Fleet Solutions Pvt Ltd",
    location: "Noida · Delhi-NCR",
    photoSrc: "/images/founders/priyank-vashishtha.jpg",
    photoAlt: "Priyank Vashishtha, Co-Founder and Director at Aurum Fleet Solutions Pvt Ltd",
    summary:
      "Driving strategic vision, corporate governance, and institutional last-mile mobility partnerships to build a structured electric two-wheeler fleet ecosystem.",
    pillars: ["Mobility Strategy", "Fleet Governance", "Partner Ecosystem"],
    tone: "obsidian",
  },
  {
    initials: "HS",
    name: "Harsh Sharma",
    role: "Co-Founder & Director",
    entity: "Aurum Fleet Solutions Pvt Ltd",
    location: "Noida · Delhi-NCR",
    photoSrc: "/images/founders/harsh-sharma.jpg",
    photoAlt: "Harsh Sharma, Co-Founder and Director at Aurum Fleet Solutions Pvt Ltd",
    summary:
      "Overseeing hub-level fleet operations, rider onboarding discipline, preventive servicing cycles, and asset uptime across active delivery corridors.",
    pillars: ["Hub Operations", "Rider Onboarding", "Asset Uptime"],
    tone: "chrome",
  },
];

function FounderCard({ founder, index }: { founder: FounderProfile; index: number }) {
  const cardGlowRef = useRef<HTMLDivElement | null>(null);
  const photoShellRef = useRef<HTMLDivElement | null>(null);
  const isObsidian = founder.tone === "obsidian";

  function handleCardMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch" || !cardGlowRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    cardGlowRef.current.style.opacity = "1";
    cardGlowRef.current.style.background = isObsidian
      ? `radial-gradient(360px circle at ${x}px ${y}px, rgba(252,170,48,0.18), rgba(255,255,255,0.05) 42%, transparent 72%)`
      : `radial-gradient(360px circle at ${x}px ${y}px, rgba(252,170,48,0.16), rgba(6,103,244,0.06) 42%, transparent 72%)`;
  }

  function handleCardLeave() {
    if (cardGlowRef.current) {
      cardGlowRef.current.style.opacity = "0";
    }
  }

  function handlePhotoMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch" || !photoShellRef.current) return;
    const rect = photoShellRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = x / rect.width - 0.5;
    const ny = y / rect.height - 0.5;
    const rx = (-ny * 12).toFixed(2);
    const ry = (nx * 12).toFixed(2);

    photoShellRef.current.style.setProperty("--px", `${x.toFixed(1)}px`);
    photoShellRef.current.style.setProperty("--py", `${y.toFixed(1)}px`);
    photoShellRef.current.style.setProperty("--p-opacity", "1");
    photoShellRef.current.style.setProperty(
      "--ptilt",
      `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translate3d(0, -4px, 0) scale3d(1.04, 1.04, 1.04)`
    );
  }

  function handlePhotoLeave() {
    if (!photoShellRef.current) return;
    photoShellRef.current.style.setProperty("--p-opacity", "0");
    photoShellRef.current.style.setProperty(
      "--ptilt",
      "perspective(900px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0) scale3d(1, 1, 1)"
    );
  }

  return (
    <RevealOnScroll delayMs={index * 90}>
      <article
        onPointerMove={handleCardMove}
        onPointerLeave={handleCardLeave}
        className={`group relative h-full rounded-[2rem] p-[1.5px] transition-all duration-300 hover:-translate-y-1 ${
          isObsidian
            ? "bg-[linear-gradient(135deg,rgba(255,255,255,0.72)_0%,rgba(148,163,184,0.28)_34%,rgba(252,170,48,0.55)_72%,rgba(203,213,225,0.42)_100%)] shadow-[0_22px_54px_rgba(15,15,15,0.18)]"
            : "bg-[linear-gradient(135deg,#FFFFFF_0%,#94A3B8_28%,#FCAA30_62%,#CBD5E1_100%)] shadow-[0_18px_46px_rgba(15,15,15,0.08)] hover:shadow-[0_24px_56px_rgba(15,15,15,0.12)]"
        }`}
      >
        <div
          className={`relative flex h-full flex-col justify-between overflow-hidden rounded-[calc(2rem-1.5px)] p-6 sm:p-8 ${
            isObsidian
              ? "bg-[linear-gradient(145deg,#23262B_0%,#131518_56%,#0A0B0D_100%)] text-white"
              : "bg-[linear-gradient(155deg,#FFFFFF_0%,#F6F8FB_54%,#EEF2F6_100%)] text-[#0F0F0F]"
          }`}
        >
          {/* Card-level Cursor Spotlight */}
          <div
            ref={cardGlowRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
          />

          <div className="relative z-10">
            {/* Compact Executive Portrait beside Name, Role & Badge */}
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div
                ref={photoShellRef}
                onPointerMove={handlePhotoMove}
                onPointerLeave={handlePhotoLeave}
                className={`${styles.photoOuterShell} h-36 w-32 shrink-0 sm:h-40 sm:w-36`}
              >
                <div aria-hidden="true" className={styles.photoHaloSpinner} />
                <div className={styles.photoViewport}>
                  <Image
                    src={founder.photoSrc}
                    alt={founder.photoAlt}
                    fill
                    sizes="(max-width: 640px) 128px, 144px"
                    className={`${styles.photoPortraitImg} object-cover object-top`}
                  />
                  <div aria-hidden="true" className={styles.photoSapphireSweep} />
                  <div aria-hidden="true" className={styles.photoCursorGlow} />
                  <div aria-hidden="true" className={styles.photoInnerBevel} />
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isObsidian
                        ? "border border-white/15 bg-white/[0.06] text-[#CBD5E1]"
                        : "border border-black/[0.08] bg-white text-[#475569] shadow-sm"
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#13B75E]" />
                    Director
                  </span>
                </div>

                <p
                  className={`mt-2.5 text-[11px] font-bold uppercase tracking-[0.22em] ${
                    isObsidian ? "text-[#FCAA30]" : "text-[#9E7524]"
                  }`}
                >
                  {founder.role}
                </p>

                <h3
                  className={`mt-1 font-display text-2xl font-semibold leading-tight tracking-[-0.02em] ${
                    isObsidian ? "text-white" : "text-[#0F0F0F]"
                  }`}
                >
                  {founder.name}
                </h3>
              </div>
            </div>

            <p
              className={`mt-5 text-sm leading-[1.75] sm:text-base ${
                isObsidian ? "text-[#CBD5E1]" : "text-[#4A4F57]"
              }`}
            >
              {founder.summary}
            </p>
          </div>

          <div className="relative z-10 mt-6 space-y-4">
            <div className="flex flex-wrap gap-2">
              {founder.pillars.map((pillar) => (
                <span
                  key={pillar}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    isObsidian
                      ? "border border-white/12 bg-white/[0.06] text-white"
                      : "border border-black/[0.08] bg-white text-[#0F0F0F] shadow-[0_2px_8px_rgba(15,15,15,0.04)]"
                  }`}
                >
                  {pillar}
                </span>
              ))}
            </div>

            <div
              className={`flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs ${
                isObsidian
                  ? "border-white/10 text-[#94A3B8]"
                  : "border-black/[0.07] text-[#64748B]"
              }`}
            >
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Building2 className="h-3.5 w-3.5 text-[#FCAA30]" />
                {founder.entity}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <MapPin className="h-3.5 w-3.5 text-[#0667F4]" />
                {founder.location}
              </span>
            </div>
          </div>
        </div>
      </article>
    </RevealOnScroll>
  );
}

export function FoundersSection() {
  return (
    <section
      id="founders"
      aria-labelledby="founders-heading"
      className="relative overflow-hidden border-b border-[#EBEBEB] bg-[#F8FAFC] py-20 text-[#0F0F0F] sm:py-28"
    >
      {/* Subtle Chrome & Gold Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-36 bottom-0 h-[380px] w-[380px] rounded-full bg-[#FCAA30]/10 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-36 top-12 h-[380px] w-[380px] rounded-full bg-[#0667F4]/[0.06] blur-[120px]"
      />

      <div className="aurum-container relative z-10">
        <RevealOnScroll className="flex flex-col justify-between gap-6 border-b border-black/[0.08] pb-10 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C69A43]/35 bg-[#FAF7F0] px-4 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FCAA30]" aria-hidden="true" />
              <span className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9E7524]">
                FOUNDERS &amp; LEADERSHIP
              </span>
            </div>

            <h2
              id="founders-heading"
              className="mt-4 font-display text-3xl font-semibold leading-[1.06] tracking-[-0.03em] text-[#0F0F0F] sm:text-5xl"
            >
              Leadership Built on{" "}
              <span className="bg-gradient-to-r from-[#8E671D] via-[#FCAA30] to-[#8E671D] bg-clip-text text-transparent">
                Operational Discipline.
              </span>
            </h2>
          </div>

          <p className="max-w-md text-sm leading-relaxed text-[#525760] sm:text-base">
            Led by the founding directors of Aurum Fleet Solutions Private Limited — combining
            structured fleet deployment, transparent agreements, and hub-level accountability.
          </p>
        </RevealOnScroll>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {FOUNDERS.map((founder, idx) => (
            <FounderCard key={founder.name} founder={founder} index={idx} />
          ))}
        </div>

        <RevealOnScroll delayMs={160}>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-black/[0.07] bg-white/85 px-6 py-4 backdrop-blur-md">
            <p className="text-xs font-medium text-[#525760] sm:text-sm">
              <strong className="font-semibold text-[#0F0F0F]">
                Aurum Fleet Solutions Private Limited
              </strong>{" "}
              · Incorporated 21 May 2026 · Sector 62, Noida
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F0F0F] transition hover:text-[#9E7524] sm:text-sm"
              >
                Company Profile
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0667F4] transition hover:underline sm:text-sm"
              >
                Connect With Team
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
