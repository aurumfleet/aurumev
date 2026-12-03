"use client";

import { useId, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import styles from "@/app/rider-onboarding/onboarding.module.css";
import { RiderApplicationStatus } from "@/components/RiderApplicationStatus";
import { KycDocumentScanner, type KycDocKey } from "@/components/KycDocumentScanner";
import { LiquidGlassCard } from "@/components/LiquidGlassCard";

export interface OnboardingRentalPlan {
  id: string;
  plan_name: string;
  duration_type: string;
  category: string;
  base_rate: string | number | null;
  security_deposit: string | number | null;
  pricing_approved: boolean;
  included_km: number | null;
  description: string | null;
}

interface RiderOnboardingFormProps {
  initialPlans: OnboardingRentalPlan[];
}

interface DocSelection {
  file: File | null;
  error: string;
}

const PLATFORM_SUGGESTIONS = [
  "Zomato",
  "Swiggy",
  "Blinkit",
  "Zepto",
  "Porter",
  "BigBasket",
  "Independent",
];

const DURATION_LABEL: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  long_term_corporate: "Long-Term",
};

const STEPS = [
  { num: 1, label: "Profile", code: "01" },
  { num: 2, label: "Documents", code: "02" },
  { num: 3, label: "Plan", code: "03" },
  { num: 4, label: "Review", code: "04" },
] as const;

const INPUT_CLASS = `${styles.glassInput} w-full rounded-xl px-4 py-3 text-sm text-white outline-none placeholder:text-[#CBD5E1]/75`;
const LABEL_CLASS =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E2E8F0]";

