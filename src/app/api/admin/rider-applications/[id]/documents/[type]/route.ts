import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import {
  isValidUuid,
  resolveStaffProfileId,
  resolveStoredDocumentPath,
  RIDER_DOCUMENT_FIELDS,
  type RiderDocumentType,
} from "@/lib/rider-applications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; type: string }> }
) {
  const auth = await requireStaff(request);
  if (auth.response) return auth.response;

  const { id, type } = await params;
  if (!isValidUuid(id) || !(type in RIDER_DOCUMENT_FIELDS)) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const docType = type as RiderDocumentType;
  const field = RIDER_DOCUMENT_FIELDS[docType];

  const result = await query<{ path: string | null }>(
    `SELECT ${field} AS path FROM rider_applications WHERE id = $1`,
    [id]
  );

  const storedPath = result.rows[0]?.path;
  if (!storedPath) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const safePath = resolveStoredDocumentPath(storedPath);
  if (!safePath) {
    return NextResponse.json({ error: "Document unavailable." }, { status: 404 });
  }

  try {
    const file = await fs.readFile(safePath);
    const mime = safePath.endsWith(".pdf")
      ? "application/pdf"
      : safePath.endsWith(".png")
        ? "image/png"
        : "image/jpeg";
    const ext = mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : "jpg";
    const actorProfileId = await resolveStaffProfileId(auth.session.userId);

    await query(
      `INSERT INTO audit_logs
       (actor_id, actor_email, actor_role, action, entity_type, entity_id, after_state)
       VALUES ($1, $2, $3, 'rider_document_viewed', 'rider_application', $4, $5::jsonb)`,
      [
        actorProfileId,
        auth.session.email ?? auth.session.userId,
        auth.session.roles[0] || "staff",
        id,
        JSON.stringify({ documentType: docType, actorId: auth.session.userId }),
      ]
    );

    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename="${docType}.${ext}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Document unavailable." }, { status: 404 });
  }
}
