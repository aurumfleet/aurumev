import { AURUM_NCR_HUBS } from "@/data/hubs";
import { RIDER_HELP_CENTRE_FAQS } from "@/data/faqs";
import {
  ALL_COMPUTED_PLANS,
  INVESTMENT_MODEL_CONSTANTS,
  calculateInvestmentPlan,
  formatINR,
  type DefinedEvPlanUnits,
} from "@/data/investment-plans";
import { ECOSYSTEM_PARTNERS } from "@/data/partners";
import { FRANCHISE_AT_A_GLANCE, FRANCHISE_PLANS } from "@/data/franchise-plans";
import type { ContactSettings } from "@/lib/settings";

const FALLBACK_CONTACT_SETTINGS: ContactSettings = {
  phone: "+91 77799 90277",
  whatsapp: "917779990277",
  supportEmail: "info@aurumfleets.com",
  officeAddress:
    "Ground Floor, B 130, Dharampal Satyapal Rd, B Block, Sector 65, Noida, Uttar Pradesh 201301",
  officeAddressDelhi:
    "Office No. 201-202, Pearl Best Heights-1, Netaji Subhash Place, New Delhi",
  operatingHours: "Mon – Sat, 09:00 AM – 07:00 PM IST",
  socialLinks: {
    linkedin: "",
    instagram: "",
    facebook: "",
    x: "",
  },
};

export interface AssistantHighlight {
  label: string;
  value: string;
}

export interface AssistantAction {
  label: string;
  href: string;
  external?: boolean;
}

export interface AssistantResponse {
  reply: string;
  highlights: AssistantHighlight[];
  quickActions: AssistantAction[];
  followUps: string[];
  matchedTopics: string[];
}

export interface LiveKnowledgeContext {
  contact?: Partial<ContactSettings>;
  locations?: Array<{
    city: string;
    state?: string;
    hub_name: string;
    address?: string | null;
    operating_hours?: string | null;
  }>;
  plans?: Array<{
    plan_name: string;
    duration_type: string;
    category?: string;
    description?: string | null;
  }>;
  models?: Array<{
    brand: string;
    model_name: string;
    category: string;
    specs_verified?: boolean;
    claimed_range_km?: number | null;
    battery_capacity_kwh?: number | null;
    top_speed_kmph?: number | null;
    charging_time_hours?: number | null;
    description?: string | null;
  }>;
  faqs?: Array<{
    category: string;
    question: string;
    answer: string;
  }>;
}

interface KnowledgeTopic {
  id: string;
  title: string;
  keywords: readonly string[];
  phrases: readonly string[];
  priorityBoost?: number;
  build: (ctx: ResolvedContext, normalizedQuery: string) => {
    text: string;
    highlights?: AssistantHighlight[];
    actions?: AssistantAction[];
    followUps?: string[];
  };
}

interface ResolvedContext {
  phone: string;
  whatsappDigits: string;
  whatsappHref: string;
  email: string;
  noidaAddress: string;
  delhiAddress: string;
  hours: string;
  locations: Array<{
    city: string;
    hub: string;
    address: string;
    hours: string;
  }>;
  plans: Array<{
    name: string;
    duration: string;
    category: string;
    description: string;
  }>;
  models: Array<{
    brand: string;
    name: string;
    category: string;
    specsVerified: boolean;
    rangeKm?: number | null;
    batteryKwh?: number | null;
    topSpeed?: number | null;
    chargingHrs?: number | null;
    description: string;
  }>;
  faqs: Array<{
    category: string;
    question: string;
    answer: string;
  }>;
}

const DEFAULT_PLANS = [
  {
    name: "Daily EV Flex Pass",
    duration: "Daily",
    category: "Commuter",
    description: "Short-term daily EV rental request. Exact tariff confirmed upon location and availability check.",
  },
  {
    name: "Weekly Rider Plan",
    duration: "Weekly (7 Days)",
    category: "Delivery",
    description: "7-day electric two-wheeler plan ideal for gig and delivery partners.",
  },
  {
    name: "Monthly EV Subscription",
    duration: "Monthly (30 Days)",
    category: "Commuter & Rider",
    description: "30-day EV rental plan with scheduled service and support included.",
  },
  {
    name: "Long-Term Corporate Fleet",
    duration: "Multi-Month B2B",
    category: "Corporate",
    description: "Multi-month B2B electric fleet deployment with dedicated account support.",
  },
];

const DEFAULT_MODELS = [
  {
    brand: "Aurum Fleet Series",
    name: "City Commuter EV (Specifications Pending)",
    category: "Commuter",
    specsVerified: false,
    description:
      "Configurable urban commuter electric two-wheeler listing. Verified battery, range, and commercial rates are published upon fleet onboarding.",
  },
  {
    brand: "Aurum Fleet Series",
    name: "Delivery Partner EV (Specifications Pending)",
    category: "Delivery",
    specsVerified: false,
    description: "Configurable commercial electric two-wheeler built for last-mile delivery partners.",
  },
  {
    brand: "Aurum Fleet Series",
    name: "Corporate Fleet EV (Specifications Pending)",
    category: "Corporate",
    specsVerified: false,
    description:
      "Enterprise fleet electric two-wheeler tier with centralized maintenance support and flexible SLA agreements.",
  },
];

