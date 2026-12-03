import type { Metadata } from "next";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { buildPageMetadata } from "@/lib/seo";
import {
  hasStaffRole,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth";
import { RiderApplicationsAdmin } from "@/components/RiderApplicationsAdmin";
import styles from "@/app/rider-onboarding/onboarding.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Rider Applications Review | Staff",
  description: "Staff-only rider onboarding review workspace for Aurum Fleet Solutions.",
  path: "/admin/rider-applications",
  noIndex: true,
});

export default async function RiderApplicationsAdminPage() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(
    rawToken ? decodeURIComponent(rawToken) : undefined
  );
  const authorized = hasStaffRole(session);

  return (
    <div className={`${styles.canvas} flex flex-col`}>
      <header className={`${styles.glassHeader} sticky top-0 z-30`}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Image
              src="/images/aurum-emblem.png"
              alt="Aurum Fleet Solutions AF Emblem"
              width={36}
              height={36}
              className="h-8 w-8 object-contain"
            />
            <div className="leading-tight">
              <span className="block font-display text-base font-semibold text-[#0F0F0F]">
                AURUM <span className="font-normal text-[#666666]">STAFF</span>
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#117846]">
                Rider Onboarding Review
              </span>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-[#0F0F0F] transition hover:border-[#0F0F0F]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Aurum Home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-[#9E7524]">
              <Shield className="h-3.5 w-3.5 text-[#117846]" />
              Aurum Operations · Staff Only
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.03em] text-[#0F0F0F] sm:text-4xl">
              Rider Applications Review
            </h1>
            <p className="mt-2 text-sm text-[#555555]">
              Inspect submitted profiles, review private KYC files through authenticated routes, and
              record internal review updates. All actions are written to the audit log.
            </p>
          </div>
        </div>

        {!authorized ? (
          <div className={`${styles.glassPanel} rounded-3xl p-8 text-center`}>
            <p className="font-display text-lg font-semibold text-[#0F0F0F]">
              Staff Authentication Required
            </p>
            <p className="mt-2 text-sm text-[#555555]">
              Sign in with an authorised Aurum staff session to access rider onboarding applications
              and private KYC files.
            </p>
          </div>
        ) : (
          <RiderApplicationsAdmin />
        )}
      </main>
    </div>
  );
}
