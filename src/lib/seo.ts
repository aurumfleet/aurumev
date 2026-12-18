import type { Metadata } from "next";
import { AURUM_NCR_HUBS } from "@/data/hubs";

export const SITE_BRAND_NAME = "AURUM EV";
export const SITE_LEGAL_NAME = "Aurum Fleet Solutions Pvt Ltd";
export const DEFAULT_OG_IMAGE = "/images/aurum-og-preview.jpg";

export const STATIC_BLOG_SLUGS = [
  "why-indian-delivery-fleets-are-going-electric",
  "comparing-petrol-vs-electric-commuting-costs",
  "ev-fleet-maintenance-structured-approach",
  "corporate-ev-fleet-benefits-india",
] as const;

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

interface BuildPageMetadataOptions {
  title: string;
  absoluteTitle?: string;
  description: string;
  path: string;
  type?: "website" | "article";
  publishedTime?: string;
  keywords?: string[];
  noIndex?: boolean;
}

export function buildPageMetadata({
  title,
  absoluteTitle,
  description,
  path,
  type = "website",
  publishedTime,
  keywords,
  noIndex = false,
}: BuildPageMetadataOptions): Metadata {
  const canonical = path === "/" ? "/" : path.startsWith("/") ? path : `/${path}`;
  const cleanTitle = title.replace(/\s*\|\s*AURUM EV\s*$/i, "").trim();
  const socialTitle = absoluteTitle ?? `${cleanTitle} | ${SITE_BRAND_NAME}`;

  return {
    title: absoluteTitle ? { absolute: absoluteTitle } : cleanTitle,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical,
    },
    robots: noIndex
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
    openGraph: {
      type,
      locale: "en_IN",
      siteName: SITE_BRAND_NAME,
      title: socialTitle,
      description,
      url: canonical,
      ...(publishedTime ? { publishedTime } : {}),
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: 1200,
          height: 630,
          alt: socialTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export function buildOrganizationJsonLd(appUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${appUrl}/#organization`,
    name: SITE_BRAND_NAME,
    alternateName: ["Aurum Fleet", "Aurum EV Mobility", SITE_LEGAL_NAME],
    legalName: SITE_LEGAL_NAME,
    url: appUrl,
    logo: `${appUrl}/images/aurum-emblem.png`,
    slogan: "Driven by Trust. Powered by Tomorrow.",
    foundingDate: "2026-05-21",
    founder: {
      "@type": "Person",
      name: "Priyank Vashishtha",
      jobTitle: "Founder & Director",
    },
    email: "info@aurumfleets.com",
    telephone: "+91-77799-90277",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Ground Floor, B 130, Dharampal Satyapal Rd, B Block, Sector 65",
      addressLocality: "Noida",
      addressRegion: "UP",
      postalCode: "201301",
      addressCountry: "IN",
    },
    knowsAbout: [
      "Electric two-wheeler rentals",
      "Delivery partner EV scooter rentals",
      "Commercial EV fleet management",
      "Electric mobility fleet investment plans",
      "Authorized EV rental city hub franchise",
    ],
    areaServed: [
      { "@type": "City", name: "New Delhi" },
      { "@type": "City", name: "Noida" },
      { "@type": "AdministrativeArea", name: "Delhi NCR" },
    ],
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: "+91-77799-90277",
        contactType: "customer service",
        email: "info@aurumfleets.com",
        areaServed: "IN",
        availableLanguage: ["English", "Hindi"],
      },
    ],
  };
}

export function buildWebSiteJsonLd(appUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${appUrl}/#website`,
    name: SITE_BRAND_NAME,
    alternateName: SITE_LEGAL_NAME,
    url: appUrl,
    inLanguage: "en-IN",
    publisher: {
      "@id": `${appUrl}/#organization`,
    },
  };
}

export function buildBreadcrumbJsonLd(
  appUrl: string,
  items: Array<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? appUrl : `${appUrl}${item.path}`,
    })),
  };
}

export function buildFaqJsonLd(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs
      .filter((faq) => faq.question.trim() && faq.answer.trim())
      .map((faq) => ({
        "@type": "Question",
        name: faq.question.trim(),
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer.trim(),
        },
      })),
  };
}

export function buildLocalBusinessJsonLd(appUrl: string) {
  return {
    "@context": "https://schema.org",
    "@graph": AURUM_NCR_HUBS.map((hub) => ({
      "@type": "LocalBusiness",
      additionalType: "https://schema.org/AutoRental",
      name: `${SITE_BRAND_NAME} — ${hub.city} (${hub.hub})`,
      url: `${appUrl}/locations`,
      image: `${appUrl}${DEFAULT_OG_IMAGE}`,
      telephone: "+91-77799-90277",
      email: "info@aurumfleets.com",
      priceRange: "₹₹",
      parentOrganization: {
        "@id": `${appUrl}/#organization`,
      },
      openingHoursSpecification: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
          ],
          opens: "09:00",
          closes: "19:00",
        },
      ],
      address: {
        "@type": "PostalAddress",
        streetAddress: hub.address,
        addressLocality: hub.city,
        addressRegion: hub.city === "Delhi" ? "DL" : "UP",
        ...(hub.city === "Noida" ? { postalCode: "201301" } : {}),
        addressCountry: "IN",
      },
      areaServed: [
        { "@type": "City", name: hub.city },
        { "@type": "AdministrativeArea", name: "Delhi NCR" },
      ],
    })),
  };
}

