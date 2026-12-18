"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowDownRight,
  Bike,
  Building2,
  Calendar,
  CheckCircle2,
  Coins,
  MapPin,
  MessageCircle,
  RotateCw,
  Send,
  TrendingUp,
  Wrench,
} from "lucide-react";
import { RevealOnScroll } from "./MotionPrimitives";
import FlipCard from "./FlipCard";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { formatINR } from "@/data/investment-plans";
import {
  FRANCHISE_AT_A_GLANCE,
  FRANCHISE_PLANS,
  type FranchiseEvUnits,
} from "@/data/franchise-plans";

const WHATSAPP_FRANCHISE_NUMBER = "917779990277";

const AURUM_SUPPORT_LIST = [
  "Authorized Aurum EV hub branding & launch playbook",
  "EV fleet allocation aligned to 25, 50 & 100 EV plans",
  "Rider onboarding workflows, KYC checks & service SOPs",
  "Centralized partner support & digital enquiry routing",
] as const;

const PARTNER_ELIGIBILITY_LIST = [
  "Accessible ground-floor commercial hub & EV parking bay",
  "Local city market familiarity and rider coordination readiness",
  "Commitment to preventive maintenance & service SLAs",
  "Formal KYC & territory verification prior to sign-off",
] as const;

type PlanOptionValue = `${FranchiseEvUnits} EV Fleet Plan` | "Custom City Hub Discussion";

const PLAN_OPTIONS: readonly PlanOptionValue[] = [
  "25 EV Fleet Plan",
  "50 EV Fleet Plan",
  "100 EV Fleet Plan",
  "Custom City Hub Discussion",
] as const;

