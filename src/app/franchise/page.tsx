import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Layers, Settings2, TrendingUp } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { FranchiseSection } from "@/components/FranchiseSection";
import FlipCard from "@/components/FlipCard";
import HoloMosaic from "@/components/HoloMosaic";
import { FRANCHISE_AT_A_GLANCE } from "@/data/franchise-plans";
import { formatINR } from "@/data/investment-plans";
import { getAppUrl } from "@/lib/app-url";
import {
  buildBreadcrumbJsonLd,
  buildFranchiseFaqJsonLd,
  buildMobilityServicesJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
  safeJsonLd,
} from "@/lib/seo";

const FRANCHISE_DESC =
  "Launch an Aurum EV city hub franchise across 25, 50, or 100 EVs with clear setup cost, monthly rental yield, and 5-year ROI projections across India.";

export const metadata: Metadata = buildPageMetadata({
  title: "EV Franchise Plan | 25, 50 & 100 EV City Hubs",
  description: FRANCHISE_DESC,
  path: "/franchise",
  keywords: [
    "Aurum EV franchise",
    "electric scooter franchise India",
    "EV rental hub dealership",
    "Aurum Fleet Solutions franchise plan",
  ],
});

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Select Your Hub Scale",
    desc: "Choose between 25 EV, 50 EV, or 100 EV fleet plans matching your city size, commercial space, and capital budget.",
    icon: Layers,
  },
  {
    step: "02",
    title: "Set Up Your Authorized Hub",
    desc: "Launch under Aurum EV branding using our ready rider KYC onboarding templates, maintenance SOPs, and staff orientation.",
    icon: Settings2,
  },
  {
    step: "03",
    title: "Generate Monthly Fleet Rental",
    desc: "Serve last-mile delivery riders & city commuters with scheduled monthly rental per EV across a 5-year horizon.",
    icon: TrendingUp,
  },
] as const;

