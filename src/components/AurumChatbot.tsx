"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  RotateCcw,
  SendHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import {
  answerAurumQuestion,
  type AssistantAction,
  type AssistantHighlight,
} from "@/lib/aurum-knowledge";
import type { ContactSettings } from "@/lib/settings";
import { trackAnalyticsEvent } from "@/lib/analytics";
import styles from "./AurumChatbot.module.css";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  highlights?: AssistantHighlight[];
  quickActions?: AssistantAction[];
  followUps?: string[];
  engine?: "gemini" | "knowledge-fallback";
}

const STARTER_PROMPTS = [
  "EV rent par kaise le sakte hain?",
  "Investment plans (₹70k + GST/EV) batao",
  "Noida aur Delhi hub address kya hai?",
  "KYC me kaunse documents chahiye?",
  "Who is the Founder of Aurum EV?",
  "B2B corporate fleet kaise milegi?",
] as const;

const SESSION_STORAGE_KEY = "aurum_concierge_messages_v3";

function createWelcomeMessage(contact?: Partial<ContactSettings>): ChatMessage {
  const initial = answerAurumQuestion("hello", { contact });
  return {
    id: "welcome-msg",
    role: "assistant",
    text: initial.reply,
    highlights: initial.highlights,
    quickActions: initial.quickActions,
    followUps: initial.followUps,
  };
}