export function FranchiseSection({ showHeader = true }: { showHeader?: boolean }) {
  const [selectedUnits, setSelectedUnits] = useState<FranchiseEvUnits>(50);
  const [selectedPlanOption, setSelectedPlanOption] =
    useState<PlanOptionValue>("50 EV Fleet Plan");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    msg: string;
    waUrl?: string;
  } | null>(null);

  const activePlan =
    FRANCHISE_PLANS.find((p) => p.evUnits === selectedUnits) ?? FRANCHISE_PLANS[1];

  function handleSelectTier(units: FranchiseEvUnits, scrollToForm = false) {
    setSelectedUnits(units);
    setSelectedPlanOption(`${units} EV Fleet Plan`);
    if (scrollToForm && typeof document !== "undefined") {
      document
        .getElementById("franchise-enquiry-form")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function buildWhatsAppUrl(leadCode?: string): string {
    const lines = [
      "Hi AURUM EV Team, I would like to enquire about the Aurum EV Franchise Plan:",
      leadCode ? `Reference: ${leadCode}` : null,
      `Selected Plan: ${selectedPlanOption}`,
      fullName ? `Applicant Name: ${fullName.trim()}` : null,
      phone ? `Mobile: ${phone.trim()}` : null,
      email ? `Email: ${email.trim()}` : null,
      city ? `Target City / State: ${city.trim()}` : null,
      details.trim() ? `Space & Background: ${details.trim()}` : null,
    ].filter(Boolean);
    return `https://wa.me/${WHATSAPP_FRANCHISE_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    const trimmedCity = city.trim();
    const trimmedEmail = email.trim();
    const trimmedDetails = details.trim();

    if (trimmedName.length < 2) {
      setResult({ ok: false, msg: "Please enter your full name (at least 2 characters)." });
      return;
    }
    if (trimmedPhone.length < 8) {
      setResult({ ok: false, msg: "Please enter a valid mobile number." });
      return;
    }
    if (trimmedCity.length < 2) {
      setResult({ ok: false, msg: "Please enter your target city or district." });
      return;
    }

    const requirementSummary = [
      `[Franchise Plan Enquiry] Plan: ${selectedPlanOption}`,
      `Target City: ${trimmedCity}`,
      trimmedDetails ? `Notes: ${trimmedDetails}` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: trimmedName,
          phone: trimmedPhone,
          email: trimmedEmail,
          city: trimmedCity.slice(0, 80),
          leadCategory: "corporate",
          source: "business_partnerships",
          campaignName: "franchise_launch",
          requirement: requirementSummary.slice(0, 2000),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setResult({
          ok: false,
          msg: data.error || "Unable to submit franchise enquiry. Please check your details.",
        });
        return;
      }

      trackAnalyticsEvent("business_enquiry_submit", {
        category: "franchise",
        city: trimmedCity.slice(0, 40),
        source: "franchise_section",
      });

      const waUrl = buildWhatsAppUrl(data.leadCode);
      setResult({
        ok: true,
        msg: `Franchise enquiry received for ${selectedPlanOption}. Reference: ${data.leadCode}.`,
        waUrl,
      });

      window.open(waUrl, "_blank", "noopener,noreferrer");
      setFullName("");
      setPhone("");
      setEmail("");
      setCity("");
      setDetails("");
    } catch {
      setResult({
        ok: false,
        msg: "Network error while submitting enquiry. Please try again or message us on WhatsApp.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="franchise"
      aria-labelledby={showHeader ? "franchise-heading" : undefined}
      aria-label={showHeader ? undefined : "Aurum EV Franchise Fleet Plans and Enquiry"}
      className="relative scroll-mt-24 overflow-hidden border-t border-[#EBEBEB] bg-gradient-to-b from-[#FAFBFD] via-white to-[#F4F6F9] py-16 text-[#0F0F0F] sm:scroll-mt-28 sm:py-24"
    >
      {/* Subtle Champagne Gold & Chrome Radial Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[460px] bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(252,170,48,0.09),rgba(148,163,184,0.06)_48%,transparent_78%)]"
      />

      <div className="aurum-container relative z-10 space-y-12">
        {showHeader && (
          <RevealOnScroll className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C69A43]/35 bg-[#FAF7F0] px-4 py-1.5">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FCAA30] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FCAA30]" />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9E7524]">
                NEW LAUNCH · FRANCHISE PLAN
              </span>
            </div>

            <h2
              id="franchise-heading"
              className="mt-4 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#0F0F0F] sm:text-5xl lg:text-[52px]"
            >
              Aurum EV{" "}
              <span className="bg-gradient-to-r from-[#8E671D] via-[#FCAA30] to-[#8E671D] bg-clip-text text-transparent">
                Franchise Plan
              </span>
            </h2>

            <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-relaxed text-[#52525B] sm:text-base">
              Build your electric mobility rental fleet with Aurum Fleet Solutions Pvt Ltd across
              structured 25 EV, 50 EV, and 100 EV city hub plans.
            </p>
          </RevealOnScroll>
        )}

        {/* 3 FRANCHISE TIER CARDS: 25 EV | 50 EV | 100 EV */}
        <RevealOnScroll delayMs={40}>
          <div id="franchise-plans" className="grid scroll-mt-28 gap-6 lg:grid-cols-3">
            {FRANCHISE_PLANS.map((plan) => {
              const isSelected = selectedUnits === plan.evUnits;
              const isFlagship = plan.evUnits === 100;
              const isPopular = plan.evUnits === 50;
              const total60MonthRental = plan.monthlyRental * FRANCHISE_AT_A_GLANCE.tenureMonths;
              const projected5YearSurplus = total60MonthRental - plan.totalPlanValue;

              const metricRows = [
                {
                  label: "Vehicle Value",
                  value: formatINR(plan.vehicleValue),
                  icon: Bike,
                  highlight: false,
                },
                {
                  label: "Setup Cost",
                  value: formatINR(plan.setupCost),
                  icon: Wrench,
                  highlight: false,
                },
                {
                  label: "Total Plan Value",
                  value: formatINR(plan.totalPlanValue),
                  icon: Coins,
                  highlight: true,
                },
                {
                  label: "Monthly Rental",
                  value: formatINR(plan.monthlyRental),
                  icon: Calendar,
                  highlight: false,
                },
                {
                  label: "Rental Per EV",
                  value: formatINR(plan.rentalPerEv),
                  icon: Bike,
                  highlight: false,
                },
              ] as const;

              const borderGradientClass =
                isSelected || isFlagship
                  ? "bg-[linear-gradient(135deg,#FFFFFF_0%,#FCAA30_35%,#FDE6B6_65%,#C69A43_100%)]"
                  : "bg-[linear-gradient(135deg,#FFFFFF_0%,#CBD5E1_36%,#F8FAFC_68%,#CBD5E1_100%)]";

              const frontFace = (
                <div
                  className={`flex h-full w-full flex-col rounded-[2rem] p-[1.5px] ${borderGradientClass}`}
                >
                  <div className="flex h-full flex-col overflow-hidden rounded-[calc(2rem-1.5px)] bg-white">
                    {/* Obsidian Plan Header */}
                    <div className="relative bg-[linear-gradient(145deg,#1D2025_0%,#0E1013_65%,#08090B_100%)] px-6 pb-5 pt-6 text-center text-white">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E2E8F0]">
                          {plan.badgeLabel}
                        </span>
                        {isPopular || isFlagship ? (
                          <span className="rounded-full bg-gradient-to-r from-[#FCAA30] to-[#F5CF7E] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#0F0F0F]">
                            {isFlagship ? "Maximum Scale" : "Recommended"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#94A3B8]">
                            <RotateCw className="h-3 w-3 text-[#FCAA30]" />
                            Flip
                          </span>
                        )}
                      </div>

                      <p className="mt-4 font-display text-4xl font-bold tracking-[-0.03em] text-white sm:text-[42px]">
                        {plan.evUnits}{" "}
                        <span className="bg-gradient-to-r from-[#FCAA30] to-[#FDE6B6] bg-clip-text text-transparent">
                          EV
                        </span>
                      </p>

                      <div className="mx-auto mt-2.5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#FCAA30] via-[#FFD27D] to-[#FCAA30] px-4 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#0F0F0F] shadow-sm">
                        <span>Fleet Plan</span>
                      </div>
                    </div>

                    {/* Light Cream/Gold Financial Rows */}
                    <div className="flex-1 space-y-2 bg-[#FAF7F0]/65 px-5 py-4">
                      {metricRows.map((row) => {
                        const Icon = row.icon;
                        return (
                          <div
                            key={row.label}
                            className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                              row.highlight
                                ? "border-[#FCAA30]/55 bg-white shadow-[0_6px_18px_rgba(252,170,48,0.12)]"
                                : "border-[#E5DEC9]/80 bg-white/95"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FDE6B6] to-[#FCAA30] text-[#0F0F0F]">
                                <Icon className="h-4 w-4" />
                              </span>
                              <span className="text-xs font-semibold text-[#52525B]">
                                {row.label}
                              </span>
                            </div>
                            <span
                              className={`font-display text-base font-bold tabular-nums sm:text-lg ${
                                row.highlight ? "text-[#9E7524]" : "text-[#0F0F0F]"
                              }`}
                            >
                              {row.value}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Obsidian 5-Year ROI Footer + Select CTA */}
                    <div className="bg-[linear-gradient(145deg,#181A1F_0%,#0B0C0E_100%)] px-6 pb-5 pt-4 text-white">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FCAA30]/35 bg-[#FCAA30]/15 text-[#FCAA30]">
                            <TrendingUp className="h-5 w-5" />
                          </span>
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F5CF7E]">
                              ROI
                            </p>
                            <p className="text-xs font-medium text-[#CBD5E1]">
                              {FRANCHISE_AT_A_GLANCE.tenureYears} Years ROI
                            </p>
                          </div>
                        </div>
                        <p className="font-display text-3xl font-bold tracking-tight text-[#FCAA30] tabular-nums">
                          ≈ {plan.fiveYearRoiPercent}%
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectTier(plan.evUnits, true)}
                          className={`flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-xs font-bold uppercase tracking-[0.14em] transition ${
                            isSelected
                              ? "bg-gradient-to-r from-[#FCAA30] via-[#FFD27D] to-[#FCAA30] text-[#0F0F0F] shadow-[0_8px_24px_rgba(252,170,48,0.35)]"
                              : "border border-white/20 bg-white/[0.08] text-white hover:border-[#FCAA30]/60 hover:bg-white/[0.14]"
                          }`}
                        >
                          <span>Select {plan.evUnits} EV Plan</span>
                          <ArrowDownRight className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#94A3B8]">
                        <RotateCw className="h-3 w-3 text-[#FCAA30]" />
                        <span>Click or drag card to flip</span>
                      </p>
                    </div>
                  </div>
                </div>
              );

              const backFace = (
                <div className="flex h-full w-full flex-col rounded-[2rem] bg-[linear-gradient(135deg,#FFFFFF_0%,#FCAA30_35%,#FDE6B6_65%,#C69A43_100%)] p-[1.5px]">
                  <div className="flex h-full flex-col justify-between overflow-hidden rounded-[calc(2rem-1.5px)] bg-[linear-gradient(155deg,#1D2025_0%,#111317_55%,#090A0D_100%)] p-6 text-white">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full border border-[#FCAA30]/35 bg-[#FCAA30]/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FCAA30]">
                          {plan.evUnits} EV Breakdown
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#CBD5E1]">
                          <RotateCw className="h-3 w-3 text-[#FCAA30]" />
                          Front
                        </span>
                      </div>

                      <h3 className="mt-4 font-display text-2xl font-bold tracking-tight text-white">
                        {FRANCHISE_AT_A_GLANCE.tenureYears}-Year Hub Projection
                      </h3>
                      <p className="mt-1 text-xs text-[#94A3B8]">
                        Based on {plan.evUnits} EVs @ {formatINR(plan.rentalPerEv)}/EV monthly
                        rental over {FRANCHISE_AT_A_GLANCE.tenureMonths} months.
                      </p>

                      <div className="mt-5 space-y-2.5">
                        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
                          <span className="text-xs text-[#CBD5E1]">60-Month Total Rental</span>
                          <span className="font-display text-base font-bold text-white tabular-nums">
                            {formatINR(total60MonthRental)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
                          <span className="text-xs text-[#CBD5E1]">Total Capital (EVs + Setup)</span>
                          <span className="font-display text-base font-bold text-[#E2E8F0] tabular-nums">
                            {formatINR(plan.totalPlanValue)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-2xl border border-[#FCAA30]/40 bg-[#FCAA30]/10 px-4 py-3">
                          <span className="text-xs font-semibold text-[#F5CF7E]">
                            Net 5-Yr Projection
                          </span>
                          <span className="font-display text-lg font-bold text-[#FCAA30] tabular-nums">
                            {formatINR(projected5YearSurplus)}
                          </span>
                        </div>
                      </div>

                      <ul className="mt-5 space-y-2 text-xs text-[#CBD5E1]">
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#13B75E]" />
                          <span>{formatINR(plan.vehicleValue)} EV fleet asset base</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#13B75E]" />
                          <span>{formatINR(plan.setupCost)} hub branding &amp; setup kit</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#13B75E]" />
                          <span>Rider KYC, SOP playbook &amp; partner support</span>
                        </li>
                      </ul>
                    </div>

                    <div className="pt-4">
                      <button
                        type="button"
                        onClick={() => handleSelectTier(plan.evUnits, true)}
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FCAA30] via-[#FFD27D] to-[#FCAA30] py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#0F0F0F] shadow-[0_8px_24px_rgba(252,170,48,0.35)] transition hover:brightness-105"
                      >
                        <span>Enquire for {plan.evUnits} EV</span>
                        <ArrowDownRight className="h-4 w-4" />
                      </button>
                      <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#94A3B8]">
                        <RotateCw className="h-3 w-3 text-[#FCAA30]" />
                        <span>Click or drag to flip back</span>
                      </p>
                    </div>
                  </div>
                </div>
              );

              return (
                <FlipCard
                  key={plan.evUnits}
                  front={frontFace}
                  back={backFace}
                  axis="y"
                  flipOnClick
                  draggable
                  tilt
                  tiltMax={9}
                  glare
                  glareOpacity={0.22}
                  hoverScale={1.02}
                  perspective={1200}
                  stiffness={170}
                  damping={20}
                  width="100%"
                  height={670}
                  radius={32}
                  background="transparent"
                  shadow
                  shadowColor="#101827"
                  shadowOpacity={0.26}
                  ariaLabel={`${plan.evUnits} EV Franchise Fleet Plan card`}
                />
              );
            })}
          </div>
        </RevealOnScroll>

        {/* PLAN AT A GLANCE STRIP */}
        <RevealOnScroll delayMs={60}>
          <div className="rounded-[1.75rem] bg-[linear-gradient(135deg,#FFFFFF_0%,#FCAA30_35%,#F8FAFC_65%,#C69A43_100%)] p-[1.5px] shadow-[0_18px_46px_rgba(198,154,67,0.12)]">
            <div className="rounded-[calc(1.75rem-1.5px)] bg-white px-6 py-6 sm:px-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#F1EDE4] pb-3.5">
                <span className="inline-flex items-center rounded-full bg-gradient-to-r from-[#FCAA30] to-[#F5CF7E] px-4 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#0F0F0F]">
                  Plan At A Glance
                </span>
                <p className="text-xs font-medium text-[#64748B]">
                  {FRANCHISE_AT_A_GLANCE.tenureYears}-Year ({FRANCHISE_AT_A_GLANCE.tenureMonths}{" "}
                  Months) Franchise Horizon · Commercial Hub Operations
                </p>
              </div>

              <div className="grid gap-5 divide-y divide-[#F1EDE4] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="flex items-center gap-3.5 sm:pr-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FAF7F0] text-[#9E7524]">
                    <Coins className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#64748B]">
                      Aurum Rate / EV
                    </p>
                    <p className="mt-0.5 font-display text-2xl font-bold text-[#0F0F0F] tabular-nums">
                      {formatINR(FRANCHISE_AT_A_GLANCE.aurumRatePerEv)}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {FRANCHISE_AT_A_GLANCE.rateBreakdown}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 pt-4 sm:px-6 sm:pt-0">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FAF7F0] text-[#9E7524]">
                    <Bike className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#64748B]">
                      Fleet Options
                    </p>
                    <p className="mt-0.5 font-display text-2xl font-bold text-[#0F0F0F]">
                      {FRANCHISE_AT_A_GLANCE.fleetOptionsLabel}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      Authorized City Hub Configurations
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 pt-4 sm:pl-6 sm:pt-0">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FAF7F0] text-[#9E7524]">
                    <Calendar className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#64748B]">
                      Rental / EV
                    </p>
                    <p className="mt-0.5 font-display text-2xl font-bold text-[#0F0F0F] tabular-nums">
                      {FRANCHISE_AT_A_GLANCE.rentalRangeLabel}
                    </p>
                    <p className="text-[11px] text-[#64748B]">Monthly Per EV Tier Schedule</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RevealOnScroll>

        {/* GEO-OPTIMIZED SIDE-BY-SIDE COMPARISON TABLE */}
        <RevealOnScroll delayMs={70}>
          <div className="overflow-hidden rounded-[1.75rem] border border-black/[0.07] bg-white shadow-[0_14px_38px_rgba(15,15,15,0.05)]">
            <div className="border-b border-[#EFECE4] bg-[#FAFBFD] px-6 py-4">
              <h3 className="font-display text-lg font-semibold text-[#0F0F0F]">
                Franchise Tier Comparison (25 vs 50 vs 100 EVs)
              </h3>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Side-by-side unit economics at {formatINR(FRANCHISE_AT_A_GLANCE.aurumRatePerEv)} per
                EV over a {FRANCHISE_AT_A_GLANCE.tenureYears}-year ({FRANCHISE_AT_A_GLANCE.tenureMonths}
                -month) horizon.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#EFECE4] bg-[#FAF7F0]/70 text-[11px] font-bold uppercase tracking-wider text-[#9E7524]">
                    <th className="px-5 py-3">Plan Metric</th>
                    {FRANCHISE_PLANS.map((plan) => (
                      <th key={plan.evUnits} className="px-5 py-3">
                        {plan.evUnits} EV Fleet Plan
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EDE4] text-[#0F0F0F]">
                  <tr>
                    <td className="px-5 py-3 font-medium text-[#52525B]">Vehicle Value</td>
                    {FRANCHISE_PLANS.map((p) => (
                      <td key={p.evUnits} className="px-5 py-3 font-semibold tabular-nums">
                        {formatINR(p.vehicleValue)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-5 py-3 font-medium text-[#52525B]">Setup Cost</td>
                    {FRANCHISE_PLANS.map((p) => (
                      <td key={p.evUnits} className="px-5 py-3 font-semibold tabular-nums">
                        {formatINR(p.setupCost)}
                      </td>
                    ))}
                  </tr>
                  <tr className="bg-[#FAF7F0]/40">
                    <td className="px-5 py-3 font-semibold text-[#9E7524]">Total Plan Value</td>
                    {FRANCHISE_PLANS.map((p) => (
                      <td
                        key={p.evUnits}
                        className="px-5 py-3 font-display text-base font-bold text-[#9E7524] tabular-nums"
                      >
                        {formatINR(p.totalPlanValue)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-5 py-3 font-medium text-[#52525B]">Monthly Rental</td>
                    {FRANCHISE_PLANS.map((p) => (
                      <td key={p.evUnits} className="px-5 py-3 font-semibold tabular-nums">
                        {formatINR(p.monthlyRental)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-5 py-3 font-medium text-[#52525B]">Rental Per EV / Month</td>
                    {FRANCHISE_PLANS.map((p) => (
                      <td key={p.evUnits} className="px-5 py-3 font-semibold tabular-nums">
                        {formatINR(p.rentalPerEv)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-5 py-3 font-medium text-[#52525B]">
                      {FRANCHISE_AT_A_GLANCE.tenureYears}-Year ROI Projection
                    </td>
                    {FRANCHISE_PLANS.map((p) => (
                      <td
                        key={p.evUnits}
                        className="px-5 py-3 font-display font-bold text-[#0E8A46] tabular-nums"
                      >
                        ≈ {p.fiveYearRoiPercent}%
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </RevealOnScroll>

        {/* SPLIT DETAILS & INLINE FRANCHISE ENQUIRY FORM */}
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* LEFT: DARK OBSIDIAN SUPPORT & SELECTED TIER BRIEF */}
          <RevealOnScroll delayMs={80} className="lg:col-span-6">
            <div className="rounded-[1.75rem] bg-[linear-gradient(135deg,rgba(255,255,255,0.72)_0%,rgba(148,163,184,0.28)_34%,rgba(252,170,48,0.52)_72%,rgba(203,213,225,0.42)_100%)] p-[1.5px] shadow-[0_20px_50px_rgba(15,15,15,0.14)]">
              <div className="relative overflow-hidden rounded-[calc(1.75rem-1.5px)] bg-[linear-gradient(145deg,#23262B_0%,#131518_56%,#0A0B0D_100%)] p-6 text-white sm:p-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/10 to-transparent"
                />

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FCAA30]">
                      Explore the Aurum EV Franchise Model
                    </p>
                    <p className="mt-1 text-sm text-[#E2E8F0]">
                      Active Selection:{" "}
                      <strong className="text-white">{activePlan.evUnits} EV Fleet Plan</strong> (
                      {formatINR(activePlan.totalPlanValue)} total value)
                    </p>
                  </div>
                  <span className="rounded-full border border-[#FCAA30]/40 bg-[#FCAA30]/15 px-3 py-1 text-xs font-bold text-[#FCAA30] tabular-nums">
                    {formatINR(activePlan.monthlyRental)} / mo
                  </span>
                </div>

                <div className="relative z-10 mt-6 grid gap-6 sm:grid-cols-2">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#FCAA30]">
                      <Building2 className="h-3.5 w-3.5" />
                      What Aurum Supports
                    </p>
                    <ul className="mt-3.5 space-y-2.5 text-xs leading-relaxed text-[#E2E8F0] sm:text-[13px]">
                      {AURUM_SUPPORT_LIST.map((point) => (
                        <li key={point} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#13B75E]" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="border-t border-white/10 pt-5 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#CBD5E1]">
                      <MapPin className="h-3.5 w-3.5 text-[#FCAA30]" />
                      Partner Readiness
                    </p>
                    <ul className="mt-3.5 space-y-2.5 text-xs leading-relaxed text-[#E2E8F0] sm:text-[13px]">
                      {PARTNER_ELIGIBILITY_LIST.map((point) => (
                        <li key={point} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FCAA30]" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <p className="relative z-10 mt-6 border-t border-white/10 pt-4 text-[11px] leading-relaxed text-[#94A3B8]">
                  Figures displayed represent illustrative 5-year (60-month) fleet projections based
                  on active deployment rates. Final franchise agreements, territory allocations, and
                  hub setup milestones are confirmed in writing after city evaluation.
                </p>
              </div>
            </div>
          </RevealOnScroll>

          {/* RIGHT: INTERACTIVE FRANCHISE APPLICATION FORM */}
          <RevealOnScroll delayMs={100} className="lg:col-span-6">
            <form
              id="franchise-enquiry-form"
              onSubmit={handleSubmit}
              className="aurum-card space-y-4 border border-black/[0.07] bg-white shadow-[0_24px_60px_rgba(15,15,15,0.08)]"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9E7524]">
                  Enquire Now · Franchise Desk
                </p>
                <h3 className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em] text-[#0F0F0F]">
                  Connect With Our Team
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#666666] sm:text-sm">
                  Select your preferred fleet plan and target city to receive the complete Aurum EV
                  Franchise brief.
                </p>
              </div>

              {result && (
                <div
                  role="status"
                  className={`flex items-start gap-2.5 rounded-xl p-3.5 text-xs sm:text-sm ${
                    result.ok
                      ? "bg-[#15865B]/10 text-[#15865B]"
                      : "bg-[#D94B4B]/10 text-[#D94B4B]"
                  }`}
                >
                  {result.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div className="space-y-2">
                    <p>{result.msg}</p>
                    {result.ok && result.waUrl && (
                      <a
                        href={result.waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1EB958]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Continue on WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="franchise-name"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#52525B]"
                  >
                    Full Name <span className="text-[#D94B4B]">*</span>
                  </label>
                  <input
                    id="franchise-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Applicant full name"
                    className="aurum-input"
                  />
                </div>
                <div>
                  <label
                    htmlFor="franchise-phone"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#52525B]"
                  >
                    Mobile Number <span className="text-[#D94B4B]">*</span>
                  </label>
                  <input
                    id="franchise-phone"
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="aurum-input"
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="franchise-city"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#52525B]"
                  >
                    Target City / State <span className="text-[#D94B4B]">*</span>
                  </label>
                  <input
                    id="franchise-city"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g., Jaipur, Rajasthan"
                    className="aurum-input"
                  />
                </div>
                <div>
                  <label
                    htmlFor="franchise-email"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#52525B]"
                  >
                    Email Address
                  </label>
                  <input
                    id="franchise-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="aurum-input"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="franchise-plan"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#52525B]"
                >
                  Preferred Franchise Plan <span className="text-[#D94B4B]">*</span>
                </label>
                <select
                  id="franchise-plan"
                  value={selectedPlanOption}
                  onChange={(e) => {
                    const val = e.target.value as PlanOptionValue;
                    setSelectedPlanOption(val);
                    if (val.startsWith("25 ")) setSelectedUnits(25);
                    else if (val.startsWith("50 ")) setSelectedUnits(50);
                    else if (val.startsWith("100 ")) setSelectedUnits(100);
                  }}
                  className="aurum-input"
                >
                  {PLAN_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="franchise-details"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#52525B]"
                >
                  Hub Space &amp; Mobility Background
                </label>
                <textarea
                  id="franchise-details"
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Share available hub space (if any), fleet/business experience, and target launch timeline..."
                  className="aurum-input resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="aurum-pill-mango flex w-full items-center justify-center gap-2 py-3.5 text-sm font-semibold disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>{submitting ? "Submitting Enquiry..." : "Enquire Now"}</span>
              </button>

              <p className="text-center text-[11px] text-[#64748B]">
                Submissions go directly to Aurum Fleet Solutions Partnerships Desk &amp; WhatsApp
                (+91 77799 90277).
              </p>
            </form>
          </RevealOnScroll>
        </div>
      </div>
    </section>
  );
}