export default function FranchisePage() {
  const appUrl = getAppUrl();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(appUrl, [
    { name: "Home", path: "/" },
    { name: "Franchise", path: "/franchise" },
  ]);
  const franchiseFaqJsonLd = buildFranchiseFaqJsonLd();
  const mobilityServicesJsonLd = buildMobilityServicesJsonLd(appUrl);
  const webPageJsonLd = buildWebPageJsonLd(appUrl, {
    path: "/franchise",
    name: "EV Franchise Plan | 25, 50 & 100 EV City Hubs | AURUM EV",
    description: FRANCHISE_DESC,
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(webPageJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(franchiseFaqJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(mobilityServicesJsonLd) }}
      />
      <Navbar />

      <main className="flex-1">
        {/* Luxury Obsidian Hero Banner with Interactive HoloMosaic */}
        <section className="relative overflow-hidden bg-[#0A0B0E] py-16 text-white sm:py-24">
          <HoloMosaic
            aria-hidden="true"
            color="#0b0c10"
            metalColor="#e8ebf1"
            spectrum="warm"
            tileSize={1}
            gap={0.08}
            scatter={0.3}
            tilt={0.35}
            saturation={0.2}
            intensity={1.15}
            ripple={0.6}
            glitter={0.8}
            sheen={0.8}
            grain={0.06}
            speed={0.48}
            fade={0.38}
            opacity={0.65}
            intro={true}
            mouseInteraction={true}
            flipOnClick={true}
            className="pointer-events-none !absolute inset-0 z-0"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r from-[#0A0B0E]/85 via-[#0A0B0E]/60 to-[#0A0B0E]/35"
          />

          <div className="aurum-container relative z-10 grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#FCAA30]/35 bg-white/[0.06] px-4 py-1.5 backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#FCAA30]" aria-hidden="true" />
                <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#F5CF7E]">
                  Aurum Hub Franchise · Authorized Partner Model
                </span>
              </div>

              <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-white sm:text-5xl lg:text-[56px]">
                Build Your{" "}
                <span className="bg-gradient-to-r from-white via-[#FBE3B4] to-[#FCAA30] bg-clip-text text-transparent">
                  Electric Mobility Rental Fleet
                </span>
              </h1>

              <p className="geo-summary mt-4 max-w-2xl text-sm leading-relaxed text-[#D4D4D8] sm:text-base">
                Partner with Aurum Fleet Solutions Pvt Ltd to launch an authorized city EV rental
                hub. Simple, transparent unit economics spanning 25, 50, and 100 electric
                two-wheelers with dedicated hub setup support.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <a href="#franchise-plans" className="aurum-pill-mango inline-flex items-center gap-2">
                  <span>Compare 25 / 50 / 100 EV Plans</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#franchise-enquiry-form"
                  className="inline-flex items-center justify-center rounded-full border border-white/25 bg-white/[0.08] px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:border-[#FCAA30]/60 hover:bg-white/[0.15]"
                >
                  Apply for Franchise
                </a>
                <Link
                  href="/invest"
                  className="inline-flex items-center justify-center rounded-full border border-white/15 px-5 py-3 text-sm font-medium text-[#CBD5E1] transition hover:border-white/35 hover:text-white"
                >
                  View EV Investment Plans
                </Link>
              </div>
            </div>

            {/* Right Quick Facts Snapshot Card */}
            <div className="lg:col-span-5">
              <div className="rounded-[1.75rem] border border-white/20 bg-white/[0.06] p-6 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.45)] sm:p-7">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FCAA30]">
                  Franchise Snapshot
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3.5">
                  <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Aurum Rate / EV
                    </p>
                    <p className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                      {formatINR(FRANCHISE_AT_A_GLANCE.aurumRatePerEv)}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      {FRANCHISE_AT_A_GLANCE.rateBreakdown}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Fleet Options
                    </p>
                    <p className="mt-1 font-display text-xl font-bold text-white">
                      {FRANCHISE_AT_A_GLANCE.fleetOptionsLabel}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">3 Hub Tiers</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Monthly Rental / EV
                    </p>
                    <p className="mt-1 font-display text-xl font-bold text-[#FCAA30] tabular-nums">
                      {FRANCHISE_AT_A_GLANCE.rentalRangeLabel}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">Tier-Based Yield</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      5 Years ROI
                    </p>
                    <p className="mt-1 font-display text-xl font-bold text-[#13B75E] tabular-nums">
                      ≈ 273% – 377%
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      {FRANCHISE_AT_A_GLANCE.tenureMonths}-Month Horizon
                    </p>
                  </div>
                </div>
                <ul className="mt-4 space-y-1.5 border-t border-white/10 pt-3.5 text-xs text-[#E2E8F0]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#13B75E]" />
                    <span>Clear split of Vehicle Value + Setup Cost + Monthly Rental</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#13B75E]" />
                    <span>Standardized rider KYC &amp; hub maintenance playbook included</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* EASY-TO-UNDERSTAND 3-STEP EXPLAINER */}
        <section className="border-b border-[#E5E7EB] bg-white py-12 sm:py-16">
          <div className="aurum-container">
            <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9E7524]">
                  Simple 3-Step Overview
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-[-0.025em] text-[#0F0F0F] sm:text-3xl">
                  How the Aurum Franchise Works
                </h2>
              </div>
              <p className="max-w-md text-xs leading-relaxed text-[#64748B] sm:text-sm">
                Everything is structured cleanly—so city partners know exact capital setup,
                monthly rental output, and operational support upfront.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <FlipCard
                    key={item.step}
                    axis="y"
                    flipOnClick
                    draggable
                    tilt
                    tiltMax={10}
                    glare
                    glareOpacity={0.2}
                    hoverScale={1.02}
                    perspective={1100}
                    width="100%"
                    height={235}
                    radius={24}
                    background="transparent"
                    shadow
                    shadowColor="#0F0F0F"
                    shadowOpacity={0.16}
                    ariaLabel={`Franchise step ${item.step}: ${item.title}`}
                    front={
                      <div className="flex h-full w-full flex-col justify-between rounded-3xl border border-black/[0.06] bg-[#FAFBFD] p-6">
                        <div className="flex items-center justify-between">
                          <span className="rounded-full border border-[#C69A43]/30 bg-[#FAF7F0] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#9E7524]">
                            Step {item.step}
                          </span>
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#0F0F0F] shadow-sm">
                            <Icon className="h-4 w-4" />
                          </span>
                        </div>
                        <div>
                          <h3 className="mt-4 font-display text-lg font-semibold text-[#0F0F0F]">
                            {item.title}
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#52525B] sm:text-sm">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    }
                    back={
                      <div className="flex h-full w-full flex-col justify-between rounded-3xl bg-[linear-gradient(145deg,#1D2025_0%,#0B0C0E_100%)] p-6 text-white">
                        <div>
                          <span className="inline-block rounded-full border border-[#FCAA30]/35 bg-[#FCAA30]/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FCAA30]">
                            Step {item.step} · Highlights
                          </span>
                          <h3 className="mt-3 font-display text-lg font-semibold text-white">
                            {item.title}
                          </h3>
                          <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                            {item.desc}
                          </p>
                        </div>
                        <a
                          href="#franchise-plans"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FCAA30] hover:underline"
                        >
                          <span>See 25 / 50 / 100 EV Plans</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    }
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* FULL FRANCHISE PLANS (25 / 50 / 100 EV), PLAN AT A GLANCE & ENQUIRY DESK */}
        <FranchiseSection showHeader={false} />
      </main>

      <Footer />
    </div>
  );
}
