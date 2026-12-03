"use client";

import { useId, useState } from "react";
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock } from "lucide-react";
import styles from "@/app/rider-onboarding/onboarding.module.css";
import { LiquidGlassCard } from "@/components/LiquidGlassCard";

interface ApplicationStatusPayload {
  reference_code: string;
  status: string;
  city: string;
  preferred_plan_name: string | null;
  preferred_duration_type: string | null;
  created_at: string;
  updated_at: string;
}

const STATUS_BADGE: Record<
  string,
  { label: string; badgeClass: string; guidance: string }
> = {
  pending_review: {
    label: "Pending review",
    badgeClass: "bg-[#FCAA30]/15 text-[#FCD34D] border-[#FCAA30]/45",
    guidance: "Your application is queued for onboarding review.",
  },
  under_review: {
    label: "Under review",
    badgeClass: "bg-[#0667F4]/20 text-[#93C5FD] border-[#60A5FA]/40",
    guidance: "Our onboarding team is currently reviewing your documents.",
  },
  needs_update: {
    label: "Update requested",
    badgeClass: "bg-[#F59E0B]/20 text-[#FDE68A] border-[#F59E0B]/45",
    guidance: "A clearer scan or updated detail is needed; our team will contact you.",
  },
  approved: {
    label: "Approved",
    badgeClass: "bg-[#13B75E]/20 text-[#34D399] border-[#34D399]/40",
    guidance: "Initial review is complete. Our hub team will contact you shortly.",
  },
  declined: {
    label: "Declined",
    badgeClass: "bg-red-500/20 text-red-300 border-red-400/40",
    guidance: "Your application could not be progressed at this time.",
  },
};

export function RiderApplicationStatus({
  initialReference = "",
  onBackToApply,
}: {
  initialReference?: string;
  onBackToApply?: () => void;
}) {
  const fieldId = useId();
  const [reference, setReference] = useState(initialReference);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [application, setApplication] = useState<ApplicationStatusPayload | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setApplication(null);
    setBusy(true);

    try {
      const response = await fetch("/api/rider-application-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: reference.trim().toUpperCase(),
          token: token.trim(),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.application) {
        setError("No matching application found.");
        return;
      }
      setApplication(data.application);
    } catch {
      setError("Network error while checking status.");
    } finally {
      setBusy(false);
    }
  }

  const meta = application
    ? STATUS_BADGE[application.status] ?? {
        label: application.status,
        badgeClass: "bg-neutral-100 text-neutral-800 border-neutral-200",
        guidance: "Your application status has been recorded.",
      }
    : null;

  return (
    <LiquidGlassCard
      className={`${styles.stepReveal} rounded-[33px]`}
      innerClassName="rounded-[32px] p-6 sm:p-9"
    >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-white">
            Check Application Status
          </h2>
          {onBackToApply && (
            <button
              type="button"
              onClick={onBackToApply}
              className={`${styles.btnCrystalGlass} inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor={`${fieldId}-ref`}
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#CBD5E1]"
            >
              Application Reference
            </label>
            <input
              id={`${fieldId}-ref`}
              name="reference"
              type="text"
              required
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="AR-1234ABCD"
              className={`${styles.glassInput} w-full rounded-xl px-4 py-3 font-mono text-sm uppercase text-white outline-none placeholder:text-[#94A3B8]`}
            />
          </div>

          <div>
            <label
              htmlFor={`${fieldId}-token`}
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#CBD5E1]"
            >
              Private Status Code
            </label>
            <div className="relative">
              <input
                id={`${fieldId}-token`}
                name="token"
                type={showToken ? "text" : "password"}
                required
                minLength={20}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your private status code"
                className={`${styles.glassInput} w-full rounded-xl px-4 py-3 pr-11 font-mono text-sm text-white outline-none placeholder:text-[#94A3B8]`}
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                aria-label={showToken ? "Hide status code" : "Show status code"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#CBD5E1] hover:bg-white/10 hover:text-white"
              >
                {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className={`${styles.btnAurumMango} inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold disabled:opacity-60`}
          >
            <Lock className="h-4 w-4" />
            {busy ? "Checking…" : "View Status"}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2 rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-sm text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {application && meta && (
          <div className={`${styles.glassAccentGold} mt-6 rounded-2xl p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-[#FCD34D]">
                {application.reference_code} · {application.city}
              </span>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
            </div>

            <p className="mt-3 text-sm leading-6 text-white">{meta.guidance}</p>

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#CBD5E1]">
              <span>Submitted: {new Date(application.created_at).toLocaleDateString("en-IN")}</span>
              {application.preferred_plan_name && (
                <span>
                  Plan preference: {application.preferred_plan_name} (
                  {application.preferred_duration_type})
                </span>
              )}
            </div>
          </div>
        )}
    </LiquidGlassCard>
  );
}
