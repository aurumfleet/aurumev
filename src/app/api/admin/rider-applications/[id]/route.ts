import { NextResponse } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import {
  isValidUuid,
  resolveStaffProfileId,
  RIDER_APPLICATION_STATUSES,
} from "@/lib/rider-applications";

export const dynamic = "force-dynamic";

const reviewSchema = z.object({
  status: z.enum(RIDER_APPLICATION_STATUSES),
  note: z.string().trim().max(1000).default(""),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaff(request);
  if (auth.response) return auth.response;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review update." }, { status: 400 });
  }

  const existing = await query<{ status: string; review_note: string | null }>(
    "SELECT status, review_note FROM rider_applications WHERE id = $1",
    [id]
  );
  if (!existing.rows[0]) {
    return NextResponse.json({ error: "Application not found." }, { status: 404 });
  }

  const { status, note } = parsed.data;
  const actorProfileId = await resolveStaffProfileId(auth.session.userId);

  await withTransaction(async (tx) => {
    await tx.query(
      `UPDATE rider_applications
       SET status = $2,
           review_note = $3,
           reviewed_by = $4,
           reviewed_at = NOW(),
           updated_at = NOW()
       WHERE id = $1`,
      [id, status, note || null, actorProfileId]
    );

    await tx.query(
      `INSERT INTO audit_logs
       (actor_id, actor_email, actor_role, action, entity_type, entity_id, before_state, after_state)
       VALUES ($1, $2, $3, 'rider_application_reviewed', 'rider_application', $4, $5::jsonb, $6::jsonb)`,
      [
        actorProfileId,
        auth.session.email ?? auth.session.userId,
        auth.session.roles[0] || "staff",
        id,
        JSON.stringify({ status: existing.rows[0].status }),
        JSON.stringify({
          status,
          hasNote: Boolean(note),
          actorId: auth.session.userId,
        }),
      ]
    );
  });

  return NextResponse.json(
    { ok: true, status },
    { headers: { "Cache-Control": "no-store" } }
  );
}