function AurumBotMascot({
  mood = "idle",
  size = 34,
}: {
  mood?: "idle" | "thinking" | "happy";
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={styles.botMascotFloat}
    >
      {/* Cute Antenna */}
      <line
        x1="24"
        y1="10"
        x2="24"
        y2="5.5"
        stroke="#F5CF7E"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle
        cx="24"
        cy="4.2"
        r="2.6"
        fill={mood === "thinking" ? "#13B75E" : "#FCAA30"}
        className={styles.botAntennaTip}
      />

      {/* Side Chrome Ears */}
      <rect x="4.5" y="20" width="4.5" height="10" rx="2.2" fill="#CBD5E1" />
      <rect x="39" y="20" width="4.5" height="10" rx="2.2" fill="#CBD5E1" />

      {/* Outer Rounded Helmet Shell */}
      <rect
        x="8"
        y="10.5"
        width="32"
        height="28.5"
        rx="12.5"
        fill="url(#aurumHelmetGrad)"
        stroke="#FFFFFF"
        strokeWidth="1.5"
      />

      {/* Gloss Visor Screen */}
      <rect x="12" y="15.5" width="24" height="16.5" rx="7.5" fill="#0B0F17" />

      {/* Visor Top Specular Glint */}
      <path
        d="M15.5 18.2C18.5 16.9 24.5 16.8 29 17.6"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Cute Animated Eyes */}
      {mood === "happy" ? (
        <>
          <path
            d="M16.5 23.5C17.4 21.6 19.6 21.6 20.5 23.5"
            stroke="#FCAA30"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M27.5 23.5C28.4 21.6 30.6 21.6 31.5 23.5"
            stroke="#FCAA30"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <rect
            x="16.4"
            y="20.4"
            width="4.2"
            height="5.2"
            rx="2.1"
            fill={mood === "thinking" ? "#38BDF8" : "#FCAA30"}
            className={styles.botEyeLeft}
          />
          <rect
            x="27.4"
            y="20.4"
            width="4.2"
            height="5.2"
            rx="2.1"
            fill={mood === "thinking" ? "#38BDF8" : "#FCAA30"}
            className={styles.botEyeRight}
          />
        </>
      )}

      {/* Tiny Cute Smile Arc */}
      <path
        d="M20.5 27.6C22.3 29.2 25.7 29.2 27.5 27.6"
        stroke={mood === "thinking" ? "#94A3B8" : "#FFFFFF"}
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Warm Cheeks */}
      <circle cx="15" cy="27" r="1.4" fill="rgba(252,170,48,0.48)" />
      <circle cx="33" cy="27" r="1.4" fill="rgba(252,170,48,0.48)" />

      {/* Lower Collar Accent */}
      <path
        d="M18 39H30"
        stroke="#FCAA30"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      <defs>
        <linearGradient
          id="aurumHelmetGrad"
          x1="8"
          y1="10"
          x2="40"
          y2="39"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="52%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function renderInlineFormatted(text: string): ReactNode[] {
  // Supports **bold**, *italic*, [label](/path), and inline `/route` mentions safely
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(\/[^)]+\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0F0F0F]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="text-[11.5px] text-[#475569]">
          {part.slice(1, -1)}
        </em>
      );
    }
    const mdLink = part.match(/^\[([^\]]+)\]\((\/[^)]+)\)$/);
    if (mdLink) {
      return (
        <Link
          key={idx}
          href={mdLink[2]}
          className="font-semibold text-[#0667F4] underline decoration-[#0667F4]/40 underline-offset-2 hover:text-[#9E7524]"
        >
          {mdLink[1]}
        </Link>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function isBulletLine(line: string): boolean {
  const t = line.trim();
  return (
    t.startsWith("• ") ||
    t.startsWith("- ") ||
    t.startsWith("* ") ||
    /^\d+\.\s/.test(t)
  );
}

function stripBulletPrefix(line: string): string {
  return line.trim().replace(/^(?:•|-|\*)\s+/, "");
}

function FormattedBotMessage({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="space-y-2 text-[13px] leading-[1.6] text-[#1E293B]">
      {blocks.map((block, bIdx) => {
        const trimmed = block.trim();
        if (trimmed === "---") {
          return <hr key={bIdx} className="border-t border-[#0F0F0F]/10" />;
        }

        const lines = block.split("\n").filter((l) => l.trim().length > 0);
        const isBulletGroup =
          lines.length > 0 &&
          lines.every((l) => isBulletLine(l) || l.startsWith("  "));

        if (isBulletGroup) {
          return (
            <ul key={bIdx} className="space-y-1.5 pl-0.5">
              {lines.map((line, lIdx) => {
                const clean = stripBulletPrefix(line);
                return (
                  <li key={lIdx} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#FCAA30]"
                    />
                    <span className="flex-1">{renderInlineFormatted(clean)}</span>
                  </li>
                );
              })}
            </ul>
          );
        }

        return (
          <div key={bIdx} className="space-y-1">
            {lines.map((line, lIdx) => {
              if (isBulletLine(line)) {
                return (
                  <p key={lIdx} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#FCAA30]"
                    />
                    <span className="flex-1">
                      {renderInlineFormatted(stripBulletPrefix(line))}
                    </span>
                  </p>
                );
              }
              return <p key={lIdx}>{renderInlineFormatted(line.trim())}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export function AurumChatbot({ contact }: { contact: ContactSettings }) {
  const [visible, setVisible] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [mood, setMood] = useState<"idle" | "thinking" | "happy">("idle");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(contact),
  ]);

  const drawerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const latestExchangeRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const msgSeqRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 450);
    return () => window.clearTimeout(timer);
  }, []);

  // Restore session conversation smoothly across page navigations
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
        }
      }
    } catch {
      // Ignore storage failures safely
    }
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(messages.slice(-20))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    if (!isOpen) return;
    const scroller = scrollRef.current;
    if (!scroller) return;

    if (isThinking) {
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: "smooth" });
      return;
    }

    if (messages.length > 1 && latestExchangeRef.current) {
      const targetTop = Math.max(0, latestExchangeRef.current.offsetTop - 12);
      scroller.scrollTo({
        top: targetTop,
        behavior: "smooth",
      });
    } else {
      scroller.scrollTo({ top: 0 });
    }
  }, [messages, isThinking, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const shouldFocusDesktop = window.matchMedia("(min-width: 640px)").matches;
    const focusTimer = shouldFocusDesktop
      ? window.setTimeout(() => inputRef.current?.focus(), 140)
      : undefined;
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (focusTimer) window.clearTimeout(focusTimer);
    };
  }, [isOpen]);

  function handleDrawerPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || !drawerRef.current) return;
    const rect = drawerRef.current.getBoundingClientRect();
    drawerRef.current.style.setProperty("--cx", `${(e.clientX - rect.left).toFixed(1)}px`);
    drawerRef.current.style.setProperty("--cy", `${(e.clientY - rect.top).toFixed(1)}px`);
    drawerRef.current.style.setProperty("--c-glow", "1");
  }

  function handleDrawerPointerLeave() {
    drawerRef.current?.style.setProperty("--c-glow", "0");
  }

  async function sendMessage(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isThinking) return;

    msgSeqRef.current += 1;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${msgSeqRef.current}`,
      role: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsThinking(true);
    setMood("thinking");
    trackAnalyticsEvent("chatbot_question", { source: "aurum_concierge" });

    const historyPayload = messages
      .filter((m) => m.id !== "welcome-msg")
      .slice(-8)
      .map((m) => ({
        role: m.role,
        text: m.text.slice(0, 1500),
      }));

    let responseData: ReturnType<typeof answerAurumQuestion> & {
      engine?: "gemini" | "knowledge-fallback";
    } = answerAurumQuestion(trimmed, { contact });
    try {
      const apiPromise = fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, history: historyPayload }),
      }).then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as typeof responseData;
      });

      const minDelay = new Promise((resolve) => window.setTimeout(resolve, 260));
      const [apiResult] = await Promise.all([apiPromise, minDelay]);
      if (apiResult && typeof apiResult.reply === "string") {
        responseData = apiResult;
      }
    } catch {
      await new Promise((resolve) => window.setTimeout(resolve, 200));
    }

    msgSeqRef.current += 1;
    const botMsg: ChatMessage = {
      id: `a-${Date.now()}-${msgSeqRef.current}`,
      role: "assistant",
      text: responseData.reply,
      highlights: responseData.highlights,
      quickActions: responseData.quickActions,
      followUps: responseData.followUps,
      engine: responseData.engine,
    };

    setIsThinking(false);
    setMood("happy");
    setMessages((prev) => [...prev, botMsg]);
    window.setTimeout(() => setMood("idle"), 2400);
  }

  function handleReset() {
    const welcome = createWelcomeMessage(contact);
    setMessages([welcome]);
    setMood("happy");
    window.setTimeout(() => setMood("idle"), 1600);
  }

  async function handleCopy(msg: ChatMessage) {
    try {
      await navigator.clipboard.writeText(msg.text.replace(/\*\*/g, ""));
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1500);
    } catch {
      // Clipboard blocked silently
    }
  }

  if (!visible) return null;

  return (
    <>
      {/* Floating Chrome Liquid Glass Orb Launcher (Positioned neatly above WhatsApp) */}
      {!isOpen && (
        <div
          className={`fixed bottom-[166px] right-4 z-40 flex items-center gap-2.5 md:bottom-[98px] md:right-7 ${styles.orbWrapper}`}
        >
          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
              trackAnalyticsEvent("chatbot_open", { source: "aurum_concierge" });
            }}
            aria-label="Open AURUM AI Concierge Chatbot"
            className="group flex items-center gap-2.5 focus-visible:outline-none"
          >
            {/* Desktop Frosted Chrome Label Pill */}
            <span className="hidden items-center gap-1.5 rounded-full border border-white/85 bg-white/[0.84] px-3.5 py-2 text-xs font-semibold text-[#0F0F0F] shadow-[0_12px_30px_rgba(15,15,15,0.14),inset_0_1px_1px_rgba(255,255,255,1)] ring-1 ring-black/[0.06] backdrop-blur-2xl backdrop-saturate-[180%] transition-all duration-300 group-hover:-translate-x-0.5 group-hover:border-[#FCAA30]/75 sm:inline-flex">
              <Sparkles className="h-3.5 w-3.5 text-[#C69A35]" />
              Ask Aurum AI
            </span>

            <span className={`${styles.orbButton} h-14 w-14`}>
              <span className={styles.orbCore}>
                <span aria-hidden="true" className={styles.orbLiquidSweep} />
                <span className="relative z-10 flex items-center justify-center">
                  <AurumBotMascot mood="idle" size={38} />
                </span>
              </span>

              {/* Cute Live Status Pulse */}
              <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FCAA30] opacity-75" />
                <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-[#0F0F0F] bg-[#13B75E]" />
              </span>
            </span>
          </button>
        </div>
      )}

      {/* Chrome Liquid Glass Chat Drawer */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="AURUM AI Concierge Chatbot"
          className="fixed inset-x-3 bottom-20 z-[60] sm:inset-x-auto sm:bottom-6 sm:right-7 sm:w-[416px]"
        >
          <div
            ref={drawerRef}
            onPointerMove={handleDrawerPointerMove}
            onPointerLeave={handleDrawerPointerLeave}
            className={styles.drawerFrame}
          >
            <div className={`${styles.drawerSurface} h-[min(74dvh,590px)] sm:h-[min(calc(100dvh-116px),610px)]`}>
              {/* Interactive Cursor-Tracking Liquid Optical Caustic */}
              <div aria-hidden="true" className={styles.drawerCursorCaustic} />

              {/* Dark Anodized Chrome Header */}
              <div className={`${styles.headerChrome} relative z-10 flex items-center justify-between gap-2 px-3.5 py-3 text-white sm:px-4 sm:py-3.5`}>
                <div aria-hidden="true" className={styles.headerShimmer} />

                <div className="relative z-10 flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/[0.08] shadow-inner backdrop-blur-md sm:h-10 sm:w-10">
                    <AurumBotMascot mood={mood} size={32} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="truncate font-display text-[13.5px] font-semibold tracking-[-0.01em] text-white sm:text-sm">
                        AURUM AI Concierge
                      </h2>
                      <span className="shrink-0 rounded-full border border-[#FCAA30]/45 bg-[#FCAA30]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#FCAA30]">
                        24/7
                      </span>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-[10.5px] text-[#CBD5E1] sm:text-[11px]">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#13B75E]" />
                      <span className="truncate">
                        {isThinking
                          ? "Searching Aurum knowledge..."
                          : "Full Website Memory · Instant Answers"}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="relative z-10 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleReset}
                    title="Reset conversation"
                    aria-label="Reset conversation"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.07] text-[#CBD5E1] transition hover:border-white/35 hover:bg-white/[0.15] hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    title="Close assistant"
                    aria-label="Close AURUM AI Concierge"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.07] text-[#CBD5E1] transition hover:border-[#FCAA30]/60 hover:bg-white/[0.15] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Messages Viewport */}
              <div
                ref={scrollRef}
                className={`${styles.chatScroll} relative z-10 flex-1 space-y-4 overflow-y-auto px-3.5 py-4 sm:px-4`}
              >
                {/* Quick Starter Prompts on Fresh Chat */}
                {messages.length === 1 && (
                  <div className="rounded-2xl border border-white/90 bg-white/70 p-3 shadow-sm backdrop-blur-md">
                    <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#9E7524]">
                      Quick Topics · Tap to Ask
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {STARTER_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          disabled={isThinking}
                          onClick={() => sendMessage(prompt)}
                          className="rounded-full border border-[#0F0F0F]/10 bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#0F0F0F] shadow-[0_2px_8px_rgba(15,15,15,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#FCAA30] hover:bg-[#FAF7F0] disabled:opacity-50"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((msg, index) => {
                  const isUser = msg.role === "user";
                  const isLatestBot = !isUser && index === messages.length - 1;

                  if (isUser) {
                    return (
                      <div
                        key={msg.id}
                        className={`${styles.messageEnter} flex justify-end`}
                      >
                        <div
                          className={`${styles.userBubbleChrome} max-w-[84%] rounded-2xl rounded-br-sm px-3.5 py-2.5 text-[13px] leading-relaxed text-white`}
                        >
                          {msg.text}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      ref={isLatestBot ? latestExchangeRef : undefined}
                      className={`${styles.messageEnter} flex flex-col items-start gap-2 scroll-mt-3`}
                    >
                      <div className="flex w-full items-start gap-2">
                        <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#0F0F0F]/10 bg-[#0F0F0F] shadow-sm">
                          <AurumBotMascot mood="idle" size={22} />
                        </div>

                        <div
                          className={`${styles.botBubbleGlass} min-w-0 flex-1 rounded-2xl rounded-tl-sm p-3.5`}
                        >
                          <FormattedBotMessage text={msg.text} />

                          {/* Structured Key Highlight Pills */}
                          {msg.highlights && msg.highlights.length > 0 && (
                            <div className="mt-3 grid grid-cols-2 gap-1.5 [&>*:last-child:nth-child(odd)]:col-span-2">
                              {msg.highlights.map((h) => (
                                <div
                                  key={`${h.label}-${h.value}`}
                                  className="min-w-0 rounded-xl border border-[#0F0F0F]/[0.07] bg-[#F8FAFC]/90 px-2.5 py-1.5"
                                >
                                  <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
                                    {h.label}
                                  </p>
                                  <p className="mt-0.5 break-words text-[11.5px] font-semibold text-[#0F0F0F]">
                                    {h.value}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Action Link Pills + Copy Button */}
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#0F0F0F]/[0.07] pt-2.5">
                            <div className="flex flex-wrap gap-1.5">
                              {(msg.quickActions ?? []).map((act) =>
                                act.external ? (
                                  <a
                                    key={act.label}
                                    href={act.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-full bg-[#13B75E] px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm transition hover:bg-[#0fa352]"
                                  >
                                    {act.label}
                                    <ArrowUpRight className="h-3 w-3" />
                                  </a>
                                ) : (
                                  <Link
                                    key={act.label}
                                    href={act.href}
                                    onClick={() => setIsOpen(false)}
                                    className="inline-flex items-center gap-1 rounded-full bg-[#0F0F0F] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#FCAA30] hover:text-black"
                                  >
                                    {act.label}
                                  </Link>
                                )
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleCopy(msg)}
                              aria-label="Copy reply"
                              title="Copy reply"
                              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-medium text-[#64748B] transition hover:bg-black/[0.05] hover:text-[#0F0F0F]"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3 w-3 text-[#13B75E]" />
                                  <span className="text-[#13B75E]">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Follow-Up Suggestion Chips on Latest Bot Reply */}
                      {isLatestBot &&
                        messages.length > 1 &&
                        msg.followUps &&
                        msg.followUps.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pl-9">
                            {msg.followUps.map((q) => (
                              <button
                                key={q}
                                type="button"
                                disabled={isThinking}
                                onClick={() => sendMessage(q)}
                                className="rounded-full border border-[#C69A43]/35 bg-[#FAF7F0]/90 px-2.5 py-1 text-[11px] font-medium text-[#8E671D] transition hover:-translate-y-0.5 hover:border-[#FCAA30] hover:bg-[#FAF7F0] disabled:opacity-50"
                              >
                                {q}
                              </button>
                            ))}
                          </div>
                        )}
                    </div>
                  );
                })}

                {/* Cute Thinking / Typing Indicator */}
                {isThinking && (
                  <div className={`${styles.messageEnter} flex items-center gap-2`}>
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#0F0F0F]/10 bg-[#0F0F0F]">
                      <AurumBotMascot mood="thinking" size={22} />
                    </div>
                    <div
                      className={`${styles.botBubbleGlass} inline-flex items-center gap-1.5 rounded-2xl rounded-tl-sm px-4 py-3`}
                    >
                      <span className={`${styles.typingDot} h-2 w-2 rounded-full bg-[#FCAA30]`} />
                      <span className={`${styles.typingDot} h-2 w-2 rounded-full bg-[#9E7524]`} />
                      <span className={`${styles.typingDot} h-2 w-2 rounded-full bg-[#0F0F0F]`} />
                    </div>
                  </div>
                )}
              </div>

              {/* Liquid Chrome Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(input);
                }}
                className="relative z-10 border-t border-black/[0.07] bg-white/75 p-3 backdrop-blur-xl"
              >
                <div className="flex items-center gap-2 rounded-full border border-[#0F0F0F]/15 bg-white/95 p-1.5 pl-4 shadow-[inset_0_1px_2px_rgba(15,15,15,0.04)] transition focus-within:border-[#FCAA30] focus-within:ring-2 focus-within:ring-[#FCAA30]/35">
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    maxLength={500}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask anything (Rentals, Plans, KYC, Hubs)..."
                    aria-label="Ask AURUM AI Concierge a question"
                    className="min-w-0 flex-1 bg-transparent text-[13px] text-[#0F0F0F] placeholder:text-[#64748B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || isThinking}
                    aria-label="Send message"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FCAA30] to-[#E59217] text-[#0F0F0F] shadow-[0_4px_14px_rgba(252,170,48,0.45)] transition hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <SendHorizontal className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
