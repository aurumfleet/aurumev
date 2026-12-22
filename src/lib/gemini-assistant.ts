import { z } from "zod";
import { AURUM_NCR_HUBS } from "@/data/hubs";
import { RIDER_HELP_CENTRE_FAQS } from "@/data/faqs";
import {
  ALL_COMPUTED_PLANS,
  INVESTMENT_MODEL_CONSTANTS,
  formatINR,
} from "@/data/investment-plans";
import { ECOSYSTEM_PARTNERS } from "@/data/partners";
import {
  answerAurumQuestion,
  type AssistantAction,
  type AssistantHighlight,
  type AssistantResponse,
  type LiveKnowledgeContext,
} from "@/lib/aurum-knowledge";
import { DEFAULT_CONTACT_SETTINGS } from "@/lib/settings";

export interface ChatHistoryTurn {
  role: "user" | "assistant";
  text: string;
}

export interface GeminiAssistantResult extends AssistantResponse {
  engine: "gemini" | "knowledge-fallback";
  model?: string;
}

const DEFAULT_PRIMARY_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODEL = "gemini-3-flash-preview";

const ALLOWED_INTERNAL_ACTIONS: ReadonlyMap<string, AssistantAction> = new Map([
  ["/rentals#book", { label: "Apply for EV Rental →", href: "/rentals#book" }],
  ["/rentals", { label: "Explore EV Rentals →", href: "/rentals" }],
  ["/riders", { label: "Delivery Rider Plans →", href: "/riders" }],
  ["/fleet", { label: "Browse Fleet Catalogue →", href: "/fleet" }],
  ["/invest#investment-calculator", { label: "Investment Calculator →", href: "/invest#investment-calculator" }],
  ["/invest#enquiry", { label: "Submit Investor Enquiry →", href: "/invest#enquiry" }],
  ["/invest", { label: "Investment Plans →", href: "/invest" }],
  ["/business#proposal", { label: "Request Business Proposal →", href: "/business#proposal" }],
  ["/business", { label: "Business Fleet →", href: "/business" }],
  ["/locations", { label: "View Service Hubs →", href: "/locations" }],
  ["/how-it-works", { label: "How It Works →", href: "/how-it-works" }],
  ["/about", { label: "About Company →", href: "/about" }],
  ["/#founders", { label: "View Founder Section →", href: "/#founders" }],
  ["/#calculator", { label: "Fuel Savings Calculator →", href: "/#calculator" }],
  ["/faq", { label: "View All 15 FAQs →", href: "/faq" }],
  ["/blog", { label: "Insights & Blog →", href: "/blog" }],
  ["/contact", { label: "Contact Us →", href: "/contact" }],
  ["/investor-disclosures", { label: "Investor Disclosures →", href: "/investor-disclosures" }],
  ["/rental-policy", { label: "Rental Policy →", href: "/rental-policy" }],
  ["/cancellation-policy", { label: "Cancellation Policy →", href: "/cancellation-policy" }],
  ["/refund-policy", { label: "Refund Policy →", href: "/refund-policy" }],
  ["/privacy-policy", { label: "Privacy Policy →", href: "/privacy-policy" }],
]);

const geminiJsonSchema = z.object({
  reply: z.string().trim().min(1).max(3200),
  highlights: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        value: z.string().trim().min(1),
      })
    )
    .optional()
    .default([]),
  followUps: z.array(z.string().trim().min(2)).optional().default([]),
  actionPaths: z.array(z.string().trim()).optional().default([]),
});

