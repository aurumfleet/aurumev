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
        `Namaste! Main **AURUM AI Concierge** hoon — **Aurum Fleet Solutions Pvt Ltd (AURUM EV)** ka official assistant.\n\n` +
        `Mere paas website ki poori jaankari hai. Aap mujhse kisi bhi topic par instant detail pooch sakte hain:\n` +
        `• **EV Scooter Rentals:** Daily, Weekly, Monthly & Corporate plans (Delhi & Noida)\n` +
        `• **Delivery Partner Onboarding:** Zomato, Swiggy, Blinkit, Zepto, Rapido, Porter etc. & KYC checklist\n` +
        `• **EV Investment Plans:** ₹70,000/EV model, 2–50 EVs tiers & 48-month payouts\n` +
        `• **Service Hubs & Support:** Noida Sector 65 & Delhi NSP addresses, breakdown help & policies\n` +
        `• **Direct Team:** ${ctx.phone} | ${ctx.email}`,
      highlights: [
        { label: "Cities Active", value: "Delhi & Noida" },
        { label: "Investment / EV", value: "₹70,000 incl. GST" },
        { label: "Support", value: ctx.phone },
      ],
      actions: [
        { label: "Book EV Rental →", href: "/rentals#book" },
        { label: "Investment Calculator →", href: "/invest#investment-calculator" },
      ],
      followUps: [
        "EV rent par kaise le sakte hain?",
        "Investment plans ka full breakdown batao",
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
        `**Aurum Fleet Solutions Private Limited (AURUM EV)** ek Indian electric two-wheeler rental aur managed fleet ecosystem company hai (Incorporated: **21 May 2026**).\n\n` +
        `• **Founder & Director:** **Priyank Vashishtha** (Noida · Delhi-NCR)\n` +
        `• **Leadership Focus:** Mobility Strategy, Fleet Governance, aur Partner Ecosystem — institutional last-mile delivery partnerships aur structured EV fleet operations build karna.\n` +
        `• **Mission:** Reliable EV rental solutions aur efficient fleet operations ke through electric mobility ko accessible banana.\n` +
        `• **Vision:** India ke electric mobility transition ke liye scalable aur sustainable fleet ecosystem build karna.\n` +
        `• **Core Pillars:** Operational Integrity, Transparency First (written agreements, zero hidden charges), Partnership over Transaction, aur strict Asset Discipline.`,
      highlights: [
        { label: "Founder & Director", value: "Priyank Vashishtha" },
        { label: "Legal Entity", value: "Aurum Fleet Solutions Pvt Ltd" },
        { label: "Incorporated", value: "21 May 2026" },
      ],
      actions: [
        { label: "View Founder Section →", href: "/#founders" },
        { label: "About Company →", href: "/about" },
      ],
      followUps: [
        "Delhi aur Noida hubs kaha par hain?",
        "Aurum EV ke partner platforms kaun se hain?",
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
    build: (ctx) => ({
      text:
        `AURUM EV currently **Delhi aur Noida** mein active service hubs operate karta hai:\n\n` +
        `• **Noida Office (Sector 65 Hub):**\n  ${ctx.noidaAddress}\n` +
        `• **Delhi Office (Netaji Subhash Place Hub):**\n  ${ctx.delhiAddress}\n\n` +
        `**Operating Hours:** ${ctx.hours}\n` +
        `**Phone & WhatsApp:** ${ctx.phone}\n` +
        `**Support Email:** ${ctx.email}\n\n` +
        `**Har Hub Par Available Services:** Vehicle handover & collection, Scheduled maintenance bay, Rider onboarding & KYC verification, Emergency breakdown support, Document processing, aur Spare parts availability.`,
      highlights: [
        { label: "Noida Hub", value: "B 130, Sector 65, Noida" },
        { label: "Delhi Hub", value: "Pearl Best Heights-1, NSP" },
        { label: "Hours", value: ctx.hours },
      ],
      actions: [
        { label: "View Service Hubs →", href: "/locations" },
        { label: "Chat on WhatsApp →", href: ctx.whatsappHref, external: true },
        { label: "Contact Page →", href: "/contact" },
      ],
      followUps: [
        "Hub par KYC me kaunse documents chahiye?",
        "EV rental book karne ka process kya hai?",
        "Breakdown hone par support kaise milta hai?",
      ],
    }),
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
      "70k",
      "70000",
      "66500",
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
            `• **Base Investment (₹66,500 × ${plan.evUnits}):** ${formatINR(plan.investment)}\n` +
            `• **GST (5% · ₹3,500 × ${plan.evUnits}):** ${formatINR(plan.gst)}\n` +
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
          `**6-Step Journey:** Choose Plan → ₹70,000/EV Capital → Legal Agreement → 48 Months Managed Operations (procurement, rider allocation & hub servicing by Aurum) → Scheduled Monthly Rental → Exit Choice.\n\n` +
          `*Disclaimer:* Figures informational illustrations hain; guaranteed return nahi hain. Formal agreements aur due diligence mandatory hain.`,
        highlights: [
          { label: "Per EV (incl. GST)", value: "₹70,000" },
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
    build: (ctx) => {
      const planBullets = ctx.plans
        .map((p) => `• **${p.name}** (${p.duration} · ${p.category}): ${p.description}`)
        .join("\n");

      return {
        text:
          `Aurum Fleet ke through aap bina scooter kharide (**No upfront purchase / No loan EMI**) Delhi & Noida mein EV two-wheeler rent par le sakte hain — personal commuting aur delivery dono ke liye.\n\n` +
          `**Available Rental Plans:**\n${planBullets}\n\n` +
          `**Tariff, Advance & Security Deposit Rule:**\n` +
          `• Exact daily/weekly/monthly tariff, GST aur refundable security deposit (if any) aapke selected EV model, city hub (Delhi NSP / Noida Sector 65) aur rental agreement ke hisaab se booking confirmation par share kiye jaate hain.\n` +
          `• Online booking request submit karte samay **koi upfront payment nahi** hoti — team **24 hours** mein availability aur final quote confirm karti hai.\n` +
          `• Rental period complete hone par vehicle return ya renewal/extension option choose kar sakte hain; plan change availability & agreement conditions par depend karta hai.`,
        highlights: [
          { label: "Durations", value: "Daily · Weekly · Monthly" },
          { label: "Online Booking Fee", value: "₹0 (Confirm in 24h)" },
          { label: "Cities", value: "Delhi & Noida" },
        ],
        actions: [
          { label: "Apply for EV Rental →", href: "/rentals#book" },
          { label: "How It Works (4 Steps) →", href: "/how-it-works" },
          { label: "WhatsApp for Tariff →", href: ctx.whatsappHref, external: true },
        ],
        followUps: [
          "Rental ke liye kaunse KYC documents chahiye?",
          "Delivery partners (Zomato/Blinkit/Swiggy) ke liye kya options hain?",
          "EV ke specs, battery range aur charging details batao",
        ],
      };
    },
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
      const partnerNames = ECOSYSTEM_PARTNERS.map((p) => `${p.name} (${p.sector})`).join(", ");
      return {
        text:
          `Haan! Aap **bina apni scooter kharide** Aurum EV rent par lekar delivery work start kar sakte hain.\n\n` +
          `**Built for Last-Mile & Quick-Commerce Riders:**\n` +
          `• **Flexible Weekly & Monthly Plans:** Rider earning cycles ke hisaab se flexible terms, bina kisi unnecessary long-term lock-in ke.\n` +
          `• **Lower Daily Running Cost:** Petrol price spikes aur engine oil servicing ki jagah predictable electric charging cost — aap homepage ke **Savings Calculator** par apni exact city fuel vs EV savings calculate kar sakte hain.\n` +
          `• **Ecosystem Focus:** Hamara fleet last-mile platforms jaise ${partnerNames} par kaam karne wale riders ki mobility needs ke liye structured hai.\n` +
          `• **Hub Support Included:** Scheduled preventive servicing aur Delhi/Noida hub assistance rental agreement ke according covered rehti hai.`,
        highlights: [
          { label: "Onboarding", value: "3 Simple Steps" },
          { label: "Top Platforms", value: "Blinkit, Zomato, Swiggy+" },
          { label: "Maintenance", value: "Hub Servicing Included" },
        ],
        actions: [
          { label: "Delivery Rider Plans →", href: "/riders" },
          { label: "Calculate Fuel Savings →", href: "/#calculator" },
          { label: "Book Delivery EV →", href: "/rentals?category=delivery#book" },
        ],
        followUps: [
          "Delivery rider onboarding ke 3 steps kya hain?",
          "Delivery app ID aur KYC me kya documents lagenge?",
          "Petrol scooter vs EV rental cost comparison dikhao",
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
        `Aurum EV onboarding **4 clean steps** (ya 3 quick hub steps) mein complete hoti hai:\n\n` +
        `**Required KYC Documents:**\n` +
        `1. **Government Photo ID:** Aadhaar Card & PAN Card\n` +
        `2. **Driving Licence:** Valid 2-Wheeler Driving Licence — requirement EV ki legal category aur Indian motor vehicle rules ke according depend karti hai (booking par staff confirm karega)\n` +
        `3. **Current Delhi / Noida Address Proof:** Rental Agreement / Utility Bill / Voter ID\n` +
        `4. **Delivery Partner App ID:** Active Zomato, Swiggy, Blinkit, Zepto etc. profile (delivery rider plans ke liye)\n\n` +
        `**Onboarding Steps:**\n` +
        `• **Step 01:** [Booking Form](/rentals#book) par city (Delhi / Noida), plan & category select karke details submit karein.\n` +
        `• **Step 02:** Operations team **24 hours** ke andar hub availability confirm karti hai.\n` +
        `• **Step 03:** Sector 65 (Noida) ya NSP (Delhi) hub par KYC verification karein.\n` +
        `• **Step 04:** Written rental agreement & handover checklist sign karke apna EV ride karein.\n\n` +
        `*Data Privacy:* Sabhi uploaded KYC documents encrypted/private access-controlled storage mein rehte hain, sirf authorized staff ke liye.`,
      highlights: [
        { label: "Core IDs", value: "Aadhaar + PAN + Address" },
        { label: "Driving Licence", value: "Category-Dependent" },
        { label: "Confirmation SLA", value: "Within 24 Hours" },
      ],
      actions: [
        { label: "Start Booking Request →", href: "/rentals#book" },
        { label: "View How It Works →", href: "/how-it-works" },
        { label: "Privacy Policy →", href: "/privacy-policy" },
      ],
      followUps: [
        "Kya bina driving licence ke EV mil sakti hai?",
        "Noida Sector 65 aur Delhi NSP hub address kya hai?",
        "Booking cancel karne par refund policy kya hai?",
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
    build: (ctx) => {
      const modelLines = ctx.models
        .map((m) => {
          const specsText = m.specsVerified
            ? `Range: ${m.rangeKm ?? "Verified"} km · Battery: ${m.batteryKwh ?? "Verified"} kWh · Top Speed: ${m.topSpeed ?? "Verified"} km/h · Charge: ${m.chargingHrs ?? "Verified"} hrs`
            : "Verified battery, range & commercial tariff details hub onboarding / verification ke samay confirm hote hain";
          return `• **${m.name}** (${m.category}): ${specsText}`;
        })
        .join("\n");

      return {
        text:
          `Aurum Fleet ke electric two-wheelers urban commuting, high-uptime delivery, aur corporate operations ke liye structured hain:\n\n` +
          `**Fleet Lineup Categories:**\n${modelLines}\n\n` +
          `**Charging & Handover:**\n` +
          `• EV ko compatible charging setup se aasani se charge kiya ja sakta hai. Handover ke samay hub team charger aur safe charging instructions detail mein samjhati hai.\n\n` +
          `**Maintenance & Roadside/Breakdown Help:**\n` +
          `• Har vehicle par scheduled preventive servicing aur maintenance cycle track hota hai.\n` +
          `• Beech raste koi technical issue aane par aap seedha Aurum support team (**${ctx.phone}**) se contact kar sakte hain — active rental agreement ke mutaabik hub resolution aur assistance provide ki jaati hai.`,
        highlights: [
          { label: "Categories", value: "Commuter · Delivery · Corporate" },
          { label: "Preventive Care", value: "Hub Servicing Included" },
          { label: "Support Line", value: ctx.phone },
        ],
        actions: [
          { label: "Browse Fleet Catalogue →", href: "/fleet" },
          { label: "Book EV →", href: "/rentals#book" },
          { label: "WhatsApp Support →", href: ctx.whatsappHref, external: true },
        ],
        followUps: [
          "Kya rental ke dauran scooter change kar sakte hain?",
          "Rental period khatam hone ke baad kya karna hota hai?",
          "Required KYC documents kya hain?",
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
        `Enterprises, logistics operators aur B2B delivery teams ke liye **Aurum Business Fleet Solutions** available hain:\n\n` +
        `**Key Corporate Benefits:**\n` +
        `• **Bulk EV Deployment:** Delhi & Noida hubs par scalable multi-unit electric scooter allocation.\n` +
        `• **Dedicated Account Support:** Operations team ke liye single point of coordination.\n` +
        `• **Consolidated GST Invoicing:** Transparent monthly corporate billing aur statements.\n` +
        `• **SLA Maintenance Support:** Preventive servicing aur priority turnaround.\n\n` +
        `**Enterprise Onboarding (4 Steps):** Company details & fleet volume submit karein → Customized commercial proposal & SLA review → Corporate KYC & Master Fleet Agreement → Dedicated fleet deployment.`,
      highlights: [
        { label: "Billing", value: "Consolidated GST Invoices" },
        { label: "Support", value: "Dedicated Account & SLA" },
        { label: "Scale", value: "Bulk Hub Allocation" },
      ],
      actions: [
        { label: "Request Business Proposal →", href: "/business#proposal" },
        { label: "Explore Fleet →", href: "/fleet" },
      ],
      followUps: [
        "Corporate fleet ke liye GST invoice kaise milti hai?",
        "Aurum EV investment plans aur B2B leasing mein kya farq hai?",
        "Contact details & office addresses batao",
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
        `Aurum EV transparent aur written policies follow karta hai:\n\n` +
        `• **Booking & Cancellation Policy:** Standard rider plans bina unnecessary long-term lock-in ke flexible hain. Vehicle handover aur activation se pehle booking cancel ki ja sakti hai — verified advance/deposit rental agreement ke hisaab se reconcile hota hai.\n` +
        `• **Vehicle Return & Security Deposit Refund:** Rental complete hone par designated Aurum hub mein physical + battery return inspection checklist complete hoti hai. Security deposit (if applicable) return inspection ke baad aur due adjustments settle karke original payment source par refund hota hai.\n` +
        `• **Rental Policy:** Har unit exclusively non-overlapping verified dates ke liye allocate hoti hai; valid KYC & agreement signing mandatory hai.\n` +
        `• **Privacy & Data Security:** Private KYC docs strict access-control mein store hote hain aur kabhi public URLs par expose nahi hote; payment card credentials Aurum store nahi karta.`,
      highlights: [
        { label: "Pre-Handover Cancel", value: "Allowed before activation" },
        { label: "Deposit Settlement", value: "Post Hub Inspection" },
        { label: "KYC Storage", value: "Private Access-Controlled" },
      ],
      actions: [
        { label: "Cancellation Policy →", href: "/cancellation-policy" },
        { label: "Refund Policy →", href: "/refund-policy" },
        { label: "Rental Policy →", href: "/rental-policy" },
      ],
      followUps: [
        "Rental period khatam hone par renewal kaise hota hai?",
        "KYC me kaunse documents lagte hain?",
        "Investor disclosures kya hain?",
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
        `Aap **Aurum EV Savings Calculator** (` +
        `/#calculator` +
        `) mein apni daily distance, local petrol rate, mileage aur EV parameters daal kar petrol scooter vs EV rental ka transparent monthly aur annual comparison dekh sakte hain.\n\n` +
        `• **Zero-Tailpipe Impact:** Aurum electric two-wheelers urban delivery aur commuting se hone wale tailpipe emissions aur routine mechanical wear (jaise engine oil changes) ko kam karne mein madad karte hain.\n` +
        `• **Verified Metrics Commitment:** Aurum operational aur sustainability figures sirf audited hub verification ke baad publish karta hai — bina kisi fake ya unverified claim ke.\n` +
        `• **Insights Blog:** Delivery fleet economics, TCO comparison, preventive maintenance aur B2B fleet benefits par detailed articles [Insights & Blog](/blog) par available hain.`,
      highlights: [
        { label: "Interactive Tool", value: "Fuel Savings Calculator" },
        { label: "Blog Topics", value: "TCO · Fleet Ops · B2B" },
        { label: "Emissions", value: "Zero-Tailpipe Electric" },
      ],
      actions: [
        { label: "Open Savings Calculator →", href: "/#calculator" },
        { label: "Read Insights & Blog →", href: "/blog" },
      ],
      followUps: [
        "Delivery partners ke liye special EV plans kya hain?",
        "Investment plans ka return kaise calculate hota hai?",
        "Delhi aur Noida hubs ki location kya hai?",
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
        "Please apna sawaal likhein — jaise EV rental plans, Delhi/Noida office address, KYC documents, B2B fleet, ya ₹70,000/EV investment tiers!",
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

    const secondary =
      scoredTopics.length > 1 &&
      scoredTopics[1].score >= 5 &&
      scoredTopics[1].score >= primary.score * 0.68
        ? scoredTopics[1]
        : null;

    let reply = primaryResult.text;
    const highlights = [...(primaryResult.highlights ?? [])];
    const actions = [...(primaryResult.actions ?? [])];
    const matchedTopics = [primary.topic.id];

    if (secondary) {
      const secResult = secondary.topic.build(ctx, normalized);
      reply += `\n\n---\n\n**${secondary.topic.title}:**\n${secResult.text}`;
      matchedTopics.push(secondary.topic.id);
      for (const a of secResult.actions ?? []) {
        if (!actions.some((existing) => existing.href === a.href) && actions.length < 3) {
          actions.push(a);
        }
      }
    } else if (faqHits.length > 0 && faqHits[0].score >= 5 && !reply.includes(faqHits[0].faq.answer)) {
      reply += `\n\n**Related FAQ (${faqHits[0].faq.question}):**\n${faqHits[0].faq.answer}`;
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
      `• **EV Investment Model:** ₹70,000/EV (incl. 5% GST), 2–50 EVs tiers, 48-month lease framework\n` +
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
      "₹70,000 per EV investment plan samjhao",
      "Noida Sector 65 aur Delhi NSP hub address batao",
    ],
    matchedTopics: ["directory-fallback"],
  };
}