function resolveContext(live?: LiveKnowledgeContext): ResolvedContext {
  const contact = { ...FALLBACK_CONTACT_SETTINGS, ...(live?.contact ?? {}) };
  const waDigits = (contact.whatsapp || "917779990277").replace(/\D/g, "") || "917779990277";
  const locations =
    live?.locations && live.locations.length > 0
      ? live.locations.map((l) => ({
          city: l.city,
          hub: l.hub_name,
          address:
            l.address ||
            AURUM_NCR_HUBS.find((h) => h.city.toLowerCase() === l.city.toLowerCase())?.address ||
            contact.officeAddress,
          hours: l.operating_hours || contact.operatingHours,
        }))
      : AURUM_NCR_HUBS.map((h) => ({
          city: h.city,
          hub: h.hub,
          address: h.address,
          hours: contact.operatingHours,
        }));

  const plans =
    live?.plans && live.plans.length > 0
      ? live.plans.map((p) => ({
          name: p.plan_name,
          duration: p.duration_type.replaceAll("_", " "),
          category: p.category || "EV",
          description: p.description || "",
        }))
      : DEFAULT_PLANS;

  const models =
    live?.models && live.models.length > 0
      ? live.models.map((m) => ({
          brand: m.brand,
          name: m.model_name,
          category: m.category,
          specsVerified: Boolean(m.specs_verified),
          rangeKm: m.claimed_range_km,
          batteryKwh: m.battery_capacity_kwh,
          topSpeed: m.top_speed_kmph,
          chargingHrs: m.charging_time_hours,
          description: m.description || "",
        }))
      : DEFAULT_MODELS;

  const faqs =
    live?.faqs && live.faqs.length > 0
      ? live.faqs
      : RIDER_HELP_CENTRE_FAQS.map((f) => ({
          category: f.category,
          question: f.question,
          answer: f.answer,
        }));

  return {
    phone: contact.phone,
    whatsappDigits: waDigits,
    whatsappHref: `https://wa.me/${waDigits}?text=${encodeURIComponent(
      "Hi AURUM EV team! I have a question from the website assistant."
    )}`,
    email: contact.supportEmail,
    noidaAddress: contact.officeAddress,
    delhiAddress:
      contact.officeAddressDelhi ||
      "Office No. 201-202, Pearl Best Heights-1, Netaji Subhash Place, New Delhi",
    hours: contact.operatingHours,
    locations,
    plans,
    models,
    faqs,
  };
}

