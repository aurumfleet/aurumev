import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { query } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo";
import { RiderOnboardingHero } from "@/components/RiderOnboardingHero";
import {
  RiderOnboardingForm,
  type OnboardingRentalPlan,
} from "@/components/RiderOnboardingForm";
import { AurumLiquidBackdrop } from "@/components/AurumLiquidBackdrop";
import { LiquidCursorAura } from "@/components/LiquidCursorAura";
import styles from "./onboarding.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Rider Onboarding Application",
  description:
    "Submit your delivery rider profile and scanned KYC documents securely to Aurum Fleet Solutions Pvt Ltd.",
  path: "/rider-onboarding",
});

export default async function RiderOnboardingPage() {
  let plans: OnboardingRentalPlan[] = [];
  try {
    const res = await query<OnboardingRentalPlan>(
      `SELECT id, plan_name, duration_type, category, base_rate, security_deposit,
              pricing_approved, included_km, description
       FROM rental_plans
       WHERE is_active = TRUE
       ORDER BY pricing_approved DESC, duration_type ASC`
    );
    plans = res.rows;
  } catch {
    plans = [];
  }

  return (
    <div className={`${styles.canvas} flex flex-col`}>
      <AurumLiquidBackdrop />
      <LiquidCursorAura />

      {/* Page-scoped Apple Liquid Glass Header featuring the existing AF emblem */}
      <header className={`${styles.glassHeader} sticky top-0 z-30`}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3.5 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Image
              src="/images/aurum-emblem.png"
              alt="Aurum Fleet Solutions AF Emblem"
              width={40}
              height={40}
              className="h-8 w-8 shrink-0 object-contain sm:h-9 sm:w-9"
              priority
            />
            <div className="min-w-0 leading-tight">
              <span className="block truncate font-display text-sm font-semibold tracking-tight text-white sm:text-base">
                AURUM <span className="font-normal text-[#94A3B8]">EV</span>
              </span>
              <span className="block truncate text-[9px] font-semibold uppercase tracking-[0.12em] text-[#FCAA30] sm:text-[10px] sm:tracking-[0.22em]">
                Rider Onboarding
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <Link
              href="/rider-application-status"
              className={`${styles.btnCrystalGlass} whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-white sm:px-3.5 sm:text-xs`}
            >
              Status Lookup
            </Link>
            <Link
              href="/"
              className={`${styles.btnCrystalGlass} inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-white sm:gap-1.5 sm:px-3.5 sm:text-xs`}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>
                <span className="hidden sm:inline">Aurum </span>Home
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-10">
        <RiderOnboardingHero />
        <RiderOnboardingForm initialPlans={plans} />
      </main>

      <footer className="relative z-10 border-t border-white/15 bg-black/40 py-6 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-[#94A3B8] sm:flex-row sm:px-6">
          <p>Aurum Fleet Solutions Pvt Ltd · Rider KYC &amp; Onboarding</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy-policy" className="font-medium text-[#60A5FA] hover:underline">
              Privacy Policy
            </Link>
            <Link
              href="/rider-application-status"
              className="font-medium text-white hover:underline"
            >
              Application Status
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