function formatInr(val: string | number | null): string | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return null;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function RiderOnboardingForm({ initialPlans }: RiderOnboardingFormProps) {
  const formId = useId();
  const [activeTab, setActiveTab] = useState<"apply" | "status">("apply");
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [deliveryPlatform, setDeliveryPlatform] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [consent, setConsent] = useState(false);

  const [docs, setDocs] = useState<Record<KycDocKey, DocSelection>>({
    drivingLicence: { file: null, error: "" },
    panCard: { file: null, error: "" },
    addressProof: { file: null, error: "" },
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ reference: string; accessToken: string } | null>(
    null
  );
  const [copiedField, setCopiedField] = useState<"ref" | "token" | null>(null);

  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpMessage, setOtpMessage] = useState("");
  const [otpError, setOtpError] = useState("");
  const [devPreviewOtp, setDevPreviewOtp] = useState<string | null>(null);
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);

  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function handleSendOtp() {
    if (!emailIsValid) {
      setOtpError("Enter a valid email address first.");
      return;
    }
    setOtpSending(true);
    setOtpError("");
    setOtpMessage("");
    setDevPreviewOtp(null);
    setEmailVerificationToken(null);
    try {
      const res = await fetch("/api/otp/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          type: "numeric",
          organization: "AURUM EV",
          subject: "AURUM EV Rider Onboarding Verification Code",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Could not send verification code.");
      }
      setOtpSent(true);
      setOtpMessage(data?.message || "Verification code generated.");
      if (typeof data?.devOtp === "string" && data.devOtp) {
        setDevPreviewOtp(data.devOtp);
      }
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Could not send verification code.");
    } finally {
      setOtpSending(false);
    }
  }

  async function handleVerifyOtp() {
    if (!otpCode.trim()) {
      setOtpError("Enter the verification code sent to your email.");
      return;
    }
    setOtpVerifying(true);
    setOtpError("");
    try {
      const res = await fetch("/api/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otpCode.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.verificationToken) {
        throw new Error(data?.error || "Invalid verification code.");
      }
      setEmailVerificationToken(data.verificationToken);
      setOtpSent(false);
      setDevPreviewOtp(null);
      setOtpMessage("Email verified via OTP.");
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Invalid verification code.");
    } finally {
      setOtpVerifying(false);
    }
  }

  const approvedPlans = initialPlans.filter((p) => p.pricing_approved);
  const plansToShow = approvedPlans.length > 0 ? approvedPlans : initialPlans;
  const selectedPlanObj = plansToShow.find((p) => p.id === selectedPlanId) ?? null;

  function updateDoc(key: KycDocKey, file: File | null, errorMsg = "") {
    setDocs((prev) => ({ ...prev, [key]: { file, error: errorMsg } }));
  }

  function validateStep(currentStep: 1 | 2 | 3): string | null {
    if (currentStep === 1) {
      if (fullName.trim().length < 2) return "Enter your full name.";
      if (!/^\+?[0-9\s()-]{8,20}$/.test(phone.trim())) {
        return "Enter a valid contact number.";
      }
      if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return "Enter a valid email address.";
      }
      if (!city.trim()) return "Select your city.";
    }
    if (currentStep === 2) {
      if (!docs.drivingLicence.file) {
        return "Scan or upload your Driving Licence to continue.";
      }
      if (docs.drivingLicence.error || docs.panCard.error || docs.addressProof.error) {
        return "Resolve the document error before continuing.";
      }
    }
    return null;
  }

  function goNextStep() {
    setError("");
    if (step < 4) {
      const msg = validateStep(step as 1 | 2 | 3);
      if (msg) {
        setError(msg);
        return;
      }
      setStep((prev) => (prev + 1) as 1 | 2 | 3 | 4);
    }
  }

  function goToStep(target: 1 | 2 | 3 | 4) {
    setError("");
    if (target <= step) {
      setStep(target);
      return;
    }
    for (let s = 1; s < target; s++) {
      const msg = validateStep(s as 1 | 2 | 3);
      if (msg) {
        setStep(s as 1 | 2 | 3 | 4);
        setError(msg);
        return;
      }
    }
    setStep(target);
  }

  async function copyValue(kind: "ref" | "token", val: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(kind);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Manual selection works when clipboard is unavailable
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const s1 = validateStep(1);
    if (s1) {
      setStep(1);
      setError(s1);
      return;
    }
    const s2 = validateStep(2);
    if (s2) {
      setStep(2);
      setError(s2);
      return;
    }
    if (!consent) {
      setError("Please tick the consent checkbox to submit.");
      return;
    }

    setBusy(true);
    try {
      const payload = new FormData();
      payload.set("fullName", fullName.trim());
      payload.set("phone", phone.trim());
      if (email.trim()) payload.set("email", email.trim());
      if (email.trim() && emailVerificationToken) {
        payload.set("emailVerificationToken", emailVerificationToken);
      }
      payload.set("city", city.trim());
      if (deliveryPlatform.trim()) payload.set("deliveryPlatform", deliveryPlatform.trim());
      if (selectedPlanId) payload.set("rentalPlanId", selectedPlanId);
      payload.set("consent", "true");
      payload.set("drivingLicence", docs.drivingLicence.file!);
      if (docs.panCard.file) payload.set("panCard", docs.panCard.file);
      if (docs.addressProof.file) payload.set("addressProof", docs.addressProof.file);

      const response = await fetch("/api/rider-applications", {
        method: "POST",
        body: payload,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.reference || !data?.accessToken) {
        throw new Error(data?.error || "Unable to submit application. Please try again.");
      }
      setResult({ reference: data.reference, accessToken: data.accessToken });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to submit application. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Mode Switcher Pill */}
      <div
        role="tablist"
        aria-label="Onboarding mode"
        className={`${styles.glassSubPanel} inline-flex w-full rounded-2xl p-1.5 sm:w-auto`}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "apply"}
          onClick={() => setActiveTab("apply")}
          className={`flex-1 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCAA30] sm:flex-initial ${
            activeTab === "apply"
              ? `${styles.btnAurumObsidian}`
              : "text-[#CBD5E1] hover:bg-white/10 hover:text-white"
          }`}
        >
          New Application
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "status"}
          onClick={() => setActiveTab("status")}
          className={`flex-1 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCAA30] sm:flex-initial ${
            activeTab === "status"
              ? `${styles.btnAurumObsidian} text-[#FCAA30]`
              : "text-[#CBD5E1] hover:bg-white/10 hover:text-white"
          }`}
        >
          Check Status
        </button>
      </div>

      {activeTab === "status" ? (
        <RiderApplicationStatus
          initialReference={result?.reference}
          onBackToApply={() => setActiveTab("apply")}
        />
      ) : result ? (
        <LiquidGlassCard
          className={`${styles.stepReveal} rounded-[33px]`}
          innerClassName="rounded-[32px] p-6 sm:p-10"
        >
          <section aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-6">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#13B75E]/40 bg-[#13B75E]/15 text-[#34D399] shadow-md">
                  <CheckCircle2 className="h-6 w-6 text-[#34D399]" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-semibold text-white sm:text-3xl">
                    Application Submitted
                  </h2>
                  <p className="text-xs font-medium text-[#94A3B8]">
                    Save both codes below to track review progress.
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-[#34D399]/35 bg-[#13B75E]/20 px-3.5 py-1.5 text-xs font-semibold text-[#34D399]">
                Pending Review
              </span>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className={`${styles.glassSubPanel} rounded-2xl p-4`}>
                <span className={LABEL_CLASS}>Application Reference</span>
                <div className="flex items-center justify-between gap-2">
                  <strong className="font-mono text-lg font-bold tracking-wide text-white">
                    {result.reference}
                  </strong>
                  <button
                    type="button"
                    onClick={() => copyValue("ref", result.reference)}
                    className={`${styles.btnCrystalGlass} inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white`}
                  >
                    {copiedField === "ref" ? (
                      <Check className="h-3.5 w-3.5 text-[#34D399]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedField === "ref" ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <div className={`${styles.glassAccentGold} rounded-2xl p-4`}>
                <span className={LABEL_CLASS}>Private Status Code (Shown Once)</span>
                <div className="flex items-center justify-between gap-2">
                  <strong className="break-all font-mono text-xs font-semibold text-white sm:text-sm">
                    {result.accessToken}
                  </strong>
                  <button
                    type="button"
                    onClick={() => copyValue("token", result.accessToken)}
                    className={`${styles.btnCrystalGlass} inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white`}
                  >
                    {copiedField === "token" ? (
                      <Check className="h-3.5 w-3.5 text-[#34D399]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedField === "token" ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("status")}
                className={`${styles.btnAurumMango} group inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold`}
              >
                Check Status Now
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setStep(1);
                  setFullName("");
                  setPhone("");
                  setEmail("");
                  setOtpSent(false);
                  setOtpCode("");
                  setOtpMessage("");
                  setOtpError("");
                  setDevPreviewOtp(null);
                  setEmailVerificationToken(null);
                  setCity("");
                  setDeliveryPlatform("");
                  setSelectedPlanId("");
                  setConsent(false);
                  setDocs({
                    drivingLicence: { file: null, error: "" },
                    panCard: { file: null, error: "" },
                    addressProof: { file: null, error: "" },
                  });
                }}
                className={`${styles.btnCrystalGlass} rounded-full px-5 py-3 text-sm font-semibold text-white`}
              >
                New Application
              </button>
            </div>
          </section>
        </LiquidGlassCard>
      ) : (
        /* Interactive Water Liquid Glass Form with Cursor Spotlight */
        <LiquidGlassCard className="overflow-hidden rounded-[33px]" innerClassName="overflow-hidden rounded-[32px]">
          <form onSubmit={handleSubmit} noValidate>
            {/* Stepper Bar */}
            <div className="border-b border-white/10 bg-white/[0.02] px-5 py-4 backdrop-blur-md sm:px-8 sm:py-5">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {STEPS.map((item) => {
                  const isActive = step === item.num;
                  const isDone = step > item.num;
                  return (
                    <button
                      key={item.num}
                      type="button"
                      onClick={() => goToStep(item.num)}
                      className={`group flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left transition-[transform,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCAA30] ${
                        isActive
                          ? `${styles.btnAurumObsidian}`
                          : isDone
                            ? `${styles.glassAccentGold} text-white hover:-translate-y-0.5`
                            : `${styles.btnCrystalGlass} text-[#E2E8F0]`
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-transform duration-200 group-hover:scale-105 ${
                          isActive
                            ? "bg-[#FCAA30] text-[#0F0F0F] shadow-[0_0_12px_rgba(252,170,48,0.65)]"
                            : isDone
                              ? "bg-[#13B75E] text-white"
                              : "bg-white/15 text-[#CBD5E1]"
                        }`}
                      >
                        {isDone ? <Check className="h-3.5 w-3.5" /> : item.code}
                      </span>
                      <span className="truncate text-xs font-semibold">{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FCAA30] via-[#FDE68A] to-[#FCAA30] shadow-[0_0_12px_rgba(252,170,48,0.65)] transition-all duration-500 ease-out"
                  style={{ width: `${(step / 4) * 100}%` }}
                />
              </div>
            </div>

            <div className="p-5 sm:p-9">
              {/* STEP 1: PROFILE */}
              {step === 1 && (
                <section key="step-1" className={styles.stepReveal}>
                  <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
                    Rider Profile
                  </h2>

                  <div className="mt-5 grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor={`${formId}-fullName`} className={LABEL_CLASS}>
                        Full Name *
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FCAA30]/80" />
                        <input
                          id={`${formId}-fullName`}
                          name="fullName"
                          type="text"
                          required
                          minLength={2}
                          maxLength={120}
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Full name as on licence"
                          className={`${INPUT_CLASS} !pl-10`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor={`${formId}-phone`} className={LABEL_CLASS}>
                        Contact Number *
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FCAA30]/80" />
                        <input
                          id={`${formId}-phone`}
                          name="phone"
                          type="tel"
                          required
                          minLength={8}
                          maxLength={20}
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className={`${INPUT_CLASS} !pl-10`}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label htmlFor={`${formId}-email`} className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E2E8F0]">
                          Email <span className="font-normal normal-case">(Optional · OTP Supported)</span>
                        </label>
                        {emailVerificationToken && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#34D399]/40 bg-[#13B75E]/15 px-2 py-0.5 text-[10px] font-semibold text-[#34D399]">
                            <ShieldCheck className="h-3 w-3" />
                            Verified
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <div className="relative min-w-0 flex-1">
                          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#CBD5E1]/70" />
                          <input
                            id={`${formId}-email`}
                            name="email"
                            type="email"
                            maxLength={254}
                            autoComplete="email"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              if (emailVerificationToken || otpSent || otpError || otpMessage) {
                                setEmailVerificationToken(null);
                                setOtpSent(false);
                                setOtpCode("");
                                setOtpError("");
                                setOtpMessage("");
                                setDevPreviewOtp(null);
                              }
                            }}
                            placeholder="you@example.com"
                            className={`${INPUT_CLASS} !pl-10`}
                          />
                        </div>
                        {emailIsValid && !emailVerificationToken && (
                          <button
                            type="button"
                            disabled={otpSending}
                            onClick={handleSendOtp}
                            className={`${styles.btnAurumObsidian} shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60`}
                          >
                            {otpSending ? "Sending…" : otpSent ? "Resend OTP" : "Send OTP"}
                          </button>
                        )}
                      </div>

                      {otpSent && !emailVerificationToken && (
                        <div className={`${styles.glassSubPanel} mt-2.5 space-y-2 rounded-xl p-3`}>
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="relative min-w-[140px] flex-1">
                              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#FCAA30]" />
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={10}
                                aria-label="Email OTP code"
                                value={otpCode}
                                onChange={(e) => setOtpCode(e.target.value)}
                                placeholder="Enter 6-digit OTP"
                                className={`${styles.glassInput} w-full rounded-lg py-2 pl-8 pr-3 font-mono text-xs text-white outline-none placeholder:text-[#CBD5E1]/70`}
                              />
                            </div>
                            <button
                              type="button"
                              disabled={otpVerifying}
                              onClick={handleVerifyOtp}
                              className={`${styles.btnAurumMango} rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60`}
                            >
                              {otpVerifying ? "Verifying…" : "Verify OTP"}
                            </button>
                          </div>
                          {devPreviewOtp && (
                            <p className="text-[11px] text-[#FCD34D]">
                              Local Sandbox OTP: <strong className="font-mono">{devPreviewOtp}</strong>
                            </p>
                          )}
                          {otpMessage && !devPreviewOtp && (
                            <p className="text-[11px] text-[#CBD5E1]">{otpMessage}</p>
                          )}
                        </div>
                      )}

                      {otpError && (
                        <p role="alert" className="mt-1.5 text-xs font-medium text-red-300">
                          {otpError}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor={`${formId}-city`} className={LABEL_CLASS}>
                        City *
                      </label>
                      <div className="relative">
                        <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FCAA30]/80" />
                        <select
                          id={`${formId}-city`}
                          name="city"
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className={`${INPUT_CLASS} !pl-10`}
                        >
                        <option value="" disabled>
                          Select city
                        </option>
                        <option value="Delhi">Delhi</option>
                        <option value="Noida">Noida</option>
                        <option value="Gurugram">Gurugram</option>
                        <option value="Ghaziabad">Ghaziabad</option>
                        <option value="Faridabad">Faridabad</option>
                        <option value="Other">Other</option>
                      </select>
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor={`${formId}-platform`} className={LABEL_CLASS}>
                        Delivery Platform{" "}
                        <span className="font-normal normal-case">(Optional)</span>
                      </label>
                      <input
                        id={`${formId}-platform`}
                        name="deliveryPlatform"
                        type="text"
                        maxLength={100}
                        value={deliveryPlatform}
                        onChange={(e) => setDeliveryPlatform(e.target.value)}
                        placeholder="Zomato, Swiggy, Blinkit, Zepto, Porter, or Independent"
                        className={INPUT_CLASS}
                      />
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {PLATFORM_SUGGESTIONS.map((platform) => {
                          const selected =
                            deliveryPlatform.trim().toLowerCase() === platform.toLowerCase();
                          return (
                            <button
                              key={platform}
                              type="button"
                              onClick={() => setDeliveryPlatform(selected ? "" : platform)}
                              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                                selected
                                  ? `${styles.btnAurumObsidian} text-[#FCAA30]`
                                  : `${styles.btnCrystalGlass} text-white`
                              }`}
                            >
                              {platform}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* STEP 2: KYC DOCUMENT SCANNER */}
              {step === 2 && (
                <section key="step-2" className={styles.stepReveal}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
                      KYC Document Scan
                    </h2>
                    <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-[#FCAA30] backdrop-blur-md">
                      PDF, JPG, PNG · Max 5 MB
                    </span>
                  </div>

                  <div className="mt-5 grid gap-4 md:grid-cols-3">
                    <KycDocumentScanner
                      docKey="drivingLicence"
                      title="Driving Licence"
                      subtitle="Required · 2-Wheeler DL"
                      required
                      file={docs.drivingLicence.file}
                      error={docs.drivingLicence.error}
                      onSelectFile={(f, err) => updateDoc("drivingLicence", f, err)}
                    />
                    <KycDocumentScanner
                      docKey="panCard"
                      title="PAN Card"
                      subtitle="Optional"
                      file={docs.panCard.file}
                      error={docs.panCard.error}
                      onSelectFile={(f, err) => updateDoc("panCard", f, err)}
                    />
                    <KycDocumentScanner
                      docKey="addressProof"
                      title="Address Proof"
                      subtitle="Optional · Utility / Rent / Voter ID"
                      file={docs.addressProof.file}
                      error={docs.addressProof.error}
                      onSelectFile={(f, err) => updateDoc("addressProof", f, err)}
                    />
                  </div>
                </section>
              )}

              {/* STEP 3: PLAN PREFERENCE */}
              {step === 3 && (
                <section key="step-3" className={styles.stepReveal}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
                      Rental Plan Preference
                    </h2>
                    <span className="text-xs font-medium text-[#CBD5E1]">Preference only</span>
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 ${
                        selectedPlanId === ""
                          ? `${styles.glassAccentGold} ring-1 ring-[#FCAA30]/65 shadow-[0_14px_30px_-14px_rgba(252,170,48,0.24)]`
                          : `${styles.glassSubPanel} hover:border-[#FCAA30]/55`
                      }`}
                    >
                      <input
                        type="radio"
                        name="rentalPlanChoice"
                        value=""
                        checked={selectedPlanId === ""}
                        onChange={() => setSelectedPlanId("")}
                        className="mt-1 h-4 w-4 accent-[#FCAA30]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-white">
                          Discuss available plans with team
                        </p>
                        <p className="mt-0.5 text-xs text-[#CBD5E1]">
                          Hub team will share active options for {city || "your city"}.
                        </p>
                      </div>
                    </label>

                    {plansToShow.map((plan) => {
                      const isSelected = selectedPlanId === plan.id;
                      const formattedRate = plan.pricing_approved ? formatInr(plan.base_rate) : null;
                      const formattedDeposit = plan.pricing_approved
                        ? formatInr(plan.security_deposit)
                        : null;
                      const durationLabel = DURATION_LABEL[plan.duration_type] ?? plan.duration_type;

                      return (
                        <label
                          key={plan.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 ${
                            isSelected
                              ? `${styles.glassAccentGold} ring-1 ring-[#FCAA30]/65 shadow-[0_14px_30px_-14px_rgba(252,170,48,0.24)]`
                              : `${styles.glassSubPanel} hover:border-[#FCAA30]/55`
                          }`}
                        >
                          <input
                            type="radio"
                            name="rentalPlanChoice"
                            value={plan.id}
                            checked={isSelected}
                            onChange={() => setSelectedPlanId(plan.id)}
                            className="mt-1 h-4 w-4 accent-[#FCAA30]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-white">
                                {plan.plan_name}
                              </p>
                              <span className="rounded-full border border-[#FCAA30]/40 bg-black/50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FCAA30]">
                                {durationLabel}
                              </span>
                            </div>
                            {formattedRate ? (
                              <p className="mt-1 text-xs font-semibold text-[#FDE68A]">
                                {formattedRate}
                                {formattedDeposit ? ` · Deposit ${formattedDeposit}` : ""}
                                {plan.included_km ? ` · ${plan.included_km} km` : ""}
                              </p>
                            ) : (
                              <p className="mt-1 text-xs font-medium text-[#FCD34D]">
                                Tariff shared on hub review
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* STEP 4: REVIEW & CONSENT */}
              {step === 4 && (
                <section key="step-4" className={styles.stepReveal}>
                  <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
                    Review &amp; Submit
                  </h2>

                  <div className={`${styles.glassSubPanel} mt-5 overflow-hidden rounded-2xl`}>
                    <div className="grid divide-y divide-white/10 text-sm sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                      <div className="space-y-2 p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#FCAA30]">
                          Profile
                        </p>
                        <dl className="space-y-1.5 text-xs">
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#CBD5E1]">Full Name</dt>
                            <dd className="font-semibold text-white">{fullName}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#CBD5E1]">Phone</dt>
                            <dd className="font-semibold text-white">{phone}</dd>
                          </div>
                          {email.trim() && (
                            <div className="flex justify-between gap-3">
                              <dt className="text-[#CBD5E1]">Email</dt>
                              <dd className="font-semibold text-white">
                                {email.trim()}
                                {emailVerificationToken ? (
                                  <span className="ml-1.5 text-[#34D399]">(Verified)</span>
                                ) : null}
                              </dd>
                            </div>
                          )}
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#CBD5E1]">City</dt>
                            <dd className="font-semibold text-white">{city}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#CBD5E1]">Platform</dt>
                            <dd className="font-semibold text-white">
                              {deliveryPlatform || "Not specified"}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="space-y-2 p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#FCAA30]">
                          Documents &amp; Plan
                        </p>
                        <dl className="space-y-1.5 text-xs">
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#CBD5E1]">Driving Licence</dt>
                            <dd className="font-semibold text-[#34D399]">
                              {docs.drivingLicence.file ? "Attached" : "Missing"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#CBD5E1]">PAN Card</dt>
                            <dd className="font-semibold text-white">
                              {docs.panCard.file ? "Attached" : "Optional"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#CBD5E1]">Address Proof</dt>
                            <dd className="font-semibold text-white">
                              {docs.addressProof.file ? "Attached" : "Optional"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#CBD5E1]">Preferred Plan</dt>
                            <dd className="font-semibold text-white">
                              {selectedPlanObj ? selectedPlanObj.plan_name : "Discuss with hub"}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </div>

                  <label
                    htmlFor={`${formId}-consent`}
                    className={`${styles.glassAccentChrome} mt-5 flex cursor-pointer items-start gap-3 rounded-2xl p-4`}
                  >
                    <input
                      id={`${formId}-consent`}
                      name="consent"
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      required
                      className="mt-1 h-4 w-4 shrink-0 accent-[#FCAA30]"
                    />
                    <span className="text-xs leading-5 text-[#E2E8F0] sm:text-sm">
                      I agree to the{" "}
                      <a
                        href="/privacy-policy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#60A5FA] underline underline-offset-4"
                      >
                        Privacy Policy
                      </a>{" "}
                      and consent to Aurum Fleet Solutions Pvt Ltd reviewing my application.
                    </span>
                  </label>
                </section>
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-sm text-red-200 backdrop-blur-md"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Animated Aurum Theme Navigation Buttons */}
              <div className="mt-7 flex flex-col-reverse gap-3 border-t border-white/15 pt-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  {step > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
                      }}
                      className={`${styles.btnCrystalGlass} group inline-flex w-full items-center justify-center gap-1.5 rounded-full px-5 py-3 text-sm font-semibold text-white sm:w-auto`}
                    >
                      <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                      Back
                    </button>
                  )}
                </div>

                <div>
                  {step < 4 ? (
                    <button
                      key="btn-next-step"
                      type="button"
                      onClick={goNextStep}
                      className={`${styles.btnAurumMango} group inline-flex w-full items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold sm:w-auto`}
                    >
                      Continue
                      <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </button>
                  ) : (
                    <button
                      key="btn-submit-step"
                      type="submit"
                      disabled={busy}
                      className={`${styles.btnAurumMango} group inline-flex w-full items-center justify-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold disabled:opacity-60 sm:w-auto`}
                    >
                      {busy ? "Submitting…" : "Submit Application"}
                      <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>
        </LiquidGlassCard>
      )}
    </div>
  );
}