function normalizeQuery(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s+₹/-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectInvestmentUnitTier(normalized: string): DefinedEvPlanUnits | null {
  if (/\b(all|saare|sabhi|compare|comparison|tiers|2 to 50|2 se 50)\b/i.test(normalized)) {
    return null;
  }

  const unitMatches = Array.from(
    normalized.matchAll(/\b(2|5|10|25|50)\s*(?:ev|evs|scooter|scooters|unit|units|gadi|gaadi)?\b/g)
  );
  if (unitMatches.length === 0) return null;

  // Prefer explicit "<n> ev/scooter/unit" match first
  for (const m of unitMatches) {
    if (/(ev|scooter|unit|gadi|gaadi)/.test(m[0])) {
      return Number(m[1]) as DefinedEvPlanUnits;
    }
  }

  // Otherwise match bare 2/5/10/25/50 only if query is clearly about investment/plans
  if (/(invest|plan|tier|capital|rental|monthly|surplus|return|emi|kitna|paisa)/.test(normalized)) {
    return Number(unitMatches[0][1]) as DefinedEvPlanUnits;
  }
  return null;
}

const TOPICS: readonly KnowledgeTopic[] = [
  {
    id: "greeting",
    title: "Greeting & Assistant Overview",
    keywords: [
      "hi",
      "hello",
      "hey",
      "namaste",
      "hlo",
      "hyy",
      "good morning",
      "good evening",
      "good afternoon",
      "who are you",
      "what can you do",
      "help",
    ],
    phrases: ["hello aurum", "hi aurum", "who are you", "kya kar sakte ho"],
    build: (ctx) => ({
      text:
        `Namaste! Main **AURUM AI Concierge** hoon.\n\n` +
        `Aap mujhse EV Rentals (Delhi & Noida), KYC Documents, Investment Plans (${formatINR(INVESTMENT_MODEL_CONSTANTS.totalInvestmentPerEv)}/EV incl. GST), Hubs, ya B2B Fleet ke baare mein seedha pooch sakte hain.`,
      highlights: [
        { label: "Cities Active", value: "Delhi & Noida" },
        { label: "Support", value: ctx.phone },
      ],
      actions: [
        { label: "Book EV Rental →", href: "/rentals#book" },
        { label: "Investment Plans →", href: "/invest#investment-calculator" },
      ],
      followUps: [
        "EV rent par kaise le sakte hain?",
        "Investment plans (₹70k + GST/EV) batao",
        "Noida aur Delhi office address kya hai?",
      ],
    }),
  },
  {
    id: "founder-leadership",
    title: "Founder & Company Leadership",
    keywords: [
      "founder",
      "priyank",
      "vashishtha",
      "owner",
      "director",
      "ceo",
      "malik",
      "leadership",
      "team",
      "who runs",
      "started",
      "about",
      "company",
      "aurum fleet",
      "incorporated",
      "incorporation",
      "mission",
      "vision",
    ],
    phrases: [
      "who is the founder",
      "founder kaun hai",
      "owner of aurum",
      "priyank vashishtha",
      "about aurum",
      "company details",
    ],
    priorityBoost: 2,
    build: () => ({
      text:
        `• **Founder & Director:** **Priyank Vashishtha** (Noida · Delhi-NCR)\n` +
        `• **Company:** Aurum Fleet Solutions Private Limited (**AURUM EV**, Incorporated 21 May 2026)\n` +
        `• **Focus:** Mobility strategy, fleet governance aur last-mile EV rental & fleet operations.`,
      highlights: [
        { label: "Founder & Director", value: "Priyank Vashishtha" },
        { label: "Company", value: "Aurum Fleet Solutions Pvt Ltd" },
      ],
      actions: [
        { label: "View Founder Section →", href: "/#founders" },
        { label: "About Company →", href: "/about" },
      ],
      followUps: [
        "Delhi aur Noida hubs kaha par hain?",
        "EV rent par kaise le sakte hain?",
        "Contact number aur timing kya hai?",
      ],
    }),
  },
  {
    id: "locations-contact",
    title: "Service Hubs, Addresses & Contact",
    keywords: [
      "location",
      "locations",
      "hub",
      "hubs",
      "office",
      "address",
      "delhi",
      "noida",
      "nsp",
      "netaji",
      "subhash",
      "sector 65",
      "kaha",
      "where",
      "city",
      "cities",
      "phone",
      "number",
      "whatsapp",
      "call",
      "email",
      "mail",
      "contact",
      "timing",
      "hours",
      "open",
      "gurgaon",
      "ghaziabad",
    ],
    phrases: [
      "office address",
      "service hub",
      "noida office",
      "delhi office",
      "contact number",
      "operating hours",
      "kin cities me",
      "kaha par hai",
    ],
    priorityBoost: 2,
    build: (ctx, normalized) => {
      const asksNoida = /\b(noida|sector 65|65)\b/.test(normalized);
      const asksDelhi = /\b(delhi|nsp|netaji|subhash)\b/.test(normalized);
      const asksContact = /\b(phone|number|whatsapp|call|email|mail|contact)\b/.test(normalized);

      if (asksNoida && !asksDelhi) {
        return {
          text:
            `• **Noida Hub (Sector 65):** ${ctx.noidaAddress}\n` +
            `• **Timings:** ${ctx.hours} | **Phone:** ${ctx.phone}`,
          highlights: [
            { label: "Noida Hub", value: "B 130, Sector 65, Noida" },
            { label: "Hours", value: ctx.hours },
          ],
          actions: [
            { label: "View Service Hubs →", href: "/locations" },
            { label: "Chat on WhatsApp →", href: ctx.whatsappHref, external: true },
          ],
          followUps: [
            "Delhi hub address kya hai?",
            "Hub par KYC me kya documents chahiye?",
            "EV rental kaise book kare?",
          ],
        };
      }

      if (asksDelhi && !asksNoida) {
        return {
          text:
            `• **Delhi Hub (Netaji Subhash Place):** ${ctx.delhiAddress}\n` +
            `• **Timings:** ${ctx.hours} | **Phone:** ${ctx.phone}`,
          highlights: [
            { label: "Delhi Hub", value: "Pearl Best Heights-1, NSP" },
            { label: "Hours", value: ctx.hours },
          ],
          actions: [
            { label: "View Service Hubs →", href: "/locations" },
            { label: "Chat on WhatsApp →", href: ctx.whatsappHref, external: true },
          ],
          followUps: [
            "Noida hub address kya hai?",
            "Hub par KYC me kya documents chahiye?",
            "EV rental kaise book kare?",
          ],
        };
      }

      if (asksContact && !asksNoida && !asksDelhi) {
        return {
          text:
            `• **Phone & WhatsApp:** ${ctx.phone}\n` +
            `• **Support Email:** ${ctx.email}\n` +
            `• **Timings:** ${ctx.hours}`,
          highlights: [
            { label: "Phone / WhatsApp", value: ctx.phone },
            { label: "Email", value: ctx.email },
          ],
          actions: [
            { label: "Chat on WhatsApp →", href: ctx.whatsappHref, external: true },
            { label: "Contact Form →", href: "/contact" },
          ],
          followUps: [
            "Noida aur Delhi office addresses kya hain?",
            "EV rent par kaise milegi?",
          ],
        };
      }

      return {
        text:
          `• **Noida Hub:** ${ctx.noidaAddress}\n` +
          `• **Delhi Hub:** ${ctx.delhiAddress}\n` +
          `• **Hours & Support:** ${ctx.hours} | **${ctx.phone}** | ${ctx.email}`,
        highlights: [
          { label: "Noida Hub", value: "B 130, Sector 65, Noida" },
          { label: "Delhi Hub", value: "Pearl Best Heights-1, NSP" },
        ],
        actions: [
          { label: "View Service Hubs →", href: "/locations" },
          { label: "Chat on WhatsApp →", href: ctx.whatsappHref, external: true },
        ],
        followUps: [
          "Hub par KYC me kaunse documents chahiye?",
          "EV rental book karne ka process kya hai?",
        ],
      };
    },
  },
  {
    id: "investment-plans",
    title: "EV Fleet Investment Model & Tiers",
    keywords: [
      "invest",
      "investment",
      "investor",
      "return",
      "returns",
      "profit",
      "income",
      "earning",
      "payout",
      "surplus",
      "paisa",
      "kitna",
      "73k",
      "73500",
      "70k",
      "70000",
      "3500",
      "4300",
      "4600",
      "5000",
      "5200",
      "5500",
      "48 months",
      "4 year",
      "tenure",
      "gst",
      "calculator",
      "tier",
      "tiers",
      "exit",
      "disclosure",
    ],
    phrases: [
      "investment plan",
      "investment tiers",
      "ev investment",
      "how much return",
      "monthly payout",
      "monthly rental",
      "per ev cost",
      "48 months",
      "invest kaise kare",
      "kitna paisa",
    ],
    priorityBoost: 6,
    build: (_, normalized) => {
      const requestedUnit = detectInvestmentUnitTier(normalized);
      if (requestedUnit) {
        const plan = calculateInvestmentPlan(requestedUnit);
        return {
          text:
            `Yeh raha **${plan.evUnits} EV${plan.evUnits > 1 ? "s" : ""} Fleet Plan**${
              plan.highlightBadge ? ` (${plan.highlightBadge})` : ""
            } ka exact Aurum schedule:\n\n` +
            `• **Base Investment (${formatINR(INVESTMENT_MODEL_CONSTANTS.investmentPerEv)} × ${plan.evUnits}):** ${formatINR(plan.investment)}\n` +
            `• **GST (5% · ${formatINR(INVESTMENT_MODEL_CONSTANTS.gstPerEv)} × ${plan.evUnits}):** ${formatINR(plan.gst)}\n` +
            `• **Total Capital Outlay:** **${formatINR(plan.totalInvestment)}**\n` +
            `• **Monthly Rental Rate / EV:** ${formatINR(plan.rentalPerEvMonthly)}/EV\n` +
            `• **Scheduled Monthly Rental Payout:** **${formatINR(plan.monthlyRental)} / month**\n` +
            `• **Annual Scheduled Rental:** ${formatINR(plan.annualRental)} / year\n` +
            `• **48-Month Total Rental:** ${formatINR(plan.totalRental48Months)}\n` +
            `• **Projected 48-Month Surplus:** **${formatINR(plan.projectedRentalSurplus)}**\n\n` +
            `*Compliance Note:* Website illustrations strictly informational hain; koi guaranteed return ya public securities offer nahi hai. Participation formal legal documentation aur regulatory compliance ke subject hai.`,
          highlights: [
            { label: `${plan.evUnits} EVs Total Capital`, value: formatINR(plan.totalInvestment) },
            { label: "Monthly Rental", value: `${formatINR(plan.monthlyRental)}/mo` },
            { label: "48-Mo Total", value: formatINR(plan.totalRental48Months) },
          ],
          actions: [
            {
              label: `Simulate ${plan.evUnits} EVs Plan →`,
              href: `/invest?units=${plan.evUnits}#investment-calculator`,
            },
            { label: "Submit Investor Enquiry →", href: "/invest#enquiry" },
            { label: "Investor Disclosures →", href: "/investor-disclosures" },
          ],
          followUps: [
            "Baaki saare tiers (2 se 50 EVs) dikhao",
            "Investment journey ke 6 steps kya hain?",
            "48 months ke baad exit options kya hote hain?",
          ],
        };
      }

      const tierLines = ALL_COMPUTED_PLANS.map(
        (p) =>
          `• **${p.evUnits} EVs${p.highlightBadge ? ` (${p.highlightBadge})` : ""}:** Capital **${formatINR(
            p.totalInvestment
          )}** (incl. 5% GST) → **${formatINR(p.monthlyRental)}/mo** (${formatINR(
            p.rentalPerEvMonthly
          )}/EV) · 48-Mo Total: **${formatINR(p.totalRental48Months)}**`
      ).join("\n");

      return {
        text:
          `Aurum ka structured commercial EV fleet investment model **48 Months (4 Years)** ki tenure par 5 defined tiers mein available hai:\n\n` +
          `**Per-EV Capital Breakdown:**\n` +
          `• Base EV Investment: **${formatINR(INVESTMENT_MODEL_CONSTANTS.investmentPerEv)}**\n` +
          `• GST (5%): **${formatINR(INVESTMENT_MODEL_CONSTANTS.gstPerEv)}**\n` +
          `• Total Investment per EV: **${formatINR(INVESTMENT_MODEL_CONSTANTS.totalInvestmentPerEv)}**\n\n` +
          `**5 Defined Fleet Tiers (2 to 50 EVs):**\n${tierLines}\n\n` +
          `**6-Step Journey:** Choose Plan → ${formatINR(INVESTMENT_MODEL_CONSTANTS.totalInvestmentPerEv)}/EV Capital (${formatINR(INVESTMENT_MODEL_CONSTANTS.investmentPerEv)} + 5% GST) → Legal Agreement → 48 Months Managed Operations (procurement, rider allocation & hub servicing by Aurum) → Scheduled Monthly Rental → Exit Choice.\n\n` +
          `*Disclaimer:* Figures informational illustrations hain; guaranteed return nahi hain. Formal agreements aur due diligence mandatory hain.`,
        highlights: [
          { label: "Per EV (incl. GST)", value: formatINR(INVESTMENT_MODEL_CONSTANTS.totalInvestmentPerEv) },
          { label: "Monthly / EV", value: "₹4,300 – ₹5,500" },
          { label: "Tenure", value: "48 Months" },
        ],
        actions: [
          { label: "Live Investment Calculator →", href: "/invest#investment-calculator" },
          { label: "Submit Investor Enquiry →", href: "/invest#enquiry" },
          { label: "Read Disclosures →", href: "/investor-disclosures" },
        ],
        followUps: [
          "10 EVs invest karne par kitna monthly rental aayega?",
          "25 EVs vs 50 EVs plan compare karo",
          "Aurum managed fleet me maintenance kaun dekhta hai?",
        ],
      };
    },
  },
  {
    id: "rentals-plans-pricing",
    title: "EV Rentals, Plans & Tariff Policy",
    keywords: [
      "rent",
      "rental",
      "rentals",
      "scooty",
      "book",
      "booking",
      "price",
      "pricing",
      "rate",
      "rates",
      "tariff",
      "kiraya",
      "fee",
      "charge",
      "charges",
      "advance",
      "deposit",
      "security",
      "daily",
      "weekly",
      "commuter",
      "personal",
      "buy",
      "purchase",
      "kharidni",
      "change",
      "upgrade",
    ],
    phrases: [
      "how to rent",
      "rent par",
      "rent kaise kare",
      "monthly rent",
      "monthly plan",
      "daily plan",
      "weekly plan",
      "security deposit",
      "kitna kiraya",
      "personal use",
      "how much does it cost",
    ],
    priorityBoost: 1,
    build: (ctx) => ({
      text:
        `Aurum mein bina scooter kharide Delhi & Noida ke liye **Daily, Weekly (7-day), Monthly (30-day) & Corporate** EV rental plans available hain.\n\n` +
        `• **Tariff & Deposit:** Exact rate, GST aur security deposit (if any) aapke hub aur EV model ke hisaab se confirmation par share hote hain.\n` +
        `• **Booking:** Online request par **₹0 fee** hai — team **24 hours** mein quote aur availability confirm karti hai.`,
      highlights: [
        { label: "Plans", value: "Daily · Weekly · Monthly" },
        { label: "Online Booking", value: "₹0 (24h Confirmation)" },
      ],
      actions: [
        { label: "Apply for EV Rental →", href: "/rentals#book" },
        { label: "WhatsApp for Tariff →", href: ctx.whatsappHref, external: true },
      ],
      followUps: [
        "KYC me kaunse documents chahiye?",
        "Delivery riders (Blinkit/Zomato) ke liye options?",
        "How It Works (4 steps) batao",
      ],
    }),
  },
  {
    id: "delivery-partners-riders",
    title: "Delivery Partners & Ecosystem Platforms",
    keywords: [
      "delivery",
      "rider",
      "riders",
      "gig",
      "partner",
      "zomato",
      "swiggy",
      "blinkit",
      "zepto",
      "rapido",
      "porter",
      "jiomart",
      "flipkart",
      "bigbasket",
      "instamart",
      "fuel",
      "petrol",
      "savings",
      "earn",
      "kamai",
      "job",
    ],
    phrases: [
      "delivery work",
      "delivery partner",
      "without own scooter",
      "bina scooter ke delivery",
      "petrol vs ev",
      "savings calculator",
    ],
    priorityBoost: 2,
    build: () => {
      const partnerNames = ECOSYSTEM_PARTNERS.map((p) => p.name).join(", ");
      return {
        text:
          `Haan, aap bina apni scooter kharide Weekly ya Monthly EV rental lekar delivery work start kar sakte hain.\n\n` +
          `• **Platforms Supported:** ${partnerNames}\n` +
          `• **Included:** Flexible plans (no long-term lock-in), scheduled hub maintenance aur zero engine-oil/petrol hassles.`,
        highlights: [
          { label: "Platforms", value: "Blinkit, Zomato, Swiggy+" },
          { label: "Servicing", value: "Hub Support Included" },
        ],
        actions: [
          { label: "Book Delivery EV →", href: "/rentals?category=delivery#book" },
          { label: "Calculate Fuel Savings →", href: "/#calculator" },
        ],
        followUps: [
          "Delivery KYC me kaunse documents chahiye?",
          "Rental booking ke 3–4 steps kya hain?",
        ],
      };
    },
  },
  {
    id: "franchise-model",
    title: "Aurum EV City Franchise & Authorized Hub Model",
    keywords: [
      "franchise",
      "frenchise",
      "fofo",
      "dealership",
      "dealer",
      "partner hub",
      "city hub",
      "hub kholna",
      "agency",
      "territory",
    ],
    phrases: [
      "franchise model",
      "how to open franchise",
      "franchise kaise le",
      "aurum franchise",
      "city hub partner",
      "hub partnership",
    ],
    priorityBoost: 3,
    build: () => {
      const planLines = FRANCHISE_PLANS.map(
        (p) =>
          `• **${p.evUnits} EV Fleet Plan:** Vehicle Value ${formatINR(p.vehicleValue)} + Setup Cost ${formatINR(p.setupCost)} = Total ${formatINR(p.totalPlanValue)} | Monthly Rental **${formatINR(p.monthlyRental)}** (${formatINR(p.rentalPerEv)}/EV) | ${FRANCHISE_AT_A_GLANCE.tenureYears}-Year ROI **≈ ${p.fiveYearRoiPercent}%**`
      ).join("\n");
      return {
        text:
          `Aurum Fleet Solutions Pvt Ltd **Franchise Plan** (Aurum Rate/EV: ${formatINR(FRANCHISE_AT_A_GLANCE.aurumRatePerEv)}, options: ${FRANCHISE_AT_A_GLANCE.fleetOptionsLabel}):\n\n` +
          `${planLines}`,
        highlights: [
          { label: "Aurum Rate / EV", value: formatINR(FRANCHISE_AT_A_GLANCE.aurumRatePerEv) },
          { label: "Rental / EV", value: FRANCHISE_AT_A_GLANCE.rentalRangeLabel },
          { label: "5 Years ROI", value: "≈ 273% – 377%" },
        ],
        actions: [
          { label: "View Franchise Plans →", href: "/#franchise" },
          { label: "Message Partnerships Team →", href: "/contact" },
        ],
        followUps: [
          "50 EV Franchise Plan me total value aur monthly rental kitni hai?",
          "Noida aur Delhi hubs kaha hain?",
        ],
      };
    },
  },
  {
    id: "kyc-documents-onboarding",
    title: "KYC Documents, Driving Licence & Onboarding Steps",
    keywords: [
      "kyc",
      "document",
      "documents",
      "aadhaar",
      "aadhar",
      "pan",
      "licence",
      "license",
      "dl",
      "driving",
      "id",
      "proof",
      "address proof",
      "voter",
      "utility",
      "app id",
      "verify",
      "verification",
      "eligibility",
      "step",
      "steps",
      "handover",
      "process",
      "kaise",
      "onboard",
    ],
    phrases: [
      "required documents",
      "kyc documents",
      "driving licence chahiye",
      "need licence",
      "how handover works",
      "onboarding process",
      "documents kya lagenge",
    ],
    priorityBoost: 2,
    build: () => ({
      text:
        `**Required KYC Documents:**\n` +
        `• **ID Proof:** Aadhaar Card & PAN Card\n` +
        `• **Driving Licence:** Valid 2-Wheeler DL (EV category & motor rules ke according)\n` +
        `• **Address Proof:** Current Delhi / Noida Address Proof (Rent Agreement / Utility Bill / Voter ID)\n` +
        `• **Delivery App ID:** Active Zomato, Swiggy, Blinkit, Zepto ID (rider plans ke liye)`,
      highlights: [
        { label: "Core IDs", value: "Aadhaar + PAN + Address" },
        { label: "Driving Licence", value: "Category-Dependent" },
      ],
      actions: [
        { label: "Start Booking Request →", href: "/rentals#book" },
        { label: "How It Works →", href: "/how-it-works" },
      ],
      followUps: [
        "Booking ke 4 onboarding steps kya hain?",
        "Noida aur Delhi hubs kaha hain?",
      ],
    }),
  },
  {
    id: "fleet-models-specs-charging-maintenance",
    title: "EV Models, Charging & Maintenance / Breakdown Support",
    keywords: [
      "model",
      "models",
      "fleet",
      "vehicle",
      "vehicles",
      "spec",
      "specs",
      "specification",
      "range",
      "mileage",
      "battery",
      "speed",
      "charge",
      "charging",
      "charger",
      "maintenance",
      "service",
      "servicing",
      "repair",
      "breakdown",
      "problem",
      "issue",
      "kharab",
      "beech",
      "raste",
      "support",
      "puncture",
      "spare",
    ],
    phrases: [
      "beech raste",
      "beech raste problem",
      "raste me kharab",
      "kharab ho",
      "scooter kharab",
      "charge karna easy",
      "charging setup",
      "maintenance support",
      "ev specs",
      "battery range",
    ],
    priorityBoost: 3,
    build: (ctx, normalized) => {
      const asksCharging = /\b(charge|charging|charger|battery)\b/.test(normalized);
      const asksBreakdown = /\b(kharab|breakdown|problem|issue|repair|beech|raste|service|servicing|maintenance|puncture)\b/.test(normalized);

      if (asksCharging && !asksBreakdown) {
        return {
          text:
            `Haan, EV ko compatible charging setup se aasani se charge kiya ja sakta hai — handover ke samay hub team charger aur charging instructions share karti hai.`,
          highlights: [
            { label: "Charging", value: "Compatible Charger Included" },
            { label: "Support", value: ctx.phone },
          ],
          actions: [
            { label: "Browse Fleet →", href: "/fleet" },
            { label: "Book EV →", href: "/rentals#book" },
          ],
          followUps: [
            "Agar raste me scooter kharab ho jaye toh?",
            "EV rental plans kaise book kare?",
          ],
        };
      }

      if (asksBreakdown) {
        return {
          text:
            `Scheduled preventive maintenance hub par covered rehta hai. Agar beech raste koi problem aaye toh turant Aurum support team ko **${ctx.phone}** par call/WhatsApp karein — agreement ke mutaabik assistance provide ki jaati hai.`,
          highlights: [
            { label: "Support Line", value: ctx.phone },
            { label: "Maintenance", value: "Hub Servicing Included" },
          ],
          actions: [
            { label: "WhatsApp Support →", href: ctx.whatsappHref, external: true },
            { label: "Service Hubs →", href: "/locations" },
          ],
          followUps: [
            "EV ko charge kaise kiya jata hai?",
            "Noida aur Delhi hub address kya hai?",
          ],
        };
      }

      const modelSummary = ctx.models
        .map((m) =>
          m.specsVerified
            ? `• **${m.name}:** ${m.rangeKm ?? "Verified"} km · ${m.batteryKwh ?? "Verified"} kWh`
            : `• **${m.name}:** Verified specs & rates onboarding par confirm hote hain`
        )
        .join("\n");

      return {
        text: `**Aurum Fleet Categories:**\n${modelSummary}\n\n• Charging instructions aur scheduled hub maintenance rental ke saath milte hain.`,
        highlights: [
          { label: "Categories", value: "Commuter · Delivery · Corporate" },
          { label: "Support Line", value: ctx.phone },
        ],
        actions: [
          { label: "Browse Fleet →", href: "/fleet" },
          { label: "Book EV →", href: "/rentals#book" },
        ],
        followUps: [
          "Agar raste me scooter kharab ho jaye toh?",
          "Rental ke liye KYC documents kya lagenge?",
        ],
      };
    },
  },
  {
    id: "business-b2b-fleet",
    title: "Business & Corporate EV Fleet Solutions",
    keywords: [
      "business",
      "b2b",
      "corporate",
      "enterprise",
      "bulk",
      "fleet",
      "sla",
      "gst",
      "invoice",
      "invoicing",
      "logistics",
      "proposal",
      "manager",
      "account",
    ],
    phrases: [
      "business fleet",
      "corporate rental",
      "bulk ev",
      "gst billing",
      "enterprise onboarding",
    ],
    priorityBoost: 2,
    build: () => ({
      text:
        `**Aurum Business & Corporate EV Fleet:**\n` +
        `• Bulk EV deployment (Delhi & Noida hubs)\n` +
        `• Consolidated GST Invoicing & Dedicated Account Support\n` +
        `• SLA Preventive Maintenance`,
      highlights: [
        { label: "Billing", value: "Consolidated GST Invoices" },
        { label: "Support", value: "Dedicated Account & SLA" },
      ],
      actions: [
        { label: "Request Business Proposal →", href: "/business#proposal" },
        { label: "Explore Fleet →", href: "/fleet" },
      ],
      followUps: [
        "Business onboarding me kitna time lagta hai?",
        "Contact details aur hub addresses batao",
      ],
    }),
  },
  {
    id: "policies-legal",
    title: "Cancellation, Refund, Rental & Privacy Policies",
    keywords: [
      "policy",
      "policies",
      "cancel",
      "cancellation",
      "refund",
      "return",
      "terms",
      "condition",
      "conditions",
      "privacy",
      "data",
      "lock-in",
      "agreement",
      "legal",
      "inspection",
      "settlement",
    ],
    phrases: [
      "refund policy",
      "cancellation policy",
      "rental policy",
      "privacy policy",
      "security deposit refund",
      "terms and conditions",
    ],
    priorityBoost: 2,
    build: () => ({
      text:
        `• **Cancellation:** Vehicle handover se pehle booking cancel ki ja sakti hai (standard plans mein unnecessary lock-in nahi hai).\n` +
        `• **Refund:** Security deposit (if applicable) return inspection checklist complete hone aur dues settlement ke baad original payment source par refund hota hai.\n` +
        `• **Privacy:** KYC documents access-controlled storage mein secure rehte hain.`,
      highlights: [
        { label: "Pre-Handover Cancel", value: "Allowed before activation" },
        { label: "Deposit Settlement", value: "Post Hub Inspection" },
      ],
      actions: [
        { label: "Cancellation Policy →", href: "/cancellation-policy" },
        { label: "Refund Policy →", href: "/refund-policy" },
      ],
      followUps: [
        "KYC me kaunse documents lagte hain?",
        "Rental book kaise kare?",
      ],
    }),
  },
  {
    id: "blog-calculator-sustainability",
    title: "TCO Savings Calculator, Blog & Sustainability",
    keywords: [
      "blog",
      "article",
      "articles",
      "insights",
      "petrol",
      "calculator",
      "tco",
      "saving",
      "savings",
      "sustainability",
      "green",
      "environment",
      "emission",
      "eco",
    ],
    phrases: [
      "petrol vs electric",
      "fuel savings",
      "total cost of ownership",
      "sustainability stats",
    ],
    build: () => ({
      text:
        `Homepage par [Savings Calculator](/#calculator) use karke apni daily distance aur petrol rate ke hisaab se EV rental savings dekh sakte hain. Fleet articles [Insights & Blog](/blog) par available hain.`,
      highlights: [
        { label: "Tool", value: "Fuel Savings Calculator" },
        { label: "Blog", value: "TCO · Fleet Ops" },
      ],
      actions: [
        { label: "Open Savings Calculator →", href: "/#calculator" },
        { label: "Read Insights & Blog →", href: "/blog" },
      ],
      followUps: [
        "Delivery partners ke liye EV plans kya hain?",
        "Investment plans batao",
      ],
    }),
  },
];

function scoreFaqMatches(normalizedQuery: string, faqs: ResolvedContext["faqs"]): Array<{
  faq: ResolvedContext["faqs"][number];
  score: number;
}> {
  const words = normalizedQuery
    .split(" ")
    .filter((w) => w.length > 2 && !["kya", "hai", "hain", "aur", "the", "for", "and", "can", "you"].includes(w));
  if (words.length === 0) return [];

  return faqs
    .map((faq) => {
      const haystack = `${faq.category} ${faq.question} ${faq.answer}`.toLowerCase();
      let score = 0;
      for (const word of words) {
        if (faq.question.toLowerCase().includes(word)) score += 3;
        else if (haystack.includes(word)) score += 1.5;
      }
      return { faq, score };
    })
    .filter((item) => item.score >= 3)
    .sort((a, b) => b.score - a.score);
}

export function answerAurumQuestion(
  rawQuery: string,
  liveContext?: LiveKnowledgeContext
): AssistantResponse {
  const ctx = resolveContext(liveContext);
  const normalized = normalizeQuery(rawQuery);

  if (!normalized) {
    return {
      reply:
        `Please apna sawaal likhein — jaise EV rental plans, Delhi/Noida office address, KYC documents, B2B fleet, ya ${formatINR(INVESTMENT_MODEL_CONSTANTS.totalInvestmentPerEv)}/EV (${formatINR(INVESTMENT_MODEL_CONSTANTS.investmentPerEv)} + 5% GST) investment tiers!`,
      highlights: [
        { label: "Cities", value: "Delhi & Noida" },
        { label: "Support", value: ctx.phone },
      ],
      quickActions: [
        { label: "Explore EV Rentals →", href: "/rentals" },
        { label: "Investment Plans →", href: "/invest" },
      ],
      followUps: [
        "EV rent par kaise milegi?",
        "Investment plans batao",
        "Noida aur Delhi office kaha hai?",
      ],
      matchedTopics: ["prompt"],
    };
  }

  // Exact or very short greeting check
  if (/^(hi+|hello+|hey+|namaste|hlo+|hyy+|good (morning|afternoon|evening))[\s!.]*$/i.test(normalized)) {
    const g = TOPICS[0].build(ctx, normalized);
    return {
      reply: g.text,
      highlights: g.highlights ?? [],
      quickActions: g.actions ?? [],
      followUps: g.followUps ?? [],
      matchedTopics: ["greeting"],
    };
  }

  // Score every topic
  const scoredTopics = TOPICS.filter((t) => t.id !== "greeting")
    .map((topic) => {
      let score = 0;
      for (const phrase of topic.phrases) {
        if (normalized.includes(phrase)) {
          score += 6;
        }
      }
      for (const kw of topic.keywords) {
        if (normalized === kw) {
          score += 5;
        } else if (new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(normalized)) {
          score += 3;
        } else if (kw.length >= 4 && normalized.includes(kw)) {
          score += 1.5;
        }
      }
      if (score > 0 && topic.priorityBoost) {
        score += topic.priorityBoost * 0.35;
      }
      return { topic, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const faqHits = scoreFaqMatches(normalized, ctx.faqs);

  // If strong topic hits found (pick primary, plus secondary if query clearly spans 2 strong intents)
  if (scoredTopics.length > 0) {
    const primary = scoredTopics[0];
    const primaryResult = primary.topic.build(ctx, normalized);

    const hasExplicitJoiner = /\b(and|aur|plus|also|with|saath)\b/.test(normalized);
    const secondary =
      hasExplicitJoiner &&
      scoredTopics.length > 1 &&
      scoredTopics[1].score >= 6 &&
      scoredTopics[1].score >= primary.score * 0.72
        ? scoredTopics[1]
        : null;

    let reply = primaryResult.text;
    const highlights = [...(primaryResult.highlights ?? [])];
    const actions = [...(primaryResult.actions ?? [])];
    const matchedTopics = [primary.topic.id];

    if (secondary) {
      const secResult = secondary.topic.build(ctx, normalized);
      reply += `\n\n**${secondary.topic.title}:**\n${secResult.text}`;
      matchedTopics.push(secondary.topic.id);
      for (const a of secResult.actions ?? []) {
        if (!actions.some((existing) => existing.href === a.href) && actions.length < 3) {
          actions.push(a);
        }
      }
    }

    return {
      reply,
      highlights: highlights.slice(0, 3),
      quickActions: actions.slice(0, 3),
      followUps: (primaryResult.followUps ?? []).slice(0, 3),
      matchedTopics,
    };
  }

  // Fallback to FAQ-only match if user asked a specific wording from the 15 FAQs
  if (faqHits.length > 0) {
    const best = faqHits[0].faq;
    const second = faqHits[1]?.faq;
    let reply = `**${best.question}**\n${best.answer}`;
    if (second && faqHits[1].score >= 3.5) {
      reply += `\n\n**${second.question}**\n${second.answer}`;
    }
    reply += `\n\nKisi bhi further confirmation ke liye aap hamari team ko **${ctx.phone}** par call/WhatsApp kar sakte hain.`;

    return {
      reply,
      highlights: [
        { label: "Category", value: best.category },
        { label: "Support", value: ctx.phone },
      ],
      quickActions: [
        { label: "View All 15 FAQs →", href: "/faq" },
        { label: "Apply for Rental →", href: "/rentals#book" },
        { label: "WhatsApp Support →", href: ctx.whatsappHref, external: true },
      ],
      followUps: [
        "KYC me kaunse documents chahiye?",
        "Noida aur Delhi office addresses kya hain?",
        "EV investment plans kaise kaam karte hain?",
      ],
      matchedTopics: ["faq-match"],
    };
  }

  // Universal helpful fallback covering everything Aurum offers
  return {
    reply:
      `Is sawaal par exact detail dene ke liye aap seedha **Aurum Fleet Solutions** team se baat kar sakte hain, ya neeche diye sections mein se kisi topic par pooch sakte hain:\n\n` +
      `• **EV Scooter Rentals (Delhi & Noida):** Daily, Weekly & Monthly plans, bina vehicle purchase ke — [Apply here](/rentals#book)\n` +
      `• **Delivery Partners:** Zomato, Swiggy, Blinkit, Zepto, Rapido, Porter etc. ke liye rider plans & KYC list\n` +
      `• **EV Investment Model:** ${formatINR(INVESTMENT_MODEL_CONSTANTS.totalInvestmentPerEv)}/EV (${formatINR(INVESTMENT_MODEL_CONSTANTS.investmentPerEv)} + 5% GST), 2–50 EVs tiers, 48-month lease framework\n` +
      `• **Business Fleets:** Bulk B2B electric scooters with consolidated GST invoicing\n` +
      `• **Direct Helpline:** **${ctx.phone}** (${ctx.hours}) | **${ctx.email}**`,
    highlights: [
      { label: "Helpline", value: ctx.phone },
      { label: "Email", value: ctx.email },
      { label: "Active Hubs", value: "Delhi & Noida" },
    ],
    quickActions: [
      { label: "WhatsApp Support →", href: ctx.whatsappHref, external: true },
      { label: "Explore EV Rentals →", href: "/rentals" },
      { label: "Contact Form →", href: "/contact" },
    ],
    followUps: [
      "EV scooter rent par lene ke liye kya documents chahiye?",
      `${formatINR(INVESTMENT_MODEL_CONSTANTS.totalInvestmentPerEv)} (${formatINR(INVESTMENT_MODEL_CONSTANTS.investmentPerEv)} + GST) per EV investment plan samjhao`,
      "Noida Sector 65 aur Delhi NSP hub address batao",
    ],
    matchedTopics: ["directory-fallback"],
  };
}