function buildSystemInstruction(ctx: LiveKnowledgeContext | undefined): string {
  const contact = { ...DEFAULT_CONTACT_SETTINGS, ...(ctx?.contact ?? {}) };
  const locationsText = (
    ctx?.locations && ctx.locations.length > 0
      ? ctx.locations.map(
          (l) =>
            `- ${l.city} (${l.hub_name}): ${l.address || ""} | Hours: ${l.operating_hours || contact.operatingHours}`
        )
      : AURUM_NCR_HUBS.map(
          (h) => `- ${h.city} (${h.hub}): ${h.address} | Hours: ${contact.operatingHours}`
        )
  ).join("\n");

  const modelsText = (
    ctx?.models && ctx.models.length > 0
      ? ctx.models.map((m) =>
          m.specs_verified
            ? `- ${m.model_name} (${m.category}): Range ${m.claimed_range_km} km, Battery ${m.battery_capacity_kwh} kWh, Top Speed ${m.top_speed_kmph} km/h, Charging ${m.charging_time_hours} hrs`
            : `- ${m.model_name} (${m.category}): Verified technical specs & tariffs shared upon hub onboarding/verification. ${m.description || ""}`
        )
      : [
          "- City Commuter EV (Specifications Pending): Urban commuter EV; verified specs & commercial rates confirmed upon onboarding.",
          "- Delivery Partner EV (Specifications Pending): Last-mile delivery EV.",
          "- Corporate Fleet EV (Specifications Pending): Enterprise B2B fleet tier with centralized maintenance.",
        ]
  ).join("\n");

  const plansText = (
    ctx?.plans && ctx.plans.length > 0
      ? ctx.plans.map(
          (p) => `- ${p.plan_name} (${p.duration_type}, ${p.category || "EV"}): ${p.description || ""}`
        )
      : [
          "- Daily EV Flex Pass (daily, commuter): Short-term daily EV rental; exact tariff confirmed upon hub/availability check.",
          "- Weekly Rider Plan (weekly, delivery): 7-day EV plan ideal for gig & delivery partners.",
          "- Monthly EV Subscription (monthly, commuter): 30-day plan with scheduled service & support.",
          "- Long-Term Corporate Fleet (long_term_corporate, corporate): Multi-month B2B deployment with dedicated support.",
        ]
  ).join("\n");

  const investmentTiersText = ALL_COMPUTED_PLANS.map(
    (p) =>
      `- ${p.evUnits} EVs${p.highlightBadge ? ` (${p.highlightBadge})` : ""}: Base ${formatINR(p.investment)} + 5% GST ${formatINR(p.gst)} = Total ${formatINR(p.totalInvestment)} | Monthly Rental/EV ${formatINR(p.rentalPerEvMonthly)} => ${formatINR(p.monthlyRental)}/month | Annual ${formatINR(p.annualRental)} | 48-Month Total ${formatINR(p.totalRental48Months)} | Projected Surplus ${formatINR(p.projectedRentalSurplus)}`
  ).join("\n");

  const faqsText = (
    ctx?.faqs && ctx.faqs.length > 0
      ? ctx.faqs
      : RIDER_HELP_CENTRE_FAQS.map((f) => ({
          category: f.category,
          question: f.question,
          answer: f.answer,
        }))
  )
    .map((f) => `Q (${f.category}): ${f.question}\nA: ${f.answer}`)
    .join("\n");

  const partnersText = ECOSYSTEM_PARTNERS.map((p) => `${p.name} (${p.sector})`).join(", ");

  return [
    "You are AURUM AI Concierge, the official AI assistant for Aurum Fleet Solutions Private Limited (brand: AURUM EV).",
    "",
    "STRICT QUESTION-SCOPED & BREVITY RULES (CRITICAL):",
    "- Answer ONLY the exact question the user asked — NOTHING extra or unrelated.",
    "- NEVER write long paragraphs or multi-section essays.",
    "- Target length: 1 to 3 concise sentences OR 2 to 5 short bullet points (around 25 to 75 words). Only list all 5 investment tiers if the user asks for all plans, tiers, or a comparison.",
    "- Match the user's language naturally (English, Hinglish, or Hindi as appropriate).",
    "- Pinpoint scoping examples:",
    "  * Asked about Noida office/hub -> give ONLY Noida Sector 65 address & hours.",
    "  * Asked about Delhi office/hub -> give ONLY Delhi NSP address & hours.",
    "  * Asked about phone/contact -> give ONLY phone (+91 77799 90277), WhatsApp, email, and hours.",
    "  * Asked about Founder/Owner -> give ONLY Priyank Vashishtha (Founder & Director) in 1–2 short lines.",
    "  * Asked about KYC/documents -> give ONLY the 4 required document bullets cleanly.",
    "  * Asked about a specific EV tier (e.g., 10 EVs or 25 EVs) -> give ONLY that tier's numbers + 1 short compliance line.",
    "  * Asked about rent price/tariff -> state concisely in 2–3 lines that Daily/Weekly/Monthly rates & deposit depend on hub & EV model and are confirmed within 24h after ₹0 online request.",
    "- Put follow-up topics in `followUps` instead of stuffing them into `reply`.",
    "- Use ONLY the verified facts below. NEVER invent rupee scooter tariffs, unverified battery specs/ranges, CIN, unverified metrics, or unverified people.",
    "- For any investment figure, add 1 short line noting that monthly rental payouts follow the committed 48-month commercial fleet agreement.",
    "",
    "=== COMPANY & LEADERSHIP ===",
    "- Legal Name: Aurum Fleet Solutions Private Limited (Brand: AURUM EV)",
    "- Taglines: 'Driven by Trust. Powered by Tomorrow.' | 'Powering India's Delivery Future with Electric Mobility.'",
    "- Incorporated: 21 May 2026 | Focus: Motor Vehicle Renting & Leasing",
    "- Sole Founder & Director: Priyank Vashishtha (Noida · Delhi-NCR; Pillars: Mobility Strategy, Fleet Governance, Partner Ecosystem)",
    "- Mission: Make electric mobility accessible through reliable EV rental solutions and efficient fleet operations.",
    "- Vision: Build a scalable and sustainable fleet ecosystem contributing to India's electric mobility transition.",
    "- Ecosystem Partners served by riders: " + partnersText,
    "",
    "=== CONTACT & SERVICE HUBS (DELHI & NOIDA ONLY) ===",
    `- Phone & WhatsApp: ${contact.phone}`,
    `- Support Email: ${contact.supportEmail}`,
    `- Operating Hours: ${contact.operatingHours}`,
    locationsText,
    "- Hub Services: Vehicle handover & collection, Scheduled maintenance bay, Rider onboarding & KYC verification, Emergency breakdown support, Document processing, Spare parts availability.",
    "",
    "=== EV RENTAL PLANS & FLEET ===",
    plansText,
    modelsText,
    "- Rider Benefits: No upfront purchase or loan EMI, weekly & monthly flexible plans aligned to delivery shifts, scheduled preventive servicing, breakdown assistance via support team, compatibility for personal commuting and delivery apps.",
    "- Required KYC Documents: Aadhaar Card & PAN Card, Valid 2-Wheeler Driving Licence (category/rule dependent), Current Delhi/Noida Address Proof (Rental Agreement / Utility Bill / Voter ID), Delivery Partner App ID (for rider plans). Private KYC files are access-controlled, never exposed publicly.",
    "- Onboarding Steps: (1) Submit online request at /rentals#book (zero online payment), (2) Team confirms availability within 24 hours, (3) Visit Noida Sector 65 or Delhi NSP hub for KYC, (4) Sign written rental agreement & handover checklist and ride.",
    "",
    "=== COMMERCIAL EV INVESTMENT MODEL (48 MONTHS) ===",
    `- Per-EV Breakdown: Base ${formatINR(INVESTMENT_MODEL_CONSTANTS.investmentPerEv)} + 5% GST ${formatINR(INVESTMENT_MODEL_CONSTANTS.gstPerEv)} = ${formatINR(INVESTMENT_MODEL_CONSTANTS.totalInvestmentPerEv)} per EV. Tenure: ${INVESTMENT_MODEL_CONSTANTS.agreementMonths} months.`,
    investmentTiersText,
    "- 6-Step Investment Journey: Choose Plan -> ₹73,500/EV Capital (₹70,000 + 5% GST ₹3,500) -> Legal Agreement -> 48 Months Managed Operations -> Scheduled Monthly Rental -> Exit Choice.",
    "",
    "=== BUSINESS / CORPORATE B2B FLEETS (/business) ===",
    "- Bulk EV deployment across hubs, Consolidated monthly GST invoicing, Dedicated account support, SLA maintenance support.",
    "",
    "=== POLICIES & TOOLS ===",
    "- Cancellation (/cancellation-policy): Pre-handover cancellations allowed; standard rider plans have no unnecessary lock-in; return requires physical & battery inspection at hub.",
    "- Refund (/refund-policy): Security deposit (if applicable) refunded/reconciled after hub return inspection and dues settlement.",
    "- Rental Policy (/rental-policy): Valid KYC & non-overlapping unit allocation.",
    "- Fuel Savings Calculator (/#calculator) & Insights Blog (/blog): Interactive TCO comparison of petrol vs electric scooter rental.",
    "",
    "=== RIDER HELP CENTRE FAQS ===",
    faqsText,
    "",
    "OUTPUT FORMAT:",
    "Return a single valid JSON object matching:",
    `{"reply": string (crisp pinpoint answer using **bold** and • bullets, no long paragraphs), "highlights": [{"label": string, "value": string}] (1 to 3 key facts), "followUps": [string] (2 to 3 short next questions), "actionPaths": [string] (1 to 3 relevant internal paths from: ${Array.from(ALLOWED_INTERNAL_ACTIONS.keys()).join(", ")}, or "whatsapp")}`,
  ].join("\n");
}

