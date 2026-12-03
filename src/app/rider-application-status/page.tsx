import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buildPageMetadata } from "@/lib/seo";
import { RiderApplicationStatus } from "@/components/RiderApplicationStatus";
import { AurumLiquidBackdrop } from "@/components/AurumLiquidBackdrop";
import { LiquidCursorAura } from "@/components/LiquidCursorAura";
import styles from "@/app/rider-onboarding/onboarding.module.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Check Rider Application Status",
  description: "Securely check your Aurum EV rider onboarding application status.",
  path: "/rider-application-status",
  noIndex: true,
});

export default function RiderApplicationStatusPage() {
  return (
    <div className={`${styles.canvas} flex flex-col`}>
      <AurumLiquidBackdrop />
      <LiquidCursorAura />
      <header className={`${styles.glassHeader} sticky top-0 z-30`}>
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Image
              src="/images/aurum-emblem.png"
              alt="Aurum Fleet Solutions AF Emblem"
              width={36}
              height={36}
              className="h-8 w-8 object-contain"
            />
            <span className="font-display text-base font-semibold tracking-tight text-white">
              AURUM <span className="font-normal text-[#94A3B8]">EV</span>
            </span>
          </div>

          <Link
            href="/rider-onboarding"
            className={`${styles.btnCrystalGlass} inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Rider Onboarding
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-7">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#FCAA30]">
            Aurum Rider Hub
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
            Rider Application Status
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#94A3B8]">
            Use the reference code and private status code shown when you submitted your rider
            application.
          </p>
        </div>

        <RiderApplicationStatus />
      </main>
    </div>
  );
}