export function buildMobilityServicesJsonLd(appUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    serviceType: "Electric Two-Wheeler Rentals, Fleet Investment & Franchise Solutions",
    provider: {
      "@id": `${appUrl}/#organization`,
    },
    areaServed: [
      { "@type": "City", name: "New Delhi" },
      { "@type": "City", name: "Noida" },
      { "@type": "Country", name: "India" },
    ],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "AURUM EV Mobility & Fleet Solutions",
      itemListElement: [
        {
          "@type": "Offer",
          name: "Delivery Partner & Daily EV Scooter Rentals",
          description:
            "Daily, weekly, and monthly electric two-wheeler rentals in Delhi & Noida for Zomato, Swiggy, Blinkit, Zepto, Rapido, and commuters.",
          url: `${appUrl}/rentals`,
        },
        {
          "@type": "Offer",
          name: "EV Fleet Investment Plans (2 to 50 EVs)",
          description:
            "Structured 48-month electric two-wheeler fleet deployment tiers starting at ₹70,000 + 5% GST per EV with ₹4,300 to ₹5,500 monthly rental per EV.",
          url: `${appUrl}/invest`,
        },
        {
          "@type": "Offer",
          name: "Aurum EV City Franchise Plans (25, 50 & 100 EVs)",
          description:
            "Authorized FOFO electric mobility rental hub plans across 25 EV, 50 EV, and 100 EV configurations with hub setup support and 5-year horizon.",
          url: `${appUrl}/franchise`,
        },
        {
          "@type": "Offer",
          name: "Corporate & B2B EV Fleet Solutions",
          description:
            "Bulk commercial electric scooter leasing with consolidated GST billing and SLA hub maintenance.",
          url: `${appUrl}/business`,
        },
      ],
    },
  };
}

export function buildFranchiseFaqJsonLd() {
  return buildFaqJsonLd([
    {
      question: "What fleet sizes are offered in the Aurum EV Franchise Plan?",
      answer:
        "Aurum Fleet Solutions offers three structured city hub tiers: 25 EV Fleet Plan, 50 EV Fleet Plan, and 100 EV Fleet Plan at an Aurum Rate of ₹73,500 per EV (₹70,000 + 5% GST).",
    },
    {
      question: "What is the Total Plan Value and Monthly Rental across the Franchise tiers?",
      answer:
        "For 25 EVs: ₹20,87,500 total plan value and ₹1,30,000 monthly rental (₹5,200/EV). For 50 EVs: ₹41,75,000 total plan value and ₹3,00,000 monthly rental (₹6,000/EV). For 100 EVs: ₹80,50,000 total plan value and ₹6,40,000 monthly rental (₹6,400/EV).",
    },
    {
      question: "What operational support does Aurum EV provide to Franchise partners?",
      answer:
        "Franchise partners receive authorized Aurum EV hub branding, launch playbook, rider KYC verification templates, scheduled maintenance SOP checklists, and centralized team support.",
    },
  ]);
}

export function buildWebPageJsonLd(
  appUrl: string,
  options: {
    path: string;
    name: string;
    description: string;
    datePublished?: string;
    dateModified?: string;
  }
) {
  const pageUrl = options.path === "/" ? appUrl : `${appUrl}${options.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: options.name,
    description: options.description,
    inLanguage: "en-IN",
    datePublished: options.datePublished ?? "2026-05-21",
    dateModified: options.dateModified ?? "2026-12-18",
    isPartOf: {
      "@id": `${appUrl}/#website`,
    },
    publisher: {
      "@id": `${appUrl}/#organization`,
    },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", ".geo-summary"],
    },
  };
}

export function buildBlogPostingJsonLd(
  appUrl: string,
  post: {
    slug: string;
    title: string;
    description: string;
    publishedAt?: string | null;
    category?: string | null;
  }
) {
  const url = `${appUrl}/blog/${post.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    headline: post.title,
    description: post.description,
    image: [`${appUrl}${DEFAULT_OG_IMAGE}`],
    ...(post.publishedAt ? { datePublished: post.publishedAt, dateModified: post.publishedAt } : {}),
    ...(post.category ? { articleSection: post.category } : {}),
    author: {
      "@type": "Organization",
      name: SITE_LEGAL_NAME,
      url: appUrl,
    },
    publisher: {
      "@id": `${appUrl}/#organization`,
    },
  };
}
