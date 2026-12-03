"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, FileText, RefreshCw, Search, Shield } from "lucide-react";
import styles from "@/app/rider-onboarding/onboarding.module.css";

interface AdminRiderApplication {
  id: string;
  reference_code: string;
  full_name: string;
  phone: string;
  email: string | null;
  city: string;
  delivery_platform: string | null;
  plan_name: string | null;
  duration_type: string | null;
  status: string;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  has_driving_licence: boolean;
  has_pan_card: boolean;
  has_address_proof: boolean;
}

const STATUS_META: Record<string, { label: string; pillClass: string }> = {
  pending_review: {
    label: "Pending review",
    pillClass: "bg-[#FFF7E6] text-[#8E6518] border-[#C69A43]/35",
  },
  under_review: {
    label: "Under review",
    pillClass: "bg-[#EBF2FF] text-[#0A4CB5] border-[#0667F4]/30",
  },
  needs_update: {
    label: "Update requested",
    pillClass: "bg-[#FFF1E6] text-[#B45309] border-[#F59E0B]/35",
  },
  approved: {
    label: "Approved",
    pillClass: "bg-[#E9F9F0] text-[#117846] border-[#13B75E]/35",
  },
  declined: {
    label: "Declined",
    pillClass: "bg-red-50 text-red-700 border-red-200",
  },
};

export function RiderApplicationsAdmin() {
  const [rows, setRows] = useState<AdminRiderApplication[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/rider-applications", {
        cache: "no-store",
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || "Unable to load rider applications.");
      }
      setRows(data.applications ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load rider applications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveReview(id: string, status: string, note: string) {
    setError("");
    setSavedNotice("");
    const response = await fetch(`/api/admin/rider-applications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, note }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      setError(data?.error || "Could not save review update.");
      return;
    }
    setSavedNotice("Review updated and recorded in the audit log.");
    await load();
  }

  const filteredRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.reference_code.toLowerCase().includes(q) ||
        row.full_name.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q) ||
        row.city.toLowerCase().includes(q)
      );
    });
  }, [rows, statusFilter, searchText]);

  if (loading) {
    return (
      <div className={`${styles.glassPanel} rounded-3xl p-8 text-sm text-[#555555]`}>
        Loading rider applications…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className={`${styles.glassPanel} rounded-3xl p-4 sm:p-5`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", `All (${rows.length})`],
                ...Object.entries(STATUS_META).map(([key, meta]) => [
                  key,
                  `${meta.label} (${rows.filter((r) => r.status === key).length})`,
                ]),
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#117846] ${
                  statusFilter === key
                    ? "border-[#117846] bg-[#117846] text-white"
                    : "border-black/10 bg-white/80 text-[#333333] hover:border-[#C69A43]/60"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                aria-label="Search applications"
                placeholder="Reference, name, phone, city…"
                className="w-full rounded-full border border-black/15 bg-white/90 py-2 pl-9 pr-4 text-xs text-[#0F0F0F] outline-none focus:border-[#117846] focus-visible:ring-2 focus-visible:ring-[#117846]/30"
              />
            </div>

            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-semibold text-[#0F0F0F] transition hover:border-[#117846] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#117846]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-[#13B75E]/35 bg-[#E9F9F0] px-4 py-3 text-sm font-medium text-[#117846]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {filteredRows.length === 0 ? (
        <div className={`${styles.glassPanel} rounded-3xl p-10 text-center text-sm text-[#666666]`}>
          No rider applications match the current filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRows.map((app) => {
            const statusInfo = STATUS_META[app.status] ?? {
              label: app.status,
              pillClass: "bg-neutral-100 text-neutral-800 border-neutral-200",
            };
            return (
              <article key={app.id} className={`${styles.glassPanel} rounded-3xl p-5 sm:p-6`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#9E7524]">
                      {app.reference_code} · Submitted{" "}
                      {new Date(app.created_at).toLocaleString("en-IN")}
                    </p>
                    <h2 className="mt-1 font-display text-lg font-semibold text-[#0F0F0F]">
                      {app.full_name}
                    </h2>
                    <p className="mt-1 text-sm text-[#4A4F4B]">
                      {app.phone}
                      {app.email ? ` · ${app.email}` : ""} · {app.city}
                    </p>
                    <p className="mt-1 text-xs text-[#666666]">
                      Platform: {app.delivery_platform || "Not specified"} · Plan preference:{" "}
                      {app.plan_name
                        ? `${app.plan_name} (${app.duration_type})`
                        : "Discuss available plans"}
                    </p>
                  </div>

                  <span
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${statusInfo.pillClass}`}
                  >
                    {statusInfo.label}
                  </span>
                </div>

                {/* Protected Staff Document Access Links */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {(
                    [
                      ["drivingLicence", "Driving Licence", app.has_driving_licence],
                      ["panCard", "PAN Card", app.has_pan_card],
                      ["addressProof", "Address Proof", app.has_address_proof],
                    ] as const
                  ).map(([docType, label, exists]) =>
                    exists ? (
                      <a
                        key={docType}
                        target="_blank"
                        rel="noopener noreferrer"
                        href={`/api/admin/rider-applications/${app.id}/documents/${docType}`}
                        className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-[#0F0F0F] transition hover:border-[#117846] hover:text-[#117846] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#117846]"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#117846]" />
                        View {label}
                      </a>
                    ) : null
                  )}
                </div>

                <ReviewControls application={app} onSave={saveReview} />
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ReviewControls({
  application,
  onSave,
}: {
  application: AdminRiderApplication;
  onSave: (id: string, status: string, note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState(application.status);
  const [note, setNote] = useState(application.review_note || "");
  const [busy, setBusy] = useState(false);

  return (
    <div className="mt-5 grid gap-3 border-t border-black/[0.07] pt-4 sm:grid-cols-[200px_1fr_auto] sm:items-start">
      <div>
        <label
          htmlFor={`status-${application.id}`}
          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#555555]"
        >
          Review Status
        </label>
        <select
          id={`status-${application.id}`}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm text-[#0F0F0F] outline-none focus:border-[#117846] focus-visible:ring-2 focus-visible:ring-[#117846]/30"
        >
          {Object.entries(STATUS_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`note-${application.id}`}
          className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#555555]"
        >
          <Shield className="h-3 w-3 text-[#9E7524]" />
          Private Internal Review Notes (Staff Only)
        </label>
        <textarea
          id={`note-${application.id}`}
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Internal verification notes — never shown to the rider"
          className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm text-[#0F0F0F] outline-none focus:border-[#117846] focus-visible:ring-2 focus-visible:ring-[#117846]/30"
        />
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await onSave(application.id, status, note);
          setBusy(false);
        }}
        className="mt-5 rounded-full bg-[#0F0F0F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#117846] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#117846] disabled:opacity-60"
      >
        {busy ? "Saving…" : "Save Review"}
      </button>
    </div>
  );
}
