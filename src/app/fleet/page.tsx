import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { FleetShowcase, type PublicLocation, type PublicRentalPlan, type PublicVehicleModel } from "@/components/FleetShowcase";
import { query } from "@/lib/db";
import { getAppUrl } from "@/lib/app-url";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
  safeJsonLd,
} from "@/lib/seo";

const FLEET_DESC =
  "Browse verified electric two-wheeler models, range specs, battery details, and live availability across AURUM EV hubs in Netaji Subhash Place Delhi & Sector 65 Noida.";

export const metadata: Metadata = buildPageMetadata({
  title: "Electric Scooter Fleet Models in Delhi & Noida",
  description: FLEET_DESC,
  path: "/fleet",
  keywords: [
    "electric two-wheeler fleet",
    "EV scooter models Delhi Noida",
    "commercial delivery EV fleet",
  ],
});

export const dynamic = "force-dynamic";

export default async function FleetPage() {
  const [locationsRes, modelsRes, plansRes, vehiclesCountRes] = await Promise.all([
    query<PublicLocation>("SELECT id, city, state, hub_name FROM locations WHERE is_active = TRUE ORDER BY city ASC"),
    query<PublicVehicleModel>("SELECT * FROM vehicle_models WHERE is_published = TRUE ORDER BY created_at ASC"),
    query<PublicRentalPlan>("SELECT * FROM rental_plans WHERE is_active = TRUE"),
    query<{ model_id: string; cnt: string }>(
      "SELECT model_id, COUNT(*)::text AS cnt FROM vehicles WHERE status = 'available' AND model_id IS NOT NULL GROUP BY model_id"
    ),
  ]);

  const availableCountByModel: Record<string, number> = {};
  for (const row of vehiclesCountRes.rows) {
    availableCountByModel[row.model_id] = Number(row.cnt);
  }

  const appUrl = getAppUrl();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(appUrl, [
    { name: "Home", path: "/" },
    { name: "Our Fleet", path: "/fleet" },
  ]);
  const webPageJsonLd = buildWebPageJsonLd(appUrl, {
    path: "/fleet",
    name: "Electric Scooter Fleet Models in Delhi & Noida | AURUM EV",
    description: FLEET_DESC,
  });

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(webPageJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <Navbar />
      <main className="flex-1 py-14 sm:py-20">
        <div className="aurum-container">
          <div className="mb-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#0667F4]">
              Aurum Fleet Catalogue
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.04em] text-[#0F0F0F] sm:text-5xl">
              Our Electric Two-Wheeler Fleet.
            </h1>
            <p className="mt-3 text-base text-[#666666] sm:text-lg">
              Filter by category, duration, location, and real-time hub availability. Specifications
              and rental tariffs are displayed only after engineering and commercial verification.
            </p>
          </div>
          <FleetShowcase
            models={modelsRes.rows}
            locations={locationsRes.rows}
            plans={plansRes.rows}
            availableCountByModel={availableCountByModel}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}