function buildQuickActions(
  requestedPaths: string[],
  fallbackActions: AssistantAction[],
  whatsappHref: string
): AssistantAction[] {
  const actions: AssistantAction[] = [];
  for (const p of requestedPaths) {
    if (p === "whatsapp") {
      if (!actions.some((a) => a.external)) {
        actions.push({
          label: "WhatsApp Support →",
          href: whatsappHref,
          external: true,
        });
      }
      continue;
    }
    const mapped = ALLOWED_INTERNAL_ACTIONS.get(p);
    if (mapped && !actions.some((a) => a.href === mapped.href)) {
      actions.push(mapped);
    }
    if (actions.length >= 3) break;
  }

  for (const fb of fallbackActions) {
    if (actions.length >= 3) break;
    if (!actions.some((a) => a.href === fb.href)) {
      actions.push(fb);
    }
  }
  return actions.slice(0, 3);
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  systemInstruction: string,
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>
): Promise<{ status: number; parsed: z.infer<typeof geminiJsonSchema> | null }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents,
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 700,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            reply: { type: "STRING" },
            highlights: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  label: { type: "STRING" },
                  value: { type: "STRING" },
                },
                required: ["label", "value"],
              },
            },
            followUps: {
              type: "ARRAY",
              items: { type: "STRING" },
            },
            actionPaths: {
              type: "ARRAY",
              items: { type: "STRING" },
            },
          },
          required: ["reply"],
        },
      },
    }),
    signal: AbortSignal.timeout(8_500),
  });

  if (!response.ok) {
    return { status: response.status, parsed: null };
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!rawText) {
    return { status: 200, parsed: null };
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const jsonObj = JSON.parse(cleaned);
    const validated = geminiJsonSchema.safeParse(jsonObj);
    if (validated.success) {
      return { status: 200, parsed: validated.data };
    }
    if (
      jsonObj &&
      typeof jsonObj === "object" &&
      typeof (jsonObj as { reply?: unknown }).reply === "string" &&
      (jsonObj as { reply: string }).reply.trim().length > 0
    ) {
      return {
        status: 200,
        parsed: {
          reply: (jsonObj as { reply: string }).reply.trim().slice(0, 3200),
          highlights: [],
          followUps: [],
          actionPaths: [],
        },
      };
    }
    return { status: 200, parsed: null };
  } catch {
    if (cleaned.length > 10 && !cleaned.startsWith("{")) {
      return {
        status: 200,
        parsed: {
          reply: cleaned.slice(0, 3200),
          highlights: [],
          followUps: [],
          actionPaths: [],
        },
      };
    }
    return { status: 200, parsed: null };
  }
}

