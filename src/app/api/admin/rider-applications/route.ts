import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import {
  RIDER_APPLICATION_STATUSES,
  type RiderApplicationStatus,
} from "@/lib/rider-applications";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireStaff(request);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const statusFilter = url.searchParams.get("status")?.trim() || "";
  const validFilter = (RIDER_APPLICATION_STATUSES as readonly string[]).includes(statusFilter)
    ? (statusFilter as RiderApplicationStatus)
    : null;

  const sql = `
    SELECT a.id, a.reference_code, a.full_name, a.phone, a.email, a.city, a.delivery_platform,
           a.rental_plan_id, p.plan_name, p.duration_type, p.base_rate, p.pricing_approved,
           a.status, a.review_note, a.reviewed_at, a.created_at, a.updated_at,
           (a.driving_licence_path IS NOT NULL) AS has_driving_licence,
           (a.pan_card_path IS NOT NULL) AS has_pan_card,
           (a.address_proof_path IS NOT NULL) AS has_address_proof
    FROM rider_applications a
    LEFT JOIN rental_plans p ON p.id = a.rental_plan_id
    ${validFilter ? "WHERE a.status = $1" : ""}
    ORDER BY a.created_at DESC
    LIMIT 200
  `;

  const rows = await query(sql, validFilter ? [validFilter] : []);
  return NextResponse.json(
    { applications: rows.rows },
    { headers: { "Cache-Control": "no-store" } }
  );
}
