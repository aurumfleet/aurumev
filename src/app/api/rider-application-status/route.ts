import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessTokenHash } from "@/lib/rider-applications";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const reference =
    typeof body?.reference === "string" ? body.reference.trim().toUpperCase() : "";
  const token = typeof body?.token === "string" ? body.token.trim() : "";

  if (!/^AR-[A-F0-9]{8}$/.test(reference) || token.length < 20 || token.length > 100) {
    return NextResponse.json(
      { error: "Application not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  const result = await query<{
    reference_code: string;
    access_token_hash: string;
    status: string;
    city: string;
    plan_name: string | null;
    duration_type: string | null;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT a.reference_code, a.access_token_hash, a.status, a.city,
            p.plan_name, p.duration_type, a.created_at, a.updated_at
     FROM rider_applications a
     LEFT JOIN rental_plans p ON p.id = a.rental_plan_id
     WHERE a.reference_code = $1`,
    [reference]
  );

  const row = result.rows[0];
  if (!row || !verifyAccessTokenHash(token, row.access_token_hash)) {
    return NextResponse.json(
      { error: "Application not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    {
      application: {
        reference_code: row.reference_code,
        status: row.status,
        city: row.city,
        preferred_plan_name: row.plan_name,
        preferred_duration_type: row.duration_type,
        created_at: row.created_at,
        updated_at: row.updated_at,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