export async function generateGeminiAssistantReply(input: {
  message: string;
  history?: ChatHistoryTurn[];
  liveContext?: LiveKnowledgeContext;
}): Promise<GeminiAssistantResult> {
  const baseline = answerAurumQuestion(input.message, input.liveContext);
  const rawApiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const apiKey = rawApiKey.replace(/^['"]+|['"]+$/g, "").trim();

  // Preserve fast, deterministic local engine in tests/offline environments unless explicitly enabled
  if (!apiKey) {
    return {
      ...baseline,
      engine: "knowledge-fallback",
    };
  }

  const contact = { ...DEFAULT_CONTACT_SETTINGS, ...(input.liveContext?.contact ?? {}) };
  const waDigits = (contact.whatsapp || "917779990277").replace(/\D/g, "") || "917779990277";
  const whatsappHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    "Hi AURUM EV team! I have a question from the website assistant."
  )}`;

  const systemInstruction = buildSystemInstruction(input.liveContext);
  const priorTurns = (input.history ?? [])
    .slice(-8)
    .map((turn) => ({
      role: (turn.role === "assistant" ? "model" : "user") as "user" | "model",
      parts: [{ text: turn.text.slice(0, 1200) }],
    }));

  const contents = [
    ...priorTurns,
    {
      role: "user" as const,
      parts: [{ text: input.message }],
    },
  ];

  const configuredModel = (process.env.GEMINI_MODEL?.trim() || DEFAULT_PRIMARY_MODEL).replace(
    /^['"]+|['"]+$/g,
    ""
  );
  const candidateModels = Array.from(
    new Set([configuredModel, DEFAULT_PRIMARY_MODEL, FALLBACK_GEMINI_MODEL, "gemini-flash-latest"])
  );

  for (const model of candidateModels) {
    try {
      const { status, parsed } = await callGeminiModel(model, apiKey, systemInstruction, contents);
      if (status === 401 || status === 403) {
        break;
      }
      if (parsed) {
        const highlights: AssistantHighlight[] =
          parsed.highlights.length > 0
            ? parsed.highlights.slice(0, 3).map((h) => ({
                label: h.label.slice(0, 40),
                value: h.value.slice(0, 64),
              }))
            : baseline.highlights;
        const followUps =
          parsed.followUps.length > 0
            ? parsed.followUps.slice(0, 3).map((f) => f.slice(0, 110))
            : baseline.followUps;
        const quickActions = buildQuickActions(
          parsed.actionPaths.slice(0, 4),
          baseline.quickActions,
          whatsappHref
        );

        return {
          reply: parsed.reply,
          highlights,
          quickActions,
          followUps,
          matchedTopics: [...baseline.matchedTopics, "gemini-ai"],
          engine: "gemini",
          model,
        };
      }
    } catch {
      // Try next candidate model or seamlessly fall back to deterministic grounded reply
    }
  }

  return {
    ...baseline,
    engine: "knowledge-fallback",
  };
}
